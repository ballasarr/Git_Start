import { computeMetrics, paceBand } from '../metrics';

const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');

describe('words per minute', () => {
  it('uses the recording length when there are no word timings', () => {
    const m = computeMetrics({ transcript: words(150), durationSec: 60 });
    expect(m.wordCount).toBe(150);
    expect(m.wpm).toBe(150);
  });

  it('scales to the minute', () => {
    expect(computeMetrics({ transcript: words(75), durationSec: 30 }).wpm).toBe(150);
    expect(computeMetrics({ transcript: words(100), durationSec: 45 }).wpm).toBe(133);
  });

  it('measures speech span from word timings, ignoring leading and trailing silence', () => {
    // 20 words spoken between 2.0 s and 10.0 s of a 15 s recording: 20 / (8/60) = 150.
    const timed = Array.from({ length: 20 }, (_, i) => ({ word: `w${i}`, start: 2 + i * 0.4, end: 2 + i * 0.4 + 0.4 }));
    const m = computeMetrics({ transcript: words(20), durationSec: 15, words: timed });
    expect(m.speakingSec).toBe(8);
    expect(m.wpm).toBe(150);
  });

  it('counts fillers as spoken words', () => {
    expect(computeMetrics({ transcript: 'Um, ' + words(9), durationSec: 6 }).wordCount).toBe(10);
  });

  it('returns null when there is too little speech to measure', () => {
    expect(computeMetrics({ transcript: words(30), durationSec: 3 }).wpm).toBeNull();
    expect(computeMetrics({ transcript: 'Yes.', durationSec: 20 }).wpm).toBeNull();
    expect(computeMetrics({ transcript: '', durationSec: 0 }).wpm).toBeNull();
  });
});

describe('filler and hedge rates', () => {
  it('reports fillers a minute', () => {
    const transcript = 'Um, ' + words(70) + ' uh, ' + words(70) + ' um, ' + words(7);
    const m = computeMetrics({ transcript, durationSec: 60 });
    expect(m.fillers.total).toBe(3);
    expect(m.fillers.breakdown).toEqual({ um: 2, uh: 1 });
    expect(m.fillers.perMinute).toBe(3);
  });

  it('reports hedges per hundred words', () => {
    const m = computeMetrics({ transcript: 'I think ' + words(48), durationSec: 20 });
    expect(m.hedges.total).toBe(1);
    expect(m.hedges.per100Words).toBe(2);
  });

  it('has no rate when there is no speech', () => {
    const m = computeMetrics({ transcript: '', durationSec: 0 });
    expect(m.fillers.perMinute).toBeNull();
    expect(m.hedges.per100Words).toBeNull();
  });
});

describe('pauses and time limit', () => {
  it('finds the longest pause and counts deliberate pauses from word timings', () => {
    const timed = [
      { word: 'Revenue', start: 0, end: 0.5 },
      { word: 'was', start: 0.6, end: 0.8 },
      { word: 'up.', start: 0.9, end: 1.2 },
      { word: 'Margin', start: 2.6, end: 3.0 }, // 1.4 s pause
      { word: 'held.', start: 3.1, end: 3.5 },
      { word: 'Cash', start: 4.6, end: 5.0 }, // 1.1 s pause
    ];
    const m = computeMetrics({ transcript: 'Revenue was up. Margin held. Cash', durationSec: 6, words: timed });
    expect(m.longestPauseSec).toBe(1.4);
    expect(m.pauseCount).toBe(2);
  });

  it('pause metrics are null without word timings', () => {
    const m = computeMetrics({ transcript: words(20), durationSec: 10 });
    expect(m.longestPauseSec).toBeNull();
    expect(m.pauseCount).toBeNull();
  });

  it('reports seconds over the limit', () => {
    expect(computeMetrics({ transcript: words(20), durationSec: 72, timeLimitSec: 60 }).overLimitSec).toBe(12);
    expect(computeMetrics({ transcript: words(20), durationSec: 50, timeLimitSec: 60 }).overLimitSec).toBe(0);
    expect(computeMetrics({ transcript: words(20), durationSec: 90 }).overLimitSec).toBe(0);
  });
});

describe('paceBand', () => {
  it.each([
    [110, 'too-slow'],
    [125, 'slow'],
    [139, 'slow'],
    [140, 'on-target'],
    [160, 'on-target'],
    [161, 'fast'],
    [180, 'fast'],
    [181, 'too-fast'],
  ] as const)('%i wpm is %s', (wpm, band) => {
    expect(paceBand(wpm)).toBe(band);
  });
});
