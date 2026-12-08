# Cadence

A personal communication coach: daily spoken practice, one skill at a time, with short
feedback and spaced review. Written for a CPA and finance and controls leader.

- **Use it in Claude:** open [Cadence coach](https://claude.ai/artifact/AxP4sJtEHfwuqbvnvuL9Bb) and
  press Start session. Speak your answers in desktop Chrome or the Claude desktop app; on a
  phone, use the keyboard's microphone or type. Claude gives the feedback; progress is saved
  privately. Build it with `npm run web` (source in `web/`).
- **Or in any voice assistant:** [`docs/COACH_PACK.md`](docs/COACH_PACK.md) has the whole
  curriculum (26 skills, 56 scenarios, listening drills, impromptu questions, role-plays).
  Paste [`docs/VOICE_COACH_PROMPT.md`](docs/VOICE_COACH_PROMPT.md) into a voice assistant's
  custom instructions, attach the Coach Pack, and say "start a 15-minute session".
- **Plan, file structure, data model, status:** [`docs/PLAN.md`](docs/PLAN.md)
- **Architecture, commands, conventions:** [`AGENTS.md`](AGENTS.md)

Quick start for the paused Expo app (needs a development build, not Expo Go):

```bash
npm install
npm run check                       # typecheck + lint + tests + coach-pack freshness
npx eas-cli@latest build --profile development --platform ios   # or android
npm start                           # then open the dev build on your phone
```
