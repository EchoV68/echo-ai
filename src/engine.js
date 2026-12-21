/**
 * Echo Zero-Server — In-Browser WebLLM Engine (WebGPU)
 *
 * Loads @mlc-ai/web-llm directly from ESM CDN with zero build step and zero server.
 * Models are cached automatically by WebLLM in the browser's Cache API / IndexedDB
 * so subsequent visits load offline.
 */

const WEBLLM_CDN_URL = 'https://esm.run/@mlc-ai/web-llm';

let webllmModule = null;
let engineInstance = null;
let loadedModelId = null;
let loadingPromise = null;

/**
 * Checks upfront whether WebGPU is exposed and usable in the current browser.
 */
export async function detectWebGPU() {
  if (typeof navigator === 'undefined' || !('gpu' in navigator) || !navigator.gpu) {
    return {
      supported: false,
      reason: 'WebGPU API is unavailable. Use Chrome/Edge desktop or a WebGPU-enabled Android browser (HTTPS or localhost).',
    };
  }
  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) {
      return {
        supported: false,
        reason: 'No compatible WebGPU adapter was detected on this device or browser.',
      };
    }
    return {
      supported: true,
      adapterInfo: adapter.info?.description || adapter.info?.architecture || 'WebGPU GPU Ready',
    };
  } catch (err) {
    return {
      supported: false,
      reason: `WebGPU probe failed: ${err?.message || 'unknown error'}.`,
    };
  }
}

async function importWebLLM() {
  if (webllmModule) return webllmModule;
  webllmModule = await import(WEBLLM_CDN_URL);
  return webllmModule;
}

export function getEngineStatus() {
  return {
    loaded: Boolean(engineInstance && loadedModelId),
    modelId: loadedModelId,
    loading: Boolean(loadingPromise),
  };
}

/**
 * Checks if a model's shards are already cached locally (returns false if CDN hasn't loaded yet).
 */
export async function isModelCached(modelId) {
  try {
    if (!webllmModule) return false;
    if (typeof webllmModule.hasModelInCache === 'function') {
      return Boolean(await webllmModule.hasModelInCache(modelId));
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Loads (or switches) the active WebLLM model with progress callbacks.
 * WebLLM stores downloaded weights automatically in browser Cache API / IndexedDB.
 */
export async function loadModel(modelId, onProgress = null) {
  if (engineInstance && loadedModelId === modelId) {
    if (typeof onProgress === 'function') {
      onProgress({ progress: 1, text: `Model ready: ${modelId}` });
    }
    return engineInstance;
  }
  if (loadingPromise) {
    return loadingPromise;
  }

  loadingPromise = (async () => {
    try {
      if (typeof onProgress === 'function') {
        onProgress({ progress: 0.02, text: 'Loading WebLLM runtime…' });
      }
      const webllm = await importWebLLM();

      const progressCallback = (report) => {
        if (typeof onProgress !== 'function') return;
        const pct = typeof report?.progress === 'number'
          ? Math.max(0, Math.min(1, report.progress))
          : 0;
        const text = String(report?.text || 'Initializing model…');
        onProgress({ progress: pct, text });
      };

      if (engineInstance && typeof engineInstance.reload === 'function') {
        await engineInstance.reload(modelId, undefined, { initProgressCallback: progressCallback });
      } else {
        engineInstance = await webllm.CreateMLCEngine(modelId, {
          initProgressCallback: progressCallback,
        });
      }

      loadedModelId = modelId;
      if (typeof onProgress === 'function') {
        onProgress({ progress: 1, text: `Ready offline · ${modelId}` });
      }
      return engineInstance;
    } finally {
      loadingPromise = null;
    }
  })();

  return loadingPromise;
}

/**
 * Streams a chat completion token-by-token from the loaded in-browser WebLLM engine.
 */
export async function streamChatCompletion({
  messages,
  maxTokens = 512,
  temperature = 0.35,
  onToken = null,
}) {
  if (!engineInstance) {
    throw new Error('Model is not loaded yet.');
  }

  const chunks = await engineInstance.chat.completions.create({
    messages,
    stream: true,
    max_tokens: Math.max(64, Math.min(4096, Math.round(Number(maxTokens) || 512))),
    temperature,
  });

  let fullText = '';
  for await (const chunk of chunks) {
    const delta = chunk?.choices?.[0]?.delta?.content || '';
    if (delta) {
      fullText += delta;
      if (typeof onToken === 'function') onToken(delta);
    }
  }
  return fullText;
}

export async function unloadModel() {
  if (engineInstance && typeof engineInstance.unload === 'function') {
    await engineInstance.unload();
  }
  engineInstance = null;
  loadedModelId = null;
}
