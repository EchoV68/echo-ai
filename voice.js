/* Echo Voice Module — zero-server drop-in (local Web Speech + TTS) */
(() => {
  if (window.__ECHO_VOICE_LOADED__) return;
  window.__ECHO_VOICE_LOADED__ = true;

  const STORAGE_KEY = 'echo-voice-settings-v1';
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  const TTS = window.speechSynthesis || null;

  const defaults = {
    lang: navigator.language?.startsWith('en-') ? navigator.language : 'en-US',
    voiceURI: '',
    rate: 1.1,
    localOnly: true,
    autoSpeak: true,
    autoSend: false,
    loopMode: false,
  };

  let cfg = { ...defaults, ...loadCfg() };
  let recognition = null;
  let isListening = false;
  let isSpeaking = false;
  let awaitingReply = false;
  let lastUserText = '';
  let lastSpokenText = '';
  let baseInputText = '';
  let finalBuffer = '';
  let silenceTimer = null;
  let streamTimer = null;
  let observer = null;
  let noSpeechStreak = 0;
  let speechQueue = [];

  function loadCfg() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); }
    catch { return {}; }
  }
  function saveCfg() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg)); } catch {}
  }

  // ---------- Styles (Obsidian / Gold / Teal) ----------
  const style = document.createElement('style');
  style.textContent = `
    #echo-voice-dock {
      position: fixed; top: 10px; left: 50%; transform: translateX(-50%);
      z-index: 9998; display: flex; align-items: center; gap: 6px;
      padding: 4px 8px; border-radius: 999px;
      background: rgba(14, 19, 27, 0.94);
      border: 1px solid rgba(240, 185, 64, 0.28);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
      backdrop-filter: blur(10px);
      font-family: system-ui, -apple-system, sans-serif; color: #e5e7eb;
    }
    #echo-voice-dock button {
      border: 1px solid rgba(255,255,255,0.12); background: rgba(255,255,255,0.04);
      color: #e5e7eb; border-radius: 999px; padding: 5px 10px;
      font-size: 12px; font-weight: 600; cursor: pointer;
      display: inline-flex; align-items: center; gap: 5px; transition: 0.15s;
      white-space: nowrap;
    }
    #echo-voice-dock button:hover { border-color: rgba(240, 185, 64, 0.55); }
    #echo-voice-dock button.active-teal {
      background: rgba(45, 212, 191, 0.18); border-color: #2dd4bf; color: #5eead4;
    }
    #echo-voice-dock button.active-gold {
      background: rgba(240, 185, 64, 0.18); border-color: #f0b940; color: #f6cd6d;
    }
    #echo-voice-dock button.listening {
      background: rgba(45, 212, 191, 0.24); border-color: #2dd4bf; color: #99f6e4;
      box-shadow: 0 0 0 3px rgba(45, 212, 191, 0.2);
      animation: echo-pulse 1.2s ease-in-out infinite;
    }
    @keyframes echo-pulse {
      0%, 100% { box-shadow: 0 0 0 2px rgba(45, 212, 191, 0.18); }
      50% { box-shadow: 0 0 0 6px rgba(45, 212, 191, 0.08); }
    }
    #echo-voice-status {
      position: fixed; top: 52px; left: 50%; transform: translateX(-50%);
      z-index: 9997; max-width: min(560px, 90vw);
      padding: 6px 12px; border-radius: 10px;
      background: rgba(14, 19, 27, 0.96);
      border: 1px solid rgba(45, 212, 191, 0.35);
      color: #cbd5e1; font-size: 12px; line-height: 1.35;
      display: none; text-align: center; pointer-events: none;
    }
    #echo-voice-status.visible { display: block; }
    #echo-voice-status.err { border-color: rgba(248, 113, 113, 0.6); color: #fca5a5; }
    #echo-voice-panel {
      position: fixed; top: 52px; left: 50%; transform: translateX(-50%);
      z-index: 9999; width: 270px; padding: 12px;
      border-radius: 12px; background: #0e131b;
      border: 1px solid rgba(240, 185, 64, 0.32);
      box-shadow: 0 12px 32px rgba(0,0,0,0.6);
      color: #e5e7eb; font-size: 12px; display: none;
    }
    #echo-voice-panel.open { display: grid; gap: 9px; }
    #echo-voice-panel label {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      color: #cbd5e1;
    }
    #echo-voice-panel select, #echo-voice-panel input[type="range"] {
      background: #161d29; color: #e5e7eb; border: 1px solid rgba(255,255,255,0.14);
      border-radius: 6px; padding: 3px 6px; max-width: 145px; font-size: 12px;
    }
    #echo-voice-panel .hint { color: #94a3b8; font-size: 11px; line-height: 1.3; }
    @media (max-width: 780px) {
      #echo-voice-dock { top: auto; bottom: 88px; left: auto; right: 12px; transform: none; }
      #echo-voice-status, #echo-voice-panel { top: auto; bottom: 132px; left: auto; right: 12px; transform: none; }
    }
  `;
  document.head.appendChild(style);

  // ---------- UI ----------
  const dock = document.createElement('div');
  dock.id = 'echo-voice-dock';
  dock.innerHTML = `
    <button id="ev-mic" title="Mic (Alt+M) · Esc stops">Mic</button>
    <button id="ev-loop" title="Hands-free loop: speak → send → listen back">Loop</button>
    <button id="ev-tts" title="Auto-read Echo replies">Speak</button>
    <button id="ev-stop" title="Replay or stop reading">Read</button>
    <button id="ev-cfg" title="Voice settings">⋯</button>
  `;
  document.body.appendChild(dock);

  const statusEl = document.createElement('div');
  statusEl.id = 'echo-voice-status';
  document.body.appendChild(statusEl);

  const panel = document.createElement('div');
  panel.id = 'echo-voice-panel';
  panel.innerHTML = `
    <label><span>Local Only (no cloud)</span><input id="ev-local" type="checkbox"></label>
    <label><span>Auto-send on pause</span><input id="ev-autosend" type="checkbox"></label>
    <label><span>Language</span>
      <select id="ev-lang">
        <option value="en-US">en-US</option>
        <option value="en-IN">en-IN</option>
        <option value="en-GB">en-GB</option>
        <option value="en-AU">en-AU</option>
      </select>
    </label>
    <label><span>Voice</span><select id="ev-voice"></select></label>
    <label><span>Speed <b id="ev-rate-val"></b></span><input id="ev-rate" type="range" min="0.8" max="1.6" step="0.05"></label>
    <div class="hint">Shortcuts: <b>Alt+M</b> toggle mic · <b>Esc</b> stop listening &amp; speaking.<br>Local Only keeps audio strictly on-device (Chrome/Edge 139+).</div>
  `;
  document.body.appendChild(panel);

  const btnMic = dock.querySelector('#ev-mic');
  const btnLoop = dock.querySelector('#ev-loop');
  const btnTts = dock.querySelector('#ev-tts');
  const btnStop = dock.querySelector('#ev-stop');
  const btnCfg = dock.querySelector('#ev-cfg');
  const chkLocal = panel.querySelector('#ev-local');
  const chkAutoSend = panel.querySelector('#ev-autosend');
  const selLang = panel.querySelector('#ev-lang');
  const selVoice = panel.querySelector('#ev-voice');
  const rngRate = panel.querySelector('#ev-rate');
  const rateVal = panel.querySelector('#ev-rate-val');

  let statusHideTimer = null;
  function showStatus(msg, isErr = false, persistMs = 3200) {
    clearTimeout(statusHideTimer);
    statusEl.textContent = msg;
    statusEl.classList.toggle('err', isErr);
    statusEl.classList.add('visible');
    if (persistMs > 0) {
      statusHideTimer = setTimeout(() => statusEl.classList.remove('visible'), persistMs);
    }
  }

  function renderUI() {
    btnMic.classList.toggle('listening', isListening);
    btnMic.textContent = isListening ? '● Stop' : 'Mic';
    btnLoop.classList.toggle('active-teal', cfg.loopMode);
    btnTts.classList.toggle('active-gold', cfg.autoSpeak);
    btnStop.textContent = isSpeaking ? '■ Stop' : 'Read';
    chkLocal.checked = cfg.localOnly;
    chkAutoSend.checked = cfg.autoSend;
    if (![...selLang.options].some((o) => o.value === cfg.lang)) {
      const opt = document.createElement('option');
      opt.value = cfg.lang; opt.textContent = cfg.lang;
      selLang.appendChild(opt);
    }
    selLang.value = cfg.lang;
    rngRate.value = cfg.rate;
    rateVal.textContent = `${cfg.rate.toFixed(2)}x`;
  }

  function populateVoices() {
    if (!TTS) return;
    const voices = TTS.getVoices();
    selVoice.innerHTML = '';
    const autoOpt = document.createElement('option');
    autoOpt.value = ''; autoOpt.textContent = 'Default (local first)';
    selVoice.appendChild(autoOpt);
    voices.forEach((v) => {
      const opt = document.createElement('option');
      opt.value = v.voiceURI;
      opt.textContent = `${v.name} (${v.lang})${v.localService ? ' ★' : ''}`;
      selVoice.appendChild(opt);
    });
    selVoice.value = cfg.voiceURI;
  }
  if (TTS) {
    populateVoices();
    TTS.onvoiceschanged = populateVoices;
  }

  // ---------- DOM hooks (zero changes to app.js needed) ----------
  function getChatInput() {
    const ta = document.querySelector('textarea:not([disabled])');
    if (ta) return ta;
    const inputs = [...document.querySelectorAll('input[type="text"], input:not([type])')];
    return inputs.find((el) => /message|echo|ask|prompt/i.test(el.placeholder || '')) || null;
  }

  function setInputValue(el, text) {
    if (!el) return;
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) setter.call(el, text); else el.value = text;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function getSendButton(input) {
    if (!input) return null;
    const form = input.closest('form');
    if (form) {
      return form.querySelector('button[type="submit"]') || [...form.querySelectorAll('button')].pop() || null;
    }
    return input.parentElement ? [...input.parentElement.querySelectorAll('button')].pop() || null : null;
  }

  function getChatContainer() {
    const direct = document.querySelector(
      '#messages, #chat-messages, #chatMessages, #chat-log, #chatLog, .messages, .chat-messages, .message-list'
    );
    if (direct) return direct;
    const scrollables = [...document.querySelectorAll('main div, section div, div')].filter((el) => {
      if (el.closest('#echo-voice-dock, #echo-voice-panel')) return false;
      const s = getComputedStyle(el);
      return (s.overflowY === 'auto' || s.overflowY === 'scroll') && el.clientHeight > 160;
    });
    const withEcho = scrollables.find((el) => /Echo online|Qwen2\.5|zero-server/i.test(el.textContent || ''));
    if (withEcho) return withEcho;
    scrollables.sort((a, b) => b.clientWidth - a.clientWidth);
    return scrollables[0] || document.querySelector('main') || null;
  }

  function getLatestAssistantText() {
    const box = getChatContainer();
    if (!box) return '';
    let nodes = [...box.querySelectorAll(
      '[data-role="assistant"], .message.assistant, .msg.assistant, .assistant-message, .message, .msg, article'
    )].filter((el) => !el.closest('#echo-voice-dock, #echo-voice-panel'));
    if (!nodes.length) {
      nodes = [...box.children].filter((el) => (el.textContent || '').trim().length > 0);
    }
    const last = nodes[nodes.length - 1];
    if (!last) return '';
    const roleHint = `${last.getAttribute('data-role') || ''} ${last.className || ''}`;
    if (/\buser\b/i.test(roleHint)) return '';
    const clone = last.cloneNode(true);
    clone.querySelectorAll('pre, button, nav, header, .meta, .metadata, .confidence, .badge, .timestamp, .role, .msg-header, .message-header, .msg-role').forEach((n) => n.remove());
    const text = (clone.textContent || '').replace(/\s+/g, ' ').trim();
    if (!text) return '';
    if (lastUserText && text.toLowerCase() === lastUserText.toLowerCase()) return '';
    if (/^(thinking|generating|loading|preparing)\.{0,3}…*$/i.test(text)) return '';
    if (/^Echo online \(zero-server mode\)/i.test(text) && awaitingReply) return '';
    return text;
  }

  function armReplyWatcher(sentText) {
    lastUserText = (sentText || '').trim();
    awaitingReply = true;
    const box = getChatContainer();
    if (!box) return;
    if (observer) observer.disconnect();
    observer = new MutationObserver(() => {
      if (!awaitingReply) return;
      clearTimeout(streamTimer);
      streamTimer = setTimeout(() => {
        const reply = getLatestAssistantText();
        if (!reply || reply === lastSpokenText) return;
        awaitingReply = false;
        lastSpokenText = reply;
        if (cfg.autoSpeak || cfg.loopMode) speak(reply);
      }, 1150);
    });
    observer.observe(box, { childList: true, subtree: true, characterData: true });
  }

  function hookSubmitTracking() {
    document.addEventListener('submit', () => {
      const inp = getChatInput();
      armReplyWatcher(inp?.value || '');
    }, true);
    document.addEventListener('click', (e) => {
      const inp = getChatInput();
      const sendBtn = getSendButton(inp);
      if (sendBtn && (e.target === sendBtn || sendBtn.contains(e.target))) {
        armReplyWatcher(inp?.value || '');
      }
    }, true);
    document.addEventListener('keydown', (e) => {
      const inp = getChatInput();
      if (e.target === inp && e.key === 'Enter' && !e.shiftKey) {
        armReplyWatcher(inp?.value || '');
      }
    }, true);
  }
  hookSubmitTracking();

  // ---------- TTS (chunked to avoid Chrome long-utterance cutoff) ----------
  function cleanForSpeech(raw) {
    return raw
      .replace(/```[\s\S]*?```/g, ' Code block skipped. ')
      .replace(/https?:\/\/\S+/g, ' link ')
      .replace(/[*_`#>~]+/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function chunkText(text, maxLen = 190) {
    const sentences = text.match(/[^.!?]+[.!?]*\s*/g) || [text];
    const out = [];
    let cur = '';
    for (const s of sentences) {
      if ((cur + s).length > maxLen && cur) {
        out.push(cur.trim());
        cur = s;
      } else {
        cur += s;
      }
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  function pickVoice() {
    if (!TTS) return null;
    const voices = TTS.getVoices();
    if (cfg.voiceURI) {
      const match = voices.find((v) => v.voiceURI === cfg.voiceURI);
      if (match) return match;
    }
    const langPrefix = cfg.lang.split('-')[0].toLowerCase();
    return (
      voices.find((v) => v.localService && v.lang.toLowerCase() === cfg.lang.toLowerCase()) ||
      voices.find((v) => v.localService && v.lang.toLowerCase().startsWith(langPrefix)) ||
      voices.find((v) => v.lang.toLowerCase() === cfg.lang.toLowerCase()) ||
      null
    );
  }

  function stopSpeaking() {
    if (TTS) TTS.cancel();
    speechQueue = [];
    isSpeaking = false;
    renderUI();
  }

  function speak(text) {
    if (!TTS) return showStatus('Speech synthesis not supported here.', true);
    stopListening(false);
    stopSpeaking();
    const cleaned = cleanForSpeech(text);
    if (!cleaned) return;
    speechQueue = chunkText(cleaned);
    isSpeaking = true;
    renderUI();
    const voice = pickVoice();
    const next = () => {
      if (!speechQueue.length || !isSpeaking) {
        isSpeaking = false;
        renderUI();
        if (cfg.loopMode) setTimeout(() => startListening(), 280);
        return;
      }
      const u = new SpeechSynthesisUtterance(speechQueue.shift());
      u.rate = cfg.rate;
      u.lang = cfg.lang;
      if (voice) u.voice = voice;
      u.onend = next;
      u.onerror = () => { isSpeaking = false; renderUI(); };
      TTS.speak(u);
    };
    next();
  }

  // ---------- STT (processLocally = true when Local Only enabled) ----------
  async function ensureLocalPack(lang) {
    if (!cfg.localOnly) return true;
    if (typeof SR.available !== 'function') {
      showStatus('Browser lacks on-device STT API. Turn off Local Only in ⋯ to use browser cloud STT.', true, 5000);
      return false;
    }
    const status = await SR.available({ langs: [lang], processLocally: true });
    if (status === 'available') return true;
    if (status === 'downloadable') {
      showStatus(`Downloading on-device voice pack (${lang})…`, false, 0);
      const ok = await SR.install({ langs: [lang], processLocally: true });
      if (ok) {
        showStatus(`Voice pack ${lang} ready offline.`, false, 2200);
        return true;
      }
      showStatus(`Could not install ${lang} pack. Try en-US in ⋯.`, true, 5000);
      return false;
    }
    if (status === 'downloading') {
      showStatus(`Voice pack ${lang} is still downloading — retry in a moment.`, false, 3500);
      return false;
    }
    showStatus(`On-device pack unavailable for ${lang}. Pick en-US or turn off Local Only in ⋯.`, true, 5500);
    return false;
  }

  function submitCurrentInput() {
    const inp = getChatInput();
    const text = (inp?.value || '').trim();
    if (!text) return;
    armReplyWatcher(text);
    const sendBtn = getSendButton(inp);
    if (sendBtn && !sendBtn.disabled) {
      sendBtn.click();
    } else if (inp?.closest('form')) {
      inp.closest('form').requestSubmit();
    }
  }

  async function startListening() {
    if (!SR) return showStatus('Speech recognition not supported in this browser.', true, 4500);
    if (isListening) return;
    stopSpeaking();

    let ok = false;
    try { ok = await ensureLocalPack(cfg.lang); }
    catch { ok = false; }
    if (!ok) {
      if (cfg.loopMode) { cfg.loopMode = false; saveCfg(); }
      renderUI();
      return;
    }

    const inp = getChatInput();
    baseInputText = inp?.value ? inp.value.trimEnd() + ' ' : '';
    finalBuffer = '';

    recognition = new SR();
    recognition.lang = cfg.lang;
    recognition.continuous = true;
    recognition.interimResults = true;
    if (cfg.localOnly) recognition.processLocally = true;

    recognition.onstart = () => {
      isListening = true;
      renderUI();
      showStatus(cfg.localOnly ? `Listening offline (${cfg.lang})…` : `Listening (${cfg.lang})…`, false, 0);
    };

    recognition.onresult = (e) => {
      noSpeechStreak = 0;
      let interim = '';
      finalBuffer = '';
      for (let i = 0; i < e.results.length; i++) {
        const piece = e.results[i][0]?.transcript || '';
        if (e.results[i].isFinal) finalBuffer += piece + ' ';
        else interim += piece;
      }
      const combined = (baseInputText + finalBuffer + interim).trimStart();
      if (inp) setInputValue(inp, combined);
      showStatus(`“${(finalBuffer + interim).trim() || '…'}”`, false, 0);

      if (cfg.loopMode || cfg.autoSend) {
        clearTimeout(silenceTimer);
        silenceTimer = setTimeout(() => {
          if (!isListening) return;
          const ready = (inp?.value || '').trim();
          stopListening(false);
          if (ready) submitCurrentInput();
        }, 1600);
      }
    };

    recognition.onerror = (e) => {
      if (e.error === 'no-speech') {
        noSpeechStreak++;
        if (cfg.loopMode && noSpeechStreak >= 3) {
          cfg.loopMode = false; saveCfg();
          showStatus('Loop paused (no speech).', false, 2500);
        }
        return;
      }
      if (e.error === 'aborted') return;
      showStatus(`Mic error: ${e.error}`, true, 4000);
      cfg.loopMode = false; saveCfg();
    };

    recognition.onend = () => {
      clearTimeout(silenceTimer);
      isListening = false;
      renderUI();
      if (!statusEl.classList.contains('err')) statusEl.classList.remove('visible');
    };

    try { recognition.start(); }
    catch {
      isListening = false;
      renderUI();
      showStatus('Could not start mic. Check Chrome mic permission.', true, 4000);
    }
  }

  function stopListening(cancelLoop = false) {
    clearTimeout(silenceTimer);
    if (cancelLoop && cfg.loopMode) { cfg.loopMode = false; saveCfg(); }
    if (recognition) {
      try { recognition.stop(); } catch {}
      recognition = null;
    }
    isListening = false;
    renderUI();
  }

  // ---------- Controls & Shortcuts ----------
  btnMic.addEventListener('click', () => {
    if (isListening) stopListening(false);
    else startListening();
  });
  btnLoop.addEventListener('click', () => {
    cfg.loopMode = !cfg.loopMode;
    if (cfg.loopMode) cfg.autoSpeak = true;
    saveCfg();
    renderUI();
    if (cfg.loopMode) startListening();
    else stopListening(true);
  });
  btnTts.addEventListener('click', () => {
    cfg.autoSpeak = !cfg.autoSpeak;
    saveCfg(); renderUI();
    showStatus(cfg.autoSpeak ? 'Auto-speak ON' : 'Auto-speak OFF', false, 1500);
  });
  btnStop.addEventListener('click', () => {
    if (isSpeaking) stopSpeaking();
    else {
      const reply = getLatestAssistantText();
      if (reply) speak(reply);
      else showStatus('No reply found to read yet.', false, 1800);
    }
  });
  btnCfg.addEventListener('click', (e) => {
    e.stopPropagation();
    panel.classList.toggle('open');
  });
  document.addEventListener('click', (e) => {
    if (!panel.contains(e.target) && e.target !== btnCfg) panel.classList.remove('open');
  });

  chkLocal.addEventListener('change', () => { cfg.localOnly = chkLocal.checked; saveCfg(); });
  chkAutoSend.addEventListener('change', () => { cfg.autoSend = chkAutoSend.checked; saveCfg(); });
  selLang.addEventListener('change', () => { cfg.lang = selLang.value; saveCfg(); });
  selVoice.addEventListener('change', () => { cfg.voiceURI = selVoice.value; saveCfg(); });
  rngRate.addEventListener('input', () => {
    cfg.rate = parseFloat(rngRate.value);
    rateVal.textContent = `${cfg.rate.toFixed(2)}x`;
    saveCfg();
  });

  document.addEventListener('keydown', (e) => {
    if (e.altKey && e.key.toLowerCase() === 'm') {
      e.preventDefault();
      if (isListening) stopListening(false); else startListening();
    } else if (e.key === 'Escape' && (isListening || isSpeaking || cfg.loopMode)) {
      stopListening(true);
      stopSpeaking();
      showStatus('Voice stopped.', false, 1200);
    }
  });

  renderUI();
})();
