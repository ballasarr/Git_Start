# AGENTS.md: Cadence

Cadence is a personal communication coach: daily spoken practice for a CPA and finance and
controls leader, one skill at a time, with short feedback and spaced review. **Content first:**
the curriculum, the feedback and the scheduler matter more than the delivery channel. The
channel in use is a **page inside Claude** (`web/`, published as a Claude artifact): Claude gives
the feedback, so no API key. The Expo app is paused; hands-free locked-phone mode is deferred.
Personal use only: no backend, no auth.

Plan, phase status, file structure and data model: **`docs/PLAN.md`** (read it first).

## Stack

- Expo SDK 58 (React Native 0.88, React 19.3, TypeScript 6), Expo Router, iOS + Android.
- `expo-audio`: recording, playback, lock-screen media session, background audio.
- `expo-sqlite` for local data, `expo-secure-store` for the API key, `expo-file-system` for files.
- OpenAI REST API over `fetch`: speech-to-text now; TTS and structured-JSON feedback later.
- Jest (`jest-expo`) for tests. Pure modules are tested in plain Node; SQLite code runs on Node's
  built-in `node:sqlite` through `src/__testutils__/nodeSqlite.ts`.

## Commands

```bash
npm install                 # deps (use `npx expo install <pkg>` to add SDK-compatible packages)
npm test                    # Jest unit tests
npm run typecheck           # tsc --noEmit
npm run lint                # expo lint (ESLint flat config)
npm run check               # typecheck + lint + tests + coach-pack freshness; run before every commit
npm run sounds              # regenerate assets/sounds/*.wav (deterministic)
npm run coach-pack          # regenerate docs/COACH_PACK.md + docs/VOICE_COACH_PROMPT.md
npm run web                 # build the Claude page: web/dist/index.html (then republish it)
npm run poster              # build the skills poster: web/dist/skills.html (then republish it)
npm run poster -- --pdf     # also docs/skills-poster-a4.pdf, one A4 page (needs Playwright)
npm start                   # Metro for a development build (not Expo Go)
npm run ios | npm run android   # local native build + run (Xcode / Android SDK needed)
npx eas-cli@latest build --profile development --platform ios|android   # cloud dev build
npx eas-cli@latest build --profile preview --platform ios|android       # standalone build for walks
npx expo prebuild --clean   # regenerate ios/ and android/ to inspect native config (gitignored)
```

Expo Go **cannot** run this app: background audio and the microphone foreground service need a
development build.

## Architecture

```
src/curriculum/ static coaching content + scheduler/planner + coach-pack builders (pure)
src/feedback/   per-answer evaluation: metrics, coach prompt/schema/parser, score, deltas,
                recall check, role-play (pure)
src/coach/      saved state for the Claude page: settings, progress, session records (pure)
web/            the Claude page: page.html (markup/styles), app.ts (DOM), claude.ts (runtime)
src/app/        Expo Router screens: thin; read the DB, call engine/services
src/engine/     hands-free orchestration: state machines over injected "ports"
src/audio/      the ONLY place that imports expo-audio (recorder, cues, session bed, files)
src/services/   OpenAI client (api.ts = network; transcription.ts/errors.ts = pure logic)
src/db/         singleton connection, append-only migrations, repositories over a `Db` interface
src/settings/   typed settings (pure) + SecureStore secrets
src/lib/        pure helpers (no React Native imports)
src/ui/         theme + shared components
```

A run (Phase 1 mic check, Phase 2 walk session) is a state machine in `src/engine/` that talks
to the world only through a ports object: `record`, `cue`, `keepAlive`, `store`, `transcribe`.
`labController.ts` wires in real devices. Tests wire in fakes. Engines are module singletons, so
a run outlives screen navigation and the screen turning off. UI subscribes via
`useSyncExternalStore`.

Coaching flow: `planSession()` builds the day's plan. For each answer: `computeMetrics()` on
the transcript, `buildFeedbackMessages()` → model → `parseFeedback()`, `answerQuality()` for
the scheduler, `describeDeltas()` on a retry, `composeSpokenFeedback()` for what the user hears.
After the session, `updateProgress()` once per skill with its first attempt's quality.

The Claude page reuses the same pure modules. `web/app.ts` is plain DOM code (no framework):
`buildFeedbackPrompt()` → `sample.json()` → `parseFeedback()`; results go through
`recordSkillResult()` (first try only) and are saved to the `db` capability.

## Claude page rules (`web/`)

1. **Every capability may be null** (`capability()` in `web/claude.ts`). Keep the fallback for
   each one working: self-check without `sample`, keyboard mic or typing without `dictation`,
   silent without `tts`, unsaved run without `db`.
2. **Claude's text is data.** Put model output on the page with text nodes (`h()` does this),
   never as markup.
3. **`dictation.start()` runs inside the click handler**, synchronously, or the browser refuses
   the microphone. Never ask for the microphone directly.
4. **The sandbox has no `alert`/`confirm` and no form submission** (not even
   `<form method="dialog">`). Use buttons with click handlers and the `#confirm` dialog.
5. **Only allowed CDNs** for scripts, styles and fonts (Google Fonts is used); no `fetch` to
   other hosts. The bundle is inlined, so the page is one file.
6. While anything is read aloud, the `#reading` pill with its Stop button is shown.
7. After `npm run web`, republish `web/dist/index.html` to the same artifact. Changing what the
   page uses means declaring the capabilities again.

## Hard rules for the Expo app (rules 1–4 encode locked-phone behavior; they bind any run that records or plays audio)

1. **Audio is the clock.** Never use `setTimeout`/`setInterval` (or anything built on them) to
   drive a run. React Native Android freezes JS timers while the screen is locked. Wait on
   native events: recorder `forDuration` auto-stop, cue/player "finished", HTTP responses,
   player status ticks. Timers are fine only for on-screen UI (e.g. the recording clock).
2. **Keep the session bed playing for the whole run** (`audio/keepAlive.ts`). Start it in the
   foreground, before the first cue, and stop it after the last cue. Without it, iOS suspends the
   app between recordings and Android may freeze it mid-upload.
3. **Do foreground-only work before the phone is locked:** permission prompts,
   `configurePracticeAudio()`, starting the first recording.
4. **Every state change gets a sound.** The user never looks at the screen. Cues never reject:
   a failed cue must not break a run.
5. **The API key stays on-device.** It lives in SecureStore with `AFTER_FIRST_UNLOCK` (readable
   while locked). Never log it, put it in errors, or persist it anywhere else.
6. **Model ids are settings with fallbacks**, never hard-coded at call sites. Check them with
   Settings › Test key. STT must keep filler words (`VERBATIM_PROMPT`).
7. **Store recording paths relative to Documents** (`audio/files.ts`). iOS moves the app
   container on update.

## Conventions

- TypeScript strict with `noUncheckedIndexedAccess`. Import from `src` via `@/…`.
- Pure logic (metrics, scheduler, parsing, settings) goes in modules with **no React Native
  imports**, tested in `__tests__/*.test.ts` next to the code. Required test coverage: metrics
  (WPM, filler detection), the scheduler and planner, feedback parsing, content integrity, the
  engine state machines, migrations/repositories.
- DB: timestamps are epoch ms; `local_day` is `YYYY-MM-DD`. Add schema changes as a **new**
  migration in `src/db/migrations.ts` (never edit a shipped one) and extend the migration test.
  Repositories take a `Db` and contain all SQL. Screens never write SQL.
- Curriculum content (skills, scenarios, passages, personas) is static TS data with stable
  string ids: add content freely, never rename an id. The DB stores ids and results only.
  `src/curriculum/__tests__/content.test.ts` checks integrity (unique ids, every scenario-drill
  skill has scenarios, lesson length, passage length). After a content change, run
  `npm run coach-pack` and commit the regenerated docs. A new skill also needs its short step
  chain in `scripts/build-skills-poster.mjs` (the build refuses to run without it).
- Content is written to be heard: plain sentences, numbers that read aloud cleanly, scenario
  setups under ~80 words. Examples are finance-specific.
- Settings: add a key to `Settings`, `DEFAULT_SETTINGS` and `VALIDATORS` in
  `src/settings/settings.ts`. Invalid stored values fall back to defaults.
- UI: big touch targets (≥ 48 pt), light/dark via `usePalette()`, accessibility labels on
  controls. Post-walk screens stay minimal.
- Never create or edit `ios/` or `android/` by hand (Continuous Native Generation). Configure
  native behavior in `app.json` or config plugins. Both folders are gitignored.
- Expo changes every SDK. Read the installed package source/types in `node_modules` (or the
  versioned docs at `https://docs.expo.dev/versions/v58.0.0/`) instead of relying on memory.
- Run `npm run check` before declaring a task done.
