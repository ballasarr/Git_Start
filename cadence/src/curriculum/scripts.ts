/**
 * Spoken session scripts: warm-ups, the recall prompt, the micro-lesson and the close.
 * `[pause Ns]` marks a silence the session runner inserts (a person reading it aloud just pauses).
 */
import type { Skill, Warmup } from './types';

export const WARMUPS: readonly Warmup[] = [
  {
    id: 'warmup-box-breath',
    name: 'Box breathing and crisp consonants',
    script:
      'Let us warm up. Keep walking at an easy pace. Breathe in through your nose for four steps. [pause 4s] Hold for four. [pause 4s] Out through your mouth for four. [pause 4s] Hold for four. [pause 4s] Twice more on your own. [pause 30s] ' +
      'Now loosen your lips with a gentle lip trill, like a motorboat. [pause 5s] ' +
      'Articulation. Say each line after me, crisply. Unique New York. [pause 3s] Unique New York. [pause 3s] Red leather, yellow leather. [pause 3s] The auditor audited the audit. [pause 4s] ' +
      'Last one: say it at an easy pace, and let your voice drop on the final word. Revenue was up. Margin held. Cash is strong. [pause 5s] Good. You are ready.',
  },
  {
    id: 'warmup-hum-steps',
    name: 'Humming and step pacing',
    script:
      'Warm-up. Breathe in for four steps, and out for six. [pause 10s] Again. [pause 10s] ' +
      'Now hum on a comfortable note for five seconds, and feel the buzz in your lips. [pause 6s] Slide the hum up and down, like a siren. [pause 6s] ' +
      'Pacing drill: count from one to twenty, one number per step. That is close to your target speaking pace. [pause 15s] ' +
      'Articulation. A proper copper coffee pot. [pause 3s] Six thick thistle sticks. [pause 3s] Truly rural. [pause 3s] ' +
      'Finish with a full sentence, falling at the end: The close is on track for day five. [pause 4s] Good. Let us begin.',
  },
  {
    id: 'warmup-sirens-consonants',
    name: 'Sirens and consonant drills',
    script:
      'Warm-up. Three slow breaths: in through the nose, out through the mouth, longer out than in. [pause 18s] ' +
      'Vocal sirens on "ng", from low to high and back down. [pause 6s] Once more. [pause 6s] ' +
      'Consonants, sharp and quick: puh, buh, tuh, duh, kuh, guh. [pause 5s] Again, faster. [pause 4s] ' +
      'Now say: Big black bug bit a big black bear. [pause 4s] Then: Which wristwatches are Swiss wristwatches? [pause 4s] ' +
      'Last, a statement with a strong finish: We will hit the forecast. [pause 4s] Good. You are warmed up.',
  },
];

export function recallPrompt(skill: Skill): string {
  return `Quick recall. Yesterday's framework was ${skill.name}. In thirty seconds, explain it as if you were teaching it to someone on your team.`;
}

/** The spoken micro-lesson (about 2 minutes): goal, steps, why, a weak example, a strong one. */
export function lessonScript(skill: Skill): string {
  const steps = skill.steps.map((s, i) => `${ordinal(i + 1)}: ${s}`).join(' ');
  return [
    `Today's framework: ${skill.name}.`,
    skill.goal,
    `It has ${skill.steps.length} parts. ${steps}`,
    skill.whyItWorks,
    `Here is a weak version. [pause 1s] ${skill.weakExample} [pause 1s]`,
    `Now a strong one. [pause 1s] ${skill.goodExample} [pause 1s]`,
    skill.contrast,
  ].join(' ');
}

export const CLOSE_PROMPT =
  'Last step. In one sentence, what is one thing you will do differently in a conversation today? Be specific: who, and what.';

export function commitmentEcho(commitment: string): string {
  return `Your commitment for today: ${commitment.trim()} Good session. Go and do it.`;
}

/** Spoken text with pause markers removed (for display or a reader who pauses naturally). */
export function stripPauses(text: string): string {
  return text.replace(/\s*\[pause \d+s\]\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();
}

function ordinal(n: number): string {
  return ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth'][n - 1] ?? `Step ${n}`;
}
