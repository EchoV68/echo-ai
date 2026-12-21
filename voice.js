/* Echo Voice Studio v3 — UK / US (Kokoro-82M + FX) + IN-EN + Malayalam (Auto-Script) */
(() => {
  if (window.__ECHO_VOICE_LOADED__) return;
  window.__ECHO_VOICE_LOADED__ = true;

  const STORAGE_KEY = 'echo-voice-settings-v3';
  const KOKORO_CDN = 'https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js';
  const KOKORO_MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  const TTS = window.speechSynthesis || null;

  const ACCENTS = {
    uk: { label: 'UK', full: 'British (en-GB)', lang: 'en-GB', neural: true },
    us: { label: 'US', full: 'American (en-US)', lang: 'en-US', neural: true },
    in: { label: 'IN', full: 'Indian English (en-IN)', lang: 'en-IN', neural: false },
    ml: { label: 'ML', full: 'Malayalam (ml-IN)', lang: 'ml-IN', neural: false },
  };

  const TEST_PHRASES = {
    uk: 'All local systems are nominal. Shall we proceed?',
    us: 'All local systems are online. Ready whenever you are.',
    in: 'All local systems are ready. Tell me what you want to work on next.',
    ml: 'നമസ്കാരം. സിസ്റ്റം തയ്യാറാണ്. എന്ത് സഹായമാണ് വേണ്ടത്?',
  };

  const NEURAL_VOICES = [
    { id: 'bm_george',   label: 'George — UK Male (articulate)' },
    { id: 'bm_fable',    label: 'Fable — UK Male (smooth)' },
    { id: 'bm_daniel',   label: 'Daniel — UK Male (calm)' },
    { id: 'bm_lewis',    label: 'Lewis — UK Male (warm)' },
    { id: 'bf_emma',     label: 'Emma — UK Female (unhurried)' },
    { id: 'bf_isabella', label: 'Isabella — UK Female' },
    { id: 'am_onyx',     label: 'Onyx — US Male (deep baritone)' },
    { id: 'am_echo',     label: 'Echo — US Male (balanced)' },
    { id: 'am_michael',  label: 'Michael — US Male (restrained)' },
    { id: 'am_adam',     label: 'Adam — US Male (steady)' },
    { id: 'af_heart',    label: 'Heart — US Female (flagship)' },
    { id: 'af_nicole',   label: 'Nicole — US Female (soft)' },
  ];

  const PRESETS = {
    synthezoid: { label: 'Synthezoid (Vision-style)', accent: 'uk', voice: 'bm_george', speed: 0.98, pitch: -1.4, warmth: 3.5, clarity: 2.0, sheen: 42, room: 28 },
    butler:     { label: 'Butler (crisp UK)',         accent: 'uk', voice: 'bm_fable',  speed: 1.04, pitch: -0.6, warmth: 1.5, clarity: 3.0, sheen: 18, room: 12 },
    studio_uk:  { label: 'Clean Studio (UK)',         accent: 'uk', voice: 'bm_daniel', speed: 1.00, pitch: 0.0,  warmth: 0.0, clarity: 1.0, sheen: 0,  room: 0  },
    warm_emma:  { label: 'Emma Warm (UK)',            accent: 'uk', voice: 'bf_emma',   speed: 1.00, pitch: 0.0,  warmth: 1.5, clarity: 1.0, sheen: 10, room: 14 },
    baritone:   { label: 'Deep Baritone (US)',        accent: 'us', voice: 'am_onyx',   speed: 0.98, pitch: -1.0, warmth: 5.0, clarity: 1.0, sheen: 0,  room: 10 },
    echo_us:    { label: 'Echo Core (US)',            accent: 'us', voice: 'am_echo',   speed: 1.02, pitch: -0.5, warmth: 2.0, clarity: 2.0, sheen: 22, room: 16 },
    heart_us:   { label: 'Heart Warm (US)',           accent: 'us', voice: 'af_heart',  speed: 1.00, pitch: 0.0,  warmth: 1.5, clarity: 1.0, sheen: 8,  room: 12 },
  };

  const defaults = {
    accent: 'uk',
    lastEnAccent: 'uk',
    lastUkVoice: 'bm_george',
    lastUsVoice: 'am_onyx',
    engine: 'neural',
    preset: 'synthezoid',
    neuralVoice: 'bm_george',
    speed: 0.98,
    pitch: -1.4,
    warmth: 3.5,
    clarity: 2.0,
    sheen: 42,
    room: 28,
    voiceURIs: { uk: '', us: '', in: '', ml: '' },
    autoScript: true,
    allowOnlineVoices: false,
    micLang: 'en-GB',
    syncMic: true,
    localOnly: true,
    autoSpeak: true,
    autoSend: false,
    loopMode: false,
  };

  function loadCfg() {
    try {
      const v3 = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (v3) return { ...defaults, ...v3, voiceURIs: { ...defaults.voiceURIs, ...(v3.voiceURIs || {}) } };
      const v2 = JSON.parse(localStorage.getItem('echo-voice-settings-v2') || 'null');
      if (v2) {
        return {
          ...defaults, ...v2,
          micLang: v2.lang || defaults.micLang,
          voiceURIs: { ...defaults.voiceURIs, uk: v2.voiceURI || '' },
        };
      }
      const v1 = JSON.parse(localStorage.getItem('echo-voice-settings-v1') || '{}');
      return {
        ...defaults,
        micLang: v1.lang || defaults.micLang,
        localOnly: v1.localOnly ?? defaults.localOnly,
        autoSpeak: v1.autoSpeak ?? defaults.autoSpeak,
        autoSend: v1.autoSend ?? defaults.autoSend,
        voiceURIs: { ...defaults.voiceURIs, uk: v1.voiceURI || '' },
      };
    } catch { return { ...defaults, voiceURIs: { ...defaults.voiceURIs } }; }
  }

  let cfg = loadCfg();
  function saveCfg() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg)); } catch {}
  }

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

  let kokoro = null;
  let kokoroLoading = false;
  let audioCtx = null;
  let fx = null;
  let activeSources = [];
  let playToken = 0;

  // ---------- Styles (Obsidian / Gold / Teal) ----------
  const style = document.createElement('style');
  style.textContent = `
    #echo-voice-dock {
      position: fixed; top: 10px; left: 50%; transform: translateX(-50%);
      z-index: 9998; display: flex; align-items: center; gap: 4px;
      padding: 4px 7px; border-radius: 999px;
      background: rgba(14, 19, 27, 0.94);
      border: 1px solid rgba(240, 185, 64, 0.28);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
      backdrop-filter: blur(10px);
      font-family: system-ui, -apple-system, sans-serif; color: #e5e7eb;
    }
    #echo-voice-dock .ev-sep {
      width: 1px; height: 16px; background: rgba(255,255,255,0.14); margin: 0 3px;
    }
    #echo-voice-dock button {
      border: 1px solid rgba(255,255,255,0.12); background: rgba(255,255,255,0.04);
      color: #e5e7eb; border-radius: 999px; padding: 4px 9px;
      font-size: 11.5px; font-weight: 600; cursor: pointer;
      display: inline-flex; align-items: center; gap: 4px; transition: 0.15s;
      white-space: nowrap;
    }
    #echo-voice-dock button.acc-btn { padding: 4px 7px; font-size: 11px; letter-spacing: 0.02em; }
    #echo-voice-dock button:hover { border-color: rgba(240, 185, 64, 0.55); }
    #echo-voice-dock button.active-teal {
      background: rgba(45, 212, 191, 0.18); border-color: #2dd4bf; color: #5eead4;
    }
    #echo-voice-dock button.active-gold {
      background: rgba(240, 185, 64, 0.2); border-color: #f0b940; color: #f6cd6d;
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
      z-index: 9997; max-width: min(580px, 92vw);
      padding: 6px 12px; border-radius: 10px;
      background: rgba(14, 19, 27, 0.96);
      border: 1px solid rgba(45, 212, 191, 0.35);
      color: #cbd5e1; font-size: 12px; line-height: 1.35;
      display: none; text-align: center; pointer-events: none;
    }
    #echo-voice-status.visible { display: block; }
    #echo-voice-status.err { border-color: rgba(248, 113, 113, 0.65); color: #fca5a5; }
    #echo-voice-panel {
      position: fixed; top: 52px; left: 50%; transform: translateX(-50%);
      z-index: 9999; width: 320px; max-height: calc(100vh - 68px); overflow-y: auto;
      padding: 12px 13px; border-radius: 12px; background: #0e131b;
      border: 1px solid rgba(240, 185, 64, 0.32);
      box-shadow: 0 14px 36px rgba(0,0,0,0.65);
      color: #e5e7eb; font-size: 12px; display: none;
      font-family: system-ui, -apple-system, sans-serif;
    }
    #echo-voice-panel.open { display: grid; gap: 7px; }
    #echo-voice-panel .sec {
      font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em;
      color: #f0b940; font-weight: 700; margin-top: 3px;
      border-top: 1px solid rgba(255,255,255,0.08); padding-top: 6px;
    }
    #echo-voice-panel .sec:first-child { border-top: none; margin-top: 0; padding-top: 0; }
    #echo-voice-panel label {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      color: #cbd5e1;
    }
    #echo-voice-panel label b { color: #5eead4; font-weight: 600; font-variant-numeric: tabular-nums; }
    #echo-voice-panel select, #echo-voice-panel input[type="range"] {
      background: #161d29; color: #e5e7eb; border: 1px solid rgba(255,255,255,0.14);
      border-radius: 6px; padding: 3px 6px; max-width: 168px; width: 158px; font-size: 12px;
    }
    #echo-voice-panel input[type="range"] { padding: 0; accent-color: #2dd4bf; }
    #echo-voice-panel .btn-row { display: grid; grid-template-columns: 1fr auto; gap: 6px; }
    #echo-voice-panel .ev-btn {
      border: 1px solid rgba(240, 185, 64, 0.45); background: rgba(240, 185, 64, 0.14);
      color: #f6cd6d; border-radius: 7px; padding: 6px 10px;
      font-size: 12px; font-weight: 600; cursor: pointer;
    }
    #echo-voice-panel .ev-btn.ready {
      border-color: rgba(45, 212, 191, 0.5); background: rgba(45, 212, 191, 0.14); color: #5eead4;
    }
    #echo-voice-panel .ev-btn.ghost {
      border-color: rgba(255,255,255,0.16); background: rgba(255,255,255,0.05); color: #e5e7eb;
    }
    #echo-voice-panel .ev-btn:disabled { opacity: 0.55; cursor: wait; }
    #echo-voice-panel .hint { color: #94a3b8; font-size: 11px; line-height: 1.32; }
    @media (max-width: 920px) {
      #echo-voice-dock {
        top: auto; bottom: 88px; left: auto; right: 10px; transform: none;
        flex-wrap: wrap; justify-content: flex-end; max-width: calc(100vw - 20px); border-radius: 14px;
      }
      #echo-voice-status, #echo-voice-panel { top: auto; bottom: 150px; left: auto; right: 10px; transform: none; }
    }
  `;
  document.head.appendChild(style);

  // ---------- UI ----------
  const dock = document.createElement('div');
  dock.id = 'echo-voice-dock';
  dock.innerHTML = `
    <button id="ev-mic" title="Mic (Alt+M) · Esc stops">Mic</button>
    <button id="ev-loop" title="Hands-free loop: speak → send → listen">Loop</button>
    <button id="ev-tts" title="Auto-read Echo replies">Speak</button>
    <button id="ev-stop" title="Replay or stop reading">Read</button>
    <span class="ev-sep"></span>
    <button class="acc-btn" data-acc="uk" title="British English (Kokoro neural)">UK</button>
    <button class="acc-btn" data-acc="us" title="American English (Kokoro neural)">US</button>
    <button class="acc-btn" data-acc="in" title="Indian English (en-IN system/browser voice)">IN</button>
    <button class="acc-btn" data-acc="ml" title="Malayalam (ml-IN system/browser voice)">ML</button>
    <span class="ev-sep"></span>
    <button id="ev-cfg" title="Voice Studio & settings">Voice</button>
  `;
  document.body.appendChild(dock);

  const statusEl = document.createElement('div');
  statusEl.id = 'echo-voice-status';
  document.body.appendChild(statusEl);

  const panel = document.createElement('div');
  panel.id = 'echo-voice-panel';
  panel.innerHTML = `
    <div class="sec">UK / US Neural Studio (Kokoro-82M)</div>
    <div class="btn-row">
      <button id="ev-load-neural" class="ev-btn">Load Neural Voices (~92 MB)</button>
      <button id="ev-test" class="ev-btn ghost">Test</button>
    </div>
    <label><span>UK/US Engine</span>
      <select id="ev-engine">
        <option value="neural">Neural (Kokoro-82M)</option>
        <option value="system">System (instant)</option>
      </select>
    </label>
    <label><span>Preset</span><select id="ev-preset"></select></label>
    <label><span>Neural Voice</span><select id="ev-neural-voice"></select></label>
    <label><span>Speed <b id="ev-rate-val"></b></span><input id="ev-rate" type="range" min="0.75" max="1.5" step="0.02"></label>
    <label><span>Pitch <b id="ev-pitch-val"></b></span><input id="ev-pitch" type="range" min="-3.5" max="3.5" step="0.1"></label>
    <label><span>Warmth <b id="ev-warm-val"></b></span><input id="ev-warm" type="range" min="-4" max="8" step="0.5"></label>
    <label><span>Clarity <b id="ev-clar-val"></b></span><input id="ev-clar" type="range" min="-4" max="6" step="0.5"></label>
    <label><span>Synth Sheen <b id="ev-sheen-val"></b></span><input id="ev-sheen" type="range" min="0" max="100" step="2"></label>
    <label><span>Room Space <b id="ev-room-val"></b></span><input id="ev-room" type="range" min="0" max="100" step="2"></label>

    <div class="sec">IN-EN / Malayalam &amp; Mic Routing</div>
    <label><span id="ev-voice-label">System Voice</span><select id="ev-voice"></select></label>
    <label><span>Auto-switch Malayalam script</span><input id="ev-autoscript" type="checkbox"></label>
    <label><span>Allow online browser voices</span><input id="ev-online" type="checkbox"></label>
    <label><span>Sync mic to UK/US/IN/ML</span><input id="ev-syncmic" type="checkbox"></label>
    <label><span>Local Mic Only</span><input id="ev-local" type="checkbox"></label>
    <label><span>Auto-send pause</span><input id="ev-autosend" type="checkbox"></label>
    <label><span>Mic Language</span>
      <select id="ev-lang">
        <option value="en-GB">en-GB</option>
        <option value="en-US">en-US</option>
        <option value="en-IN">en-IN</option>
        <option value="ml-IN">ml-IN</option>
      </select>
    </label>
    <div class="hint">
      FX sliders apply to UK/US neural audio. <b>Allow online browser voices</b> starts Off for privacy; turn On to use online en-IN/ml-IN voices (e.g., in Edge). <b>Alt+M</b> mic · <b>Esc</b> stop.
    </div>
  `;
  document.body.appendChild(panel);

  const $ = (s) => panel.querySelector(s) || dock.querySelector(s);
  const btnMic = $('#ev-mic'), btnLoop = $('#ev-loop'), btnTts = $('#ev-tts');
  const btnStop = $('#ev-stop'), btnCfg = $('#ev-cfg');
  const accBtns = [...dock.querySelectorAll('[data-acc]')];
  const btnLoad = $('#ev-load-neural'), btnTest = $('#ev-test');
  const selEngine = $('#ev-engine'), selPreset = $('#ev-preset'), selNeural = $('#ev-neural-voice');
  const rngRate = $('#ev-rate'), rngPitch = $('#ev-pitch'), rngWarm = $('#ev-warm');
  const rngClar = $('#ev-clar'), rngSheen = $('#ev-sheen'), rngRoom = $('#ev-room');
  const vRate = $('#ev-rate-val'), vPitch = $('#ev-pitch-val'), vWarm = $('#ev-warm-val');
  const vClar = $('#ev-clar-val'), vSheen = $('#ev-sheen-val'), vRoom = $('#ev-room-val');
  const lblVoice = $('#ev-voice-label'), selVoice = $('#ev-voice');
  const chkAutoScript = $('#ev-autoscript'), chkOnline = $('#ev-online'), chkSyncMic = $('#ev-syncmic');
  const chkLocal = $('#ev-local'), chkAutoSend = $('#ev-autosend'), selLang = $('#ev-lang');

  Object.entries(PRESETS).forEach(([id, p]) => {
    const o = document.createElement('option');
    o.value = id; o.textContent = p.label;
    selPreset.appendChild(o);
  });
  const customOpt = document.createElement('option');
  customOpt.value = 'custom'; customOpt.textContent = 'Custom';
  selPreset.appendChild(customOpt);

  NEURAL_VOICES.forEach((v) => {
    const o = document.createElement('option');
    o.value = v.id; o.textContent = v.label;
    selNeural.appendChild(o);
  });

  let statusHideTimer = null;
  function showStatus(msg, isErr = false, persistMs = 3200) {
    clearTimeout(statusHideTimer);
    statusEl.textContent = msg;
    statusEl.classList.toggle('err', isErr);
    statusEl.classList.add('visible');
    if (persistMs > 0) statusHideTimer = setTimeout(() => statusEl.classList.remove('visible'), persistMs);
  }

  function matchesAccent(v, acc) {
    const lang = (v.lang || '').toLowerCase();
    const name = (v.name || '').toLowerCase();
    if (acc === 'ml') return /^ml([-_]|$)/.test(lang) || name.includes('malayalam');
    if (acc === 'in') return /^en[-_]in$/.test(lang) || /\bindia(n)?\b/.test(name);
    if (acc === 'uk') return /^en[-_]gb$/.test(lang) || /\b(uk|british|great britain)\b/.test(name);
    if (acc === 'us') return /^en[-_]us$/.test(lang) || /\b(us|united states|american)\b/.test(name);
    return false;
  }

  function populateSystemVoices() {
    if (!TTS) return;
    const acc = cfg.accent;
    lblVoice.textContent = `${ACCENTS[acc].label} Voice`;
    const voices = TTS.getVoices();
    const matched = voices.filter((v) => matchesAccent(v, acc))
      .sort((a, b) => Number(b.localService) - Number(a.localService));
    const others = voices.filter((v) => !matchesAccent(v, acc))
      .sort((a, b) => Number(b.localService) - Number(a.localService));

    selVoice.innerHTML = '';
    const autoOpt = document.createElement('option');
    autoOpt.value = '';
    autoOpt.textContent = matched.length ? `Auto (${ACCENTS[acc].label}, local first)` : `Auto (no ${ACCENTS[acc].lang} found)`;
    selVoice.appendChild(autoOpt);

    const addOpt = (v) => {
      const opt = document.createElement('option');
      opt.value = v.voiceURI;
      opt.textContent = `${v.name} (${v.lang})${v.localService ? ' ★ local' : ' • online'}`;
      selVoice.appendChild(opt);
    };
    matched.forEach(addOpt);
    if (matched.length && others.length) {
      const sep = document.createElement('option');
      sep.disabled = true; sep.textContent = '── Other browser voices ──';
      selVoice.appendChild(sep);
    }
    others.forEach(addOpt);
    selVoice.value = cfg.voiceURIs[acc] || '';
  }

  function renderUI() {
    btnMic.classList.toggle('listening', isListening);
    btnMic.textContent = isListening ? '● Stop' : 'Mic';
    btnLoop.classList.toggle('active-teal', cfg.loopMode);
    btnTts.classList.toggle('active-gold', cfg.autoSpeak);
    btnStop.textContent = isSpeaking ? '■ Stop' : 'Read';
    btnCfg.classList.toggle('active-teal', !!kokoro);
    accBtns.forEach((b) => b.classList.toggle('active-gold', b.dataset.acc === cfg.accent));

    selEngine.value = cfg.engine;
    selPreset.value = PRESETS[cfg.preset] ? cfg.preset : 'custom';
    selNeural.value = cfg.neuralVoice;
    rngRate.value = cfg.speed;   vRate.textContent = `${Number(cfg.speed).toFixed(2)}×`;
    rngPitch.value = cfg.pitch;  vPitch.textContent = `${cfg.pitch >= 0 ? '+' : ''}${Number(cfg.pitch).toFixed(1)} st`;
    rngWarm.value = cfg.warmth;  vWarm.textContent = `${cfg.warmth >= 0 ? '+' : ''}${cfg.warmth} dB`;
    rngClar.value = cfg.clarity; vClar.textContent = `${cfg.clarity >= 0 ? '+' : ''}${cfg.clarity} dB`;
    rngSheen.value = cfg.sheen;  vSheen.textContent = `${cfg.sheen}%`;
    rngRoom.value = cfg.room;    vRoom.textContent = `${cfg.room}%`;

    chkAutoScript.checked = cfg.autoScript;
    chkOnline.checked = cfg.allowOnlineVoices;
    chkSyncMic.checked = cfg.syncMic;
    chkLocal.checked = cfg.localOnly;
    chkAutoSend.checked = cfg.autoSend;
    if (![...selLang.options].some((o) => o.value === cfg.micLang)) {
      const opt = document.createElement('option');
      opt.value = cfg.micLang; opt.textContent = cfg.micLang;
      selLang.appendChild(opt);
    }
    selLang.value = cfg.micLang;

    if (kokoro) {
      btnLoad.textContent = 'Neural Voices Ready ✓';
      btnLoad.classList.add('ready');
      btnLoad.disabled = true;
    } else if (kokoroLoading) {
      btnLoad.disabled = true;
    } else {
      btnLoad.textContent = 'Load Neural Voices (~92 MB)';
      btnLoad.classList.remove('ready');
      btnLoad.disabled = false;
    }
    populateSystemVoices();
  }

  if (TTS) TTS.onvoiceschanged = populateSystemVoices;

  // ---------- Web Audio FX Rack (Synthezoid / Vision-style timbre) ----------
  function makeRoomImpulse(ctx, seconds = 0.62, decay = 3.2) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay) * 0.55;
      }
    }
    return buf;
  }

  function ensureAudioCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
      const input = audioCtx.createGain();
      const hp = audioCtx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 72;
      const lowShelf = audioCtx.createBiquadFilter(); lowShelf.type = 'lowshelf'; lowShelf.frequency.value = 165;
      const midPeak = audioCtx.createBiquadFilter(); midPeak.type = 'peaking'; midPeak.frequency.value = 2900; midPeak.Q.value = 1.15;
      const dryGain = audioCtx.createGain(); dryGain.gain.value = 1.0;

      const sheenGain = audioCtx.createGain();
      const sheenBP = audioCtx.createBiquadFilter(); sheenBP.type = 'bandpass'; sheenBP.frequency.value = 1450; sheenBP.Q.value = 0.9;
      const delayL = audioCtx.createDelay(0.1); delayL.delayTime.value = 0.011;
      const delayR = audioCtx.createDelay(0.1); delayR.delayTime.value = 0.017;
      const lfo = audioCtx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 0.35;
      const lfoL = audioCtx.createGain(); lfoL.gain.value = 0.0007;
      const lfoR = audioCtx.createGain(); lfoR.gain.value = -0.0007;
      const merger = audioCtx.createChannelMerger(2);
      lfo.connect(lfoL); lfoL.connect(delayL.delayTime);
      lfo.connect(lfoR); lfoR.connect(delayR.delayTime);
      lfo.start();

      const roomGain = audioCtx.createGain();
      const convolver = audioCtx.createConvolver(); convolver.buffer = makeRoomImpulse(audioCtx);
      const roomLP = audioCtx.createBiquadFilter(); roomLP.type = 'lowpass'; roomLP.frequency.value = 3400;

      const comp = audioCtx.createDynamicsCompressor();
      comp.threshold.value = -10; comp.knee.value = 18; comp.ratio.value = 4;
      comp.attack.value = 0.006; comp.release.value = 0.14;

      input.connect(hp); hp.connect(lowShelf); lowShelf.connect(midPeak);
      midPeak.connect(dryGain); dryGain.connect(comp);
      midPeak.connect(sheenGain); sheenGain.connect(sheenBP);
      sheenBP.connect(delayL); sheenBP.connect(delayR);
      delayL.connect(merger, 0, 0); delayR.connect(merger, 0, 1);
      merger.connect(comp);
      midPeak.connect(roomGain); roomGain.connect(convolver);
      convolver.connect(roomLP); roomLP.connect(comp);
      comp.connect(audioCtx.destination);
      fx = { input, lowShelf, midPeak, sheenGain, roomGain };
      setFxParams();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function setFxParams() {
    if (!fx || !audioCtx) return;
    const t = audioCtx.currentTime;
    fx.lowShelf.gain.setTargetAtTime(Number(cfg.warmth), t, 0.03);
    fx.midPeak.gain.setTargetAtTime(Number(cfg.clarity), t, 0.03);
    fx.sheenGain.gain.setTargetAtTime((Number(cfg.sheen) / 100) * 0.24, t, 0.03);
    fx.roomGain.gain.setTargetAtTime((Number(cfg.room) / 100) * 0.26, t, 0.03);
  }

  // ---------- Neural Kokoro-82M Loader (UK / US) ----------
  async function loadKokoro() {
    if (kokoro || kokoroLoading) return kokoro;
    kokoroLoading = true;
    renderUI();
    btnLoad.textContent = 'Loading runtime…';
    showStatus('Loading Kokoro-82M runtime (cached locally after first load)…', false, 0);
    try {
      const { KokoroTTS } = await import(KOKORO_CDN);
      kokoro = await KokoroTTS.from_pretrained(KOKORO_MODEL, {
        dtype: 'q8',
        device: 'wasm',
        progress_callback: (p) => {
          if (p && typeof p.progress === 'number') {
            const label = p.file ? p
