# A4 Memory

[中文](../README.md) | **English**

> **Open Source Notice**: This repository is the open-source frontend. Core code (`js/`, `css/`, `index.html`, etc.) is fully open source.
> Backend services (user auth, cloud sync, admin panel) are proprietary and closed source.
> `js/cloud.js` cloud sync module is a private module and is **NOT in the public repository**.
>
> **Cloud Sync**: Building from source does NOT include cloud sync (cloud.js is absent). [GitHub Releases](https://github.com/k7tmiz/A4-Memory/releases) include cloud.js via CI injection — **full cloud sync is available** in desktop and Android builds.

Demo: https://k7tmiz.com/words

[Download the latest stable release](https://github.com/k7tmiz/A4-Memory/releases/latest)

A pure front-end vocabulary tool built around randomly placing words on A4 pages, breaking away from list-based memorization. Each new word auto-opens the review modal; in a multi-page normal round, auto review is scoped to the current page, while "Review this round" reviews all pages. Includes learning records, status aggregation, wordbook import, lookup, pronunciation, export, and AI wordbook generation.

## Features

- A4 random layout with collision avoidance
- Multi-page A4: normal rounds start at 1 page, can append more within the same round
- Review modal: auto (after adding a word) and manual (whole round), swipe/drag to mark, click to flip; user-triggered layers expand from the actual control and return to it when closed
- Status system: Mastered / Learning / Unknown; words not reviewed yet are shown separately as New on the paper, in the progress list and on the records page
- Lightweight review: auto-schedules next review, "Due" aggregation in records
- Round types: Normal / Mastered review / Learning review / Unknown review / Due review
- Records: task-first daily review and goal progress, compact round view, status view, CSV/PDF export, and review-round generation; round details and A4 layouts expand on demand, desktop and Android builds invoke the system print / save-as-PDF flow, and Android JSON/CSV exports are saved to Downloads
- Wordbooks: built-in CET4 / CET6 / Spanish samples, TXT/CSV/JSON import, JSON export, GitHub online import. Each import is limited to 1 MB and 5,000 words, with at most 200 custom wordbooks
- Lookup: local-first, online supplement (MyMemory + dictionaryapi.dev), Spanish conjugation, AI supplement
- Pronunciation: SpeechSynthesis on Web; Android Tauri uses the native TextToSpeech bridge for en/es/ja/ko/pt/fr/de/it/eo; online mode supports Microsoft Edge and Google Translate, preferring direct browser playback and falling back to the same-provider proxy, the other online provider, an installed offline voice, and then the system voice; Settings always exposes offline voice management, desktop and Android builds can download English/Spanish Sherpa-ONNX packs, and Web clearly reports the platform limitation
- Appearance: Study, Records, and Settings stay mounted in one headerless App Shell and move horizontally in dock order through the History API; the floating dock uses a sliding active indicator and smoothly collapses “Next Word” away from Study; Settings uses a five-category top switch for Study, Appearance, Pronunciation, AI, and Account in a single centered column of grouped cards that shows “Saved” on success and keeps a warning visible if saving fails (Appearance holds the visual-style previews and a light/dark segmented control; Account holds cloud sync, data backup, and version info), with the same Liquid Glass sliding capsule as the Records Rounds/Status control; Records emphasizes today’s tasks and learning progress; on desktop the A4 sheet is horizontally centered, with the wordbook and always-visible study tools (with shortcut hints) on the left and round progress plus “Next Word” on the right (the dock keeps navigation only); review cards can be marked with ← ↓ →, and button marks share the swipe fly-out animation; switching light/dark or visual style crossfades the whole page, and buttons, switches, and segmented controls use spring transitions; tablet widths pin the left rail and shift the sheet right; phones use a typographic header (tap the wordbook name to switch, with the round count and a progress hairline on the right), paper actions, and a dropdown “more tools” menu matching the Records tools menu, a 56px icon-and-label dock, dialogs that slide up as bottom sheets (the review dialog is a floating card slightly above center), and review buttons ordered “Don’t know / Learning / Mastered” to match swipe direction, while immersive mode extends the sheet dynamically to the space above the dock; includes meaning toggle, immersive mode, reduced-motion support, auto/light/dark theme, and three visual styles: Paper (warm paper with serif ink, the default), Minimal (neutral gray with soft chips), and Swiss (grid, square corners, and a vermilion accent), each with light and dark variants; words on the sheet reflect their review status, with mastered words faded and unknown words marked
- Interaction and platform UI: the Study sheet and page background accept vertical page gestures only, preventing horizontal page drift, double-tap zoom, and pinch zoom, while review cards retain horizontal marking gestures; immersive mode can be exited directly from the paper toolbar; app-owned notices, pickers, and live model choices use consistent in-app UI, while printing, file selection, the external browser, OAuth, and the soft keyboard retain their system UI
- Study controls: the app opens directly on the sheet. Open “How to use” from the tools menu. Scroll vertically on short or landscape screens to reach the bottom of the sheet. Tab to a word, press Enter to toggle its meaning, or press Space to hear it. With card flipping enabled, press Enter on the review card or use the flip button. Use Page Up and Page Down to scroll through long definitions.
- Backup: export a full JSON backup. Before replacing local data, the app shows the number of rounds and custom wordbooks and asks for confirmation. Files over 64 MiB also trigger a memory warning before loading.
- AI wordbook generator: OpenAI / Gemini / DeepSeek / Custom. A custom Base URL can only use the official OpenAI, Gemini, DeepSeek, Anthropic, or SiliconFlow endpoints; model IDs remain freely editable and can be fetched live from the provider's `/models` endpoint with the in-memory API key, without a built-in, cached, or fallback model catalog
- Version update check: auto-detects new GitHub Releases, opens the platform-specific desktop installer, and opens the Release page on Android with the APK filename highlighted

## Tech Stack

| Component | Technology |
|-----------|------------|
| Frontend | Pure static HTML/CSS/Vanilla JS, no framework |
| Desktop / Android | Tauri v2 (Rust + WebView), shares frontend code with Web |
| State storage | Browser localStorage (study records and preferences) + IndexedDB (custom wordbooks) |
| Cloud sync | Backend API + JWT (`js/cloud.js` private module) |
| AI integration | OpenAI-style chat/completions API |

## Project Structure

```
A4-Memory/
├── index.html              # Persistent App Shell (Study / Records / Settings)
├── records.html            # Records deep-link compatibility entry
├── settings.html           # Settings deep-link compatibility entry
├── css/
│   ├── style.css          # Base and component styles
│   ├── theme.css          # Tokens and signature styles for the three visual styles
│   ├── shell.css          # Responsive page shell and motion
│   ├── records.css        # Records overview, rounds, and status views
│   └── settings.css       # Settings dashboard and category layout
├── data/words.js          # Built-in wordbooks
├── js/
│   ├── core/
│   │   ├── common.js      # Cross-page shared business logic
│   │   └── sanitize.js    # XSS protection (HTML/attribute escaping)
│   ├── ui/
│   │   ├── layers.js      # Shared layer stack, scroll lock, and focus management
│   │   ├── motion.js      # Full-document navigation fallback motion
│   │   ├── route-entry.js # Records / Settings deep-link entry
│   │   └── router.js      # App Shell routing, lifecycle, focus, and scroll restoration
│   ├── app.js             # Study view controller
│   ├── lookup.js          # Lookup controller
│   ├── records.js         # Records view controller
│   ├── settings-page.js   # Settings view state and lifecycle wiring
│   ├── settings.js        # Settings controller
│   ├── speech.js          # Speech synthesis
│   ├── storage.js         # Persistent state wrapper (localStorage + IndexedDB wordbook store)
│   ├── updater.js         # Version update checker
│   └── utils.js           # Download utilities
├── src-tauri/             # Tauri desktop app (Rust)
├── scripts/               # Build scripts
├── tests/                 # Node unit tests
├── .github/workflows/     # CI / auto-release
├── eslint.config.mjs      # ESLint code style config
├── package.json           # Node dependencies (Vite + Tauri CLI + ESLint)
└── docs/                  # Documentation
```

## Cross-Platform App (Tauri)

Desktop (macOS / Windows / Linux) and Android APK are available, built with Tauri v2.

Download prebuilt installers from [GitHub Releases](https://github.com/k7tmiz/A4-Memory/releases) — includes full cloud sync.

The in-app "Check for updates" flow reads the latest GitHub Release and prefers the matching installer for the current platform: on Android it opens the Release page and highlights `a4-memory-v*-android.apk` (the APK direct link remains available as a fallback), `.dmg` on macOS, `.msi` / `.exe` on Windows, and `.AppImage` / `.deb` on Linux. Android still requires the user to confirm download and installation in the system UI.

```bash
# Install dependencies
npm install

# Development mode (hot reload)
npm run tauri dev

# Local build (no cloud.js — add it to js/ if needed)
npm run tauri build

# First-time Android initialization
npm run tauri android init

# Android APK (offline TTS is currently arm64-only; verifies the official AAR and installs the native bridge)
npm run tauri android build -- --apk --target aarch64
```

## Usage

### Use online

Open the demo: https://k7tmiz.com/words

### Run locally

```bash
cd A4-Memory
python3 -m http.server 8080
# or with Vite dev server (hot reload):
npm run dev
# Run version, cache, lint, and unit-test checks in one go before committing (requires Node.js 22 or later):
npm run check
# Or run lint and unit tests separately:
npm run lint
npm test
# Production build (copy to dist/):
npm run build
```

Open: http://localhost:8080/ or http://localhost:5173/

## Data & Storage

Custom wordbooks live in IndexedDB (database `a4-memory`) and do not count against the localStorage quota; when IndexedDB is unavailable they stay in localStorage with the main state. Backup export and cloud sync include the full state, wordbooks included.

### localStorage keys

| Key | Content |
|-----|---------|
| `a4-memory:v1` | Main state JSON (version: 2) |
| `a4-memory:books-revision` | Signals other tabs to refresh their in-memory copies of custom wordbooks |
| `a4-memory:lookup-cache:v1` | Lookup online supplement cache |

### Main state summary

- Rounds: `rounds`, `currentRoundId`, `pendingReviewRoundId`, `pendingGenerateStatusKind`
- UI: `showMeaning`, `immersiveMode`, `themeMode`, `themePalette`, `darkMode`
- Learning: `roundCap`, `dailyGoalRounds`, `dailyGoalWords`
- Review: `reviewSystemEnabled`, `reviewIntervals`, `continuousStudyMode`, `reviewCardFlipEnabled`
- Pronunciation: `pronunciationEnabled`, `pronunciationAccent`, `pronunciationLang`, `voiceMode`, `voiceURI`, `onlineTtsEnabled`, `onlineTtsProvider`, `ttsMode`, `offlineVoiceByLang`
- Wordbooks: `selectedWordbookId`, `customWordbooks`
- AI config: `aiConfig = { provider, baseUrl, apiKey, model }` (`apiKey` stays in memory, is not written to localStorage, backup files, or cloud state, and is cleared when the provider or Base URL origin changes)
- Lookup: `lookupOnlineEnabled`, `lookupOnlineSource`, `lookupLangMode`, `lookupSpanishConjugationEnabled`, `lookupCacheEnabled`, `lookupCacheDays`

### Online Pronunciation and Privacy

- System voice mode processes spoken text locally on the device.
- Offline TTS mode downloads SHA256-verified voice packs on demand from GitHub Releases and synthesizes text entirely on the device; if the model is missing or synthesis fails, it falls back only to the system voice and never switches to an online service.
- Online TTS mode sends the current text directly to Microsoft Edge or Google Translate to generate audio; if playback does not start promptly, it may use the server-side proxy or try the other provider.
- If the preferred online provider fails, the same text may be sent through the server-side proxy or to the other provider; if all online providers fail, an installed offline voice and then the system voice are tried.
- Spoken text is not stored in learning state, backup files, or cloud sync data.

## Cloud Sync (Optional, requires private module)

Cloud sync depends on the backend API and the `js/cloud.js` private module. When enabled:
- User registration/login (account managed server-side)
- Learning state upload/download (multi-device sync)
- Restoring from cloud overwrites the current browser's local learning data and requires confirmation first; export a full backup before restoring if needed
- Cloud restore preserves A4 page splits, round type, and language; older data without page indexes is automatically re-paginated by the per-page limit
- Cloud sync stores learning state and non-sensitive settings only; AI API keys are never uploaded
- Cloud-logged-in users auto-receive system announcements; each announcement pops once per account, latest shown at top

To use, contact the author to obtain `cloud.js`, place it in the `js/` directory. No HTML changes needed — the page loads it automatically.

## Documentation

| Document | Description |
|----------|-------------|
| [FRONTEND_CONTEXT.md](./FRONTEND_CONTEXT.md) | Frontend architecture, modules, settings UI |
| [API.md](./API.md) | User-facing API reference (public endpoints) |

## Acknowledgements

- The Liquid Glass look and interaction of the floating dock bar are inspired by [Kyant0/AndroidLiquidGlass](https://github.com/Kyant0/AndroidLiquidGlass) (Apache-2.0), reimplemented in pure CSS/JS without including its source code.

## Contact

- GitHub: https://github.com/k7tmiz/A4-Memory
- Email: kcyx01@gmail.com
