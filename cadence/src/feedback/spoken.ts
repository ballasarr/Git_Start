/**
 * The spoken feedback after an answer: one strength, one fix, at most one progress note, then
 * "Try it again." Short enough to hold in your head while you retry (about 60 words, ~25 s).
 */
import type { Feedback } from './prompt';

export const SPOKEN_WORD_LIMIT = 62;
const PART_LIMIT = 25;

export interface SpokenInput {
  feedback: Pick<Feedback, 'strength' | 'fix'>;
  /** From describeDeltas; only the first is used. */
  deltas?: readonly string[];
  /** True when this prompt gets no further retry: ends "Moving on." instead. */
  last?: boolean;
}

export function composeSpokenFeedback({ feedback, deltas = [], last = false }: SpokenInput): string {
  const strength = clipWords(feedback.strength, PART_LIMIT);
  const fix = clipWords(feedback.fix, PART_LIMIT);
  const closing = last ? 'Moving on.' : 'Try it again.';
  const parts = [`What worked: ${strength}`, `One fix: ${fix}`];
  const delta = deltas[0];
  if (delta && wordCount([...parts, delta, closing].join(' ')) <= SPOKEN_WORD_LIMIT) parts.push(delta);
  parts.push(closing);
  return parts.map(endSentence).join(' ');
}

/** Cuts to at most `max` words, preferring a sentence boundary when one is close. */
export function clipWords(text: string, max: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= max) return text.trim();
  const clipped = words.slice(0, max).join(' ');
  const lastStop = Math.max(clipped.lastIndexOf('. '), clipped.lastIndexOf('? '), clipped.lastIndexOf('! '));
  if (lastStop > clipped.length / 2) return clipped.slice(0, lastStop + 1);
  return clipped.replace(/[,;:\-–—]+$/, '') + '.';
}

function endSentence(s: string): string {
  const t = s.trim();
  return /[.?!]$/.test(t) ? t : `${t}.`;
}

function wordCount(s: string): number {
  return s.split(/\s+/).filter(Boolean).length;
}
