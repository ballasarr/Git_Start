/**
 * Recall check: at the start of a session you explain yesterday's framework from memory, and
 * the coach says which key points you covered. Pure: builds the prompt, parses the reply.
 */
import type { Skill } from '@/curriculum/types';

export interface RecallResult {
  /** One entry per recall point, in order. */
  covered: boolean[];
  /** One sentence: what to remember next time, or praise. */
  note: string;
}

export function buildRecallPrompt(skill: Skill, transcript: string): string {
  const n = skill.recallPoints.length;
  return [
    'A learner is recalling a communication framework from memory, in about thirty seconds, as if teaching it to a colleague.',
    `Framework: ${skill.name}`,
    `The points a good recall covers:\n${skill.recallPoints.map((p, i) => `${i + 1}. ${p}`).join('\n')}`,
    `Their recall (speech-to-text; ignore punctuation and filler words):\n"${transcript.trim() || '(nothing said)'}"`,
    'For each point, decide whether they got its substance across, in any words. Then write one warm, specific sentence under twenty-five words: the main thing to remember next time, or praise if they covered everything. Plain spoken English, no lists.',
    `Reply with only JSON: {"covered": [${Array.from({ length: n }, () => 'true or false').join(', ')}], "note": "…"} with exactly ${n} booleans.`,
  ].join('\n\n');
}

export function parseRecall(raw: unknown, pointCount: number): RecallResult {
  const obj = typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const list = Array.isArray(obj.covered) ? obj.covered : [];
  const covered = Array.from({ length: pointCount }, (_, i) => list[i] === true);
  const note = typeof obj.note === 'string' ? obj.note.replace(/\s+/g, ' ').trim() : '';
  return { covered, note };
}
