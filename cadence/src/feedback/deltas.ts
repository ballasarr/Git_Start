/**
 * "Fillers dropped from 7 to 2." Progress between two tries, in at most two short spoken
 * sentences. Only real improvements are reported; the fix covers what got worse.
 */
import { PACE_TARGET, paceBand, type SpeechMetrics } from './metrics';
import type { Scores } from './prompt';

export interface AttemptSummary {
  metrics: SpeechMetrics;
  scores?: Scores | null;
}

export function describeDeltas(prev: AttemptSummary, curr: AttemptSummary, max = 2): string[] {
  const out: string[] = [];
  const p = prev.metrics;
  const c = curr.metrics;

  // Fillers and timing only mean something when both tries were spoken and timed.
  const timed = p.fillers.perMinute !== null && c.fillers.perMinute !== null;
  const fillerDrop = p.fillers.total - c.fillers.total;
  if (timed && p.fillers.total > 0 && c.fillers.total === 0) out.push(`No fillers this time, down from ${p.fillers.total}.`);
  else if (timed && fillerDrop >= 2) out.push(`Fillers dropped from ${p.fillers.total} to ${c.fillers.total}.`);

  if (p.wpm !== null && c.wpm !== null && paceBand(p.wpm) !== 'on-target' && paceBand(c.wpm) === 'on-target') {
    out.push(`Your pace moved into the target range, ${c.wpm} words a minute.`);
  }

  if (prev.scores && curr.scores && curr.scores.structure > prev.scores.structure) {
    out.push(`Structure went from ${prev.scores.structure} to ${curr.scores.structure} out of 5.`);
  }

  if (c.wpm !== null && p.overLimitSec > 0 && c.overLimitSec === 0) out.push('You finished inside the time limit.');

  const hedgeDrop = p.hedges.total - c.hedges.total;
  if (hedgeDrop >= 2) out.push(`Hedges dropped from ${p.hedges.total} to ${c.hedges.total}.`);

  return out.slice(0, max);
}

/** For the post-walk summary: a pace that is still off target, in plain words. */
export function paceNote(wpm: number | null): string | null {
  if (wpm === null) return null;
  const band = paceBand(wpm);
  if (band === 'on-target') return null;
  return band === 'slow' || band === 'too-slow'
    ? `${wpm} words a minute: a little slow; aim for ${PACE_TARGET.min} to ${PACE_TARGET.max}.`
    : `${wpm} words a minute: fast; aim for ${PACE_TARGET.min} to ${PACE_TARGET.max}, and slow down on numbers.`;
}
