# Cadence: build plan, file structure and data model

Cadence is a voice-first communication coach for a 20–30 minute walk. The phone is locked in a
pocket with earbuds in, so every practice step has to work hands-free and eyes-free.

Status: **Phase 1 built; needs the on-device acceptance test (below) before Phase 2 starts.**

## Phases

| Phase | Scope | Acceptance |
|---|---|---|
| 1 ✅ code | Scaffold, background recording with screen locked, STT, playback, SQLite | Record 60 s with the phone locked and get an accurate transcript |
| 2 | Session engine, TTS prompts, chimes, silence detection, voice commands, earbud controls | A full 10-min session runs locked, hands-free |
| 3 | Feedback engine (JSON), retry loop with deltas, metrics | Spoken feedback ≤ 25 s: 1 strength, 1 fix, "Try it again"; delta on retry |
| 4 | Curriculum, scenario bank (50+), spaced-repetition scheduler | Weak skills resurface; sessions interleave skills |
| 5 | Role-play, trends dashboard, settings | Multi-turn skeptical-exec role-play with debrief; 30/90-day charts |

## File structure

Built in Phase 1 (✅); planned for later phases (→ P*n*).

```
cadence/
├─ AGENTS.md                    architecture, commands, conventions (read first)
├─ docs/PLAN.md                 this file
├─ app.json                     Expo config: background audio, mic service, plugins
├─ eas.json                     EAS build profiles (development / preview / production)
├─ assets/sounds/               generated cue + keep-alive WAVs ✅
├─ scripts/generate-sounds.mjs  deterministic cue generator ✅
└─ src/
   ├─ app/                      Expo Router routes only; thin screens
   │  ├─ _layout.tsx            DB init; transcribe backlog on foreground ✅
   │  ├─ (tabs)/index.tsx       Practice: mic check ✅ → "Start walk" (P2)
   │  ├─ (tabs)/history.tsx     recordings list ✅ → Today screen (P3)
   │  ├─ (tabs)/settings.tsx    API key, STT model ✅ → full settings (P5)
   │  ├─ (tabs)/trends.tsx      → P5     (tabs)/skills.tsx → P4/P5
   │  └─ attempt/[id].tsx       transcript + playback ✅
   ├─ audio/                    the ONLY code that imports expo-audio
   │  ├─ audioMode.ts           session config (play+record, background, exclusive) ✅
   │  ├─ recorder.ts            one answer → .m4a, native auto-stop ✅
   │  ├─ cues.ts / sounds.ts    chimes, awaited via native "finished" events ✅
   │  ├─ keepAlive.ts           silent "session bed" + lock-screen media session ✅
   │  ├─ files.ts               relative storage paths (survive iOS container moves) ✅
   │  ├─ permissions.ts         mic + Android notification permission ✅
   │  ├─ tts.ts                 → P2 speak text (OpenAI speech → file → play)
   │  ├─ vad.ts                 → P2 end-of-answer silence detection (2–4 s)
   │  └─ mediaControls.ts       → P2 earbud play/pause = start/stop answer
   ├─ engine/                   hands-free orchestration: ports + state machines
   │  ├─ labTest.ts             Phase 1 mic-check run (unit tested) ✅
   │  ├─ labController.ts       wires real ports; singleton store ✅
   │  ├─ session/planner.ts     → P2 build the 10/15/25/35-min plan
   │  ├─ session/runner.ts      → P2 warm-up → recall → lesson → drills → role-play → close
   │  ├─ voiceCommands.ts       → P2 "repeat", "again", "skip", "harder", "pause", "end session"
   │  └─ roleplay.ts            → P5
   ├─ services/
   │  ├─ openai/api.ts          REST calls (fetch) ✅
   │  ├─ openai/errors.ts       error parsing + classification ✅
   │  ├─ openai/transcription.ts model fallback, params, parsing ✅
   │  ├─ openai/speech.ts       → P2 TTS
   │  ├─ openai/feedback.ts     → P3 structured-JSON feedback
   │  └─ transcriber.ts         attempt → transcript, persisted, deduped ✅
   ├─ feedback/                 → P3 metrics.ts (WPM, fillers, hedges, pauses), spokenFeedback.ts
   ├─ curriculum/               → P4 skills, lessons, scenarios (50+), passages, personas, scheduler.ts
   ├─ db/                       client.ts, migrations.ts, types.ts, repos/* ✅
   ├─ settings/                 settings.ts (typed, validated), secrets.ts (SecureStore) ✅
   ├─ lib/                      pure helpers: time, paths, apiKey ✅
   ├─ ui/                       theme.ts, components.tsx ✅; charts → P5
   └─ __testutils__/            node:sqlite adapter for real-SQLite tests ✅
```

## Data model (SQLite, `expo-sqlite`)

Conventions: timestamps are epoch **milliseconds** (INTEGER). `local_day` is the device-local
`YYYY-MM-DD` at session start, used for streaks and daily trends. Curriculum content (skills,
scenarios, passages, personas) is **static TypeScript data** with stable string ids; the
database stores only ids and results. Migrations are append-only (`PRAGMA user_version`).

### Built in Phase 1 (migration 1)

**settings**: key/value store (value is JSON), typed and validated by `src/settings/settings.ts`.

**sessions**: one walk (or one Phase 1 mic check).
| column | type | notes |
|---|---|---|
| id | INTEGER PK | |
| kind | TEXT | `walk` \| `lab` |
| started_at / ended_at | INTEGER | ms |
| local_day | TEXT | `YYYY-MM-DD`, streaks/trends |
| planned_minutes | INTEGER | 10/15/25/35 |
| status | TEXT | `active` \| `completed` \| `abandoned` (orphans abandoned at app start) |
| focus_skill_id | TEXT | the day's micro-lesson framework; tomorrow's recall target |
| commitment | TEXT | close: the one commitment for today |
| practiced_ms | INTEGER | for "total minutes practiced" |

**attempts**: every spoken answer (recall, drill, retry, role-play turn, commitment).
| column | type | notes |
|---|---|---|
| id | INTEGER PK | |
| session_id | FK → sessions | cascade delete |
| phase | TEXT | `lab` \| `recall` \| `drill` \| `roleplay` \| `close` |
| skill_id / scenario_id | TEXT | static curriculum ids |
| prompt | TEXT | exact prompt spoken |
| retry_of | FK → attempts | links a retry to its first try (for deltas) |
| time_limit_s | INTEGER | e.g. 45 or 60 |
| started_at, duration_ms | INTEGER | |
| audio_uri | TEXT | path **relative to Documents** |
| transcript, words_json | TEXT | `words_json` = word timings when the model returns them |
| stt_model, stt_status, stt_error, stt_updated_at | | `pending` → `processing` → `done` \| `error` |

### Planned

**scores** (P3): one row per scored attempt, the same metrics every time so trends line up.
`attempt_id` PK/FK · `wpm` · `word_count` · `speaking_ms` · `filler_count` · `fillers_per_min` ·
`fillers_json` ({"um":3,…}) · `hedge_count` · `hedges_json` · `longest_pause_ms` ·
`over_limit_s` · `structure` · `clarity` · `concision` · `confidence` (0–5 each) · `strength` ·
`fix` · `spoken_feedback` · `feedback_json` (full LLM output) · `feedback_model` · `created_at`.
Deterministic metrics (WPM, fillers, hedges, pauses, length) are computed locally and unit
tested. The LLM supplies only the judgment scores and the strength/fix wording.

**skill_progress** (P4): spaced-repetition state per skill.
`skill_id` PK · `mastery` (0–1, EWMA of normalised scores) · `ease` · `interval_days` ·
`due_at` · `reps` · `lapses` · `last_score` · `last_practiced_at`. Weak or overdue skills are
picked more often; drills interleave categories.

**roleplays** / **roleplay_turns** (P5): `roleplays(id, session_id, persona_id, scenario_id,
debrief_json)`, `roleplay_turns(id, roleplay_id, turn_index, speaker 'user'|'ai', text,
attempt_id)`. User turns are also `attempts` (phase `roleplay`), so they get scored.

**Derived, not stored:** streak (consecutive `local_day`s with a completed walk), total minutes
(`SUM(practiced_ms)`), and trends (daily averages from `scores ⋈ attempts ⋈ sessions`).

## Key technical decisions (from reading the SDK 58 sources)

1. **Audio is the clock.** React Native Android stops JS `setTimeout`/`setInterval` while the
   activity is paused (screen locked; see `JavaTimerManager.kt`). Every wait in a run is a native
   event: recorder auto-stop (`record({ forDuration })`), cue "finished", HTTP response. Phase 2's
   think timer and silence detection must follow the same rule (see risks).
2. **Session bed.** A looping silent track with lock-screen controls plays for the whole run. On
   iOS it keeps the audio session active between recordings (otherwise the app is suspended
   seconds after the recorder stops). On Android it holds the media-playback foreground service
   so the process isn't frozen while uploading.
3. **expo-audio background recording.** `enableBackgroundRecording` adds `UIBackgroundModes: audio`
   (iOS) and a `microphone`-type foreground service (Android). The recorder is created after
   `setAudioModeAsync({ allowsBackgroundRecording: true })`, and recording starts in the foreground.
4. **API key readable while locked.** It's stored in SecureStore with `AFTER_FIRST_UNLOCK`. The
   default, `WHEN_UNLOCKED`, fails in a pocket.
5. **Model ids are settings, not constants.** The sandbox could not reach OpenAI's docs. STT uses
   `auto`: try `gpt-transcribe` → `gpt-4o-transcribe` → `whisper-1`, remember what works, and
   check with Settings › Test key (GET /v1/models). A disfluent prompt keeps "um/uh" in the
   transcript so filler metrics stay honest.

## Phase 2 risks to spike first

1. **Android mic service lifetime.** expo-audio's `AudioRecordingService` stops when the last
   recorder stops. Android 14+ won't start a microphone foreground service from the background.
   Starting answer #2 with the phone locked may therefore fail. Plan: keep one recorder
   registered (paused) for the whole session so the service persists. Per-answer audio then comes
   from a second recorder, or from `AudioStream` with its WAV file writer. Test this on a device
   before building the engine.
2. **Silence detection without timers.** Polling metering with `setInterval` won't run when the
   screen is locked on Android. Use a native tick instead: either the bed player's
   `playbackStatusUpdate` at `updateInterval: 100`, or `AudioStream` buffer events (which carry
   timestamps).
3. **Earbud play/pause.** expo-audio's lock-screen session toggles the bed player itself. Detect
   that as a "button press" from its status change. If that proves unreliable, write a small
   Expo module (`MPRemoteCommandCenter` / `MediaSession`).
4. **TTS model.** Web search results (not verified against OpenAI's docs) say
   `gpt-4o-mini-tts` / `tts-1` are deprecated with shutdown 2027-01-06, with the Realtime API as
   the path forward. Put TTS behind a provider interface. Cache static prompts and lessons as
   audio files, generated once.
5. **Bluetooth mic routing.** iOS uses the earbud mic over HFP, which lowers playback quality
   while the mic is open. On Android, `MediaRecorder` uses the phone mic unless SCO is started.
   Add a "mic: earbuds / phone" setting.

## Phase 1 on-device acceptance test

A development build is required (Expo Go can't do background audio). Use
`npx eas-cli@latest build --profile development --platform ios|android`, or
`npx expo run:ios --device` on a Mac. Then run `npm start` on the same Wi-Fi.

1. Settings › paste your OpenAI key › **Test key**. Expect "Key works" and the transcription
   models your key can use.
2. Practice › 60s › **Start mic check**, earbuds in.
3. At the rising chime, lock the phone, pocket it and talk for about 60 s. Include a few "um"s
   and a number ("revenue was $4.2 million, up 12%"). Lock *after* the chime: on Android 14+ the
   microphone service has to start while the app is still on screen.
4. At 60 s you hear a falling chime. The phone stays locked. A few seconds later, three rising
   notes mean the transcript is ready (two low notes mean an error).
5. Unlock. **Pass** when the recording is about 60 s (not cut off at lock), the transcript
   matches what you said (numbers right, some fillers kept), and **Play recording** plays it.
6. Also check: on Android, a "Recording audio" notification shows while locked. With no key
   set, the recording is saved as "Not transcribed" and transcribes automatically after you add
   a key and reopen the app. History lists every run.

For a real walk away from your Wi-Fi, use `--profile preview` (JS bundled into the app).
