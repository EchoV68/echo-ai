/* Echo Voice Studio v5 — Clean Studio Audio + Fixed STT/Loop + Exact Reply Scrubber */
(() => {
  if (window.__ECHO_VOICE_LOADED__) return;
  window.__ECHO_VOICE_LOADED__ = true;

  const STORAGE_KEY = 'echo-voice-settings-v5';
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
    uk: 'All local systems are online and clear. How would you like to proceed?',
    us: 'All local systems are online and clear. Ready whenever you are.',
    in: 'All local systems are ready. Tell me what you want to work on next.',
    ml: 'നമസ്കാരം. സിസ്റ്റം തയ്യാറാണ്. എന്ത് സഹായമാണ് വേണ്ടത്?',
  };

  // All 28 Kokoro-82M English voices
  const NEURAL_VOICES = [
    { id: 'bm_george',   group: 'British Male',    label: 'George — UK Male (articulate)' },
    { id: 'bm_fable',    group: 'British Male',    label: 'Fable — UK Male (crisp)' },
    { id: 'bm_daniel',   group: 'British Male',    label: 'Daniel — UK Male (calm)' },
    { id: 'bm_lewis',    group: 'British Male',    label: 'Lewis — UK Male (warm)' },
    { id: 'bf_emma',     group: 'British Female',  label: 'Emma — UK Female (unhurried)' },
    { id: 'bf_alice',    group: 'British Female',  label: 'Alice — UK Female (bright)' },
    { id: 'bf_isabella', group: 'British Female',  label: 'Isabella — UK Female (poised)' },
    { id: 'bf_lily',     group: 'British Female',  label: 'Lily — UK Female (clear)' },
    { id: 'am_onyx',     group: 'American Male',   label: 'Onyx — US Male (deep baritone)' },
    { id: 'am_echo',     group: 'American Male',   label: 'Echo — US Male (balanced)' },
    { id: 'am_michael',  group: 'American Male',   label: 'Michael — US Male (steady)' },
    { id: 'am_fenrir',   group: 'American Male',   label: 'Fenrir — US Male (command)' },
    { id: 'am_adam',     group: 'American Male',   label: 'Adam — US Male (direct)' },
    { id: 'am_liam',     group: 'American Male',   label: 'Liam — US Male (crisp)' },
    { id: 'am_eric',     group: 'American Male',   label: 'Eric — US Male (even)' },
    { id: 'am_puck',     group: 'American Male',   label: 'Puck — US Male (quick)' },
    { id: 'am_santa',    group: 'American Male',   label: 'Santa — US Male (booming)' },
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

  // Clean studio defaults: zero formant-warping pitch shift, zero comb-filter buzz, zero noise hiss
  const PRESETS = {
    synthezoid: { group: 'Agent Profiles', label: 'Vision-style (clean UK)',        accent: 'uk', voice: 'bm_george',  speed: 0.96, pitch: 0.0, warmth: 1.5, clarity: 1.5, comms: 0, sheen: 0, room: 0, test: 'I am here. All local systems are balanced and clear.' },
    jarvis:     { group: 'Agent Profiles', label: 'J.A.R.V.I.S.-style (crisp UK)',  accent: 'uk', voice: 'bm_fable',   speed: 1.02, pitch: 0.0, warmth: 0.5, clarity: 2.0, comms: 0, sheen: 0, room: 0, test: 'At your service. All local systems are online and awaiting your instructions.' },
    edith:      { group: 'Agent Profiles', label: 'E.D.I.T.H.-style (tactical US)', accent: 'us', voice: 'af_alloy',   speed: 1.05, pitch: 0.0, warmth: 0.0, clarity: 2.0, comms: 0, sheen: 0, room: 0, test: 'Tactical interface ready. Local network secure. What is the objective?' },
    friday:     { group: 'Agent Profiles', label: 'F.R.I.D.A.Y.-style (ops UK)',    accent: 'uk', voice: 'bf_alice',   speed: 1.06, pitch: 0.0, warmth: 0.5, clarity: 1.5, comms: 0, sheen: 0, room: 0, test: 'Reading loud and clear. Systems are green and ready to run.' },
    karen:      { group: 'Agent Profiles', label: 'K.A.R.E.N.-style (warm US)',     accent: 'us', voice: 'af_bella',   speed: 1.02, pitch: 0.0, warmth: 1.5, clarity: 1.0, comms: 0, sheen: 0, room: 0, test: 'All local modules are running smoothly. Ready whenever you are.' },
    tars:       { group: 'Agent Profiles', label: 'T.A.R.S.-style (deep baritone)', accent: 'us', voice: 'am_onyx',    speed: 0.98, pitch: 0.0, warmth: 2.0, clarity: 1.0, comms: 0, sheen: 0, room: 0, test: 'Systems nominal. Honesty setting at ninety percent. Go ahead.' },
    holo_nav:   { group: 'Agent Profiles', label: 'Holo-Nav / Cortana-style (US)',  accent: 'us', voice: 'af_sky',     speed: 1.01, pitch: 0.0, warmth: 0.0, clarity: 1.5, comms: 0, sheen: 0, room: 0, test: 'Telemetry looks clean. Tell me what you want to check next.' },
    lab_ai:     { group: 'Agent Profiles', label: 'Lab AI / GLaDOS-style (cool)',   accent: 'us', voice: 'af_kore',    speed: 0.95, pitch: 0.0, warmth: -1.0, clarity: 2.5, comms: 0, sheen: 0, room: 0, test: 'Good. The local engine loaded cleanly. Let us begin testing.' },
    mainframe:  { group: 'Agent Profiles', label: 'Mainframe / HAL-style (calm)',   accent: 'us', voice: 'am_michael', speed: 0.92, pitch: 0.0, warmth: 1.5, clarity: 0.5, comms: 0, sheen: 0, room: 0, test: 'Everything is operating within normal parameters. How may I assist you?' },
    oracle:     { group: 'Agent Profiles', label: 'Oracle / Samantha-style (US)',   accent: 'us', voice: 'af_heart',   speed: 1.00, pitch: 0.0, warmth: 1.0, clarity: 1.0, comms: 0, sheen: 0, room: 0, test: 'Hey, I am all set locally. What is on your mind right now?' },
    command:    { group: 'Agent Profiles', label: 'Command Bridge (US deep)',       accent: 'us', voice: 'am_fenrir',  speed: 0.99, pitch: 0.0, warmth: 2.0, clarity: 1.5, comms: 0, sheen: 0, room: 0, test: 'Bridge online. All channels locked to local memory. Standing by.' },
    echo_us:    { group: 'Clean Voices',   label: 'Echo Core (US balanced)',        accent: 'us', voice: 'am_echo',    speed: 1.01, pitch: 0.0, warmth: 0.5, clarity: 1.0, comms: 0, sheen: 0, room: 0, test: 'Echo Core online. Audio is running flat and clear.' },
    studio_uk:  { group: 'Clean Voices',   label: 'Clean Studio (UK Daniel)',       accent: 'uk', voice: 'bm_daniel',  speed: 1.00, pitch: 0.0, warmth: 0.0, clarity: 0.0, comms: 0, sheen: 0, room: 0, test: 'All local systems are nominal. Studio output is completely flat.' },
    warm_emma:  { group: 'Clean Voices',   label: 'Clean Warm (UK Emma)',           accent: 'uk', voice: 'bf_emma',    speed: 1.00, pitch: 0.0, warmth: 1.0, clarity: 0.5, comms: 0, sheen: 0, room: 0, test: 'Everything is ready here. Take your time and let me know what you need.' },
    nova_us:    { group: 'Clean Voices',   label: 'Modern Clean (US Nova)',         accent: 'us', voice: 'af_nova',    speed: 1.03, pitch: 0.0, warmth: 0.0, clarity: 1.0, comms: 0, sheen: 0, room: 0, test: 'Quick check—audio is crisp and running locally with zero servers.' },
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
    speed: 0.96,
    pitch: 0.0,
    warmth: 1.5,
    clarity: 1.5,
    comms: 0,
    sheen: 0,
    room: 0,
    voiceURIs: { uk: '', us: '', in: '', ml: '' },
    autoScript: true,
    allowOnlineVoices: false,
    micLang: 'en-IN',     // Independent from reply voice accent by default
    syncMic: false,
    localOnly: true,
    autoSpeak: true,
    autoSend: false,      // Only auto-sends inside Loop unless explicitly toggled on
    silenceSec: 3.5,      // Longer pause so mid-sentence thinking never cuts off
    loopMode: false,
  };

  function loadCfg() {
    try {
      const v5 = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (v5) return { ...defaults, ...v5, loopMode: false, voiceURIs: { ...defaults.voiceURIs, ...(v5.voiceURIs || {}) } };
      const prev =
        JSON.parse(localStorage.getItem('echo-voice-settings-v4') || 'null') ||
        JSON.parse(localStorage.getItem('echo-voice-settings-v3') || 'null') ||
        null;
      if (prev) {
        return {
          ...defaults,
          accent: prev.accent && ACCENTS[prev.accent] ? prev.accent : defaults.accent,
          lastEnAccent: prev.lastEnAccent || defaults.lastEnAccent,
          lastUkVoice: prev.lastUkVoice || defaults.lastUkVoice,
          lastUsVoice: prev.lastUsVoice || defaults.lastUsVoice,
          neuralVoice: prev.neuralVoice || defaults.neuralVoice,
          autoScript: prev.autoScript ?? defaults.autoScript,
          allowOnlineVoices: prev.allowOnlineVoices ?? defaults.allowOnlineVoices,
          localOnly: prev.localOnly ?? defaults.localOnly,
          autoSpeak: prev.autoSpeak ?? defaults.autoSpeak,
          voiceURIs: { ...defaults.voiceURIs, ...(prev.voiceURIs || {}) },
          loopMode: false,
        };
      }
      return { ...defaults, voiceURIs: { ...defaults.voiceURIs } };
    } catch {
      return { ...defaults, voiceURIs: { ...defaults.voiceURIs } };
    }
  }

  let cfg = loadCfg();
  function saveCfg() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg)); } catch {}
  }

  // ---------- State Machine & Cancellation Tokens ----------
  // state: 'idle' | 'starting' | 'listening' | 'waiting_reply' | 'speaking'
  let state = 'idle';
  let listenToken = 0;
  let playToken = 0;
  let replyToken = 0;
  let isInternalSubmit = false;

  let recognition = null;
  let silenceTimer = null;
  let countdownTimer = null;
  let streamTimer = null;
  let replyWatchTimer = null;
  let restartTimer = null;
  let observer = null;

  let sessionStartTs = 0;
  let fastEndStreak = 0;
  let emptyRestartStreak = 0;
  let autoSendDeadline = 0;
  let baseInputText = '';
  let lastSubmittedText = '';
  let lastSpokenAutoText = '';
  let lastReadPreview = '';
  let finalMap = new Map();
  let lastResultLen = 0;
  let lastFinalPiece = '';
  let lastFinalTime = 0;
  let heardInTurn = false;

  let watchPrevCount = 0;
  let watchPrevText = '';
  let watchPrevCard = null;
  let pendingCandidate = '';

  let kokoro = null;
  let kokoroLoading = false;
  let audioCtx = null;
  let fx = null;
  let activeSources = [];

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
      z-index: 9997; max-width: min(600px, 92vw);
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
      z-index: 9999; width: 356px; max-height: calc(100vh - 68px); overflow-y: auto;
      padding: 12px 13px; border-radius: 12px; background: #0e131b;
      border: 1px solid rgba(240, 185, 64, 0.32);
      box-shadow: 0 14px 36px rgba(0,0,0,0.65);
      color: #e5e7eb; font-size: 12px; display: none;
      font-family: system-ui, -apple-system, sans-serif;
    }
    #echo-voice-panel.open { display: grid; gap: 7px; }
    #echo-voice-panel .engine-badge {
      font-size: 11px; padding: 5px 8px; border-radius: 7px; line-height: 1.3;
      background: rgba(240, 185, 64, 0.12); border: 1px solid rgba(240, 185, 64, 0.35); color: #f6cd6d;
    }
    #echo-voice-panel .engine-badge.neural {
      background: rgba(45, 212, 191, 0.12); border-color: rgba(45, 212, 191, 0.4); color: #5eead4;
    }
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
      border-radius: 6px; padding: 3px 6px; max-width: 192px; width: 174px; font-size: 12px;
    }
    #echo-voice-panel input[type="range"] { padding: 0; accent-color: #2dd4bf; }
    #echo-voice-panel .btn-row { display: grid; grid-template-columns: 1fr auto auto; gap: 5px; }
    #echo-voice-panel .preset-row { display: grid; grid-template-columns: auto 1fr auto; gap: 5px; align-items: center; }
    #echo-voice-panel .preset-row select { width: 100%; max-width: none; }
    #echo-voice-panel .ev-btn {
      border: 1px solid rgba(240, 185, 64, 0.45); background: rgba(240, 185, 64, 0.14);
      color: #f6cd6d; border-radius: 7px; padding: 6px 9px;
      font-size: 11.5px; font-weight: 600; cursor: pointer;
    }
    #echo-voice-panel .ev-btn.sm { padding: 4px 8px; font-size: 11px; border-radius: 6px; }
    #echo-voice-panel .ev-btn.ready {
      border-color: rgba(45, 212, 191, 0.5); background: rgba(45, 212, 191, 0.14); color: #5eead4;
    }
    #echo-voice-panel .ev-btn.ghost {
      border-color: rgba(255,255,255,0.16); background: rgba(255,255,255,0.05); color: #e5e7eb;
    }
    #echo-voice-panel .ev-btn:disabled { opacity: 0.55; cursor: wait; }
    #echo-voice-panel .preview {
      font-size: 10.5px; color: #94a3b8; background: #121822;
      border: 1px solid rgba(255,255,255,0.08); border-radius: 6px; padding: 5px 7px;
      max-height: 54px; overflow-y: auto; word-break: break-word;
    }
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
    <button id="ev-mic" title="Mic (Alt+M) · Esc stops all">Mic</button>
    <button id="ev-loop" title="Hands-free loop (pause slider controls auto-send)">Loop</button>
    <button id="ev-tts" title="Auto-read Echo replies">Speak</button>
    <button id="ev-stop" title="Read last reply or stop">Read</button>
    <span class="ev-sep"></span>
    <button class="acc-btn" data-acc="uk" title="British English (Kokoro neural)">UK</button>
    <button class="acc-btn" data-acc="us" title="American English (Kokoro neural)">US</button>
    <button class="acc-btn" data-acc="in" title="Indian English (en-IN system/browser voice)">IN</button>
    <button class="acc-btn" data-acc="ml" title="Malayalam (ml-IN system/browser voice)">ML</button>
    <span class="ev-sep"></span>
    <button id="ev-cfg" title="Voice Studio v5">Voice</button>
  `;
  document.body.appendChild(dock);

  const statusEl = document.createElement('div');
  statusEl.id = 'echo-voice-status';
  document.body.appendChild(statusEl);

  const panel = document.createElement('div');
  panel.id = 'echo-voice-panel';
  panel.innerHTML = `
    <div id="ev-engine-badge" class="engine-badge">Active: System voice</div>
    <div class="sec">Agent Profiles &amp; Clean Studio (Kokoro-82M)</div>
    <div class="btn-row">
      <button id="ev-load-neural" class="ev-btn">Load Neural Voices (~92 MB)</button>
      <button id="ev-test" class="ev-btn ghost">Test</button>
      <button id="ev-dry" class="ev-btn ghost" title="Reset Pitch, Comms, Sheen & Room to 0">Dry</button>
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
    <label><span>Speed <b id="ev-rate-val"></b></span><input id="ev-rate" type="range" min="0.8" max="1.4" step="0.02"></label>
    <label><span>Pitch (0=clean) <b id="ev-pitch-val"></b></span><input id="ev-pitch" type="range" min="-2.5" max="2.5" step="0.1"></label>
    <label><span>Warmth <b id="ev-warm-val"></b></span><input id="ev-warm" type="range" min="-3" max="4" step="0.5"></label>
    <label><span>Clarity <b id="ev-clar-val"></b></span><input id="ev-clar" type="range" min="-2" max="4" step="0.5"></label>
    <label><span>Comms / HUD <b id="ev-comms-val"></b></span><input id="ev-comms" type="range" min="0" max="100" step="2"></label>
    <label><span>Synth Sheen <b id="ev-sheen-val"></b></span><input id="ev-sheen" type="range" min="0" max="100" step="2"></label>
    <label><span>Room Space <b id="ev-room-val"></b></span><input id="ev-room" type="range" min="0" max="100" step="2"></label>

    <div class="sec">Mic &amp; Auto-Send Timing</div>
    <label><span>Mic Language</span>
      <select id="ev-lang">
        <option value="en-IN">en-IN (India English)</option>
        <option value="en-US">en-US (US / Firefox small)</option>
        <option value="en-GB">en-GB (UK English)</option>
        <option value="ml-IN">ml-IN (Malayalam)</option>
      </select>
    </label>
    <label><span>Send pause <b id="ev-sil-val"></b></span><input id="ev-silence" type="range" min="1.5" max="8.0" step="0.5"></label>
    <label><span>Local Mic Only</span><input id="ev-local" type="checkbox"></label>
    <label><span>Auto-send in Mic mode</span><input id="ev-autosend" type="checkbox"></label>
    <label><span>Sync mic to reply accent</span><input id="ev-syncmic" type="checkbox"></label>

    <div class="sec">IN-EN / Malayalam &amp; Reader Debug</div>
    <label><span id="ev-voice-label">System Voice</span><select id="ev-voice"></select></label>
    <label><span>Auto-switch Malayalam script</span><input id="ev-autoscript" type="checkbox"></label>
    <label><span>Allow online browser voices</span><input id="ev-online" type="checkbox"></label>
    <div id="ev-preview" class="preview">Last read: (none yet)</div>
    <div class="hint">
      <b>Clean fix:</b> Presets default to 0 pitch/comms/sheen/room so voices stay crisp. <b>Alt+M</b> mic · <b>Esc</b> hard-stop all.
    </div>
  `;
  document.body.appendChild(panel);

  const $ = (s) => panel.querySelector(s) || dock.querySelector(s);
  const badgeEl = $('#ev-engine-badge');
  const btnMic = $('#ev-mic'), btnLoop = $('#ev-loop'), btnTts = $('#ev-tts');
  const btnStop = $('#ev-stop'), btnCfg = $('#ev-cfg');
  const accBtns = [...dock.querySelectorAll('[data-acc]')];
  const btnLoad = $('#ev-load-neural'), btnTest = $('#ev-test'), btnDry = $('#ev-dry');
  const btnPrev = $('#ev-prev-preset'), btnNext = $('#ev-next-preset');
  const selEngine = $('#ev-engine'), selPreset = $('#ev-preset'), selNeural = $('#ev-neural-voice');
  const rngRate = $('#ev-rate'), rngPitch = $('#ev-pitch'), rngWarm = $('#ev-warm');
  const rngClar = $('#ev-clar'), rngComms = $('#ev-comms'), rngSheen = $('#ev-sheen'), rngRoom = $('#ev-room');
  const vRate = $('#ev-rate-val'), vPitch = $('#ev-pitch-val'), vWarm = $('#ev-warm-val');
  const vClar = $('#ev-clar-val'), vComms = $('#ev-comms-val'), vSheen = $('#ev-sheen-val'), vRoom = $('#ev-room-val');
  const rngSilence = $('#ev-silence'), vSilence = $('#ev-sil-val');
  const lblVoice = $('#ev-voice-label'), selVoice = $('#ev-voice');
  const chkAutoScript = $('#ev-autoscript'), chkOnline = $('#ev-online'), chkSyncMic = $('#ev-syncmic');
  const chkLocal = $('#ev-local'), chkAutoSend = $('#ev-autosend'), selLang = $('#ev-lang');
  const previewEl = $('#ev-preview');

  const presetGroups = {};
  Object.entries(PRESETS).forEach(([id, p]) => {
    const g = p.group || 'Presets';
    if (!presetGroups[g]) {
      const og = document.createElement('optgroup');
      og.label = g; selPreset.appendChild(og); presetGroups[g] = og;
    }
    const o = document.createElement('option');
    o.value = id; o.textContent = p.label; presetGroups[g].appendChild(o);
  });
  const customOpt = document.createElement('option');
  customOpt.value = 'custom'; customOpt.textContent = 'Custom';
  selPreset.appendChild(customOpt);

  const voiceGroups = {};
  NEURAL_VOICES.forEach((v) => {
    if (!voiceGroups[v.group]) {
      const og = document.createElement('optgroup');
      og.label = v.group; selNeural.appendChild(og); voiceGroups[v.group] = og;
    }
    const o = document.createElement('option');
    o.value = v.id; o.textContent = v.label; voiceGroups[v.group].appendChild(o);
  });

  let statusHideTimer = null;
  function showStatus(msg, isErr = false, persistMs = 3400) {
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
      let s = v.localService ? 8 : 0;
      const n = (v.name || '').toLowerCase();
      if (/natural|neural|google/.test(n)) s += 12;
      if (acc === 'uk' && /ryan|libby|sonia|george|daniel|oliver|thomas|google uk/.test(n)) s += 3;
      if (acc === 'us' && /aria|andrew|guy|brian|jenny|google us/.test(n)) s += 3;
      if (acc === 'in' && /neerja|prabhat|rishi|veena|heera|ravi/.test(n)) s += 4;
      if (acc === 'ml' && /midhun|sobhana/.test(n)) s += 4;
      if (/desktop|zira|david|mark/.test(n)) s -= 4;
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
    const enFallback = fallbackPool.sort((a, b) => rank(b) - rank(a)).find((v) => /^en/i.test(v.lang)) || null;
    return { voice: enFallback, reason: enFallback ? '' : 'missing' };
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
    autoOpt.textContent = matched.length ? `Auto (${ACCENTS[acc].label})` : `Auto (no ${ACCENTS[acc].lang} found)`;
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
    updateEngineBadge();
  }

  function updateEngineBadge() {
    const usesNeural = (cfg.accent === 'uk' || cfg.accent === 'us') && cfg.engine === 'neural' && !!kokoro;
    if (usesNeural) {
      badgeEl.className = 'engine-badge neural';
      badgeEl.textContent = `Active: Kokoro-82M Neural (${cfg.neuralVoice}) · clean on-device WASM`;
      return;
    }
    const { voice, reason } = pickSystemVoice(cfg.accent);
    badgeEl.className = 'engine-badge';
    if (voice) {
      const isLegacy = /david|zira|mark|desktop/i.test(voice.name);
      badgeEl.textContent = isLegacy
        ? `Active: ${voice.name} (flat OS voice) — click Load Neural (~92 MB) for crisp voice`
        : `Active: ${voice.name} (${voice.localService ? 'local' : 'online'} browser voice)`;
    } else if (reason === 'online-blocked') {
      badgeEl.textContent = `Active: None for ${ACCENTS[cfg.accent].label} — enable "Allow online browser voices"`;
    } else {
      badgeEl.textContent = `Active: No ${ACCENTS[cfg.accent].lang} voice found — load Neural (UK/US) or try Edge`;
    }
  }

  function renderUI(refreshVoices = false) {
    const micActive = state === 'listening' || state === 'starting';
    btnMic.classList.toggle('listening', micActive);
    btnMic.textContent = state === 'starting' ? '… Init' : (state === 'listening' ? '● Stop' : 'Mic');
    btnLoop.classList.toggle('active-teal', cfg.loopMode);
    btnTts.classList.toggle('active-gold', cfg.autoSpeak);
    btnStop.textContent = state === 'speaking' ? '■ Stop' : 'Read';
    btnCfg.classList.toggle('active-teal', !!kokoro);
    accBtns.forEach((b) => b.classList.toggle('active-gold', b.dataset.acc === cfg.accent));

    selEngine.value = cfg.engine;
    selPreset.value = PRESETS[cfg.preset] ? cfg.preset : 'custom';
    selNeural.value = cfg.neuralVoice;
    rngRate.value = cfg.speed;       vRate.textContent = `${Number(cfg.speed).toFixed(2)}×`;
    rngPitch.value = cfg.pitch;      vPitch.textContent = `${cfg.pitch >= 0 ? '+' : ''}${Number(cfg.pitch).toFixed(1)} st`;
    rngWarm.value = cfg.warmth;      vWarm.textContent = `${cfg.warmth >= 0 ? '+' : ''}${cfg.warmth} dB`;
    rngClar.value = cfg.clarity;     vClar.textContent = `${cfg.clarity >= 0 ? '+' : ''}${cfg.clarity} dB`;
    rngComms.value = cfg.comms;      vComms.textContent = `${cfg.comms}%`;
    rngSheen.value = cfg.sheen;      vSheen.textContent = `${cfg.sheen}%`;
    rngRoom.value = cfg.room;        vRoom.textContent = `${cfg.room}%`;
    rngSilence.value = cfg.silenceSec; vSilence.textContent = `${Number(cfg.silenceSec).toFixed(1)}s`;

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
    previewEl.textContent = lastReadPreview ? `Last read: ${lastReadPreview}` : 'Last read: (none yet)';

    if (kokoro) {
      btnLoad.textContent = 'Neural Ready ✓';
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
    else updateEngineBadge();
  }

  if (TTS) TTS.onvoiceschanged = populateSystemVoices;

  // ---------- Clean Web Audio Studio Rack (No white-noise hiss, no clipping) ----------
  function makeSmoothRoomImpulse(ctx, seconds = 0.38, decay = 4.2) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        lp = lp * 0.86 + white * 0.14;
        const env = Math.pow(1 - i / len, decay) * Math.min(1, i / (ctx.sampleRate * 0.012));
        data[i] = lp * env * 0.65;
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
      input.gain.value = 0.80;

      const hp = audioCtx.createBiquadFilter(); hp.type = 'highpass'; hp.Q.value = 0.7; hp.frequency.value = 60;
      const lp = audioCtx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.7; lp.frequency.value = 18000;
      const lowShelf = audioCtx.createBiquadFilter(); lowShelf.type = 'lowshelf'; lowShelf.frequency.value = 160;
      const midPeak = audioCtx.createBiquadFilter(); midPeak.type = 'peaking'; midPeak.frequency.value = 3000; midPeak.Q.value = 1.0;

      const dryGain = audioCtx.createGain(); dryGain.gain.value = 1.0;

      const sheenGain = audioCtx.createGain();
      const sheenHP = audioCtx.createBiquadFilter(); sheenHP.type = 'highpass'; sheenHP.frequency.value = 650;
      const sheenLP = audioCtx.createBiquadFilter(); sheenLP.type = 'lowpass'; sheenLP.frequency.value = 5200;
      const delayL = audioCtx.createDelay(0.1); delayL.delayTime.value = 0.016;
      const delayR = audioCtx.createDelay(0.1); delayR.delayTime.value = 0.023;
      const lfo = audioCtx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 0.25;
      const lfoL = audioCtx.createGain(); lfoL.gain.value = 0.00045;
      const lfoR = audioCtx.createGain(); lfoR.gain.value = -0.00045;
      const merger = audioCtx.createChannelMerger(2);
      lfo.connect(lfoL); lfoL.connect(delayL.delayTime);
      lfo.connect(lfoR); lfoR.connect(delayR.delayTime);
      lfo.start();

      const roomGain = audioCtx.createGain();
      const convolver = audioCtx.createConvolver(); convolver.buffer = makeSmoothRoomImpulse(audioCtx);
      const roomLP = audioCtx.createBiquadFilter(); roomLP.type = 'lowpass'; roomLP.frequency.value = 2000;

      const comp = audioCtx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 24; comp.ratio.value = 2.0;
      comp.attack.value = 0.01; comp.release.value = 0.16;

      const limiter = audioCtx.createDynamicsCompressor();
      limiter.threshold.value = -2; limiter.knee.value = 4; limiter.ratio.value = 12;
      limiter.attack.value = 0.002; limiter.release.value = 0.08;

      input.connect(hp); hp.connect(lowShelf); lowShelf.connect(midPeak); midPeak.connect(lp);
      lp.connect(dryGain); dryGain.connect(comp);
      lp.connect(sheenGain); sheenGain.connect(sheenHP); sheenHP.connect(sheenLP);
      sheenLP.connect(delayL); sheenLP.connect(delayR);
      delayL.connect(merger, 0, 0); delayR.connect(merger, 0, 1); merger.connect(comp);
      lp.connect(roomGain); roomGain.connect(convolver); convolver.connect(roomLP); roomLP.connect(comp);
      comp.connect(limiter); limiter.connect(audioCtx.destination);

      fx = { input, hp, lp, lowShelf, midPeak, sheenGain, roomGain };
      setFxParams();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function setFxParams() {
    if (!fx || !audioCtx) return;
    const t = audioCtx.currentTime;
    const c = Math.max(0, Math.min(1, Number(cfg.comms || 0) / 100));
    fx.hp.frequency.setTargetAtTime(60 + c * 220, t, 0.03);
    fx.lp.frequency.setTargetAtTime(18000 - c * 13000, t, 0.03);
    fx.lowShelf.gain.setTargetAtTime(Number(cfg.warmth), t, 0.03);
    fx.midPeak.gain.setTargetAtTime(Number(cfg.clarity), t, 0.03);
    fx.sheenGain.gain.setTargetAtTime((Number(cfg.sheen) / 100) * 0.09, t, 0.03);
    fx.roomGain.gain.setTargetAtTime((Number(cfg.room) / 100) * 0.14, t, 0.03);
  }

  // ---------- Neural Kokoro-82M Loader ----------
  async function loadKokoro() {
    if (kokoro || kokoroLoading) return kokoro;
    kokoroLoading = true;
    renderUI();
    btnLoad.textContent = 'Loading…';
    showStatus('Loading Kokoro-82M neural engine (cached locally after first load)…', false, 0);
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
      showStatus('Neural voices ready offline (clean studio defaults active).', false, 3200);
      return kokoro;
    } catch (err) {
      console.error('Kokoro load error:', err);
      showStatus(`Neural load failed: ${err?.message || err}. Using browser voice.`, true, 6000);
      return null;
    } finally {
      kokoroLoading = false;
      renderUI();
    }
  }

  // ---------- DOM Hooks & Surgical Reply Extraction ----------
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
    const withEcho = scrollables.find((el) => /Echo online|Qwen2\.5|Confidence:|zero-server/i.test(el.textContent || ''));
    if (withEcho) return withEcho;
    scrollables.sort((a, b) => b.clientWidth - a.clientWidth);
    return scrollables[0] || document.querySelector('main') || null;
  }

  function findAssistantCards(box) {
    if (!box) return [];
    const explicit = [...box.querySelectorAll(
      '[data-role="assistant"], .message.assistant, .msg.assistant, .assistant-message'
    )].filter((el) => !el.closest('#echo-voice-dock, #echo-voice-panel'));
    if (explicit.length) return explicit;

    // Anchor on Echo's per-message "Copy" button (present on every assistant card, absent on user bubbles)
    const copyBtns = [...box.querySelectorAll('button')].filter(
      (b) => !b.closest('#echo-voice-dock, #echo-voice-panel') && /^copy(ed)?$/i.test((b.textContent || '').trim())
    );
    if (copyBtns.length) {
      const cards = [];
      for (const btn of copyBtns) {
        let cur = btn.parentElement;
        let best = null;
        for (let depth = 0; depth < 6 && cur && cur !== box; depth++) {
          if (cur.querySelector('textarea, input')) break;
          const copiesInside = [...cur.querySelectorAll('button')].filter(
            (b) => /^copy(ed)?$/i.test((b.textContent || '').trim())
          ).length;
          if (copiesInside > 1) break;
          best = cur;
          if (/Confidence\s*:/i.test(cur.textContent || '') && /\bEcho\b/i.test(cur.textContent || '')) {
            break;
          }
          cur = cur.parentElement;
        }
        if (best && !cards.includes(best)) cards.push(best);
      }
      if (cards.length) return cards;
    }

    const generic = [...box.querySelectorAll('.message, .msg, article')].filter(
      (el) => !el.closest('#echo-voice-dock, #echo-voice-panel') && !/\buser\b/i.test(`${el.getAttribute('data-role') || ''} ${el.className || ''}`)
    );
    if (generic.length) return generic;

    return [...box.children].filter((el) => {
      if (el.closest('#echo-voice-dock, #echo-voice-panel')) return false;
      const t = (el.textContent || '').trim();
      return t.length > 0 && !/\buser\b/i.test(`${el.getAttribute('data-role') || ''} ${el.className || ''}`);
    });
  }

  function isMetadataSnippet(txt) {
    const t = txt.replace(/\s+/g, ' ').trim();
    if (!t) return true;
    if (t.length > 160) return false;
    if (/^confidence\s*:?\s*\d{1,3}\s*%/i.test(t) || /\bconfidence\s*:\s*\d{1,3}\s*%/i.test(t)) return true;
    if (/^\d{1,3}\s*%$/.test(t)) return true;
    if (/^(copy|copied|echo|core|local|system|webgpu|red[- ]?team|adversarial|mlc|grounding|self[- ]?rating|high|medium|low|you|user|assistant)$/i.test(t)) return true;
    if (/^echo\s+(core|local|red[- ]?team|chat|qwen|webgpu)\b/i.test(t)) return true;
    if (/^qwen[\d.a-z_-]*(?:\s+local|\s+mlc|\s+webgpu)?$/i.test(t)) return true;
    if (/qwen\d(?:\.\d+)?[-\w]*(?:instruct|mlc|q4f16|q4f32)/i.test(t) && t.length <= 120) return true;
    if (/memory\s*hits?\s*:?\s*\d+/i.test(t)) return true;
    if (/local\s+runtime\s+status/i.test(t)) return true;
    if (/^\d{1,2}:\d{2}(\s*[ap]m)?$/i.test(t)) return true;
    return false;
  }

  function extractTextWithSpacing(root) {
    const BLOCK_TAGS = new Set(['P', 'DIV', 'LI', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'TR']);
    let out = '';
    const walk = (node) => {
      if (node.nodeType === 3) {
        out += node.nodeValue || '';
        return;
      }
      if (node.nodeType !== 1) return;
      if (node.tagName === 'BR') { out += '. '; return; }
      const isBlock = BLOCK_TAGS.has(node.tagName);
      if (isBlock && out && !/[.!?\n]\s*$/.test(out)) out += '. ';
      for (const ch of node.childNodes) walk(ch);
      if (isBlock && out && !/[.!?\n]\s*$/.test(out)) out += '. ';
    };
    walk(root);
    return out;
  }

  function scrubMetadataStrings(raw) {
    let t = raw
      .replace(/```[\s\S]*?```/g, ' Code block skipped. ')
      .replace(/https?:\/\/\S+/g, ' link ')
      .replace(/[*_`#>~]+/g, '')
      .replace(/\|/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const headRx = /^\s*(?:Echo\s*[-·•:|.]?\s*)?(?:(?:CORE|RED[\s-]*TEAM|ADVERSARIAL|CHAT|FAST|PRO|LOCAL|WEBGPU)\s*[-·•:|.]?\s*)*(?:Qwen\d(?:\.\d+)?[-\w]*(?:Instruct|MLC|q4f16|q4f32)[-\w]*\s*[-·•:|.]?\s*)?(?:local\s*[-·•:|.]?\s*)?/i;
    for (let k = 0; k < 3; k++) {
      const m = t.match(headRx);
      if (m && m[0].trim().length > 0 && /^(Echo|CORE|RED[- ]?TEAM|Qwen\d|local\b)/i.test(m[0].trim())) {
        if (/^Echo\s+(?:is|runs|will|can|has|was|online|helps|lets|stays|keeps|uses|found)\b/i.test(t)) break;
        const next = t.slice(m[0].length).replace(/^[-·•:|.\s]+/, '');
        if (next.length > 0 && next !== t) { t = next; continue; }
      }
      break;
    }

    t = t
      .replace(/\bEcho\s+CORE\b(?:\s+Qwen[\d.\w-]+)?(?:\s+local)?/gi, ' ')
      .replace(/\bQwen\d(?:\.\d+)?-\d+(?:\.\d+)?B-Instruct(?:-[\w.-]+)?\b/gi, ' ')
      .replace(/\bConfidence\s*:?\s*\d{1,3}\s*%(?:[\s.,·•|-]*(?:system|local|memory|grounding|self[- ]?rating|high|medium|low|copy|copied|hits?\s*:?\s*\d+))*/gi, ' ')
      .replace(/[\s.,·•|-]*(?:system|grounding|local)(?:[\s.,·•|-]+(?:copy|copied))?\s*$/i, ' ')
      .replace(/[\s.,·•|-]*(?:copy|copied)\s*$/i, ' ')
      .replace(/\.\s*\./g, '.')
      .replace(/\s+([.,!?;:])/g, '$1')
      .replace(/^[\s.,;:·•-]+/, '')
      .replace(/\s+/g, ' ')
      .trim();

    return t;
  }

  function extractBodyFromCard(card) {
    if (!card) return '';
    const clone = card.cloneNode(true);

    clone.querySelectorAll('pre, script, style, button, svg, nav, header, footer, aside, [role="status"], [role="progressbar"], [aria-hidden="true"]').forEach((n) => n.remove());

    const metaClassRx = /\b(meta|metadata|confidence|conf-|grounding|badge|pill|tag|chip|model|timestamp|time|role|sender|author|toolbar|actions|copy|progress|meter|score|header|footer|head|foot|msg-top|msg-bottom|status)\b/i;
    [...clone.querySelectorAll('*')].forEach((el) => {
      if (!el.isConnected) return;
      if (/^(P|UL|OL|LI|H1|H2|H3|H4|H5|STRONG|EM|A|BLOCKQUOTE)$/.test(el.tagName)) return;
      const cls = `${el.className || ''} ${el.id || ''}`;
      if (typeof cls === 'string' && metaClassRx.test(cls)) {
        const txt = (el.textContent || '').trim();
        const proseCount = el.querySelectorAll('p, li').length;
        if (proseCount < 2 && (txt.length < 180 || /confidence\s*:|qwen\d/i.test(txt))) {
          el.remove();
        }
      }
    });

    const allEls = [...clone.querySelectorAll('div, span, small, label, strong, b, em, i, h6')].reverse();
    for (const el of allEls) {
      if (!el.isConnected) continue;
      if (el.querySelector('p, ul, ol, li')) continue;
      const txt = (el.textContent || '').trim();
      if (isMetadataSnippet(txt)) {
        el.remove();
      }
    }

    const raw = extractTextWithSpacing(clone);
    const cleaned = scrubMetadataStrings(raw);
    if (!cleaned) return '';
    if (/^(thinking|generating|loading|preparing)\.{0,3}…*$/i.test(cleaned)) return '';
    if (/^confidence\b/i.test(cleaned)) return '';
    return cleaned;
  }

  function getLatestAssistantInfo() {
    const box = getChatContainer();
    if (!box) return { count: 0, card: null, text: '' };
    const cards = findAssistantCards(box);
    if (!cards.length) return { count: 0, card: null, text: '' };
    const card = cards[cards.length - 1];
    const text = extractBodyFromCard(card);
    if (lastSubmittedText && text.toLowerCase() === lastSubmittedText.toLowerCase()) {
      return { count: cards.length, card, text: '' };
    }
    return { count: cards.length, card, text };
  }

  // ---------- Reply Watcher (Waits for NEW reply & 1.8s stability) ----------
  function cancelReplyWatch() {
    replyToken++;
    clearTimeout(streamTimer);
    clearTimeout(replyWatchTimer);
    pendingCandidate = '';
    if (observer) { observer.disconnect(); observer = null; }
  }

  function armReplyWatcher(sentText) {
    cancelReplyWatch();
    const myReplyToken = replyToken;
    if (sentText) lastSubmittedText = sentText.trim();

    const snap = getLatestAssistantInfo();
    watchPrevCount = snap.count;
    watchPrevCard = snap.card;
    watchPrevText = snap.text;
    pendingCandidate = '';

    const box = getChatContainer();
    if (!box) return;

    state = 'waiting_reply';
    renderUI();

    const checkStable = () => {
      if (myReplyToken !== replyToken) return;
      const info = getLatestAssistantInfo();
      const isNewMessage = info.count > watchPrevCount || info.card !== watchPrevCard;
      const isUpdatedText = info.text && info.text !== watchPrevText;
      if (!info.text || (!isNewMessage && !isUpdatedText)) return;
      if (/^Echo online \(zero-server mode\)/i.test(info.text) && !isNewMessage) return;

      if (info.text !== pendingCandidate) {
        pendingCandidate = info.text;
        clearTimeout(streamTimer);
        streamTimer = setTimeout(checkStable, 1800);
        return;
      }

      if (info.text === lastSpokenAutoText && !isNewMessage) return;
      cancelReplyWatch();
      lastSpokenAutoText = info.text;
      if (cfg.autoSpeak || cfg.loopMode) {
        speak(info.text);
      } else {
        state = 'idle';
        renderUI();
      }
    };

    observer = new MutationObserver(() => {
      if (myReplyToken !== replyToken) return;
      clearTimeout(streamTimer);
      streamTimer = setTimeout(checkStable, 1800);
    });
    observer.observe(box, { childList: true, subtree: true, characterData: true });

    replyWatchTimer = setTimeout(() => {
      if (myReplyToken !== replyToken) return;
      cancelReplyWatch();
      state = 'idle';
      renderUI();
      showStatus('Reply wait timed out — mic ready.', false, 2400);
      if (cfg.loopMode) scheduleLoopRestart(400, true);
    }, 45000);
  }

  document.addEventListener('submit', () => {
    if (isInternalSubmit) return;
    const val = getChatInput()?.value || '';
    if (val.trim()) {
      stopListening(false, true);
      armReplyWatcher(val);
    }
  }, true);
  document.addEventListener('click', (e) => {
    if (isInternalSubmit) return;
    const inp = getChatInput();
    const sendBtn = getSendButton(inp);
    if (sendBtn && (e.target === sendBtn || sendBtn.contains(e.target))) {
      const val = inp?.value || '';
      if (val.trim()) {
        stopListening(false, true);
        armReplyWatcher(val);
      }
    }
  }, true);
  document.addEventListener('keydown', (e) => {
    if (isInternalSubmit) return;
    const inp = getChatInput();
    if (e.target === inp && e.key === 'Enter' && !e.shiftKey) {
      const val = inp?.value || '';
      if (val.trim()) {
        stopListening(false, true);
        armReplyWatcher(val);
      }
    }
  }, true);

  // ---------- Script Routing & Chunking ----------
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

  function chunkText(text, maxLen = 190) {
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

  // ---------- Unified Playback With Hard Timeout Guards ----------
  function stopSpeaking(keepLoopState = false) {
    playToken++;
    activeSources.forEach((s) => { try { s.onended = null; s.stop(); s.disconnect(); } catch {} });
    activeSources = [];
    if (TTS) { try { TTS.cancel(); } catch {} }
    if (state === 'speaking') state = 'idle';
    if (!keepLoopState) renderUI();
  }

  function playNeuralAudio(ctx, res, token) {
    return new Promise((resolve) => {
      if (token !== playToken) return resolve();
      const samples = res.audio instanceof Float32Array ? res.audio : new Float32Array(res.audio);
      const sr = res.sampling_rate || 24000;
      const buf = ctx.createBuffer(1, samples.length, sr);
      buf.copyToChannel(samples, 0);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const pitchSt = Number(cfg.pitch || 0);
      src.playbackRate.value = Math.abs(pitchSt) < 0.05 ? 1.0 : Math.pow(2, pitchSt / 12);
      src.connect(fx.input);
      activeSources.push(src);
      statusEl.classList.remove('visible');

      let done = false;
      const maxWait = Math.max(3000, Math.ceil((buf.duration / src.playbackRate.value) * 1000) + 2500);
      const guard = setTimeout(finish, maxWait);
      function finish() {
        if (done) return;
        done = true;
        clearTimeout(guard);
        activeSources = activeSources.filter((x) => x !== src);
        try { src.onended = null; src.disconnect(); } catch {}
        resolve();
      }
      src.onended = finish;
      try { src.start(); } catch { finish(); }
    });
  }

  async function playSystemChunk(text, voice, fallbackLang, token) {
    if (!TTS || token !== playToken) return;
    await new Promise((r) => setTimeout(r, 40));
    if (token !== playToken) return;
    await new Promise((resolve) => {
      let done = false;
      const u = new SpeechSynthesisUtterance(text);
      u.rate = Math.min(1.6, Math.max(0.7, Number(cfg.speed)));
      const pSt = Number(cfg.pitch || 0);
      u.pitch = Math.abs(pSt) < 0.05 ? 1.0 : Math.min(1.3, Math.max(0.75, 1 + pSt * 0.05));
      u.lang = voice?.lang || fallbackLang;
      if (voice) u.voice = voice;

      const maxWait = Math.max(5000, text.length * 160);
      const guard = setTimeout(() => {
        if (done) return;
        try { TTS.cancel(); } catch {}
        finish();
      }, maxWait);
      function finish() {
        if (done) return;
        done = true;
        clearTimeout(guard);
        resolve();
      }
      u.onend = finish;
      u.onerror = finish;
      try { TTS.speak(u); } catch { finish(); }
    });
  }

  async function speak(text) {
    stopListening(false, true);
    stopSpeaking(true);
    const token = ++playToken;
    const cleaned = scrubMetadataStrings(text);
    if (!cleaned) {
      state = 'idle';
      renderUI();
      if (cfg.loopMode) scheduleLoopRestart(400, true);
      return;
    }

    lastReadPreview = cleaned.length > 180 ? cleaned.slice(0, 180) + '…' : cleaned;
    const segments = segmentByScript(cleaned);
    if (!segments.length) {
      state = 'idle';
      renderUI();
      return;
    }

    state = 'speaking';
    renderUI();

    const queue = [];
    for (const seg of segments) {
      const useNeural = (seg.acc === 'uk' || seg.acc === 'us') && cfg.engine === 'neural' && !!kokoro;
      chunkText(seg.text, useNeural ? 200 : 185).forEach((ch) => queue.push({ acc: seg.acc, text: ch, useNeural }));
    }

    const startNeuralGen = (idx) => {
      const item = queue[idx];
      if (!item || !item.useNeural) return null;
      const pSt = Number(cfg.pitch || 0);
      const pitchMult = Math.abs(pSt) < 0.05 ? 1.0 : Math.pow(2, pSt / 12);
      const genSpeed = Math.min(1.6, Math.max(0.65, Number(cfg.speed) / pitchMult));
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
            showStatus('Using OS voice — open Voice → Load Neural (~92 MB) for crisp voices.', false, 3800);
          }
          const { voice, reason } = pickSystemVoice(item.acc);
          if (!voice && (item.acc === 'ml' || item.acc === 'in')) {
            if (item.acc === 'ml' && !warnedMl) {
              warnedMl = true;
              showStatus(
                reason === 'online-blocked'
                  ? 'Malayalam voice is online-only. Enable "Allow online browser voices" in Voice.'
                  : 'No ml-IN voice installed (try Edge or Windows Malayalam speech pack).',
                true, 5800
              );
            } else if (item.acc === 'in' && !warnedIn) {
              warnedIn = true;
              showStatus(
                reason === 'online-blocked'
                  ? 'Indian English voice is online-only. Enable "Allow online browser voices" in Voice.'
                  : 'No en-IN voice installed (try Edge or Windows India English pack).',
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
        state = 'idle';
        renderUI();
        if (cfg.loopMode) scheduleLoopRestart(450, true);
      }
    }
  }

  // ---------- Bulletproof STT (Zero Mixing, Zero Cut-Off, Zero Stuck Loop) ----------
  function clearAutoSendTimers() {
    clearTimeout(silenceTimer);
    clearInterval(countdownTimer);
    autoSendDeadline = 0;
  }

  function clearListenTimers() {
    clearAutoSendTimers();
    clearTimeout(restartTimer);
  }

  function destroyRecognition(abortNow = true) {
    if (!recognition) return;
    const old = recognition;
    recognition = null;
    old.onstart = null;
    old.onresult = null;
    old.onerror = null;
    old.onend = null;
    old.onspeechstart = null;
    try {
      if (abortNow) old.abort();
      else old.stop();
    } catch {}
  }

  function stopListening(cancelLoop = false, abortNow = true) {
    listenToken++;
    clearListenTimers();
    destroyRecognition(abortNow);
    if (cancelLoop && cfg.loopMode) {
      cfg.loopMode = false;
      saveCfg();
    }
    if (state === 'listening' || state === 'starting') state = 'idle';
    renderUI();
  }

  function stopAll(cancelLoop = true) {
    cancelReplyWatch();
    stopSpeaking(true);
    stopListening(cancelLoop, true);
    state = 'idle';
    renderUI();
  }

  function scheduleLoopRestart(delayMs = 450, fresh = false) {
    clearTimeout(restartTimer);
    if (!cfg.loopMode) return;
    const myLoopCheck = listenToken;
    restartTimer = setTimeout(() => {
      if (!cfg.loopMode || myLoopCheck !== listenToken) return;
      if (state === 'idle') startListening({ fresh, keepCountdown: !fresh && autoSendDeadline > Date.now() });
    }, delayMs);
  }

  async function ensureLocalPack(lang, myToken) {
    if (!cfg.localOnly) return true;
    if (typeof SR.available !== 'function') {
      showStatus('Browser lacks on-device STT API. Uncheck Local Mic Only in Voice.', true, 5200);
      return false;
    }
    const status = await SR.available({ langs: [lang], processLocally: true });
    if (myToken !== listenToken) return false;
    if (status === 'available') return true;
    if (status === 'downloadable') {
      showStatus(`Downloading offline mic pack (${lang})… approve browser prompt.`, false, 0);
      const ok = await SR.install({ langs: [lang], processLocally: true });
      if (myToken !== listenToken) return false;
      if (ok) { showStatus(`Mic pack ${lang} ready offline.`, false, 2200); return true; }
      showStatus(`Could not install ${lang}. Try en-US or uncheck Local Mic Only.`, true, 5500);
      return false;
    }
    if (status === 'downloading') {
      showStatus(`Mic pack ${lang} is still downloading — retry shortly.`, false, 3500);
      return false;
    }
    showStatus(`No offline pack for ${lang}. Pick en-US in Voice or uncheck Local Mic Only.`, true, 6000);
    return false;
  }

  function armAutoSendCountdown(inp) {
    clearTimeout(silenceTimer);
    clearInterval(countdownTimer);
    const totalMs = Math.round(Math.max(1.5, Math.min(8.0, Number(cfg.silenceSec || 3.5))) * 1000);
    autoSendDeadline = Date.now() + totalMs;

    const updateBar = () => {
      if (autoSendDeadline === 0) { clearInterval(countdownTimer); return; }
      const left = Math.max(0, (autoSendDeadline - Date.now()) / 1000);
      const txt = (inp?.value || '').trim();
      const shortTxt = txt.length > 50 ? '…' + txt.slice(-50) : txt;
      if (txt) {
        showStatus(`“${shortTxt}” — sending in ${left.toFixed(1)}s (keep speaking to extend)`, false, 0);
      }
    };
    updateBar();
    countdownTimer = setInterval(updateBar, 250);

    silenceTimer = setTimeout(() => {
      clearAutoSendTimers();
      if (!cfg.loopMode && !cfg.autoSend) return;
      if (state === 'speaking' || state === 'waiting_reply') return;
      const ready = (inp?.value || '').trim();
      if (!ready || (lastSubmittedText && ready.toLowerCase() === lastSubmittedText.toLowerCase())) return;
      stopListening(false, true);
      submitCurrentInput(ready);
    }, totalMs);
  }

  function submitCurrentInput(forcedText = '') {
    const inp = getChatInput();
    const text = (forcedText || inp?.value || '').trim();
    if (!text) {
      if (cfg.loopMode) scheduleLoopRestart(400, true);
      return;
    }
    lastSubmittedText = text;
    if (inp) setInputValue(inp, text);
    armReplyWatcher(text);

    isInternalSubmit = true;
    try {
      const sendBtn = getSendButton(inp);
      if (sendBtn && !sendBtn.disabled) {
        sendBtn.click();
      } else if (inp?.closest('form')) {
        inp.closest('form').requestSubmit();
      } else {
        cancelReplyWatch();
        state = 'idle';
        renderUI();
        showStatus('Could not find Echo Send button — press Enter manually.', true, 4000);
      }
    } finally {
      isInternalSubmit = false;
    }
  }

  async function startListening(opts = {}) {
    const fresh = !!opts.fresh;
    const keepCountdown = !!opts.keepCountdown;
    if (!SR) {
      showStatus('Speech recognition not supported in this browser.', true, 4500);
      return;
    }
    if (state === 'starting' || state === 'listening') return;

    cancelReplyWatch();
    stopSpeaking(true);
    if (!keepCountdown) clearAutoSendTimers();
    clearTimeout(restartTimer);
    destroyRecognition(true);

    const myToken = ++listenToken;
    state = 'starting';
    renderUI();

    let ok = false;
    try { ok = await ensureLocalPack(cfg.micLang, myToken); } catch { ok = false; }
    if (myToken !== listenToken) return;
    if (!ok) {
      state = 'idle';
      if (cfg.loopMode) { cfg.loopMode = false; saveCfg(); }
      renderUI();
      return;
    }

    const inp = getChatInput();
    const existing = (inp?.value || '').trim();
    const shouldClear = fresh || (existing && lastSubmittedText && existing.toLowerCase() === lastSubmittedText.toLowerCase());
    if (shouldClear && inp) {
      setInputValue(inp, '');
      baseInputText = '';
    } else {
      baseInputText = existing ? existing + ' ' : '';
    }

    finalMap = new Map();
    lastResultLen = 0;
    lastFinalPiece = '';
    lastFinalTime = 0;
    heardInTurn = false;

    const rec = new SR();
    recognition = rec;
    rec.lang = cfg.micLang;
    rec.continuous = true;
    rec.interimResults = true;
    if (cfg.localOnly) rec.processLocally = true;

    rec.onstart = () => {
      if (myToken !== listenToken) return;
      sessionStartTs = Date.now();
      state = 'listening';
      renderUI();
      if (!keepCountdown) {
        showStatus(
          cfg.localOnly ? `Listening offline (${cfg.micLang})…` : `Listening (${cfg.micLang})…`,
          false, 0
        );
      }
    };

    rec.onspeechstart = () => {
      if (myToken !== listenToken || state !== 'listening') return;
      clearAutoSendTimers();
    };

    rec.onresult = (e) => {
      if (myToken !== listenToken || state !== 'listening') return;
      heardInTurn = true;
      emptyRestartStreak = 0;
      fastEndStreak = 0;

      if (e.results.length < lastResultLen) {
        finalMap.clear();
        lastFinalPiece = '';
      }
      lastResultLen = e.results.length;

      let interim = '';
      const startIdx = Math.max(0, e.resultIndex || 0);
      for (let i = startIdx; i < e.results.length; i++) {
        const res = e.results[i];
        if (!res || !res[0]) continue;
        const piece = (res[0].transcript || '').trim();
        if (!piece) continue;
        if (res.isFinal) {
          if (finalMap.has(i)) continue;
          const conf = typeof res[0].confidence === 'number' ? res[0].confidence : 1;
          if (lastFinalPiece && piece.toLowerCase() === lastFinalPiece.toLowerCase() && (conf === 0 || (Date.now() - lastFinalTime) < 2500)) {
            finalMap.set(i, '');
            continue;
          }
          finalMap.set(i, piece);
          lastFinalPiece = piece;
          lastFinalTime = Date.now();
        } else {
          interim += (interim ? ' ' : '') + piece;
        }
      }

      const sessionFinal = [...finalMap.values()].filter(Boolean).join(' ');
      const combined = (baseInputText + sessionFinal + (sessionFinal && interim ? ' ' : '') + interim).trim();
      if (inp) setInputValue(inp, combined);

      const shown = (sessionFinal + (sessionFinal && interim ? ' ' : '') + interim).trim();
      if (cfg.loopMode || cfg.autoSend) {
        if (combined) armAutoSendCountdown(inp);
      } else {
        showStatus(`“${shown || '…'}”`, false, 0);
      }
    };

    rec.onerror = (e) => {
      if (myToken !== listenToken) return;
      if (e.error === 'aborted') return;
      if (e.error === 'no-speech') {
        if (cfg.loopMode && autoSendDeadline === 0) {
          emptyRestartStreak++;
          if (emptyRestartStreak >= 4) {
            cfg.loopMode = false; saveCfg();
            showStatus('Loop paused (no speech heard). Tap Loop to resume.', false, 3200);
          }
        }
        return;
      }
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'audio-capture') {
        cfg.loopMode = false; saveCfg();
        showStatus(`Mic blocked (${e.error}) — check browser mic permission.`, true, 5500);
        stopListening(true, true);
        return;
      }
      showStatus(`Mic error: ${e.error}`, true, 4200);
      cfg.loopMode = false; saveCfg();
    };

    rec.onend = () => {
      if (myToken !== listenToken) return;
      recognition = null;
      state = 'idle';

      const duration = Date.now() - sessionStartTs;
      if (cfg.loopMode) {
        if (duration < 300 && !heardInTurn) {
          fastEndStreak++;
          if (fastEndStreak >= 2) {
            clearAutoSendTimers();
            cfg.loopMode = false; saveCfg();
            fastEndStreak = 0;
            renderUI();
            showStatus('Mic could not stay open — check mic permission or switch Mic Language.', true, 5200);
            return;
          }
        } else {
          fastEndStreak = 0;
        }
        // Keep listening seamlessly across browser timeouts; only our own silenceSec timer submits!
        const readyText = (getChatInput()?.value || '').trim();
        if (heardInTurn && readyText && autoSendDeadline === 0) {
          armAutoSendCountdown(getChatInput());
        }
        if (emptyRestartStreak < 4) {
          renderUI();
          scheduleLoopRestart(280, false);
          return;
        }
      }

      clearAutoSendTimers();
      renderUI();
      if (!statusEl.classList.contains('err')) statusEl.classList.remove('visible');
    };

    try {
      rec.start();
    } catch (err) {
      if (myToken !== listenToken) return;
      recognition = null;
      state = 'idle';
      clearAutoSendTimers();
      cfg.loopMode = false; saveCfg();
      renderUI();
      showStatus(`Could not start mic: ${err?.message || err}`, true, 4500);
    }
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
    cfg.sheen = p.sheen ?? 0;
    cfg.room = p.room ?? 0;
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
    showStatus(`Voice accent: ${ACCENTS[acc].full}`, false, 1800);
  }

  accBtns.forEach((b) => b.addEventListener('click', () => { ensureAudioCtx(); selectAccent(b.dataset.acc); }));

  btnMic.addEventListener('click', () => {
    ensureAudioCtx();
    if (state === 'listening' || state === 'starting') {
      stopListening(false, true);
    } else {
      emptyRestartStreak = 0;
      fastEndStreak = 0;
      startListening({ fresh: false });
    }
  });

  btnLoop.addEventListener('click', () => {
    ensureAudioCtx();
    cfg.loopMode = !cfg.loopMode;
    if (cfg.loopMode) {
      cfg.autoSpeak = true;
      emptyRestartStreak = 0;
      fastEndStreak = 0;
      saveCfg(); renderUI();
      startListening({ fresh: true });
    } else {
      saveCfg();
      stopAll(true);
      showStatus('Loop off.', false, 1200);
    }
  });

  btnTts.addEventListener('click', () => {
    ensureAudioCtx();
    cfg.autoSpeak = !cfg.autoSpeak;
    saveCfg(); renderUI();
    showStatus(cfg.autoSpeak ? 'Auto-speak ON' : 'Auto-speak OFF', false, 1500);
  });

  btnStop.addEventListener('click', () => {
    ensureAudioCtx();
    if (state === 'speaking') {
      stopSpeaking(false);
    } else {
      const { text } = getLatestAssistantInfo();
      if (text) speak(text);
      else showStatus('No reply text found yet.', false, 2000);
    }
  });

  btnCfg.addEventListener('click', (e) => {
    e.stopPropagation(); ensureAudioCtx();
    updateEngineBadge();
    panel.classList.toggle('open');
  });
  document.addEventListener('click', (e) => {
    if (!panel.contains(e.target) && e.target !== btnCfg) panel.classList.remove('open');
  });

  btnLoad.addEventListener('click', async () => { ensureAudioCtx(); await loadKokoro(); });
  btnTest.addEventListener('click', () => {
    ensureAudioCtx();
    const p = PRESETS[cfg.preset];
    const phrase = (cfg.accent === 'uk' || cfg.accent === 'us') && p?.test ? p.test : TEST_PHRASES[cfg.accent];
    speak(phrase);
  });
  btnDry.addEventListener('click', () => {
    cfg.pitch = 0.0; cfg.warmth = 0.0; cfg.clarity = 0.0;
    cfg.comms = 0; cfg.sheen = 0; cfg.room = 0;
    cfg.preset = 'custom';
    saveCfg(); setFxParams(); renderUI();
    showStatus('Audio reset to flat studio (0 FX).', false, 1800);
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
  rngRate.addEventListener('input',    () => { cfg.speed   = parseFloat(rngRate.value);   markCustom(); });
  rngPitch.addEventListener('input',   () => { cfg.pitch   = parseFloat(rngPitch.value);  markCustom(); });
  rngWarm.addEventListener('input',    () => { cfg.warmth  = parseFloat(rngWarm.value);   markCustom(); });
  rngClar.addEventListener('input',    () => { cfg.clarity = parseFloat(rngClar.value);   markCustom(); });
  rngComms.addEventListener('input',   () => { cfg.comms   = parseInt(rngComms.value, 10); markCustom(); });
  rngSheen.addEventListener('input',   () => { cfg.sheen   = parseInt(rngSheen.value, 10); markCustom(); });
  rngRoom.addEventListener('input',    () => { cfg.room    = parseInt(rngRoom.value, 10);  markCustom(); });
  rngSilence.addEventListener('input', () => { cfg.silenceSec = parseFloat(rngSilence.value); saveCfg(); renderUI(); });

  selVoice.addEventListener('change',      () => { cfg.voiceURIs[cfg.accent] = selVoice.value; saveCfg(); updateEngineBadge(); });
  chkAutoScript.addEventListener('change', () => { cfg.autoScript = chkAutoScript.checked; saveCfg(); });
  chkOnline.addEventListener('change',     () => { cfg.allowOnlineVoices = chkOnline.checked; saveCfg(); populateSystemVoices(); });
  chkSyncMic.addEventListener('change',    () => { cfg.syncMic = chkSyncMic.checked; if (cfg.syncMic) cfg.micLang = ACCENTS[cfg.accent].lang; saveCfg(); renderUI(); });
  chkLocal.addEventListener('change',      () => { cfg.localOnly = chkLocal.checked; saveCfg(); });
  chkAutoSend.addEventListener('change',   () => { cfg.autoSend = chkAutoSend.checked; saveCfg(); });
  selLang.addEventListener('change',       () => { cfg.micLang = selLang.value; saveCfg(); });

  document.addEventListener('keydown', (e) => {
    if (e.altKey && e.key.toLowerCase() === 'm') {
      e.preventDefault(); ensureAudioCtx();
      if (state === 'listening' || state === 'starting') stopListening(false, true);
      else startListening({ fresh: false });
    } else if (e.key === 'Escape' && (state !== 'idle' || cfg.loopMode)) {
      stopAll(true);
      showStatus('Voice stopped.', false, 1200);
    }
  });

  renderUI(true);
})();
