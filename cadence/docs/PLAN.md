# Cadence: build plan, file structure and data model

Cadence is a personal communication coach for a CPA and finance and controls leader: daily
spoken practice, one skill at a time, with short feedback and spaced review.

## Direction: content first

The coaching matters more than the channel. Work goes into the curriculum, the feedback and the
review schedule, which are channel-independent. Delivery stays simple.

**Chosen channel: a page inside Claude** ([Cadence coach](https://claude.ai/artifact/AxP4sJtEHfwuqbvnvuL9Bb), built from `web/`).
Claude gives the feedback, so there is no API key and nothing to install. Speech-to-text and
read-aloud work in desktop Chrome and the Claude desktop app; on a phone the answer comes from
the keyboard microphone or typing. Progress is saved privately per person. The Coach Pack still
works in any voice assistant. The Expo app is kept but paused; locked-phone, hands-free walking
mode is deferred, and may never be built.

| Step | Scope | Status |
|---|---|---|
| A. Content | 26 skills (10 categories) with lessons and examples, 56 scenarios (7 types × 3 difficulties), 8 listening passages, 25 impromptu questions, 5 role-play personas, 3 warm-ups, lesson and close scripts | ✅ built, integrity-tested |
| B. Coaching logic | Delivery metrics (WPM, fillers, hedges, pauses, time), coach prompt + strict JSON schema + parser, per-skill quality score, retry deltas, spoken feedback (≤ 62 words), spaced-repetition scheduler and session planner | ✅ built, unit-tested; not yet wired into screens |
| C. Coach Pack | `docs/COACH_PACK.md` (the whole curriculum, readable) and `docs/VOICE_COACH_PROMPT.md` (instructions for a voice assistant). Generated: `npm run coach-pack` | ✅ usable today |
| D. Simple practice loop | The Claude page (`web/`): Today plan from `planSession` → warm-up → recall → lesson → drills (answer → feedback → retry with deltas) → close; Progress (mastery, due dates, practise any skill) and Settings. Saved state in `src/coach/state.ts` | ✅ built, browser-tested with a mocked runtime; not yet used for real |
| E. Role-play and trends | Multi-turn persona role-play with debrief (`src/feedback/roleplay.ts`) ✅ in the page; 30/90-day trend charts | role-play ✅, trends later |
| F. Hands-free walk mode | The old Phase 2: locked phone, TTS prompts, silence detection, voice commands, earbud controls (risks below) | deferred |

Already built (old Phase 1, code complete, not yet device-tested): Expo app, recording, OpenAI
transcription with model fallback, playback, SQLite history, settings with the key in
SecureStore. Its on-device test is at the end of this file. It is paused while the Claude page
is the channel.

### The Claude page (`web/`)

`npm run web` bundles `web/app.ts` with esbuild and inlines it into `web/page.html`, writing
`web/dist/index.html` (gitignored). It is published as a Claude artifact that declares five
capabilities: `sample` (Claude's feedback, recall check, role-play, debrief), `dictation`,
`tts` (read-aloud), `db` and `user`. Every capability may be missing, and the page still works:

| Missing | What happens |
|---|---|
| `sample` | Drills end in a self-check (tick the steps you hit, read a strong version); role-play lists the objections to practise |
| `dictation` (phones, Safari, Firefox) | The answer box asks for the keyboard microphone or typing; Settings says which, so timing and filler counts are only used for speech |
| `tts` | Nothing is read aloud; everything is on screen |
| `db` | The session runs but is not saved, and the summary says so |

Saved data lives under `data/users/<uid>/coach` (the `CoachState`: skill progress, content
usage, settings) and its `sessions` subcollection (one `SessionRecord` per session). Both paths
are private to each person.

## File structure

Built (✅); planned (→ step).

```
cadence/
├─ AGENTS.md                    architecture, commands, conventions (read first)
├─ docs/PLAN.md                 this file
├─ docs/COACH_PACK.md           generated: the curriculum as one readable document ✅
├─ docs/VOICE_COACH_PROMPT.md   generated: voice-assistant coach instructions ✅
├─ app.json / eas.json          Expo config and build profiles ✅
├─ assets/sounds/               generated cue + keep-alive WAVs ✅
├─ scripts/generate-sounds.mjs  deterministic cue generator ✅
├─ scripts/build-coach-pack.mjs writes the two generated docs (`--check` in `npm run check`) ✅
├─ scripts/build-web.mjs        bundles the Claude page into web/dist/index.html ✅
├─ web/                         the Claude page ✅
│  ├─ page.html                 markup and styles; the bundle goes in at <!--APP-->
│  ├─ app.ts                    screens, session runner, answer box, saving
│  └─ claude.ts                 typed access to the Claude runtime (capability())
└─ src/
   ├─ curriculum/               static content + the scheduler (pure, no React Native) ✅
   │  ├─ types.ts               Skill, Scenario, ListeningPassage, Persona, Warmup
   │  ├─ skills.ts              26 skills, CURRICULUM_ORDER, CATEGORY_LABELS
   │  ├─ scenarios.ts           56 scenarios with a "harder" twist each
   │  ├─ listening.ts           paraphrase-drill passages (facts, core need)
   │  ├─ impromptu.ts           impromptu questions
   │  ├─ personas.ts            role-play counterparts
   │  ├─ scripts.ts             warm-ups, recall prompt, lessonScript(), close
   │  ├─ scheduler.ts           SM-2 progress, focus skill, interleaved drills, planSession(), planSkillPractice()
   │  └─ coachPack.ts           Markdown builders for the generated docs
   ├─ feedback/                 per-answer evaluation (pure) ✅
   │  ├─ lexicon.ts             filler and hedge patterns
   │  ├─ metrics.ts             WPM, fillers/min, hedges/100 words, pauses, over-limit
   │  ├─ prompt.ts              coach system prompt, JSON schema, parseFeedback()
   │  ├─ score.ts               answerQuality() 0..1 for the scheduler
   │  ├─ deltas.ts              "Fillers dropped from 7 to 2."
   │  ├─ spoken.ts              strength + fix + delta + "Try it again."
   │  ├─ recall.ts              recall check prompt + parser
   │  └─ roleplay.ts            persona rules, chat turns, reply clean-up, debrief
   ├─ coach/state.ts            saved state for the page: settings, progress, session records ✅
   ├─ app/                      Expo Router screens; thin
   │  ├─ (tabs)/index.tsx       mic check ✅ → Today: practice loop (D)
   │  ├─ (tabs)/history.tsx     recordings ✅ → scores per attempt (D)
   │  ├─ (tabs)/settings.tsx    API key, STT model ✅ → feedback model (D)
   │  └─ attempt/[id].tsx       transcript + playback ✅ → feedback (D)
   ├─ services/openai/          api.ts, errors.ts, transcription.ts ✅ → feedback.ts (D)
   ├─ services/transcriber.ts   attempt → transcript, persisted, deduped ✅
   ├─ audio/                    the ONLY code that imports expo-audio ✅
   ├─ engine/                   labTest.ts + labController.ts (mic check) ✅
   ├─ db/                       client.ts, migrations.ts, types.ts, repos/* ✅
   ├─ settings/                 settings.ts, secrets.ts ✅
   ├─ lib/ ui/ __testutils__/   helpers, theme/components, node:sqlite adapter ✅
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

**scores** (D): one row per scored attempt, the same metrics every time so trends line up.
`attempt_id` PK/FK · `wpm` · `word_count` · `speaking_ms` · `filler_count` · `fillers_per_min` ·
`fillers_json` ({"um":3,…}) · `hedge_count` · `hedges_json` · `longest_pause_ms` ·
`over_limit_s` · `structure` · `clarity` · `concision` · `confidence` (0–5 each) · `quality`
(0–1, `answerQuality`) · `strength` · `fix` · `better_version` · `feedback_json` (full LLM
output) · `feedback_model` · `created_at`. Deterministic metrics come from
`feedback/metrics.ts`; the LLM supplies only the judgment scores and the wording.

**skill_progress** (D): spaced-repetition state per skill, mirroring `SkillProgress` in
`curriculum/scheduler.ts`. `skill_id` PK · `mastery` (0–1) · `ease` · `interval_days` · `reps` ·
`lapses` · `sessions` · `last_practiced_day` · `due_day`. Updated once per session per skill
with the quality of the session's first attempt at it.

**content_usage** (D): `content_id` PK · `last_used_at`. Feeds the planner's least-recently-used
rotation of scenarios, passages, questions, personas and warm-ups.

**roleplays** / **roleplay_turns** (E): `roleplays(id, session_id, persona_id, scenario_id,
debrief_json)`, `roleplay_turns(id, roleplay_id, turn_index, speaker 'user'|'ai', text,
attempt_id)`. User turns are also `attempts` (phase `roleplay`), so they get scored.

**Derived, not stored:** streak (consecutive `local_day`s with a completed walk), total minutes
(`SUM(practiced_ms)`), and trends (daily averages from `scores ⋈ attempts ⋈ sessions`).

## Key technical decisions (from reading the SDK 58 sources)

1. **Audio is the clock.** React Native Android stops JS `setTimeout`/`setInterval` while the
   activity is paused (screen locked; see `JavaTimerManager.kt`). Every wait in a run is a native
   event: recorder auto-stop (`record({ forDuration })`), cue "finished", HTTP response. A
   walk mode's think timer and silence detection must follow the same rule (see risks).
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

## Hands-free walk mode: risks to spike first (deferred, step F)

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

## On-device test of the recording foundation (old Phase 1)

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
