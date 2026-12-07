// Writes docs/COACH_PACK.md and docs/VOICE_COACH_PROMPT.md from the curriculum source.
// Run with `npm run coach-pack` (tsx loads the TypeScript modules). `--check` fails if the
// committed files are out of date, so CI or `npm run check` can catch a forgotten rebuild.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildCoachPack, buildVoiceCoachPrompt } from '../src/curriculum/coachPack.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outputs = {
  'docs/COACH_PACK.md': buildCoachPack(),
  'docs/VOICE_COACH_PROMPT.md': buildVoiceCoachPrompt(),
};

const check = process.argv.includes('--check');
let stale = false;
for (const [rel, content] of Object.entries(outputs)) {
  const path = join(root, rel);
  if (check) {
    let current = '';
    try {
      current = readFileSync(path, 'utf8');
    } catch {}
    if (current !== content) {
      console.error(`${rel} is out of date. Run: npm run coach-pack`);
      stale = true;
    }
  } else {
    writeFileSync(path, content);
    console.log(`wrote ${rel} (${content.length.toLocaleString()} characters)`);
  }
}
if (stale) process.exit(1);
