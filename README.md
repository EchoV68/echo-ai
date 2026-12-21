# Echo — Zero-Server Private AI (Static WebGPU Edition)

100% client-side, zero-server, zero-build-step static web version of **Echo**. Runs entirely inside your browser using **WebLLM + WebGPU** and persists chats, tasks, memory facts, and settings in **IndexedDB**.

## Features

- **Exact Echo Obsidian-Gold/Teal Theme**: Single-frame layout, confidence/grounding bar, always-visible bottom `Copy` button (clipboard/checkmark SVG + `1.5s` `Copied` feedback), and fenced code-block `Copy` buttons.
- **In-Browser AI Engine (`@mlc-ai/web-llm`)**:
  - Loaded via ESM CDN (`https://esm.run/@mlc-ai/web-llm`) — no build step, no backend.
  - Default Fast: `Qwen2.5-1.5B-Instruct-q4f16_1-MLC` (phones & laptops).
  - Optional Better: `Qwen2.5-3B-Instruct-q4f16_1-MLC` (stronger reasoning).
  - Progress bar with percentage & status text; cached automatically in Cache API / IndexedDB for offline repeat visits.
  - Upfront **WebGPU detection** with clear guidance if unsupported.
- **Local IndexedDB Storage (`src/storage.js`)**: `messages`, `tasks`, `memory_facts`, and `settings` (`personaPrompt`, `selectedModel`, `redTeamEnabled`, `maxTokens`).
- **Portable Backup**: Export (`echo-static-backup-YYYY-MM-DD.json`), Import, and double-click **Reset All Data** in Settings.
- **PWA Ready**: Relative asset paths (`./`), `manifest.json`, `icon.svg`, and offline app-shell `sw.js` for GitHub Pages, Cloudflare Pages, or any static host.

## Local Preview

```powershell
# Using Node (zero dependencies)
npx serve echo-web-static -l 3850
```

Or deploy the `echo-web-static/` folder directly to **GitHub Pages** or **Cloudflare Pages** (requires HTTPS or `localhost` for WebGPU and PWA Service Worker support).
