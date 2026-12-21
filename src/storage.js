/**
 * Echo Zero-Server — IndexedDB Storage Wrapper
 * Stores all user state locally inside the browser:
 *   - messages      (chat history)
 *   - tasks         (tasks, deadlines, quick dumps)
 *   - memory_facts  (auto-extracted or manually added compact facts)
 *   - settings      (personaPrompt, selectedModel, redTeamEnabled, maxTokens)
 */

const DB_NAME = 'echo-static-db';
const DB_VERSION = 1;

export const DEFAULT_MODEL_ID = 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC';

export const AVAILABLE_MODELS = Object.freeze([
  {
    id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
    label: 'Qwen2.5 1.5B Instruct (Fast · ~950 MB)',
    tier: 'fast',
    description: 'Fast download, great for phones & laptops',
  },
  {
    id: 'Qwen2.5-3B-Instruct-q4f16_1-MLC',
    label: 'Qwen2.5 3B Instruct (Better · ~1.8 GB)',
    tier: 'better',
    description: 'Stronger reasoning on capable WebGPU devices',
  },
]);

export const DEFAULT_PERSONA_PROMPT = [
  'You are Echo: a calm, sharp, concise zero-server AI assistant running 100% inside the user\'s browser via WebGPU.',
  'Voice: calm, direct, objective. No emojis, no filler, no hype.',
  'All data and reasoning stay strictly on this device.',
].join('\n');

export const DEFAULT_SETTINGS = Object.freeze({
  personaPrompt: DEFAULT_PERSONA_PROMPT,
  selectedModel: DEFAULT_MODEL_ID,
  redTeamEnabled: false,
  maxTokens: 512,
});

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'from', 'your', 'about', 'have', 'will',
  'what', 'when', 'where', 'which', 'would', 'could', 'should', 'into', 'just', 'like',
  'then', 'than', 'them', 'they', 'their', 'there', 'been', 'also', 'more', 'some', 'such',
  'only', 'very', 'please', 'need', 'want', 'make', 'keep', 'stay', 'does', 'cant', 'dont',
]);

const SIGNAL_PATTERNS = [
  { regex: /\b(?:prefer|prefers|i like|always use|never use|please keep|don't use)\b/i, category: 'preference', confidence: 0.9 },
  { regex: /\b(?:must|require|constraint|policy|strictly|privacy|offline|local)\b/i, category: 'constraint', confidence: 0.92 },
  { regex: /\b(?:decided|decision|choosing|going with|committed to|plan)\b/i, category: 'decision', confidence: 0.88 },
  { regex: /\b(?:deadline|due|milestone|goal|target|project)\b/i, category: 'goal', confidence: 0.85 },
];

let dbPromise = null;

export function openDatabase() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('messages')) {
        const msgStore = db.createObjectStore('messages', { keyPath: 'id', autoIncrement: true });
        msgStore.createIndex('createdAt', 'createdAt', { unique: false });
      }
      if (!db.objectStoreNames.contains('tasks')) {
        const taskStore = db.createObjectStore('tasks', { keyPath: 'id', autoIncrement: true });
        taskStore.createIndex('status', 'status', { unique: false });
      }
      if (!db.objectStoreNames.contains('memory_facts')) {
        const memStore = db.createObjectStore('memory_facts', { keyPath: 'id', autoIncrement: true });
        memStore.createIndex('category', 'category', { unique: false });
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' });
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
  return dbPromise;
}

function reqToPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB request failed'));
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
  });
}

/* ==================== Settings ==================== */

export async function getSettings() {
  const db = await openDatabase();
  const tx = db.transaction('settings', 'readonly');
  const rows = await reqToPromise(tx.objectStore('settings').getAll());
  const out = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (row && row.key in DEFAULT_SETTINGS) {
      out[row.key] = row.value;
    }
  }
  if (!AVAILABLE_MODELS.some((m) => m.id === out.selectedModel)) {
    out.selectedModel = DEFAULT_MODEL_ID;
  }
  const maxT = Number(out.maxTokens);
  out.maxTokens = Number.isFinite(maxT) ? Math.max(64, Math.min(4096, Math.round(maxT))) : DEFAULT_SETTINGS.maxTokens;
  if (!String(out.personaPrompt || '').trim()) {
    out.personaPrompt = DEFAULT_PERSONA_PROMPT;
  }
  return out;
}

export async function saveSettings(partial) {
  const current = await getSettings();
  const next = { ...current };
  for (const [k, v] of Object.entries(partial || {})) {
    if (!(k in DEFAULT_SETTINGS)) continue;
    if (k === 'maxTokens') {
      const n = Number(v);
      next.maxTokens = Number.isFinite(n) ? Math.max(64, Math.min(4096, Math.round(n))) : DEFAULT_SETTINGS.maxTokens;
    } else if (k === 'personaPrompt') {
      next.personaPrompt = String(v ?? '').trim() || DEFAULT_PERSONA_PROMPT;
    } else if (k === 'redTeamEnabled') {
      next.redTeamEnabled = Boolean(v);
    } else if (k === 'selectedModel') {
      next.selectedModel = AVAILABLE_MODELS.some((m) => m.id === v) ? v : DEFAULT_MODEL_ID;
    }
  }

  const db = await openDatabase();
  const tx = db.transaction('settings', 'readwrite');
  const store = tx.objectStore('settings');
  for (const [key, value] of Object.entries(next)) {
    store.put({ key, value });
  }
  await txDone(tx);
  return next;
}

/* ==================== Messages ==================== */

export async function listMessages() {
  const db = await openDatabase();
  const tx = db.transaction('messages', 'readonly');
  const rows = await reqToPromise(tx.objectStore('messages').getAll());
  return rows.sort((a, b) => (a.id || 0) - (b.id || 0));
}

export async function addMessage(msg) {
  const db = await openDatabase();
  const tx = db.transaction('messages', 'readwrite');
  const entry = {
    role: msg.role || 'assistant',
    content: String(msg.content ?? ''),
    mode: msg.mode || 'CORE',
    model: msg.model || '',
    metadata: msg.metadata || null,
    defragged: Boolean(msg.defragged),
    createdAt: msg.createdAt || new Date().toISOString(),
  };
  const id = await reqToPromise(tx.objectStore('messages').add(entry));
  await txDone(tx);
  return { ...entry, id };
}

export async function clearMessages() {
  const db = await openDatabase();
  const tx = db.transaction('messages', 'readwrite');
  tx.objectStore('messages').clear();
  await txDone(tx);
}

/* ==================== Tasks ==================== */

export async function listTasks() {
  const db = await openDatabase();
  const tx = db.transaction('tasks', 'readonly');
  const rows = await reqToPromise(tx.objectStore('tasks').getAll());
  return rows.sort((a, b) => {
    if (a.status !== b.status) return a.status === 'open' ? -1 : 1;
    const prioRank = { high: 0, medium: 1, low: 2 };
    const pa = prioRank[a.priority] ?? 1;
    const pb = prioRank[b.priority] ?? 1;
    if (pa !== pb) return pa - pb;
    if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
    if (a.dueDate) return -1;
    if (b.dueDate) return 1;
    return (b.id || 0) - (a.id || 0);
  });
}

export async function addTask({ title, kind = 'task', priority = 'medium', dueDate = null }) {
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) throw new Error('Task title is required');
  const now = new Date().toISOString();
  const entry = {
    title: cleanTitle,
    kind: ['task', 'deadline', 'dump'].includes(kind) ? kind : 'task',
    status: 'open',
    priority: ['low', 'medium', 'high'].includes(priority) ? priority : 'medium',
    dueDate: dueDate || null,
    createdAt: now,
    updatedAt: now,
  };
  const db = await openDatabase();
  const tx = db.transaction('tasks', 'readwrite');
  const id = await reqToPromise(tx.objectStore('tasks').add(entry));
  await txDone(tx);
  return { ...entry, id };
}

export async function updateTask(id, patch) {
  const db = await openDatabase();
  const tx = db.transaction('tasks', 'readwrite');
  const store = tx.objectStore('tasks');
  const existing = await reqToPromise(store.get(Number(id)));
  if (!existing) throw new Error(`Task #${id} not found`);
  const updated = {
    ...existing,
    ...patch,
    id: existing.id,
    updatedAt: new Date().toISOString(),
  };
  store.put(updated);
  await txDone(tx);
  return updated;
}

export async function deleteTask(id) {
  const db = await openDatabase();
  const tx = db.transaction('tasks', 'readwrite');
  tx.objectStore('tasks').delete(Number(id));
  await txDone(tx);
  return { deleted: true, id: Number(id) };
}

/* ==================== Memory Facts ==================== */

export function extractKeywords(text, max = 8) {
  const words = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
  const unique = [];
  for (const w of words) {
    if (!unique.includes(w)) unique.push(w);
    if (unique.length >= max) break;
  }
  return unique.join(' ');
}

function normalizeFact(text) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  const cut = s.length > 160 ? `${s.slice(0, 157).trim()}...` : s;
  return cut.endsWith('.') ? cut : `${cut}.`;
}

function dedupKey(text) {
  return String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export async function listMemoryFacts() {
  const db = await openDatabase();
  const tx = db.transaction('memory_facts', 'readonly');
  const rows = await reqToPromise(tx.objectStore('memory_facts').getAll());
  return rows.sort((a, b) => (b.id || 0) - (a.id || 0));
}

export async function addMemoryFact({ fact, category = 'note', confidence = 0.85 }) {
  const clean = normalizeFact(fact);
  if (!clean) return null;

  const existing = await listMemoryFacts();
  const key = dedupKey(clean);
  if (existing.some((f) => dedupKey(f.fact) === key)) return null;

  const entry = {
    fact: clean,
    category: String(category || 'note').toLowerCase().slice(0, 24),
    keywords: extractKeywords(clean),
    confidence: Number.isFinite(Number(confidence)) ? Number(confidence) : 0.85,
    createdAt: new Date().toISOString(),
  };

  const db = await openDatabase();
  const tx = db.transaction('memory_facts', 'readwrite');
  const id = await reqToPromise(tx.objectStore('memory_facts').add(entry));
  await txDone(tx);
  return { ...entry, id };
}

export async function deleteMemoryFact(id) {
  const db = await openDatabase();
  const tx = db.transaction('memory_facts', 'readwrite');
  tx.objectStore('memory_facts').delete(Number(id));
  await txDone(tx);
  return { deleted: true, id: Number(id) };
}

export async function recallRelevantFacts(query, limit = 3) {
  const all = await listMemoryFacts();
  if (!all.length) return [];
  const tokens = extractKeywords(query, 12).split(' ').filter(Boolean);
  if (!tokens.length) return all.slice(0, limit);

  return all
    .map((f) => {
      const hay = `${f.fact} ${f.keywords} ${f.category}`.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (hay.includes(tok)) score += 1;
      }
      return { ...f, score };
    })
    .filter((f) => f.score > 0)
    .sort((a, b) => b.score - a.score || (b.confidence || 0) - (a.confidence || 0))
    .slice(0, limit);
}

/**
 * Extracts concise durable facts from uncompacted user messages and marks them defragged.
 */
export async function compactLocalMemory() {
  const msgs = await listMessages();
  const pending = msgs.filter((m) => !m.defragged);
  if (!pending.length) {
    return { ran: false, processedCount: 0, factsAdded: [] };
  }

  const factsAdded = [];
  for (const msg of pending) {
    if (msg.role !== 'user') continue;
    const text = String(msg.content || '').trim();
    if (text.length < 18) continue;
    if (/^(?:list|show|what|how|why|can you)\b/i.test(text) && text.endsWith('?')) continue;

    let match = null;
    for (const pat of SIGNAL_PATTERNS) {
      if (pat.regex.test(text)) {
        match = pat;
        break;
      }
    }
    if (!match && text.length < 40) continue;

    const firstSentence = text.split(/[.!?]\s+/)[0] || text;
    const saved = await addMemoryFact({
      fact: firstSentence,
      category: match ? match.category : 'note',
      confidence: match ? match.confidence : 0.72,
    });
    if (saved) factsAdded.push(saved);
  }

  const db = await openDatabase();
  const tx = db.transaction('messages', 'readwrite');
  const store = tx.objectStore('messages');
  for (const msg of pending) {
    store.put({ ...msg, defragged: true });
  }
  await txDone(tx);

  return { ran: true, processedCount: pending.length, factsAdded };
}

/* ==================== Natural-Language Task Helper ==================== */

export function parseTaskCommand(text) {
  const raw = String(text || '').trim();
  const lower = raw.toLowerCase();

  const doneMatch = raw.match(/\b(?:complete|finish|close|mark)\s+(?:task\s+)?#?(\d+)(?:\s+(?:as\s+)?done)?/i);
  if (doneMatch && /\b(?:task|#\d+|done)\b/i.test(raw)) {
    return { op: 'complete', id: Number(doneMatch[1]) };
  }

  const delMatch = raw.match(/\b(?:delete|remove)\s+(?:task\s+)?#?(\d+)/i);
  if (delMatch) {
    return { op: 'delete', id: Number(delMatch[1]) };
  }

  if (/\b(?:list|show|what are|view|check)\b.*\b(?:tasks?|deadlines?|todos?|to-dos?|dumps?)\b/i.test(raw)) {
    return { op: 'list' };
  }

  const isCreate = /\b(?:add|create|new|log|capture|track|remind me to|jot down|note to self)\b.*\b(?:task|todo|to-do|deadline|dump|reminder)\b/i.test(raw)
    || /^(?:jot down|note to self)\b/i.test(raw);
  if (!isCreate) return null;

  let kind = 'task';
  if (/\b(?:quick\s+)?dump\b|\bnote to self\b|\bjot down\b/i.test(lower)) kind = 'dump';
  else if (/\bdeadline\b|\bdue\b/i.test(lower)) kind = 'deadline';

  let priority = 'medium';
  if (/\b(?:urgent|high priority|asap|critical|p0|p1)\b/i.test(lower)) priority = 'high';
  else if (/\b(?:low priority|whenever|someday|p3)\b/i.test(lower)) priority = 'low';

  let dueDate = null;
  const isoDate = raw.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoDate) {
    dueDate = isoDate[1];
  } else if (/\btomorrow\b/i.test(lower)) {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    dueDate = d.toISOString().slice(0, 10);
  } else if (/\btoday\b/i.test(lower)) {
    dueDate = new Date().toISOString().slice(0, 10);
  }

  const title = raw
    .replace(/^(?:please\s+)?(?:add|create|new|log|save|capture|track|remind me to|jot down|note to self:?)\s+(?:a\s+)?(?:(?:quick\s+)?(?:task|todo|to-do|deadline|dump|note|reminder)\s*[:\-]?\s*)?/i, '')
    .replace(/\b(?:due|by)\s+(?:\d{4}-\d{2}-\d{2}|today|tomorrow)\b/gi, '')
    .replace(/\b(?:high|medium|low)\s+priority\b/gi, '')
    .trim();

  if (title.length < 2) return null;
  return { op: 'create', title: title.slice(0, 180), kind, priority, dueDate };
}

/* ==================== JSON Export / Import / Reset ==================== */

export async function exportBackup() {
  const [settings, messages, tasks, memoryFacts] = await Promise.all([
    getSettings(),
    listMessages(),
    listTasks(),
    listMemoryFacts(),
  ]);
  return {
    app: 'echo-web-static',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    messages,
    tasks,
    memory_facts: memoryFacts,
  };
}

export async function importBackup(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Invalid backup file: expected JSON object');
  }
  const hasKnown =
    Array.isArray(payload.messages) ||
    Array.isArray(payload.tasks) ||
    Array.isArray(payload.memory_facts) ||
    Array.isArray(payload.memoryFacts) ||
    (payload.settings && typeof payload.settings === 'object');
  if (!hasKnown) {
    throw new Error('Backup JSON contains no recognizable Echo data');
  }

  const db = await openDatabase();
  const tx = db.transaction(['messages', 'tasks', 'memory_facts', 'settings'], 'readwrite');
  const msgStore = tx.objectStore('messages');
  const taskStore = tx.objectStore('tasks');
  const memStore = tx.objectStore('memory_facts');
  const settingsStore = tx.objectStore('settings');

  msgStore.clear();
  taskStore.clear();
  memStore.clear();
  settingsStore.clear();

  const now = new Date().toISOString();
  const messages = Array.isArray(payload.messages) ? payload.messages : [];
  for (const m of messages) {
    msgStore.add({
      role: m.role === 'user' ? 'user' : 'assistant',
      content: String(m.content ?? ''),
      mode: m.mode || m.active_module || 'CORE',
      model: m.model || m.model_name || '',
      metadata: m.metadata || null,
      defragged: Boolean(m.defragged),
      createdAt: m.createdAt || m.created_at || now,
    });
  }

  const tasks = Array.isArray(payload.tasks) ? payload.tasks : [];
  for (const t of tasks) {
    taskStore.add({
      title: String(t.title ?? '').trim() || 'Untitled task',
      kind: ['task', 'deadline', 'dump'].includes(t.kind) ? t.kind : 'task',
      status: ['open', 'done'].includes(t.status) ? t.status : 'open',
      priority: ['low', 'medium', 'high'].includes(t.priority) ? t.priority : 'medium',
      dueDate: t.dueDate || t.due_date || null,
      createdAt: t.createdAt || t.created_at || now,
      updatedAt: t.updatedAt || t.updated_at || now,
    });
  }

  const facts = Array.isArray(payload.memory_facts)
    ? payload.memory_facts
    : Array.isArray(payload.memoryFacts)
      ? payload.memoryFacts
      : [];
  for (const f of facts) {
    const cleanFact = normalizeFact(f.fact);
    if (!cleanFact) continue;
    memStore.add({
      fact: cleanFact,
      category: String(f.category || 'note').toLowerCase(),
      keywords: f.keywords || extractKeywords(cleanFact),
      confidence: Number.isFinite(Number(f.confidence)) ? Number(f.confidence) : 0.85,
      createdAt: f.createdAt || f.created_at || now,
    });
  }

  const mergedSettings = { ...DEFAULT_SETTINGS, ...(payload.settings || {}) };
  if (!AVAILABLE_MODELS.some((m) => m.id === mergedSettings.selectedModel)) {
    mergedSettings.selectedModel = DEFAULT_MODEL_ID;
  }
  for (const [key, value] of Object.entries(mergedSettings)) {
    if (key in DEFAULT_SETTINGS) {
      settingsStore.put({ key, value });
    }
  }

  await txDone(tx);
  return {
    ok: true,
    counts: {
      messages: messages.length,
      tasks: tasks.length,
      memoryFacts: facts.length,
    },
  };
}

export async function resetAllData() {
  const db = await openDatabase();
  const tx = db.transaction(['messages', 'tasks', 'memory_facts', 'settings'], 'readwrite');
  tx.objectStore('messages').clear();
  tx.objectStore('tasks').clear();
  tx.objectStore('memory_facts').clear();
  tx.objectStore('settings').clear();
  await txDone(tx);
  return { ok: true };
}
