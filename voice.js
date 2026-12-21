/* Echo Voice Studio v4 — Agent Profiles (Kokoro-82M + Web Audio FX) + UK / US / IN-EN / Malayalam */
(() => {
  if (window.__ECHO_VOICE_LOADED__) return;
  window.__ECHO_VOICE_LOADED__ = true;

  const STORAGE_KEY = 'echo-voice-settings-v4';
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
    // British Male
    { id: 'bm_george',   group: 'British Male',    label: 'George — UK Male (articulate)' },
    { id: 'bm_fable',    group: 'British Male',    label: 'Fable — UK Male (crisp)' },
    { id: 'bm_daniel',   group: 'British Male',    label: 'Daniel — UK Male (calm)' },
    { id: 'bm_lewis',    group: 'British Male',    label: 'Lewis — UK Male (warm)' },
    // British Female
    { id: 'bf_emma',     group: 'British Female',  label: 'Emma — UK Female (unhurried)' },
    { id: 'bf_alice',    group: 'British Female',  label: 'Alice — UK Female (bright)' },
    { id: 'bf_isabella', group: 'British Female',  label: 'Isabella — UK Female (poised)' },
    { id: 'bf_lily',     group: 'British Female',  label: 'Lily — UK Female (clear)' },
    // American Male
    { id: 'am_onyx',     group: 'American Male',   label: 'Onyx — US Male (deep baritone)' },
    { id: 'am_echo',     group: 'American Male',   label: 'Echo — US Male (balanced)' },
    { id: 'am_michael',  group: 'American Male',   label: 'Michael — US Male (steady)' },
    { id: 'am_fenrir',   group: 'American Male',   label: 'Fenrir — US Male (command)' },
    { id: 'am_adam',     group: 'American Male',   label: 'Adam — US Male (direct)' },
    { id: 'am_liam',     group: 'American Male',   label: 'Liam — US Male (crisp)' },
    { id: 'am_eric',     group: 'American Male',   label: 'Eric — US Male (even)' },
    { id: 'am_puck',     group: 'American Male',   label: 'Puck — US Male (quick)' },
    { id: 'am_santa',    group: 'American Male',   label: 'Santa — US Male (booming)' },
    // American Female
    { id: 'af_heart',    group: 'American Female', label: 'Heart — US Female (flagship)' },
    { id: 'af_bella',    group: 'American Female', label: 'Bella — US Female (warm)' },
    { id: 'af_alloy',    group: 'American Female', label: 'Alloy — US Female (tactical)' },
    { id: 'af_nova',     group: 'American Female', label: 'Nova — US Female (modern)' },
    { id: 'af_sky',      group: 'American Female', label: 'Sky — US Female (airy)' },
    { id: 'af_nicole',   group: 'American Female', label: 'Nicole — US Female (soft)' },
    { id: 'af_kore',     group: 'American Female', label: 'Kore — US Female (clean)' },
    { id: 'af_sarah',    group: 'American Female', label: 'Sarah — US Female (neutral)' },
    { id: 'af_aoede',    group: 'American Female', label: 'Aoede — US Female (smooth)' },
    { id: 'af_jessica',  group: 'American Female', label: 'Jessica — US Female (lively)' },
    { id: 'af_river',    group: 'American Female', label: 'River — US Female (flowing)' },
  ];

  const PRESETS = {
    // Agent Profiles (original inspired tunings via Kokoro + Web Audio FX)
    jarvis:     { group: 'Agent Profiles', label: 'J.A.R.V.I.S.-style (UK butler)',  accent: 'uk', voice: 'bm_fable',   speed: 1.04, pitch: -0.2, warmth: 1.5,  clarity: 3.5, comms: 0,  sheen: 16, room: 10, test: 'At your service. All local systems are online and awaiting your instructions.' },
    synthezoid: { group: 'Agent Profiles', label: 'Vision-style (Synthezoid UK)',    accent: 'uk', voice: 'bm_george',  speed: 0.98, pitch: -1.4, warmth: 3.5,  clarity: 2.0, comms: 0,  sheen: 42, room: 28, test: 'I am here. All local processes are balanced and ready for inquiry.' },
    edith:      { group: 'Agent Profiles', label: 'E.D.I.T.H.-style (HUD tactical)', accent: 'us', voice: 'af_alloy',   speed: 1.08, pitch: 0.0,  warmth: -1.5, clarity: 4.0, comms: 36, sheen: 20, room: 6,  test: 'Tactical overlay initialized. Local network secure. What is the objective?' },
    friday:     { group: 'Agent Profiles', label: 'F.R.I.D.A.Y.-style (UK ops)',     accent: 'uk', voice: 'bf_alice',   speed: 1.10, pitch: 0.3,  warmth: 1.0,  clarity: 3.0, comms: 14, sheen: 12, room: 10, test: 'Reading loud and clear, boss. Systems are green—ready to run.' },
    karen:      { group: 'Agent Profiles', label: 'K.A.R.E.N.-style (suit guide)',   accent: 'us', voice: 'af_bella',   speed: 1.05, pitch: 0.5,  warmth: 2.0,  clarity: 2.0, comms: 0,  sheen: 8,  room: 14, test: 'Hi! All local modules are running smoothly. Ready when you are.' },
    tars:       { group: 'Agent Profiles', label: 'T.A.R.S.-style (deadpan baritone)',accent: 'us', voice: 'am_onyx',    speed: 0.99, pitch: -1.8, warmth: 4.5,  clarity: 1.5, comms: 28, sheen: 26, room: 12, test: 'Systems nominal. Honesty setting at ninety percent. Go ahead.' },
    holo_nav:   { group: 'Agent Profiles', label: 'Holo-Nav / Cortana-style (US)',   accent: 'us', voice: 'af_sky',     speed: 1.03, pitch: 0.2,  warmth: 0.5,  clarity: 2.5, comms: 10, sheen: 34, room: 24, test: 'Telemetry looks clean. I am right here if you want to run a sweep.' },
    lab_ai:     { group: 'Agent Profiles', label: 'Lab AI / GLaDOS-style (cool)',    accent: 'us', voice: 'af_kore',    speed: 0.96, pitch: 0.4,  warmth: -2.5, clarity: 4.5, comms: 40, sheen: 72, room: 22, test: 'Oh, good. The local engine loaded successfully. Let us begin testing.' },
    mainframe:  { group: 'Agent Profiles', label: 'Mainframe / HAL-style (calm)',    accent: 'us', voice: 'am_michael', speed: 0.92, pitch: -0.9, warmth: 2.5,  clarity: 1.0, comms: 20, sheen: 14, room: 18, test: 'Everything is operating within normal parameters. How may I assist you?' },
    oracle:     { group: 'Agent Profiles', label: 'Oracle / Samantha-style (warm)',  accent: 'us', voice: 'af_heart',   speed: 1.01, pitch: 0.0,  warmth: 2.5,  clarity: 1.5, comms: 0,  sheen: 6,  room: 14, test: 'Hey, I am all set locally. What is on your mind right now?' },
    command:    { group: 'Agent Profiles', label: 'Command Bridge (US deep)',        accent: 'us', voice: 'am_fenrir',  speed: 1.00, pitch: -1.2, warmth: 5.0,  clarity: 2.5, comms: 18, sheen: 10, room: 16, test: 'Bridge online. All channels locked to local memory. Standing by.' },
    // Clean / Baseline Voices
    echo_us:    { group: 'Clean Voices',   label: 'Echo Core (US balanced)',         accent: 'us', voice: 'am_echo',    speed: 1.02, pitch: -0.5, warmth: 2.0,  clarity: 2.0, comms: 0,  sheen: 22, room: 16, test: 'Echo Core online. Local WebGPU and voice studio are synchronized.' },
    studio_uk:  { group: 'Clean Voices',   label: 'Clean Studio (UK Daniel)',        accent: 'uk', voice: 'bm_daniel',  speed: 1.00, pitch: 0.0,  warmth: 0.0,  clarity: 0.0, comms: 0,  sheen: 0,  room: 0,  test: 'All local systems are nominal. Studio output is flat and unprocessed.' },
    warm_emma:  { group: 'Clean Voices',   label: 'Clean Warm (UK Emma)',            accent: 'uk', voice: 'bf_emma',    speed: 1.00, pitch: 0.0,  warmth: 1.5,  clarity: 1.0, comms: 0,  sheen: 0,  room: 8,  test: 'Everything is ready here. Take your time and let me know what you need.' },
    nova_us:    { group: 'Clean Voices',   label: 'Modern Clean (US Nova)',          accent: 'us', voice: 'af_nova',    speed: 1.04, pitch: 0.0,  warmth: 0.5,  clarity: 2.0, comms: 0,  sheen: 6,  room: 6,  test: 'Quick check—audio is crisp and running locally with zero servers.' },
  };
  const PRESET_KEYS = Object.keys(PRESETS);

  const defaults = {
    accent: 'uk',
    lastEnAccent: 'uk',
    lastUkVoice: 'bm_george',
    lastUsVoice: 'af_alloy',
    engine: 'neural',
    preset: 'synthezoid',
    neuralVoice: 'bm_george',
    speed: 0.98,
    pitch: -1.4,
    warmth: 3.5,
    clarity: 2.0,
    comms: 0,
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
      const v4 = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (v4) return { ...defaults, ...v4, voiceURIs: { ...defaults.voiceURIs, ...(v4.voiceURIs || {}) } };
      const v3 = JSON.parse(localStorage.getItem('echo-voice-settings-v3') || 'null');
      if (v3) {
        return {
          ...defaults, ...v3,
          comms: 0,
          voiceURIs: { ...defaults.voiceURIs, ...(v3.voiceURIs || {}) },
        };
      }
      const v2 = JSON.parse(localStorage.getItem('echo-voice-settings-v2') || 'null');
      if (v2) {
        return {
          ...defaults, ...v2,
          comms: 0,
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
      z-index: 9999; width: 342px; max-height: calc(100vh - 68px); overflow-y: auto;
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
      border-radius: 6px; padding: 3px 6px; max-width: 186px; width: 168px; font-size: 12px;
    }
    #echo-voice-panel input[type="range"] { padding: 0; accent-color: #2dd4bf; }
    #echo-voice-panel .btn-row { display: grid; grid-template-columns: 1fr auto; gap: 6px; }
    #echo-voice-panel .preset-row { display: grid; grid-template-columns: auto 1fr auto; gap: 5px; align-items: center; }
    #echo-voice-panel .preset-row select { width: 100%; max-width: none; }
    #echo-voice-panel .ev-btn {
      border: 1px solid rgba(240, 185, 64, 0.45); background: rgba(240, 185, 64, 0.14);
      color: #f6cd6d; border-radius: 7px; padding: 6px 10px;
      font-size: 12px; font-weight: 600; cursor: pointer;
    }
    #echo-voice-panel .ev-btn.sm { padding: 4px 8px; font-size: 11px; border-radius: 6px; }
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
    <button id="ev-cfg" title="Agent Profiles & Voice Studio">Voice</button>
  `;
  document.body.appendChild(dock);

  const statusEl = document.createElement('div');
  statusEl.id = 'echo-voice-status';
  document.body.appendChild(statusEl);

  const panel = document.createElement('div');
  panel.id = 'echo-voice-panel';
  panel.innerHTML = `
    <div class="sec">Agent Profiles &amp; Neural Studio (Kokoro-82M)</div>
    <div class="btn-row">
      <button id="ev-load-neural" class="ev-btn">Load Neural Voices (~92 MB)</button>
      <button id="ev-test" class="ev-btn ghost">Test</button>
    </div>
    <div class="preset-row">
      <button id="ev-prev-preset" class="ev-btn ghost sm" title="Previous agent">◀</button>
      <select id="ev-preset" title="Agent Voice Preset"></select>
      <button id="ev-next-preset" class="ev-btn ghost sm" title="Next agent">▶</button>
    </div>
    <label><span>UK/US Engine</span>
      <select id="ev-engine">
        <option value="neural">Neural (Kokoro-82M)</option>
        <option value="system">System (instant)</option>
      </select>
    </label>
    <label><span>Base Voice</span><select id="ev-neural-voice"></select></label>
    <label><span>Speed <b id="ev-rate-val"></b></span><input id="ev-rate" type="range" min="0.75" max="1.5" step="0.02"></label>
    <label><span>Pitch <b id="ev-pitch-val"></b></span><input id="ev-pitch" type="range" min="-3.5" max="3.5" step="0.1"></label>
    <label><span>Warmth <b id="ev-warm-val"></b></span><input id="ev-warm" type="range" min="-4" max="8" step="0.5"></label>
    <label><span>Clarity <b id="ev-clar-val"></b></span><input id="ev-clar" type="range" min="-4" max="6" step="0.5"></label>
    <label><span>Comms / HUD <b id="ev-comms-val"></b></span><input id="ev-comms" type="range" min="0" max="100" step="2"></label>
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
      Original inspired agent presets powered locally by Kokoro-82M + Web Audio DSP (<b>Comms / HUD</b> shapes headset/visor filter). <b>IN/ML</b> use system/browser voices. <b>Alt+M</b> mic · <b>Esc</b> stop.
    </div>
  `;
  document.body.appendChild(panel);

  const $ = (s) => panel.querySelector(s) || dock.querySelector(s);
  const btnMic = $('#ev-mic'), btnLoop = $('#ev-loop'), btnTts = $('#ev-tts');
  const btnStop = $('#ev-stop'), btnCfg = $('#ev-cfg');
  const accBtns = [...dock.querySelectorAll('[data-acc]')];
  const btnLoad = $('#ev-load-neural'), btnTest = $('#ev-test');
  const btnPrev = $('#ev-prev-preset'), btnNext = $('#ev-next-preset');
  const selEngine = $('#ev-engine'), selPreset = $('#ev-preset'), selNeural = $('#ev-neural-voice');
  const rngRate = $('#ev-rate'), rngPitch = $('#ev-pitch'), rngWarm = $('#ev-warm');
  const rngClar = $('#ev-clar'), rngComms = $('#ev-comms'), rngSheen = $('#ev-sheen'), rngRoom = $('#ev-room');
  const vRate = $('#ev-rate-val'), vPitch = $('#ev-pitch-val'), vWarm = $('#ev-warm-val');
  const vClar = $('#ev-clar-val'), vComms = $('#ev-comms-val'), vSheen = $('#ev-sheen-val'), vRoom = $('#ev-room-val');
  const lblVoice = $('#ev-voice-label'), selVoice = $('#ev-voice');
  const chkAutoScript = $('#ev-autoscript'), chkOnline = $('#ev-online'), chkSyncMic = $('#ev-syncmic');
  const chkLocal = $('#ev-local'), chkAutoSend = $('#ev-autosend'), selLang = $('#ev-lang');

  // Populate grouped agent presets
  const presetGroups = {};
  Object.entries(PRESETS).forEach(([id, p]) => {
    const gName = p.group || 'Presets';
    if (!presetGroups[gName]) {
      const og = document.createElement('optgroup');
      og.label = gName;
      selPreset.appendChild(og);
      presetGroups[gName] = og;
    }
    const o = document.createElement('option');
    o.value = id; o.textContent = p.label;
    presetGroups[gName].appendChild(o);
  });
  const customOpt = document.createElement('option');
  customOpt.value = 'custom'; customOpt.textContent = 'Custom';
  selPreset.appendChild(customOpt);

  // Populate grouped Kokoro voices (all 28 UK/US voices)
  const voiceGroups = {};
  NEURAL_VOICES.forEach((v) => {
    if (!voiceGroups[v.group]) {
      const og = document.createElement('optgroup');
      og.label = v.group;
      selNeural.appendChild(og);
      voiceGroups[v.group] = og;
    }
    const o = document.createElement('option');
    o.value = v.id; o.textContent = v.label;
    voiceGroups[v.group].appendChild(o);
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

  function renderUI(refreshVoices = false) {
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
    rngComms.value = cfg.comms;  vComms.textContent = `${cfg.comms}%`;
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
    if (refreshVoices) populateSystemVoices();
  }

  if (TTS) TTS.onvoiceschanged = populateSystemVoices;

  // ---------- Web Audio FX Rack (Warmth + Clarity + Comms/HUD + Synth Sheen + Room) ----------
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
      const hp = audioCtx.createBiquadFilter(); hp.type = 'highpass'; hp.Q.value = 0.7; hp.frequency.value = 72;
      const lp = audioCtx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.8; lp.frequency.value = 18000;
      const lowShelf = audioCtx.createBiquadFilter(); lowShelf.type = 'lowshelf'; lowShelf.frequency.value = 165;
      const midPeak = audioCtx.createBiquadFilter(); midPeak.type = 'peaking'; midPeak.frequency.value = 2900; midPeak.Q.value = 1.15;
      const commsPeak = audioCtx.createBiquadFilter(); commsPeak.type = 'peaking'; commsPeak.frequency.value = 1750; commsPeak.Q.value = 1.1;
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
      midPeak.connect(commsPeak); commsPeak.connect(lp);
      lp.connect(dryGain); dryGain.connect(comp);
      lp.connect(sheenGain); sheenGain.connect(sheenBP);
      sheenBP.connect(delayL); sheenBP.connect(delayR);
      delayL.connect(merger, 0, 0); delayR.connect(merger, 0, 1);
      merger.connect(comp);
      lp.connect(roomGain); roomGain.connect(convolver);
      convolver.connect(roomLP); roomLP.connect(comp);
      comp.connect(audioCtx.destination);
      fx = { input, hp, lp, lowShelf, midPeak, commsPeak, sheenGain, roomGain };
      setFxParams();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function setFxParams() {
    if (!fx || !audioCtx) return;
    const t = audioCtx.currentTime;
    const c = Math.max(0, Math.min(1, Number(cfg.comms || 0) / 100));
    fx.hp.frequency.setTargetAtTime(72 + c * 328, t, 0.03);
    fx.lp.frequency.setTargetAtTime(18000 - c * 14400, t, 0.03);
    fx.commsPeak.gain.setTargetAtTime(c * 4.5, t, 0.03);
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
            const label = p.file ? p.file.split('/').pop() : 'model';
            btnLoad.textContent = `Loading ${Math.round(p.progress)}%`;
            showStatus(`Downloading neural voice: ${Math.round(p.progress)}% (${label})`, false, 0);
          } else if (p?.status === 'initiate') {
            showStatus(`Fetching ${(p.file || 'voice assets').split('/').pop()}…`, false, 0);
          }
        },
      });
      cfg.engine = 'neural';
      saveCfg();
      showStatus('Neural voices ready offline (15 agent & clean presets unlocked).', false, 3200);
      return kokoro;
    } catch (err) {
      console.error('Kokoro load error:', err);
      showStatus(`Neural load failed: ${err?.message || err}. Using system voice.`, true, 6000);
      return null;
    } finally {
      kokoroLoading = false;
      renderUI();
    }
  }

  // ---------- DOM hooks (zero changes to app.js needed) ----------
  function getChatInput() {
    const ta = document.querySelector('textarea:not([disabled])');
    if (ta) return ta;
    return [...document.querySelectorAll('input[type="text"], input:not([type])')]
      .find((el) => /message|echo|ask|prompt/i.test(el.placeholder || '')) || null;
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
    if (form) return form.querySelector('button[type="submit"]') || [...form.querySelectorAll('button')].pop() || null;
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
    if (!nodes.length) nodes = [...box.children].filter((el) => (el.textContent || '').trim().length > 0);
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
      }, 1200);
    });
    observer.observe(box, { childList: true, subtree: true, characterData: true });
  }

  document.addEventListener('submit', () => armReplyWatcher(getChatInput()?.value || ''), true);
  document.addEventListener('click', (e) => {
    const sendBtn = getSendButton(getChatInput());
    if (sendBtn && (e.target === sendBtn || sendBtn.contains(e.target))) {
      armReplyWatcher(getChatInput()?.value || '');
    }
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.target === getChatInput() && e.key === 'Enter' && !e.shiftKey) {
      armReplyWatcher(getChatInput()?.value || '');
    }
  }, true);

  // ---------- Script Routing & Chunking ----------
  function cleanForSpeech(raw) {
    return raw
      .replace(/```[\s\S]*?```/g, ' Code block skipped. ')
      .replace(/https?:\/\/\S+/g, ' link ')
      .replace(/[*_`#>~]+/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function segmentByScript(text) {
    const defaultAcc = cfg.accent;
    if (!cfg.autoScript) return [{ acc: defaultAcc, text }];
    const enAcc = cfg.accent === 'ml' ? (cfg.lastEnAccent || 'uk') : cfg.accent;
    const tokens = text.split(/(\s+)/);
    const segments = [];
    let curAcc = null;
    let curText = '';
    for (const tok of tokens) {
      if (!tok) continue;
      if (/^\s+$/.test(tok)) { if (curText) curText += tok; continue; }
      let tokAcc = curAcc;
      if (/[\u0D00-\u0D7F]/.test(tok)) tokAcc = 'ml';
      else if (/[A-Za-z]/.test(tok)) tokAcc = enAcc;
      else if (!tokAcc) tokAcc = defaultAcc;

      if (curAcc && tokAcc !== curAcc) {
        if (curText.trim()) segments.push({ acc: curAcc, text: curText.trim() });
        curText = tok; curAcc = tokAcc;
      } else {
        curAcc = tokAcc; curText += tok;
      }
    }
    if (curText.trim()) segments.push({ acc: curAcc || defaultAcc, text: curText.trim() });
    return segments.filter((s) => /[\p{L}\p{N}]/u.test(s.text));
  }

  function chunkText(text, maxLen = 185) {
    const parts = text.match(/[^.!?]+[.!?]*\s*/g) || [text];
    const out = [];
    let cur = '';
    for (const raw of parts) {
      if (raw.length > maxLen) {
        if (cur.trim()) { out.push(cur.trim()); cur = ''; }
        for (const w of raw.split(/\s+/)) {
          if ((cur + ' ' + w).trim().length > maxLen && cur) { out.push(cur.trim()); cur = w; }
          else cur = (cur ? cur + ' ' : '') + w;
        }
        continue;
      }
      if ((cur + raw).length > maxLen && cur) { out.push(cur.trim()); cur = raw; }
      else cur += raw;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  function voiceForAccent(acc) {
    if (acc === 'uk') return cfg.neuralVoice?.startsWith('b') ? cfg.neuralVoice : (cfg.lastUkVoice || 'bm_george');
    if (acc === 'us') return cfg.neuralVoice?.startsWith('a') ? cfg.neuralVoice : (cfg.lastUsVoice || 'af_alloy');
    return cfg.neuralVoice;
  }

  function pickSystemVoice(acc) {
    if (!TTS) return { voice: null, reason: 'unsupported' };
    const all = TTS.getVoices();
    const savedURI = cfg.voiceURIs[acc] || '';
    if (savedURI) {
      const exact = all.find((v) => v.voiceURI === savedURI);
      if (exact) {
        if (cfg.allowOnlineVoices || exact.localService) return { voice: exact, reason: '' };
        return { voice: null, reason: 'online-blocked' };
      }
    }
    const allMatching = all.filter((v) => matchesAccent(v, acc));
    const pool = cfg.allowOnlineVoices ? allMatching : allMatching.filter((v) => v.localService);
    const rank = (v) => {
      let s = v.localService ? 10 : 0;
      const n = (v.name || '').toLowerCase();
      if (/natural|neural/.test(n)) s += 4;
      if (acc === 'uk' && /george|daniel|oliver|ryan|thomas/.test(n)) s += 2;
      if (acc === 'us' && /andrew|guy|brian|christopher|aria/.test(n)) s += 2;
      if (acc === 'in' && /neerja|prabhat|rishi|veena|heera|ravi/.test(n)) s += 2;
      if (acc === 'ml' && /midhun|sobhana/.test(n)) s += 2;
      return s;
    };
    if (pool.length) {
      pool.sort((a, b) => rank(b) - rank(a));
      return { voice: pool[0], reason: '' };
    }
    if (acc === 'ml' || acc === 'in') {
      return { voice: null, reason: allMatching.length ? 'online-blocked' : 'missing' };
    }
    const fallbackPool = cfg.allowOnlineVoices ? all : all.filter((v) => v.localService);
    const enFallback = fallbackPool.find((v) => /^en/i.test(v.lang)) || null;
    return { voice: enFallback, reason: enFallback ? '' : 'missing' };
  }

  // ---------- Unified Sequential Playback (Neural + System) ----------
  function stopSpeaking() {
    playToken++;
    activeSources.forEach((s) => { try { s.stop(); s.disconnect(); } catch {} });
    activeSources = [];
    if (TTS) TTS.cancel();
    isSpeaking = false;
    renderUI();
  }

  function playNeuralAudio(ctx, res, token) {
    return new Promise((resolve) => {
      if (token !== playToken) return resolve();
      const samples = res.audio instanceof Float32Array ? res.audio : new Float32Array(res.audio);
      const buf = ctx.createBuffer(1, samples.length, res.sampling_rate || 24000);
      buf.copyToChannel(samples, 0);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = Math.pow(2, Number(cfg.pitch) / 12);
      src.connect(fx.input);
      activeSources.push(src);
      statusEl.classList.remove('visible');
      src.onended = () => {
        activeSources = activeSources.filter((x) => x !== src);
        resolve();
      };
      try { src.start(); } catch { resolve(); }
    });
  }

  async function playSystemChunk(text, voice, fallbackLang, token) {
    if (!TTS || token !== playToken) return;
    await new Promise((r) => setTimeout(r, 35));
    if (token !== playToken) return;
    await new Promise((resolve) => {
      const u = new SpeechSynthesisUtterance(text);
      u.rate = Math.min(2.0, Math.max(0.5, Number(cfg.speed)));
      u.pitch = Math.min(1.5, Math.max(0.5, 1 + Number(cfg.pitch) * 0.05));
      u.lang = voice?.lang || fallbackLang;
      if (voice) u.voice = voice;
      u.onend = resolve;
      u.onerror = resolve;
      TTS.speak(u);
    });
  }

  async function speak(text) {
    stopListening(false);
    stopSpeaking();
    const token = ++playToken;
    const cleaned = cleanForSpeech(text);
    if (!cleaned) return;
    const segments = segmentByScript(cleaned);
    if (!segments.length) return;

    isSpeaking = true;
    renderUI();

    const queue = [];
    for (const seg of segments) {
      const useNeural = (seg.acc === 'uk' || seg.acc === 'us') && cfg.engine === 'neural' && !!kokoro;
      chunkText(seg.text, useNeural ? 200 : 185).forEach((ch) => queue.push({ acc: seg.acc, text: ch, useNeural }));
    }

    const startNeuralGen = (idx) => {
      const item = queue[idx];
      if (!item || !item.useNeural) return null;
      const pitchMult = Math.pow(2, Number(cfg.pitch) / 12);
      const genSpeed = Math.min(2.0, Math.max(0.5, Number(cfg.speed) / pitchMult));
      const p = kokoro.generate(item.text, { voice: voiceForAccent(item.acc), speed: genSpeed });
      p.catch(() => {});
      return p;
    };

    let prefetched = null;
    let prefetchedIdx = -1;
    let warnedNeedNeural = false, warnedIn = false, warnedMl = false;

    try {
      for (let i = 0; i < queue.length; i++) {
        if (token !== playToken) return;
        const item = queue[i];
        if (item.useNeural) {
          const ctx = ensureAudioCtx();
          if (!ctx) continue;
          const curPromise = prefetchedIdx === i && prefetched ? prefetched : startNeuralGen(i);
          if (prefetchedIdx !== i) showStatus('Synthesizing voice…', false, 0);
          const res = await curPromise;
          if (token !== playToken) return;
          if (i + 1 < queue.length && queue[i + 1].useNeural) {
            prefetched = startNeuralGen(i + 1);
            prefetchedIdx = i + 1;
          } else {
            prefetched = null; prefetchedIdx = -1;
          }
          await playNeuralAudio(ctx, res, token);
        } else {
          if ((item.acc === 'uk' || item.acc === 'us') && cfg.engine === 'neural' && !kokoro && !kokoroLoading && !warnedNeedNeural) {
            warnedNeedNeural = true;
            showStatus('System voice active — Voice → Load Neural (~92 MB) for agent profiles.', false, 3400);
          }
          const { voice, reason } = pickSystemVoice(item.acc);
          if (!voice && (item.acc === 'ml' || item.acc === 'in')) {
            if (item.acc === 'ml' && !warnedMl) {
              warnedMl = true;
              showStatus(
                reason === 'online-blocked'
                  ? 'Malayalam voice is online-only. Voice → check "Allow online browser voices" to enable.'
                  : 'No ml-IN voice found in this browser (try Edge or install OS Malayalam speech pack).',
                true, 5800
              );
            } else if (item.acc === 'in' && !warnedIn) {
              warnedIn = true;
              showStatus(
                reason === 'online-blocked'
                  ? 'Indian English voice is online-only. Voice → check "Allow online browser voices" to enable.'
                  : 'No en-IN voice found in this browser (try Edge or install OS India English pack).',
                true, 5800
              );
            }
            continue;
          }
          await playSystemChunk(item.text, voice, ACCENTS[item.acc].lang, token);
        }
      }
    } catch (err) {
      if (token === playToken) {
        console.error('Voice playback error:', err);
        showStatus(`Voice error: ${err?.message || err}`, true, 4000);
      }
    } finally {
      if (token === playToken) {
        isSpeaking = false;
        renderUI();
        if (cfg.loopMode) setTimeout(() => startListening(), 280);
      }
    }
  }

  // ---------- STT (on-device processLocally = true) ----------
  async function ensureLocalPack(lang) {
    if (!cfg.localOnly) return true;
    if (typeof SR.available !== 'function') {
      showStatus('Browser lacks on-device STT API. Uncheck Local Mic Only in Voice.', true, 5000);
      return false;
    }
    const status = await SR.available({ langs: [lang], processLocally: true });
    if (status === 'available') return true;
    if (status === 'downloadable') {
      showStatus(`Downloading on-device mic pack (${lang})…`, false, 0);
      const ok = await SR.install({ langs: [lang], processLocally: true });
      if (ok) { showStatus(`Mic pack ${lang} ready offline.`, false, 2200); return true; }
      showStatus(`Could not install ${lang} pack. Try en-US or uncheck Local Mic Only.`, true, 5000);
      return false;
    }
    if (status === 'downloading') {
      showStatus(`Mic pack ${lang} downloading — retry shortly.`, false, 3500);
      return false;
    }
    showStatus(`No offline mic pack for ${lang}. Pick en-US in Voice or uncheck Local Mic Only.`, true, 5800);
    return false;
  }

  function submitCurrentInput() {
    const inp = getChatInput();
    const text = (inp?.value || '').trim();
    if (!text) return;
    armReplyWatcher(text);
    const sendBtn = getSendButton(inp);
    if (sendBtn && !sendBtn.disabled) sendBtn.click();
    else if (inp?.closest('form')) inp.closest('form').requestSubmit();
  }

  async function startListening() {
    if (!SR) return showStatus('Speech recognition not supported in this browser.', true, 4500);
    if (isListening) return;
    ensureAudioCtx();
    stopSpeaking();

    let ok = false;
    try { ok = await ensureLocalPack(cfg.micLang); } catch { ok = false; }
    if (!ok) {
      if (cfg.loopMode) { cfg.loopMode = false; saveCfg(); }
      renderUI();
      return;
    }

    const inp = getChatInput();
    baseInputText = inp?.value ? inp.value.trimEnd() + ' ' : '';
    finalBuffer = '';

    recognition = new SR();
    recognition.lang = cfg.micLang;
    recognition.continuous = true;
    recognition.interimResults = true;
    if (cfg.localOnly) recognition.processLocally = true;

    recognition.onstart = () => {
      isListening = true; renderUI();
      showStatus(cfg.localOnly ? `Listening offline (${cfg.micLang})…` : `Listening (${cfg.micLang})…`, false, 0);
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
      if (inp) setInputValue(inp, (baseInputText + finalBuffer + interim).trimStart());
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
      isListening = false; renderUI();
      if (!statusEl.classList.contains('err')) statusEl.classList.remove('visible');
    };
    try { recognition.start(); }
    catch {
      isListening = false; renderUI();
      showStatus('Could not start mic. Check browser mic permission.', true, 4000);
    }
  }

  function stopListening(cancelLoop = false) {
    clearTimeout(silenceTimer);
    if (cancelLoop && cfg.loopMode) { cfg.loopMode = false; saveCfg(); }
    if (recognition) { try { recognition.stop(); } catch {} recognition = null; }
    isListening = false; renderUI();
  }

  // ---------- Controls ----------
  function applyPreset(id) {
    const p = PRESETS[id];
    if (!p) return;
    cfg.preset = id;
    cfg.accent = p.accent;
    cfg.lastEnAccent = p.accent;
    cfg.neuralVoice = p.voice;
    if (p.voice.startsWith('b')) cfg.lastUkVoice = p.voice;
    if (p.voice.startsWith('a')) cfg.lastUsVoice = p.voice;
    cfg.speed = p.speed;
    cfg.pitch = p.pitch;
    cfg.warmth = p.warmth;
    cfg.clarity = p.clarity;
    cfg.comms = p.comms ?? 0;
    cfg.sheen = p.sheen;
    cfg.room = p.room;
    if (cfg.syncMic) cfg.micLang = ACCENTS[p.accent].lang;
    saveCfg(); setFxParams(); renderUI(true);
    showStatus(`Profile: ${p.label}`, false, 2000);
  }

  function stepPreset(delta) {
    const cur = PRESET_KEYS.indexOf(cfg.preset);
    const nextIdx = cur === -1
      ? (delta > 0 ? 0 : PRESET_KEYS.length - 1)
      : (cur + delta + PRESET_KEYS.length) % PRESET_KEYS.length;
    applyPreset(PRESET_KEYS[nextIdx]);
  }

  function selectAccent(acc) {
    if (!ACCENTS[acc]) return;
    cfg.accent = acc;
    if (acc !== 'ml') cfg.lastEnAccent = acc;
    if (acc === 'uk' && !cfg.neuralVoice.startsWith('b')) cfg.neuralVoice = cfg.lastUkVoice || 'bm_george';
    if (acc === 'us' && !cfg.neuralVoice.startsWith('a')) cfg.neuralVoice = cfg.lastUsVoice || 'af_alloy';
    if (cfg.syncMic) cfg.micLang = ACCENTS[acc].lang;
    saveCfg(); renderUI(true);

    const modeHint = acc === 'uk' || acc === 'us'
      ? (kokoro && cfg.engine === 'neural' ? 'Kokoro neural' : 'system voice')
      : (cfg.allowOnlineVoices ? 'local/online browser voice' : 'local browser voice');
    showStatus(`Accent: ${ACCENTS[acc].full} — ${modeHint}`, false, 2200);
  }

  accBtns.forEach((b) => b.addEventListener('click', () => { ensureAudioCtx(); selectAccent(b.dataset.acc); }));
  btnMic.addEventListener('click', () => { ensureAudioCtx(); isListening ? stopListening(false) : startListening(); });
  btnLoop.addEventListener('click', () => {
    ensureAudioCtx();
    cfg.loopMode = !cfg.loopMode;
    if (cfg.loopMode) cfg.autoSpeak = true;
    saveCfg(); renderUI();
    cfg.loopMode ? startListening() : stopListening(true);
  });
  btnTts.addEventListener('click', () => {
    ensureAudioCtx();
    cfg.autoSpeak = !cfg.autoSpeak;
    saveCfg(); renderUI();
    showStatus(cfg.autoSpeak ? 'Auto-speak ON' : 'Auto-speak OFF', false, 1500);
  });
  btnStop.addEventListener('click', () => {
    ensureAudioCtx();
    if (isSpeaking) stopSpeaking();
    else {
      const reply = getLatestAssistantText();
      reply ? speak(reply) : showStatus('No reply found to read yet.', false, 1800);
    }
  });
  btnCfg.addEventListener('click', (e) => {
    e.stopPropagation(); ensureAudioCtx();
    panel.classList.toggle('open');
  });
  document.addEventListener('click', (e) => {
    if (!panel.contains(e.target) && e.target !== btnCfg) panel.classList.remove('open');
  });

  btnLoad.addEventListener('click', async () => { ensureAudioCtx(); await loadKokoro(); });
  btnTest.addEventListener('click', () => {
    ensureAudioCtx();
    const p = PRESETS[cfg.preset];
    const phrase = (cfg.accent === 'uk' || cfg.accent === 'us') && p?.test
      ? p.test
      : TEST_PHRASES[cfg.accent];
    speak(phrase);
  });

  btnPrev.addEventListener('click', () => { ensureAudioCtx(); stepPreset(-1); });
  btnNext.addEventListener('click', () => { ensureAudioCtx(); stepPreset(1); });

  selEngine.addEventListener('change', () => { cfg.engine = selEngine.value; saveCfg(); renderUI(); });
  selPreset.addEventListener('change', () => applyPreset(selPreset.value));

  const markCustom = () => { cfg.preset = 'custom'; saveCfg(); setFxParams(); renderUI(); };
  selNeural.addEventListener('change', () => {
    cfg.neuralVoice = selNeural.value;
    if (cfg.neuralVoice.startsWith('b')) cfg.lastUkVoice = cfg.neuralVoice;
    if (cfg.neuralVoice.startsWith('a')) cfg.lastUsVoice = cfg.neuralVoice;
    markCustom();
  });
  rngRate.addEventListener('input',  () => { cfg.speed   = parseFloat(rngRate.value);   markCustom(); });
  rngPitch.addEventListener('input', () => { cfg.pitch   = parseFloat(rngPitch.value);  markCustom(); });
  rngWarm.addEventListener('input',  () => { cfg.warmth  = parseFloat(rngWarm.value);   markCustom(); });
  rngClar.addEventListener('input',  () => { cfg.clarity = parseFloat(rngClar.value);   markCustom(); });
  rngComms.addEventListener('input', () => { cfg.comms   = parseInt(rngComms.value, 10); markCustom(); });
  rngSheen.addEventListener('input', () => { cfg.sheen   = parseInt(rngSheen.value, 10); markCustom(); });
  rngRoom.addEventListener('input',  () => { cfg.room    = parseInt(rngRoom.value, 10);  markCustom(); });

  selVoice.addEventListener('change',      () => { cfg.voiceURIs[cfg.accent] = selVoice.value; saveCfg(); });
  chkAutoScript.addEventListener('change', () => { cfg.autoScript = chkAutoScript.checked; saveCfg(); });
  chkOnline.addEventListener('change',     () => { cfg.allowOnlineVoices = chkOnline.checked; saveCfg(); populateSystemVoices(); });
  chkSyncMic.addEventListener('change',    () => { cfg.syncMic = chkSyncMic.checked; if (cfg.syncMic) cfg.micLang = ACCENTS[cfg.accent].lang; saveCfg(); renderUI(); });
  chkLocal.addEventListener('change',      () => { cfg.localOnly = chkLocal.checked; saveCfg(); });
  chkAutoSend.addEventListener('change',   () => { cfg.autoSend = chkAutoSend.checked; saveCfg(); });
  selLang.addEventListener('change',       () => { cfg.micLang = selLang.value; saveCfg(); });

  document.addEventListener('keydown', (e) => {
    if (e.altKey && e.key.toLowerCase() === 'm') {
      e.preventDefault(); ensureAudioCtx();
      isListening ? stopListening(false) : startListening();
    } else if (e.key === 'Escape' && (isListening || isSpeaking || cfg.loopMode)) {
      stopListening(true); stopSpeaking();
      showStatus('Voice stopped.', false, 1200);
    }
  });

  renderUI(true);
})();
