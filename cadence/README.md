# Cadence

A personal, voice-first communication coach you use on a walk: phone locked, earbuds in,
hands-free.

- **Plan, file structure, data model, phase status:** [`docs/PLAN.md`](docs/PLAN.md)
- **Architecture, commands, conventions:** [`AGENTS.md`](AGENTS.md)

Quick start (needs a development build; Expo Go can't do background audio):

```bash
npm install
npm run check                       # typecheck + lint + unit tests
npx eas-cli@latest build --profile development --platform ios   # or android
npm start                           # then open the dev build on your phone
```
