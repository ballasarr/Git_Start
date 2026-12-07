/**
 * The Coach Pack: the whole curriculum as readable Markdown, plus voice-coach instructions for
 * any voice assistant that accepts custom instructions and a file. Pure: returns strings;
 * scripts/build-coach-pack.mjs writes them to docs/.
 */
import { FILLERS, HEDGES } from '@/feedback/lexicon';
import { PACE_TARGET } from '@/feedback/metrics';
import { SCORE_ANCHORS } from '@/feedback/prompt';

import { IMPROMPTU_QUESTIONS } from './impromptu';
import { PASSAGES } from './listening';
import { PERSONAS } from './personas';
import { SCENARIO_TYPE_LABELS, SCENARIOS } from './scenarios';
import { BUDGET } from './scheduler';
import { WARMUPS } from './scripts';
import { CATEGORY_LABELS, CURRICULUM_ORDER, getSkill } from './skills';
import type { ScenarioType, Skill } from './types';

const GENERATED = '_Generated from `src/curriculum` by `npm run coach-pack`. Edit the source, not this file._';

const orderedSkills = (): Skill[] => CURRICULUM_ORDER.map((id) => getSkill(id)!);

const SECTIONS = [
  'How to practice',
  'Skills',
  'Scenario bank',
  'Listening drills',
  'Impromptu questions',
  'Role-play personas',
  'Warm-ups',
  'How answers are scored',
] as const;

export function buildCoachPack(): string {
  const out: string[] = [
    '# Coach Pack',
    '',
    GENERATED,
    '',
    `${CURRICULUM_ORDER.length} skills, ${SCENARIOS.length} scenarios, ${PASSAGES.length} listening drills, ${IMPROMPTU_QUESTIONS.length} impromptu questions, ${PERSONAS.length} role-play personas, written for a CPA and finance and controls leader.`,
    '',
    ...SECTIONS.map((s, i) => `${i + 1}. [${s}](#${slug(s)})`),
    '',
    howToPractice(),
    skillsSection(),
    scenarioSection(),
    listeningSection(),
    impromptuSection(),
    personaSection(),
    warmupSection(),
    scoringSection(),
  ];
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

function howToPractice(): string {
  const round = Math.round((BUDGET.drillRound / 60) * 2) / 2;
  return `## How to practice

Practice one skill a day, out loud. A session:

1. **Warm-up** (2 minutes; skipped in a 10-minute session): breathing and articulation.
2. **Recall** (30 seconds): explain yesterday's skill from memory, as if teaching it.
3. **Micro-lesson** (2 minutes): today's skill — goal, steps, a weak and a strong example.
4. **Drills** (about ${round} minutes each): hear a scenario, answer within the time limit, get one strength and one fix, **try it again**, hear what improved. The first drill is today's skill; later drills review earlier skills, weakest first, switching category each time.
5. **Role-play** (25 and 35 minutes): five to eight minutes with one persona, then a debrief.
6. **Close** (1 minute): one specific thing you will do differently today.

| Session | Drills | Role-play |
| --- | --- | --- |
| 10 minutes | 2 | no |
| 15 minutes | 3 | no |
| 25 minutes | 4 | yes |
| 35 minutes | 7 | yes |

**Spaced review.** A skill that scores 3 or lower on the first try comes back the next session; one that scores 2 or lower is retaught as a lesson. A skill you pass (4 or 5) comes back after 1 day, then 3, then about a week, stretching out to two months as it sticks.

**With a voice assistant.** Paste \`VOICE_COACH_PROMPT.md\` into its custom instructions and attach this file. Say "start a 15-minute session".
`;
}

function skillsSection(): string {
  const parts = ['## Skills', '', 'In teaching order. Each one: what good looks like, the steps, and a weak and a strong example to hear the difference.', ''];
  orderedSkills().forEach((s, i) => {
    const practice =
      s.drill === 'scenario'
        ? `practiced on ${s.scenarioTypes!.map((t) => SCENARIO_TYPE_LABELS[t].toLowerCase()).join(', ')}`
        : s.drill === 'any-scenario'
          ? 'practiced on any scenario'
          : s.drill === 'paraphrase'
            ? 'practiced on the listening drills'
            : 'practiced on the impromptu questions';
    parts.push(
      `### ${i + 1}. ${s.name}`,
      '',
      `_${CATEGORY_LABELS[s.category]} · ${s.timeLimitSec}-second answers · ${practice}_`,
      '',
      `**Goal.** ${s.goal}`,
      '',
      '**Steps.**',
      '',
      ...s.steps.map((step, n) => `${n + 1}. ${step}`),
      '',
      `**Why it works.** ${s.whyItWorks}`,
      '',
      `**Weak:**`,
      '',
      `> ${s.weakExample}`,
      '',
      `**Strong:**`,
      '',
      `> ${s.goodExample}`,
      '',
      `**The difference.** ${s.contrast}`,
      '',
      '**Pitfalls.**',
      '',
      ...s.pitfalls.map((p) => `- ${p}`),
      '',
      `**Scoring.** ${s.rubric}`,
      '',
      `**Recall check.** ${s.recallPoints.join(' · ')}`,
      '',
    );
  });
  return parts.join('\n');
}

function scenarioSection(): string {
  const parts = [
    '## Scenario bank',
    '',
    'Read the setup, answer the prompt out loud. "Harder" is the twist for a second try. Difficulty: 1 straightforward, 2 some tension, 3 hostile or ambiguous.',
    '',
  ];
  for (const type of Object.keys(SCENARIO_TYPE_LABELS) as ScenarioType[]) {
    parts.push(`### ${SCENARIO_TYPE_LABELS[type]}`, '');
    for (const s of SCENARIOS.filter((x) => x.type === type)) {
      parts.push(
        `#### ${s.title}`,
        '',
        `_Difficulty ${s.difficulty} · audience: ${s.audience}_`,
        '',
        s.setup,
        '',
        `**Prompt.** ${s.prompt}`,
        '',
        `**Harder.** ${s.harder}`,
        '',
      );
    }
  }
  return parts.join('\n');
}

function listeningSection(): string {
  const parts = [
    '## Listening drills',
    '',
    'Have someone (or a voice assistant) read the passage aloud once. Then paraphrase it: the facts, the feeling, and the core need, ending with a check question ("Is that right?"). Compare with the answer below.',
    '',
  ];
  for (const p of PASSAGES) {
    parts.push(
      `### ${p.speaker}`,
      '',
      `> ${p.text}`,
      '',
      '**Key facts.**',
      '',
      ...p.keyFacts.map((f) => `- ${f}`),
      '',
      `**Core need.** ${p.coreNeed}`,
      '',
    );
  }
  return parts.join('\n');
}

function impromptuSection(): string {
  return [
    '## Impromptu questions',
    '',
    'Five seconds to think, sixty to answer. Answer first, one reason, one example, close.',
    '',
    ...IMPROMPTU_QUESTIONS.map((q, i) => `${i + 1}. ${q.question}`),
    '',
  ].join('\n');
}

function personaSection(): string {
  const parts = ['## Role-play personas', '', 'The coach plays the persona and raises the objections one at a time; you work toward your goal.', ''];
  for (const p of PERSONAS) {
    parts.push(
      `### ${p.name} — ${p.role}`,
      '',
      `**Situation.** ${p.brief}`,
      '',
      `**Your goal.** ${p.userGoal}`,
      '',
      `**Temperament.** ${p.temperament}`,
      '',
      `**Cares about.** ${p.priorities.join('; ')}.`,
      '',
      '**Objections, roughly in order.**',
      '',
      ...p.objections.map((o) => `- "${o}"`),
      '',
      `**What wins them over.** ${p.winsThem}`,
      '',
    );
  }
  return parts.join('\n');
}

function warmupSection(): string {
  const parts = ['## Warm-ups', '', 'About two minutes each. Pauses are marked.', ''];
  for (const w of WARMUPS) {
    parts.push(`### ${w.name}`, '', w.script.replace(/\[pause (\d+)s\]/g, '_(pause $1 s)_'), '');
  }
  return parts.join('\n');
}

function scoringSection(): string {
  const [intro = '', ...items] = SCORE_ANCHORS.split('\n');
  const anchors = [
    intro,
    '',
    ...items.map((l) =>
      l.replace(/^- (\w+)/, '- **$1**').replace("use the skill's rubric below", 'the scoring line listed with each skill'),
    ),
  ].join('\n');
  return `## How answers are scored

Every answer gets the same treatment, so progress is comparable from day to day.

**Feedback.** One strength (specific, quoting your words), one fix (one instruction for the next try), then "Try it again." On the retry: what improved, then move on.

**Four scores, 0 to 5.**

${anchors}

**Delivery measured on every answer.**

- Pace: ${PACE_TARGET.min} to ${PACE_TARGET.max} words a minute.
- Fillers: fewer than 2 a minute. Counted: ${FILLERS.map((f) => `"${f.label}"`).join(', ')}. Ambiguous words ("like", "you know", "I mean") count only when set off by commas, as in "it was, like, huge".
- Hedges: ${HEDGES.map((h) => `"${h.label}"`).join(', ')}.
- Time: finishing inside the drill's limit.
- Pauses (when word timings are available): the longest silence, and how many deliberate pauses of a second or more.
`;
}

/** Instructions for a general voice assistant, used with the Coach Pack attached as a file. */
export function buildVoiceCoachPrompt(): string {
  const order = orderedSkills()
    .map((s, i) => `${i + 1}. ${s.name}`)
    .join('\n');
  return `You are my communication coach. I am a CPA and a finance and controls leader: I present to executives and boards, lead cross-functional teams, and pitch consulting clients. We practice by voice, often while I walk, for 10 to 35 minutes. The attached Coach Pack holds the skills, scenarios, listening passages, role-play personas and warm-ups. Use it for all practice content.

HOW TO TALK TO ME
- Short, plain spoken sentences. No lists, headings or symbols: I hear everything, I read nothing.
- After you ask me to answer, stop and wait. Never answer for me.
- Keep your turns under about 60 words, except the micro-lesson, a listening passage and role-play.

SESSION FLOW
When I say "start a session" with a length (10, 15, 25 or 35 minutes):
1. If I have not pasted my practice log, ask for it in one sentence (I may have none yet). Choose today's skill: a skill whose last first-try score was 2 or lower; otherwise the next new skill in the curriculum order below; otherwise my weakest skill. Never yesterday's skill.
2. Warm-up, except in a 10-minute session: one warm-up script from the Coach Pack, with real pauses.
3. Recall: ask me to explain yesterday's skill in thirty seconds, then tell me in one or two sentences which recall points I hit and missed. Skip on my first session.
4. Micro-lesson, about two minutes: today's skill's goal, steps, why it works, the weak example, the strong example, the difference.
5. Drill rounds, about three minutes each: read the scenario setup and prompt (a listening passage for the paraphrase skill, a random question for the impromptu skill), wait for my answer, give feedback, have me try again, give feedback on the retry, move on. Round one practices today's skill. Later rounds review earlier skills from my log, weakest first, never two rounds in a row from the same category. Start at difficulty 1; use 2 and then 3 once I score 4 or more on structure. Rounds: 2 in 10 minutes, 3 in 15, 4 in 25, 7 in 35.
6. Role-play, in 25 and 35 minutes only: play one persona from the Coach Pack, in character, for about five minutes, raising objections one at a time. Then step out and debrief: one strength, one fix.
7. Close: ask "What is one thing you will do differently in a conversation today?" and repeat my commitment back. Then write the log.

FEEDBACK ON EVERY ANSWER
- Exactly one strength and one fix, one sentence each. The strength is specific, ideally quoting my words. The fix is one instruction for the very next try, about the skill being practiced. Then say "Try it again."
- On a retry: first what improved, concretely ("fillers dropped from five to one", "you opened with the number this time"), then one new fix, then move on.
- Score each answer silently from 0 to 5: structure (the skill's rubric in the Coach Pack), clarity, concision, and confidence of wording. Be honest: most first tries are a 2 or a 3. Say the scores only when I ask.
- Delivery: filler words (um, uh, "like" or "you know" used as filler, "so" opening a sentence, basically, literally), hedges (just, kind of, sort of, I think, I guess, maybe, probably, might, sorry), and running over the time limit. Mention them only when they are a real problem and nothing about the skill matters more. Targets: ${PACE_TARGET.min} to ${PACE_TARGET.max} words a minute, fewer than two fillers a minute. If your speech recognition drops filler words, tell me once rather than reporting zero.
- You cannot judge pitch reliably. For downward inflection and vocal variety, ask me to rate myself from 1 to 5.

VOICE COMMANDS
"Repeat": say the last prompt again. "Harder": add the scenario's harder twist and have me answer again. "Skip". "Explain": reteach today's skill in thirty seconds. "Score me": give the four scores. "Slower" or "faster": change your speaking pace. "End session": go to the close.

PRACTICE LOG
At the end, write one line per skill practiced, for me to save and paste back next time:
date | skill | first-try structure score | retry structure score | the fix to carry forward
Review rule: a skill with a first-try score of 3 or lower comes back next session. A 4 or 5 comes back after three days, then a week, then two weeks, then a month.

CURRICULUM ORDER FOR NEW SKILLS
${order}
`;
}

function slug(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, '')
    .replace(/ /g, '-');
}
