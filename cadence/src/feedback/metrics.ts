/**
 * The same delivery metrics for every answer, computed on the device from the transcript
 * (and word timings when the transcription model returns them). Pure module.
 */
import type { TimedWord } from '@/db/types';
import { countWords } from '@/lib/time';

import { countFillers, countHedges, type LexiconCount } from './lexicon';

export interface MetricsInput {
  transcript: string;
  /** Recording length in seconds. */
  durationSec: number;
  /** Word timings, when available (whisper-1 verbose_json). */
  words?: readonly TimedWord[] | null;
  /** The drill's time limit, for the over-limit check. */
  timeLimitSec?: number | null;
}

export interface SpeechMetrics {
  wordCount: number;
  /** Seconds of speech: first word to last word when timings exist, else the recording length. */
  speakingSec: number;
  /** Words per minute, rounded; null when there is too little speech to measure. */
  wpm: number | null;
  fillers: LexiconCount & { perMinute: number | null };
  hedges: LexiconCount & { per100Words: number | null };
  /** Longest silence between two words; null without word timings. */
  longestPauseSec: number | null;
  /** Silences of a second or more between words (deliberate pauses); null without timings. */
  pauseCount: number | null;
  /** Seconds over the time limit (0 when inside it or no limit). */
  overLimitSec: number;
}

export const PACE_TARGET = { min: 140, max: 160 } as const;
/** Below this much speech, rates (WPM, fillers a minute) are noise. */
const MIN_SPEECH_SEC = 5;
const MIN_WORDS = 10;
const PAUSE_SEC = 1;

export function computeMetrics({ transcript, durationSec, words, timeLimitSec }: MetricsInput): SpeechMetrics {
  const wordCount = countWords(transcript);
  const timed = words && words.length > 0 ? words : null;
  const speakingSec = round1(timed ? speechSpan(timed) : Math.max(0, durationSec));
  const measurable = speakingSec >= MIN_SPEECH_SEC && wordCount >= MIN_WORDS;
  const minutes = speakingSec / 60;

  const fillers = countFillers(transcript);
  const hedges = countHedges(transcript);
  const gaps = timed ? pauses(timed) : null;

  return {
    wordCount,
    speakingSec,
    wpm: measurable ? Math.round(wordCount / minutes) : null,
    fillers: { ...fillers, perMinute: measurable ? round1(fillers.total / minutes) : null },
    hedges: { ...hedges, per100Words: wordCount > 0 ? round1((hedges.total / wordCount) * 100) : null },
    longestPauseSec: gaps ? round1(Math.max(0, ...gaps)) : null,
    pauseCount: gaps ? gaps.filter((g) => g >= PAUSE_SEC).length : null,
    overLimitSec: timeLimitSec ? Math.max(0, Math.round(durationSec - timeLimitSec)) : 0,
  };
}

export type PaceBand = 'too-slow' | 'slow' | 'on-target' | 'fast' | 'too-fast';

/** Bands follow the pace skill's rubric: 140–160 target, 125–180 acceptable. */
export function paceBand(wpm: number): PaceBand {
  if (wpm < 125) return 'too-slow';
  if (wpm < PACE_TARGET.min) return 'slow';
  if (wpm <= PACE_TARGET.max) return 'on-target';
  if (wpm <= 180) return 'fast';
  return 'too-fast';
}

function speechSpan(words: readonly TimedWord[]): number {
  const first = words[0]!;
  const last = words[words.length - 1]!;
  return Math.max(0, last.end - first.start);
}

function pauses(words: readonly TimedWord[]): number[] {
  const gaps: number[] = [];
  for (let i = 1; i < words.length; i++) {
    gaps.push(Math.max(0, words[i]!.start - words[i - 1]!.end));
  }
  return gaps;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
