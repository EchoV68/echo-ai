import {
  addMemoryFact,
  addMessage,
  addTask,
  clearMessages,
  compactLocalMemory,
  DEFAULT_MODEL_ID,
  deleteMemoryFact,
  deleteTask,
  exportBackup,
  getSettings,
  importBackup,
  listMemoryFacts,
  listMessages,
  listTasks,
  parseTaskCommand,
  recallRelevantFacts,
  resetAllData,
  saveSettings,
  updateTask,
} from './src/storage.js';
import {
  computeConfidenceScore,
  CONFIDENCE_TAG_INSTRUCTION,
  createConfidenceStreamFilter,
  parseConfidenceTag,
} from './src/confidence.js';
import { detectWebGPU, getEngineStatus, loadModel, streamChatCompletion } from './src/engine.js';

const CLIPBOARD_ICON = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>';
const CHECK_ICON = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>';

const REDTEAM_INSTRUCTION = [
  'MODE: ADVERSARIAL RED-TEAM CRITIQUE (zero tool access).',
  'Stay calm, sharp, and objective. Identify fragile assumptions, failure modes, privacy risks, and one tightest mitigation.',
].join('\n');

const state = {
  settings: null,
  messages: [],
  tasks: [],
  memoryFacts: [],
  webgpu: { supported: false, reason: 'Checking WebGPU…' },
  engineState: 'idle', // 'idle' | 'loading' | 'ready' | 'unsupported' | 'error'
  loadProgress: 0,
  loadText: '',
  busy: false,
  memorySearch: '',
  resetArmed: false,
  resetTimer: null,
};

const el = (id) => document.getElementById(id);

function escapeHtml(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function stripConfidenceTagClient(raw) {
  return String(raw ?? '')
    .replace(/\[\[\s*CONFIDENCE\s*:\s*-?\d+(?:\.\d+)?\s*\]\]/gi, '')
    .trim();
}

function renderMarkdownLite(raw) {
  const blocks = [];
  let text = String(raw ?? '').replace(/```([^\n`]*)\n?([\s\S]*?)```/g, (_, lang, code) => {
    const idx = blocks.length;
    blocks.push({ lang: (lang || '').trim(), code: code.replace(/\n$/, '') });
    return `\u0000CODEBLOCK_${idx}\u0000`;
  });

  text = escapeHtml(text);
  text = text.replace(/`([^`\n]+)`/g, '<code>$1</code>');
  text = text.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');

  text = text.replace(/\u0000CODEBLOCK_(\d+)\u0000/g, (_, idxStr) => {
    const block = blocks[Number(idxStr)];
    const escaped = escapeHtml(block.code);
    return `<div class="code-block"><button type="button" class="code-copy-btn">Copy</button><pre><code>${escaped}</code></pre></div>`;
  });

  return text;
}

async function copyTextToClipboard(text, btn, defaultLabel = 'Copy', withIcons = false, resetMs = 1500) {
  const markCopied = () => {
    btn.innerHTML = withIcons ? `${CHECK_ICON}<span>Copied</span>` : 'Copied';
    btn.classList.add('copied');
    if (btn._copyTimer) clearTimeout(btn._copyTimer);
    btn._copyTimer = setTimeout(() => {
      btn.innerHTML = withIcons ? `${CLIPBOARD_ICON}<span>${escapeHtml(defaultLabel)}</span>` : escapeHtml(defaultLabel);
      btn.classList.remove('copied');
    }, resetMs);
  };

  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    markCopied();
  } catch {
    btn.innerHTML = withIcons ? `${CLIPBOARD_ICON}<span>Error</span>` : 'Error';
    if (btn._copyTimer) clearTimeout(btn._copyTimer);
    btn._copyTimer = setTimeout(() => {
      btn.innerHTML = withIcons ? `${CLIPBOARD_ICON}<span>${escapeHtml(defaultLabel)}</span>` : escapeHtml(defaultLabel);
    }, resetMs);
  }
}

function attachCodeCopyHandlers(container) {
  container.querySelectorAll('.code-copy-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const codeEl = btn.nextElementSibling?.querySelector('code');
      copyTextToClipboard(codeEl ? codeEl.textContent : '', btn, 'Copy', false, 1500);
    });
  });
}

function buildConfidenceBar(conf) {
  if (!conf || typeof conf.score !== 'number') return null;
  const pct = Math.max(0, Math.min(100, Math.round(conf.score)));
  const tier = pct >= 80 ? 'high' : pct >= 50 ? 'medium' : 'low';
  const bar = document.createElement('div');
  bar.className = `confidence-bar ${tier}`;
  bar.title = conf.summary
    ? `Estimated confidence/grounding meter: ${conf.summary}`
    : 'Estimated confidence/grounding meter combining local signals and model self-rating.';
  bar.innerHTML = `<span class="confidence-label">Confidence: ${pct}%</span><div class="confidence-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><div class="confidence-fill" style="width:${pct}%"></div></div><span class="confidence-ground">${escapeHtml(conf.grounding || 'estimated')}</span>`;
  return bar;
}

function renderAll() {
  renderHeader();
  renderModelBanner();
  renderChat();
  renderTasks();
  renderMemory();
  renderSettingsFields();
}

function renderHeader() {
  const s = state.settings || {};
  const isRed = Boolean(s.redTeamEnabled);
  el('appShell').classList.toggle('redteam-active', isRed);
  el('redTeamCard').classList.toggle('active', isRed);
  el('redTeamToggle').checked = isRed;

  const lastBot = [...state.messages].reverse().find((m) => m.role === 'assistant');
  const mod = isRed ? 'ULTRON_CRITIC' : (lastBot?.mode || 'CORE');
  el('activeModulePill').dataset.module = mod;
  el('activeModuleLabel').textContent = mod;
  el('activeSlotTag').textContent = state.engineState === 'ready' ? 'webgpu' : 'local';

  const dot = el('engineStatusDot');
  const label = el('engineStatusText');
  dot.className = 'status-dot';

  if (state.engineState === 'ready') {
    dot.classList.add('online');
    label.textContent = 'WebGPU Ready · Offline';
  } else if (state.engineState === 'loading') {
    dot.classList.add('loading');
    label.textContent = `Loading ${Math.round(state.loadProgress * 100)}%`;
  } else if (state.engineState === 'unsupported') {
    dot.classList.add('error');
    label.textContent = 'WebGPU Unavailable';
  } else if (state.engineState === 'error') {
    dot.classList.add('error');
    label.textContent = 'Model Load Error';
  } else {
    label.textContent = 'Model Not Loaded';
  }

  el('modelSummary').textContent = `Model: ${s.selectedModel || DEFAULT_MODEL_ID} · max ${s.maxTokens || 512} tok`;
}

function renderModelBanner() {
  const banner = el('modelBanner');
  const title = el('modelBannerTitle');
  const sub = el('modelBannerSub');
  const btn = el('loadModelBtn');
  const row = el('modelProgressRow');
  const fill = el('modelProgressFill');
  const pct = el('modelProgressPct');
  const warn = el('webgpuWarning');
  const modelId = state.settings?.selectedModel || DEFAULT_MODEL_ID;

  banner.className = 'model-banner';
  warn.classList.add('hidden');
  row.classList.add('hidden');
  btn.classList.remove('hidden');
  btn.disabled = false;

  if (!state.webgpu.supported) {
    banner.classList.add('unsupported');
    title.textContent = 'WebGPU Not Detected in This Browser';
    sub.textContent = 'Task & memory management still work offline in IndexedDB.';
    btn.classList.add('hidden');
    warn.classList.remove('hidden');
    warn.textContent = `${state.webgpu.reason} Open Echo in Chrome/Edge desktop or a WebGPU-enabled Android browser to run Qwen2.5 locally.`;
    return;
  }

  if (state.engineState === 'loading') {
    const p = Math.max(0, Math.min(100, Math.round(state.loadProgress * 100)));
    title.textContent = `Preparing ${modelId}`;
    sub.textContent = state.loadText || 'Downloading & caching model shards locally…';
    btn.disabled = true;
    btn.textContent = 'Loading…';
    row.classList.remove('hidden');
    fill.style.width = `${p}%`;
    pct.textContent = `${p}%`;
    return;
  }

  if (state.engineState === 'ready') {
    banner.classList.add('ready');
    title.textContent = 'Echo Offline Engine Ready';
    sub.textContent = `${modelId} · cached in browser storage`;
    btn.classList.add('hidden');
    row.classList.remove('hidden');
    fill.style.width = '100%';
    pct.textContent = '100%';
    return;
  }

  if (state.engineState === 'error') {
    banner.classList.add('unsupported');
    title.textContent = 'Failed to Initialize In-Browser Model';
    sub.textContent = modelId;
    btn.textContent = 'Retry Load';
    warn.classList.remove('hidden');
    warn.textContent = state.loadText || 'Check network connection for the first download, then try again.';
    return;
  }

  title.textContent = 'Load In-Browser AI Model (First Run Only)';
  sub.textContent = `${modelId} · cached in Cache API / IndexedDB for offline use`;
  btn.textContent = 'Download & Load';
}

function buildMessageElement(msg) {
  const wrap = document.createElement('div');
  const isRed = msg.mode === 'ULTRON_CRITIC' && msg.role === 'assistant';
  wrap.className = `msg ${msg.role}${isRed ? ' redteam' : ''}`;
  if (msg.id) wrap.dataset.msgId = String(msg.id);

  const meta = document.createElement('div');
  meta.className = 'msg-meta';
  if (msg.role === 'user') {
    meta.textContent = 'You';
  } else {
    const mode = msg.mode || 'CORE';
    const modelLabel = msg.model ? msg.model.replace(/-q4f16_1-MLC$/i, '') : 'local';
    meta.innerHTML = `
      <span>Echo</span>
      <span class="msg-mod-badge" data-mod="${escapeHtml(mode)}">${escapeHtml(mode)}</span>
      <span>${escapeHtml(modelLabel)}</span>
    `;
  }

  const bubble = document.createElement('div');
  bubble.className = 'msg-bubble';

  const textWrap = document.createElement('div');
  textWrap.className = 'msg-text';
  textWrap.innerHTML = renderMarkdownLite(stripConfidenceTagClient(msg.content));
  if (msg.streaming) {
    const cursor = document.createElement('span');
    cursor.className = 'stream-cursor';
    textWrap.appendChild(cursor);
  }
  attachCodeCopyHandlers(textWrap);
  bubble.appendChild(textWrap);

  if (msg.role === 'assistant') {
    const footer = document.createElement('div');
    footer.className = 'msg-footer';

    if (!msg.streaming && msg.metadata?.confidence) {
      const bar = buildConfidenceBar(msg.metadata.confidence);
      if (bar) footer.appendChild(bar);
    }

    const actions = document.createElement('div');
    actions.className = 'msg-actions';
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'msg-copy-btn';
    copyBtn.title = 'Copy full response text';
    copyBtn.setAttribute('aria-label', 'Copy response');
    copyBtn.innerHTML = `${CLIPBOARD_ICON}<span>Copy</span>`;
    copyBtn.addEventListener('click', () => {
      copyTextToClipboard(stripConfidenceTagClient(msg.content), copyBtn, 'Copy', true, 1500);
    });
    actions.appendChild(copyBtn);
    footer.appendChild(actions);

    bubble.appendChild(footer);
  }

  wrap.appendChild(meta);
  wrap.appendChild(bubble);
  return wrap;
}

function renderChat() {
  const stream = el('chatStream');
  stream.innerHTML = '';

  if (!state.messages.length) {
    stream.innerHTML = '<div class="empty-state">Local workspace ready. All chats, tasks, and memory stay inside your browser\'s IndexedDB.</div>';
    return;
  }

  for (const msg of state.messages) {
    stream.appendChild(buildMessageElement(msg));
  }
  stream.scrollTop = stream.scrollHeight;
}

function updateStreamingBubble(msgObj) {
  const stream = el('chatStream');
  const existing = stream.querySelector(`[data-msg-id="${CSS.escape(String(msgObj.id))}"]`);
  if (!existing) {
    stream.appendChild(buildMessageElement(msgObj));
  } else {
    const textWrap = existing.querySelector('.msg-text');
    if (textWrap) {
      textWrap.innerHTML = renderMarkdownLite(stripConfidenceTagClient(msgObj.content));
      if (msgObj.streaming) {
        const cursor = document.createElement('span');
        cursor.className = 'stream-cursor';
        textWrap.appendChild(cursor);
      }
      attachCodeCopyHandlers(textWrap);
    }
  }
  stream.scrollTop = stream.scrollHeight;
}

function renderTasks() {
  const openCount = state.tasks.filter((t) => t.status === 'open').length;
  el('tasksCount').textContent = String(openCount);
  const list = el('tasksList');
  list.innerHTML = '';

  if (!state.tasks.length) {
    list.innerHTML = '<div class="empty-state">No tasks yet. Add one above or ask Echo in chat.</div>';
    return;
  }

  for (const task of state.tasks) {
    const item = document.createElement('div');
    item.className = `list-item${task.status === 'done' ? ' done' : ''}`;
    item.innerHTML = `
      <div class="item-left">
        <input type="checkbox" class="item-check" ${task.status === 'done' ? 'checked' : ''} aria-label="Toggle task done" />
        <div class="item-body">
          <div class="item-title">${escapeHtml(task.title)}</div>
          <div class="item-meta">
            <span class="tag">${escapeHtml(task.kind)}</span>
            ${task.priority === 'high' ? '<span class="tag high">high</span>' : ''}
            ${task.dueDate ? `<span>due ${escapeHtml(task.dueDate)}</span>` : ''}
          </div>
        </div>
      </div>
      <button type="button" class="del-btn" title="Delete task">×</button>
    `;

    item.querySelector('.item-check').addEventListener('change', async (e) => {
      await updateTask(task.id, { status: e.target.checked ? 'done' : 'open' });
      state.tasks = await listTasks();
      renderTasks();
    });

    item.querySelector('.del-btn').addEventListener('click', async () => {
      await deleteTask(task.id);
      state.tasks = await listTasks();
      renderTasks();
    });

    list.appendChild(item);
  }
}

function renderMemory() {
  el('memoryCount').textContent = String(state.memoryFacts.length);
  const pendingCount = state.messages.filter((m) => !m.defragged).length;
  el('memoryHint').textContent = `${pendingCount} uncompacted message(s) · IndexedDB`;
  const list = el('memoryList');
  list.innerHTML = '';

  const q = state.memorySearch.trim().toLowerCase();
  const filtered = q
    ? state.memoryFacts.filter(
        (m) =>
          m.fact.toLowerCase().includes(q) ||
          (m.keywords || '').toLowerCase().includes(q) ||
          (m.category || '').toLowerCase().includes(q)
      )
    : state.memoryFacts;

  if (!filtered.length) {
    list.innerHTML = '<div class="empty-state">No compact facts stored yet.</div>';
    return;
  }

  for (const fact of filtered) {
    const item = document.createElement('div');
    item.className = 'list-item';
    item.innerHTML = `
      <div class="item-body">
        <div class="item-title">${escapeHtml(fact.fact)}</div>
        <div class="item-meta">
          <span class="tag cat">${escapeHtml(fact.category)}</span>
          <span>${Math.round((fact.confidence || 0.85) * 100)}%</span>
        </div>
      </div>
      <button type="button" class="del-btn" title="Delete memory fact">×</button>
    `;
    item.querySelector('.del-btn').addEventListener('click', async () => {
      await deleteMemoryFact(fact.id);
      state.memoryFacts = await listMemoryFacts();
      renderMemory();
    });
    list.appendChild(item);
  }
}

function renderSettingsFields() {
  if (!state.settings) return;
  el('modelSelect').value = state.settings.selectedModel || DEFAULT_MODEL_ID;
  el('maxTokensInput').value = state.settings.maxTokens || 512;
  el('personaPromptInput').value = state.settings.personaPrompt || '';
}

function showFeedback(message, isError = false) {
  const fb = el('settingsFeedback');
  if (!fb) return;
  fb.style.color = isError ? 'var(--danger)' : 'var(--ok)';
  fb.textContent = message;
}

function disarmResetButton() {
  state.resetArmed = false;
  clearTimeout(state.resetTimer);
  const btn = el('resetAllBtn');
  if (btn) btn.textContent = 'Reset All Data';
}

async function ensureEngineLoaded() {
  const targetModel = state.settings?.selectedModel || DEFAULT_MODEL_ID;
  const status = getEngineStatus();
  if (status.loaded && status.modelId === targetModel) return true;

  if (!state.webgpu.supported) return false;

  state.engineState = 'loading';
  state.loadProgress = 0.01;
  state.loadText = 'Starting WebLLM…';
  renderHeader();
  renderModelBanner();

  try {
    await loadModel(targetModel, ({ progress, text }) => {
      state.loadProgress = progress;
      state.loadText = text;
      renderHeader();
      renderModelBanner();
    });
    state.engineState = 'ready';
    state.loadProgress = 1;
    state.loadText = `Ready offline · ${targetModel}`;
    renderHeader();
    renderModelBanner();
    return true;
  } catch (err) {
    state.engineState = 'error';
    state.loadText = err?.message || 'Model initialization failed.';
    renderHeader();
    renderModelBanner();
    return false;
  }
}

async function sendMessage(text) {
  const clean = String(text || '').trim();
  if (!clean || state.busy) return;
  state.busy = true;
  el('sendBtn').disabled = true;
  el('chatInput').value = '';

  // Save user message immediately in IndexedDB
  const userMsg = await addMessage({ role: 'user', content: clean, mode: 'CORE' });
  state.messages.push(userMsg);
  renderChat();

  try {
    // 1. Check natural-language task command (works instantly even before model download)
    const taskCmd = parseTaskCommand(clean);
    if (taskCmd && !state.settings?.redTeamEnabled) {
      let reply = '';
      if (taskCmd.op === 'create') {
        const created = await addTask({
          title: taskCmd.title,
          kind: taskCmd.kind,
          priority: taskCmd.priority,
          dueDate: taskCmd.dueDate,
        });
        state.tasks = await listTasks();
        renderTasks();
        reply = `Logged ${created.kind} #${created.id}: "${created.title}" (${created.priority}${created.dueDate ? `, due ${created.dueDate}` : ''}).`;
      } else if (taskCmd.op === 'complete') {
        try {
          const updated = await updateTask(taskCmd.id, { status: 'done' });
          state.tasks = await listTasks();
          renderTasks();
          reply = `Marked #${updated.id} done: "${updated.title}".`;
        } catch (err) {
          reply = err.message;
        }
      } else if (taskCmd.op === 'delete') {
        await deleteTask(taskCmd.id);
        state.tasks = await listTasks();
        renderTasks();
        reply = `Removed task #${taskCmd.id}.`;
      } else {
        const open = state.tasks.filter((t) => t.status === 'open');
        reply = open.length
          ? [`${open.length} open item(s):`, ...open.slice(0, 6).map((t) => `- #${t.id} [${t.kind}] ${t.title}${t.dueDate ? ` (due ${t.dueDate})` : ''}`)].join('\n')
          : 'No open tasks right now.';
      }

      const botMsg = await addMessage({
        role: 'assistant',
        content: reply,
        mode: 'FRIDAY_OPS',
        model: 'IndexedDB',
        metadata: {
          confidence: computeConfidenceScore({ groundingType: 'indexeddb-ops' }),
        },
      });
      state.messages.push(botMsg);
      renderAll();
      return;
    }

    // 2. Ensure WebGPU model is loaded before chat generation
    const isRed = Boolean(state.settings?.redTeamEnabled);
    const ready = await ensureEngineLoaded();
    if (!ready) {
      const reason = !state.webgpu.supported
        ? `${state.webgpu.reason}\n\nTasks and memory facts still work offline in IndexedDB. Try "Add task ..." or "List my tasks".`
        : `Could not load \`${state.settings.selectedModel}\`: ${state.loadText}`;
      const botMsg = await addMessage({
        role: 'assistant',
        content: reason,
        mode: 'JARVIS_GUARD',
        model: 'local',
        metadata: {
          confidence: computeConfidenceScore({ groundingType: 'system', selfRating: null }),
        },
      });
      state.messages.push(botMsg);
      renderAll();
      return;
    }

    // 3. Build compact prompt: editable persona + optional Red-Team + top 3 memory facts + last 4 msgs
    const memories = await recallRelevantFacts(clean, 3);
    const memBlock = memories.length
      ? `\n\nCompact local memory:\n${memories.map((m) => `- ${m.fact}`).join('\n')}`
      : '';
    const redBlock = isRed ? `\n\n${REDTEAM_INSTRUCTION}` : '';
    const systemPrompt = `${state.settings.personaPrompt}${redBlock}${memBlock}\n\n${CONFIDENCE_TAG_INSTRUCTION}`;

    const recentMsgs = state.messages
      .slice(-4)
      .map((m) => ({ role: m.role, content: stripConfidenceTagClient(m.content) }));

    const modelId = state.settings.selectedModel || DEFAULT_MODEL_ID;
    const liveBot = {
      id: `live-${Date.now()}`,
      role: 'assistant',
      content: '',
      mode: isRed ? 'ULTRON_CRITIC' : 'CORE',
      model: modelId,
      streaming: true,
      metadata: null,
    };
    state.messages.push(liveBot);
    renderChat();

    const filter = createConfidenceStreamFilter((safeDelta) => {
      liveBot.content += safeDelta;
      updateStreamingBubble(liveBot);
    });

    const rawReply = await streamChatCompletion({
      messages: [{ role: 'system', content: systemPrompt }, ...recentMsgs],
      maxTokens: state.settings.maxTokens || 512,
      temperature: isRed ? 0.25 : 0.35,
      onToken: (delta) => filter.push(delta),
    });

    const flushed = filter.flush();
    const parsed = parseConfidenceTag(flushed.text || rawReply);
    const finalText = parsed.text || 'No output returned.';
    const selfRating = flushed.selfRating ?? parsed.selfRating;
    const groundingType = isRed ? 'redteam' : memories.length > 0 ? 'memory-grounded' : 'open-ended';
    const confidence = computeConfidenceScore({
      groundingType,
      selfRating,
      memoryHits: memories.length,
    });

    const saved = await addMessage({
      role: 'assistant',
      content: finalText,
      mode: isRed ? 'ULTRON_CRITIC' : 'CORE',
      model: modelId,
      metadata: { confidence },
    });

    const idx = state.messages.indexOf(liveBot);
    if (idx !== -1) state.messages[idx] = saved;
    else state.messages.push(saved);

    // Auto-compact into IndexedDB memory facts every 6 uncompacted messages
    const uncompacted = state.messages.filter((m) => !m.defragged).length;
    if (uncompacted >= 6) {
      await compactLocalMemory();
      state.messages = await listMessages();
      state.memoryFacts = await listMemoryFacts();
    }

    renderAll();
  } catch (err) {
    const errMsg = await addMessage({
      role: 'assistant',
      content: `Error: ${err?.message || 'Unexpected error during generation.'}`,
      mode: 'JARVIS_GUARD',
      model: 'local',
      metadata: {
        confidence: { score: 0, grounding: 'error', tier: 'low', summary: err?.message || 'Generation failed' },
      },
    });
    state.messages.push(errMsg);
    renderAll();
  } finally {
    state.busy = false;
    el('sendBtn').disabled = false;
    el('chatInput').focus();
  }
}

function wireEvents() {
  el('loadModelBtn').addEventListener('click', () => ensureEngineLoaded());
  el('engineStatusBtn').addEventListener('click', () => openSettings());

  el('chatForm').addEventListener('submit', (e) => {
    e.preventDefault();
    sendMessage(el('chatInput').value);
  });

  el('chatInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(el('chatInput').value);
    }
  });

  el('quickPrompts').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-prompt]');
    if (btn) sendMessage(btn.dataset.prompt);
  });

  el('redTeamToggle').addEventListener('change', async (e) => {
    state.settings = await saveSettings({ redTeamEnabled: e.target.checked });
    renderHeader();
  });

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      el(`tab-${btn.dataset.tab}`).classList.add('active');
    });
  });

  el('taskAddForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = el('taskTitleInput').value.trim();
    if (!title) return;
    await addTask({ title, kind: el('taskKindSelect').value });
    state.tasks = await listTasks();
    el('taskTitleInput').value = '';
    renderTasks();
  });

  el('memorySearchInput').addEventListener('input', (e) => {
    state.memorySearch = e.target.value;
    renderMemory();
  });

  el('memoryAddForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fact = el('memoryFactInput').value.trim();
    if (!fact) return;
    await addMemoryFact({ fact, category: 'note', confidence: 0.9 });
    state.memoryFacts = await listMemoryFacts();
    el('memoryFactInput').value = '';
    renderMemory();
  });

  el('compactMemoryBtn').addEventListener('click', async () => {
    const res = await compactLocalMemory();
    state.messages = await listMessages();
    state.memoryFacts = await listMemoryFacts();
    renderMemory();
    const note = res.ran
      ? `Compacted ${res.processedCount} message(s) into ${res.factsAdded.length} new memory fact(s).`
      : 'No uncompacted messages pending.';
    const botMsg = await addMessage({
      role: 'assistant',
      content: note,
      mode: 'U_DEFRAG',
      model: 'IndexedDB',
      metadata: {
        confidence: computeConfidenceScore({ groundingType: 'memory-compact' }),
      },
    });
    state.messages.push(botMsg);
    renderChat();
  });

  const openSettings = () => {
    el('settingsFeedback').textContent = '';
    disarmResetButton();
    renderSettingsFields();
    el('settingsModal').classList.remove('hidden');
  };
  const closeSettings = () => {
    disarmResetButton();
    el('settingsModal').classList.add('hidden');
  };

  el('openSettingsBtn').addEventListener('click', openSettings);
  el('closeSettingsBtn').addEventListener('click', closeSettings);
  el('cancelSettingsBtn').addEventListener('click', closeSettings);
  el('settingsModal').addEventListener('click', (e) => {
    if (e.target === el('settingsModal')) closeSettings();
  });

  el('settingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const prevModel = state.settings.selectedModel;
    state.settings = await saveSettings({
      selectedModel: el('modelSelect').value,
      maxTokens: Number(el('maxTokensInput').value) || 512,
      personaPrompt: el('personaPromptInput').value.trim(),
    });
    if (prevModel !== state.settings.selectedModel && state.engineState === 'ready') {
      state.engineState = 'idle';
    }
    renderHeader();
    renderModelBanner();
    showFeedback('Saved to IndexedDB.');
  });

  // Export JSON Backup
  el('exportBackupBtn').addEventListener('click', async () => {
    try {
      const payload = await exportBackup();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `echo-static-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showFeedback('JSON backup exported.');
    } catch (err) {
      showFeedback(err.message, true);
    }
  });

  // Import JSON Backup
  el('importBackupBtn').addEventListener('click', () => {
    el('importBackupInput').value = '';
    el('importBackupInput').click();
  });
  el('importBackupInput').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const res = await importBackup(parsed);
      state.settings = await getSettings();
      state.messages = await listMessages();
      state.tasks = await listTasks();
      state.memoryFacts = await listMemoryFacts();
      renderAll();
      showFeedback(`Imported ${res.counts.tasks} task(s), ${res.counts.memoryFacts} fact(s).`);
    } catch (err) {
      showFeedback(`Import failed: ${err.message}`, true);
    }
  });

  // Double-click Reset All Data
  el('resetAllBtn').addEventListener('click', async () => {
    if (!state.resetArmed) {
      state.resetArmed = true;
      el('resetAllBtn').textContent = 'Click again to confirm reset';
      state.resetTimer = setTimeout(disarmResetButton, 4500);
      return;
    }
    disarmResetButton();
    await resetAllData();
    state.settings = await getSettings();
    state.messages = await listMessages();
    state.tasks = await listTasks();
    state.memoryFacts = await listMemoryFacts();
    renderAll();
    showFeedback('All IndexedDB data cleared.');
  });

  el('clearChatBtn').addEventListener('click', async () => {
    await clearMessages();
    state.messages = await listMessages();
    renderChat();
    closeSettings();
  });
}

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  try {
    await navigator.serviceWorker.register('./sw.js', { scope: './' });
  } catch {
    // Non-fatal on restricted origins
  }
}

async function boot() {
  wireEvents();

  state.settings = await getSettings();
  state.messages = await listMessages();
  state.tasks = await listTasks();
  state.memoryFacts = await listMemoryFacts();

  if (!state.messages.length) {
    const welcome = await addMessage({
      role: 'assistant',
      content: 'Echo online (zero-server mode). Everything runs and persists inside your browser. Click **Download & Load** above to initialize Qwen2.5 locally via WebGPU, or start logging tasks and memory facts right away.',
      mode: 'CORE',
      model: 'local',
      defragged: true,
      metadata: {
        confidence: computeConfidenceScore({ groundingType: 'system' }),
      },
    });
    state.messages.push(welcome);
  }

  state.webgpu = await detectWebGPU();
  state.engineState = state.webgpu.supported ? 'idle' : 'unsupported';

  renderAll();
  registerServiceWorker();
}

boot().catch((err) => {
  el('chatStream').innerHTML = `<div class="empty-state">Failed to initialize local IndexedDB storage: ${escapeHtml(err.message)}</div>`;
});
