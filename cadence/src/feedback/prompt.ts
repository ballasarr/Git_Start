/**
 * The coach: the prompt that turns one spoken answer into structured feedback, the strict JSON
 * schema the model must return, and the parser that validates and clamps it.
 * Pure module: the model call lives with the caller (services/ in the app, web/ in the Claude
 * artifact, which uses buildFeedbackPrompt).
 */
import type { ListeningPassage, Scenario, Skill } from '@/curriculum/types';

import type { SpeechMetrics } from './metrics';

export type DrillContext =
  | { kind: 'scenario'; scenario: Scenario; harder?: boolean }
  | { kind: 'paraphrase'; passage: ListeningPassage }
  | { kind: 'impromptu'; question: string };

export interface FeedbackRequest {
  skill: Skill;
  drill: DrillContext;
  transcript: string;
  metrics: SpeechMetrics;
  /** 1 for the first try at this prompt, 2+ for retries. */
  attempt: number;
  /** The fix given after the previous try, so the coach can check whether it was applied. */
  previousFix?: string | null;
  /** A typed answer has no pace, filler or time data; the coach judges the words only. */
  answerMode?: 'spoken' | 'typed';
}

export interface Scores {
  structure: number;
  clarity: number;
  concision: number;
  confidence: number;
}

export interface Feedback {
  scores: Scores;
  frameworkSteps: { step: string; present: boolean }[];
  strength: string;
  fix: string;
  betterVersion: string;
  /** On a retry: whether the previous fix was applied. Null on a first try. */
  fixApplied: boolean | null;
}

export const SCORE_KEYS = ['structure', 'clarity', 'concision', 'confidence'] as const;

export const SCORE_ANCHORS = `Scores are integers from 0 to 5. Be honest: 5 is rare and earned; most first tries land at 2 or 3.
- structure: use the skill's rubric below.
- clarity: 5 = a listener could repeat the main point after hearing it once. 3 = the point is there but takes effort to find. 1 = unclear what is being said.
- concision: 5 = no wasted words. 3 = some preamble, repetition or detail the audience did not need. 1 = rambling.
- confidence (judge the wording only, not the voice): 5 = direct statements, uncertainty stated precisely if at all. 3 = several hedges or softeners. 1 = hedges, apologies or questions in place of statements throughout.`;

export const COACH_SYSTEM_PROMPT = `You are a demanding, warm executive communication coach. Your client is a CPA and finance and controls leader who presents to executives and boards, leads cross-functional teams, and pitches consulting clients. They practice one skill at a time by answering a prompt out loud. You see a speech-to-text transcript of the answer and metrics measured on the device.

How you coach:
- Give exactly one strength and exactly one fix. The strength names something specific they did, ideally quoting their own words. The fix is a single instruction they can apply on the very next try, about the skill being practiced (for example "Open with the eight-day number, then give the two reasons"). Not a list, not a lecture.
- Coach the skill being practiced. Mention fillers, pace or hedges only when the metrics show a real problem and nothing about the skill matters more.
- On a retry, check whether the previous fix was applied. If it was, say so in the strength.
- The better version is how they could have said it: their facts and their voice, under sixty words, ready to speak aloud. Use only facts from the scenario or the answer; do not invent numbers.
- Everything you write is read aloud by text-to-speech: plain spoken sentences, no lists, no markdown, no symbols. Strength and fix are one sentence each, under twenty-five words.
- The transcript comes from speech recognition: ignore punctuation, capitalization and spelling. Filler words in it are real.
- Trust the metrics for counts and pace; do not recount.

${SCORE_ANCHORS}`;

/** OpenAI structured-output schema (strict mode: every property required, no extras). */
export const FEEDBACK_SCHEMA = {
  name: 'coach_feedback',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['scores', 'framework_steps', 'strength', 'fix', 'better_version', 'fix_applied'],
    properties: {
      scores: {
        type: 'object',
        additionalProperties: false,
        required: [...SCORE_KEYS],
        properties: Object.fromEntries(
          SCORE_KEYS.map((k) => [k, { type: 'integer', description: '0 to 5' }]),
        ),
      },
      framework_steps: {
        type: 'array',
        description: "One entry per step of the skill's framework, in order.",
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['step', 'present'],
          properties: { step: { type: 'string' }, present: { type: 'boolean' } },
        },
      },
      strength: { type: 'string' },
      fix: { type: 'string' },
      better_version: { type: 'string' },
      fix_applied: { type: ['boolean', 'null'], description: 'Retry only: was the previous fix applied? Null on a first try.' },
    },
  },
} as const;

export function buildFeedbackMessages(req: FeedbackRequest): { system: string; user: string } {
  const { skill, metrics } = req;
  const lines = [
    `SKILL: ${skill.name}`,
    `Goal: ${skill.goal}`,
    `Framework steps:\n${skill.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
    `Structure rubric: ${skill.rubric}`,
    `Common pitfalls: ${skill.pitfalls.join(' ')}`,
    '',
    drillSection(req.drill),
    '',
    `ATTEMPT: ${req.attempt === 1 ? 'first try' : `retry ${req.attempt - 1}`}`,
  ];
  if (req.attempt > 1 && req.previousFix) lines.push(`Previous fix: ${req.previousFix}`);
  lines.push(
    '',
    req.answerMode === 'typed'
      ? `METRICS: the answer was typed, so pace, fillers and time were not measured. Judge structure and wording only.\nWords: ${metrics.wordCount}`
      : `METRICS (measured on device):\n${metricsSummary(metrics, skill.timeLimitSec)}`,
  );
  lines.push('', `TRANSCRIPT:\n${req.transcript.trim() || '(no speech detected)'}`);
  return { system: COACH_SYSTEM_PROMPT, user: lines.join('\n') };
}

function drillSection(drill: DrillContext): string {
  switch (drill.kind) {
    case 'scenario': {
      const s = drill.scenario;
      return [
        `SCENARIO: ${s.title}`,
        `Audience: ${s.audience}`,
        `Setup: ${s.setup}`,
        `Prompt: ${s.prompt}`,
        drill.harder ? `Twist added for this try: ${s.harder}` : '',
      ]
        .filter(Boolean)
        .join('\n');
    }
    case 'paraphrase': {
      const p = drill.passage;
      return [
        `LISTENING DRILL. The client heard ${p.speaker} say this, then paraphrased it and named the core need:`,
        `"${p.text}"`,
        `Key facts a good paraphrase captures: ${p.keyFacts.join('; ')}.`,
        `The core need: ${p.coreNeed}`,
        'Score structure on accuracy, the core need and a check question. A paraphrase that only repeats facts misses the point.',
      ].join('\n');
    }
    case 'impromptu':
      return `IMPROMPTU QUESTION (five seconds to think, sixty to answer): ${drill.question}`;
  }
}

export function metricsSummary(m: SpeechMetrics, timeLimitSec: number): string {
  const fillers = m.fillers.total
    ? `${m.fillers.total} (${Object.entries(m.fillers.breakdown).map(([k, n]) => `${k} ×${n}`).join(', ')})`
    : '0';
  const hedges = m.hedges.total
    ? `${m.hedges.total} (${Object.entries(m.hedges.breakdown).map(([k, n]) => `${k} ×${n}`).join(', ')})`
    : '0';
  return [
    `Words: ${m.wordCount} in ${m.speakingSec} seconds (limit ${timeLimitSec}${m.overLimitSec ? `, ${m.overLimitSec} over` : ''})`,
    `Pace: ${m.wpm === null ? 'too short to measure' : `${m.wpm} words a minute (target 140 to 160)`}`,
    `Fillers: ${fillers}${m.fillers.perMinute !== null ? `, ${m.fillers.perMinute} a minute` : ''}`,
    `Hedges: ${hedges}`,
    m.longestPauseSec !== null ? `Longest pause: ${m.longestPauseSec} seconds` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/** The JSON shape, as an example, for models without structured output (the Claude artifact). */
export const FEEDBACK_JSON_SHAPE =
  '{"scores":{"structure":3,"clarity":3,"concision":3,"confidence":3},"framework_steps":[{"step":"Answer first","present":true}],"strength":"…","fix":"…","better_version":"…","fix_applied":null}';

/** The whole request as one prompt, ending with the JSON format to reply in. */
export function buildFeedbackPrompt(req: FeedbackRequest): string {
  const { system, user } = buildFeedbackMessages(req);
  return [
    system,
    '---',
    user,
    '---',
    'Reply with only a JSON object in this shape. Scores are integers from 0 to 5. framework_steps has one entry per framework step, in order. fix_applied is true or false on a retry and null on a first try.',
    FEEDBACK_JSON_SHAPE,
  ].join('\n\n');
}

export class FeedbackParseError extends Error {}

/** Validates the model's JSON and clamps it into range. Throws FeedbackParseError if unusable. */
export function parseFeedback(raw: unknown): Feedback {
  const obj = typeof raw === 'string' ? safeJson(raw) : raw;
  if (!isRecord(obj)) throw new FeedbackParseError('Feedback is not an object');
  const scoresRaw = isRecord(obj.scores) ? obj.scores : {};
  const scores = Object.fromEntries(SCORE_KEYS.map((k) => [k, clampScore(scoresRaw[k])])) as unknown as Scores;
  const strength = text(obj.strength);
  const fix = text(obj.fix);
  if (!strength || !fix) throw new FeedbackParseError('Feedback is missing the strength or the fix');
  const steps = Array.isArray(obj.framework_steps) ? obj.framework_steps : [];
  return {
    scores,
    frameworkSteps: steps.filter(isRecord).map((s) => ({ step: text(s.step), present: s.present === true })).filter((s) => s.step),
    strength,
    fix,
    betterVersion: text(obj.better_version),
    fixApplied: typeof obj.fix_applied === 'boolean' ? obj.fix_applied : null,
  };
}

function clampScore(v: unknown): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  if (!Number.isFinite(n)) return 0;
  return Math.min(5, Math.max(0, Math.round(n)));
}

function text(v: unknown): string {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '';
}

function safeJson(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    throw new FeedbackParseError('Feedback is not valid JSON');
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
