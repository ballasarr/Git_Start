// Writes web/dist/skills.html: every skill on one quick-reference poster, grouped by
// category, each with its one-line goal and its steps as a short chain. Run with
// `npm run poster` (tsx loads the TypeScript curriculum), then republish the file.
// `npm run poster -- --pdf` also writes the print-ready A4 PDF (see the end of this file).
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { CATEGORY_LABELS, SKILLS } from '../src/curriculum/skills.ts';

/** The steps of each skill, cut down to what fits on a poster. Every skill needs one. */
const CHAINS = {
  bluf: ['Answer in one sentence', 'Two or three reasons', 'Stop; offer detail'],
  prep: ['Point', 'Reason', 'Example', 'Point again'],
  'what-so-what-now-what': ['What happened', 'So what, for them', 'Now what: action, owner, date'],
  scqa: ['Situation', 'Complication', 'Question', 'Answer'],
  'problem-solution-benefit': ['Problem, in their words', 'Solution', 'Benefit, quantified'],
  'one-idea': ['One idea', 'Full stop', 'Next idea'],
  'cut-hedges': ['Spot just, kind of, I think', 'Delete or quantify', 'Unsure? Say so once, with why'],
  'rule-of-three': ['“Three reasons.”', 'Three parallel points', 'Tie back'],
  'sixty-seconds': ['Answer decided first', 'Up to 3 points, 15 s each', 'Land the close'],
  pace: ['Breathe first', 'Slow on numbers', 'Pause at full stops'],
  'pause-not-filler': ['Feel the “um” coming', 'Close mouth, pause', 'Start clean'],
  'downward-inflection': ['Find the last word', 'Pitch drops', 'Rise only for questions'],
  'vocal-variety': ['Slow and low on the key point', 'Quicker on background', 'Pause around the number'],
  star: ['Situation', 'Task', 'Action, with “I”', 'Result, with a number'],
  abt: ['And: the facts', 'But: the turn', 'Therefore: the decision'],
  paraphrase: ['“So what I’m hearing…”', '“What matters most to you is…”', '“Is that right?”'],
  labeling: ['Hear the feeling', '“It sounds like…”', 'Go quiet'],
  mirroring: ['Last 1–3 key words', 'Repeat, curious', 'Wait'],
  sbi: ['Situation', 'Behavior', 'Impact', '“What’s your view?”'],
  state: ['Share facts', 'Tell your story', 'Ask their view', 'Talk tentatively', 'Invite disagreement'],
  nvc: ['Observation', 'Feeling', 'Need', 'Request'],
  'audience-first': ['What they’re measured on', 'Open with it', 'Link your idea', 'Their words'],
  objections: ['Recommend', '“You might be thinking…”', 'Answer with evidence', 'Restate'],
  monroe: ['Attention', 'Need', 'Satisfaction', 'Visualization', 'Action'],
  'exec-translation': ['The number, rounded', 'What it means', 'The decision', 'Your recommendation'],
  impromptu: ['5 s: pick a structure', 'Answer first', 'Reason and example', 'Restate'],
};

const COACH_URL = 'https://claude.ai/artifact/AxP4sJtEHfwuqbvnvuL9Bb';

const missing = SKILLS.filter((s) => !CHAINS[s.id]).map((s) => s.id);
const extra = Object.keys(CHAINS).filter((id) => !SKILLS.some((s) => s.id === id));
if (missing.length || extra.length) {
  console.error(`Poster chains out of step with the curriculum. Missing: ${missing.join(', ') || 'none'}. Unknown: ${extra.join(', ') || 'none'}.`);
  process.exit(1);
}

const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const groups = Object.entries(CATEGORY_LABELS)
  .map(([cat, label]) => ({ label, skills: SKILLS.filter((s) => s.category === cat) }))
  .filter((g) => g.skills.length);

const skillHtml = (s) => `
      <li>
        <h3>${esc(s.name)}</h3>
        <p>${esc(s.goal)}</p>
        <ol>${CHAINS[s.id].map((step) => `<li>${esc(step)}</li>`).join('')}</ol>
      </li>`;

const groupHtml = (g) => `
  <section class="card">
    <h2>${esc(g.label)} <span>${g.skills.length}</span></h2>
    <ul>${g.skills.map(skillHtml).join('')}
    </ul>
  </section>`;

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cadence skills poster</title>
<meta name="claude:search" content="A one-page quick-reference poster of the ${SKILLS.length} communication skills in the Cadence coaching course, grouped into ${groups.length} categories such as structure, concision, delivery and difficult conversations. Each skill shows a one-line description and its steps as a short chain. It looks like a wall of index cards on white, with serif headings and red arrows between steps. Also a cheat sheet or crib sheet of speaking frameworks.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Source+Serif+4:opsz,wght@8..60,600&display=swap" rel="stylesheet">
<style>
/* Same look as Cadence coach: index cards, Source Serif 4 + Inter, white and ink,
   on-air red #e3120b for the arrows, slate #2e6f8e for counts; night #10191e. */
:root{color-scheme:light dark;
  --bg:light-dark(#ffffff,#10191e);--ink:light-dark(#121212,#eef2f4);--muted:light-dark(#4f5a63,#a9b8c1);
  --red:light-dark(#e3120b,#ff5a4f);--slate:light-dark(#2e6f8e,#7fb8d4);
  --card:light-dark(#fffdf8,#15222a);--rule:light-dark(#e4ecf1,#1f3039);--line:light-dark(#d6dde2,#2a3b45)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.45 Inter,system-ui,sans-serif;overflow-x:clip}
main{max-width:1240px;margin:0 auto;padding:0 max(16px,3vw) 40px}
header{display:flex;flex-wrap:wrap;align-items:end;gap:6px 18px;border-bottom:1px solid var(--line);padding:0 0 14px;margin-bottom:22px}
.tab{background:var(--red);color:#fff;font:600 15px/1 "Source Serif 4",Georgia,serif;padding:14px 14px 12px;align-self:start}
h1,h2,h3{font-family:"Source Serif 4",Georgia,serif;font-weight:600;margin:0}
h1{font-size:clamp(32px,5vw,48px);line-height:1.05;flex-basis:100%;margin-top:14px}
header p{margin:0;color:var(--muted);max-width:68ch}
a{color:var(--slate);font-weight:500}
.wall{columns:340px auto;column-gap:22px}
.card{break-inside:avoid;background:var(--card);border:1px solid var(--line);border-radius:4px;box-shadow:0 1px 0 var(--line),0 10px 24px -18px rgba(0,0,0,.45);margin:0 0 22px}
h2{display:flex;justify-content:space-between;align-items:baseline;font-size:20px;padding:12px 16px 8px;border-bottom:2px solid var(--red)}
h2 span{font:500 14px Inter,sans-serif;color:var(--slate)}
.card>ul{list-style:none;margin:0;padding:0}
.card>ul>li{padding:12px 16px 13px;border-top:1px solid var(--rule)}
.card>ul>li:first-child{border-top:0}
h3{font-size:17px;line-height:1.25}
.card p{margin:3px 0 8px;color:var(--muted)}
ol{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:4px 0;font-weight:600;font-size:14px}
ol li{display:inline-flex;align-items:baseline}
ol li+li::before{content:"→";color:var(--red);font-weight:600;margin:0 7px}
footer{color:var(--muted);font-size:14px;border-top:1px solid var(--line);padding-top:14px}
/* Print: the whole poster on one A4 page, three columns. */
@page{size:A4 portrait;margin:8mm}
@media print{
  :root{--bg:#fff;--ink:#111;--muted:#454d54;--red:#d10f08;--slate:#245a74;--card:#fff;--rule:#e3e8ec;--line:#c4ccd2}
  html,body{background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  body{font-size:7.5pt;line-height:1.24}
  main{max-width:none;padding:0}
  header{align-items:center;gap:.8mm 4mm;padding:0 0 2mm;margin-bottom:3mm}
  .tab{font-size:9pt;padding:2mm 2.4mm 1.6mm;align-self:center}
  h1{font-size:18pt;flex-basis:auto;margin:0}
  header p{flex-basis:100%;max-width:none}
  a{text-decoration:none}
  .wall{columns:3;column-gap:4mm}
  .card{box-shadow:none;border-radius:2px;margin:0 0 2.8mm}
  h2{font-size:10.3pt;padding:1.3mm 2.4mm 1mm;border-bottom-width:1.5px}
  h2 span{font-size:7.5pt}
  .card>ul>li{padding:1.3mm 2.4mm 1.5mm}
  h3{font-size:8.5pt;line-height:1.18}
  .card p{margin:.3mm 0 .9mm}
  ol{font-size:7.2pt;gap:.4mm 0}
  ol li+li::before{margin:0 1.4mm}
  footer{font-size:6.8pt;padding-top:1.5mm}
}
</style>
</head>
<body>
<main>
  <header>
    <span class="tab">Cadence</span>
    <h1>${SKILLS.length} skills at a glance</h1>
    <p>Each card is one family of skills. Under every skill: what good sounds like, then its steps in order. Practise any of them in <a href="${COACH_URL}">Cadence coach</a>.</p>
  </header>
  <div class="wall">${groups.map(groupHtml).join('')}
  </div>
  <footer>From the Cadence curriculum: ${SKILLS.length} skills in ${groups.length} categories.</footer>
</main>
</body>
</html>
`;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'web', 'dist', 'skills.html');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(`wrote web/dist/skills.html (${SKILLS.length} skills, ${Math.round(html.length / 1024)} KB)`);

// `--pdf` also prints the poster to docs/skills-poster-a4.pdf, one A4 page. Needs Playwright
// with Chromium, and the network for the Google Fonts (without it, fallback fonts are used).
if (process.argv.includes('--pdf')) {
  let chromium;
  try {
    ({ chromium } = createRequire(import.meta.url)('playwright'));
  } catch {
    console.error('The PDF needs Playwright: npm install --no-save playwright && npx playwright install chromium');
    process.exit(1);
  }
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(pathToFileURL(out).href, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const pdf = join(root, 'docs', 'skills-poster-a4.pdf');
  await page.pdf({ path: pdf, preferCSSPageSize: true, printBackground: true });
  await browser.close();
  console.log('wrote docs/skills-poster-a4.pdf');
}
