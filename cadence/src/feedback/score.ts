/**
 * One number per answer, 0 to 1, for the spaced-repetition scheduler. Most skills use the coach's
 * scores; habits a transcript measures directly (pace, fillers, hedges, the time limit) use the
 * metrics; pitch skills, which a transcript cannot hear, use the speaker's own play-back rating.
 */
import type { Skill } from '@/curriculum/types';

import { paceBand, type SpeechMetrics } from './metrics';
import type { Feedback } from './prompt';

export interface QualityInput {
  skill: Skill;
  metrics: SpeechMetrics;
  feedback?: Feedback | null;
  /** 1–5 self-rating after playing the answer back (pitch skills). */
  selfRating?: number | null;
}

const PITCH_SKILLS = new Set(['downward-inflection', 'vocal-variety']);

export function answerQuality({ skill, metrics, feedback, selfRating }: QualityInput): number {
  const coach = feedback ? coachQuality(feedback) : null;
  const blend = (measured: number) => (coach === null ? measured : 0.7 * measured + 0.3 * coach);

  if (PITCH_SKILLS.has(skill.id) && selfRating) return clamp01((selfRating - 1) / 4);
  switch (skill.id) {
    case 'pace':
      return metrics.wpm === null ? (coach ?? 0) : blend(PACE_QUALITY[paceBand(metrics.wpm)]);
    case 'pause-not-filler':
      return metrics.fillers.perMinute === null ? (coach ?? 0) : blend(fillerQuality(metrics.fillers.perMinute));
    case 'cut-hedges':
      return metrics.hedges.per100Words === null ? (coach ?? 0) : blend(hedgeQuality(metrics.hedges.per100Words));
    case 'sixty-seconds': {
      const time = metrics.overLimitSec === 0 ? 1 : metrics.overLimitSec <= 10 ? 0.5 : 0.1;
      return coach === null ? time : 0.5 * time + 0.5 * coach;
    }
    default:
      return coach ?? 0;
  }
}

/** Structure carries the skill; the other three are general quality. */
export function coachQuality(f: Feedback): number {
  const { structure, clarity, concision, confidence } = f.scores;
  return clamp01((0.6 * structure + (0.4 * (clarity + concision + confidence)) / 3) / 5);
}

const PACE_QUALITY = { 'too-slow': 0.2, slow: 0.6, 'on-target': 1, fast: 0.6, 'too-fast': 0.2 } as const;

/** The filler skill's rubric: under 2 a minute is a 5; 2 to 5 is a 3; more than 5 is a 1. */
export function fillerQuality(perMinute: number): number {
  if (perMinute < 2) return 1;
  if (perMinute <= 5) return 0.6;
  return 0.2;
}

/** Hedges per hundred words: 0–1 is clean, 1–3 a few, more is hedging throughout. */
export function hedgeQuality(per100: number): number {
  if (per100 <= 1) return 1;
  if (per100 <= 3) return 0.6;
  return 0.2;
}

function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n));
}
