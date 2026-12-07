import { countFillers, countHedges, normalizeTranscript, topLabels } from '../lexicon';

describe('filler detection', () => {
  it('counts hesitation sounds, including stretched spellings', () => {
    const r = countFillers('Um, so the close is, uh, on track. Umm, mostly. Uhh, yes. Hmm, and erm, done.');
    expect(r.breakdown.um).toBe(3); // Um, Umm, erm
    expect(r.breakdown.uh).toBe(2); // uh, Uhh
    expect(r.breakdown.hmm).toBe(1);
  });

  it('does not match fillers inside other words', () => {
    const r = countFillers('The umbrella policy covers humid summers and other uhlans at the museum.');
    expect(r.total).toBe(0);
  });

  it('counts "like" only in its comma-delimited filler form', () => {
    expect(countFillers('It was, like, a huge miss.').breakdown.like).toBe(1);
    expect(countFillers('I like the plan and it looks like a win.').total).toBe(0);
    expect(countFillers('Results like these are rare.').total).toBe(0);
  });

  it('leaves "I feel like," to the hedge counter', () => {
    const text = 'I feel like, we should wait.';
    expect(countFillers(text).breakdown.like).toBeUndefined();
    expect(countHedges(text).breakdown['I feel like']).toBe(1);
  });

  it('counts "you know" and "I mean" as fillers only when set off', () => {
    expect(countFillers('It is, you know, complicated. You know?').breakdown['you know']).toBe(2);
    expect(countFillers('Do you know the number?').total).toBe(0);
    expect(countFillers('I mean, the numbers are fine.').breakdown['I mean']).toBe(1);
    expect(countFillers('I mean what I say.').total).toBe(0);
  });

  it('counts sentence-opening "So," but not "so" as a conjunction', () => {
    const r = countFillers('So, revenue is up. So, margins held. It rained, so we stayed in. We did so well.');
    expect(r.breakdown.so).toBe(2);
    expect(countFillers('Okay so the plan is simple.').breakdown['okay so']).toBe(1);
  });

  it('counts basically and literally', () => {
    expect(countFillers('Basically we literally doubled it.').total).toBe(2);
  });

  it('handles curly apostrophes from transcription', () => {
    expect(normalizeTranscript('I’m “sure”')).toBe('I\'m "sure"');
    expect(countHedges('I’m not sure it works.').breakdown["I'm not sure"]).toBe(1);
  });

  it('returns zero for an empty transcript', () => {
    expect(countFillers('')).toEqual({ total: 0, breakdown: {} });
  });
});

describe('hedge detection', () => {
  it('counts common hedges', () => {
    const r = countHedges(
      'I think we might just need to maybe push it a little bit. It is kind of late, sort of. Sorry, I guess probably.',
    );
    expect(r.breakdown).toMatchObject({
      'I think': 1,
      might: 1,
      just: 1,
      maybe: 1,
      'a little bit': 1,
      'kind of': 1,
      'sort of': 1,
      sorry: 1,
      'I guess': 1,
      probably: 1,
    });
    expect(r.total).toBe(10);
  });

  it('ignores "just" in fixed phrases', () => {
    expect(countHedges('We finished just in time, just as planned.').total).toBe(0);
  });

  it('a direct answer has no hedges', () => {
    expect(countHedges('We will close in five days. I need your sign-off by Friday.').total).toBe(0);
  });
});

describe('topLabels', () => {
  it('orders by count', () => {
    const r = countFillers('Um, uh, um, like, um.');
    expect(topLabels(r, 2)).toEqual([
      { label: 'um', count: 3 },
      { label: 'uh', count: 1 },
    ]);
  });
});
