import {
  DEFAULT_SETTINGS,
  emptyState,
  firstTryStructure,
  fixesToCarry,
  markUsed,
  normalizeSession,
  normalizeState,
  recordSkillResult,
  streak,
} from '../state';

describe('normalizeState', () => {
  it('returns a fresh state for anything that is not a saved state', () => {
    expect(normalizeState(undefined)).toEqual(emptyState());
    expect(normalizeState('x')).toEqual(emptyState());
    expect(normalizeState([])).toEqual(emptyState());
  });

  it('keeps valid progress and drops unknown skills and junk', () => {
    const s = normalizeState({
      progress: {
        bluf: { mastery: 0.8, ease: 2.6, intervalDays: 3, reps: 2, lapses: 0, sessions: 2, lastPracticedDay: '2026-03-01', dueDay: '2026-03-04' },
        'not-a-skill': { mastery: 1, sessions: 3 },
        prep: 'junk',
        star: { sessions: 0 },
        pace: { mastery: 7, ease: 9, sessions: 1, dueDay: 'tomorrow' },
      },
      usage: { 'exec-cash': 123, bad: 'x' },
      lastFocus: 'bluf',
    });
    expect(Object.keys(s.progress).sort()).toEqual(['bluf', 'pace']);
    expect(s.progress.bluf).toMatchObject({ skillId: 'bluf', mastery: 0.8, dueDay: '2026-03-04' });
    expect(s.progress.pace).toMatchObject({ mastery: 1, ease: 3, dueDay: null });
    expect(s.usage).toEqual({ 'exec-cash': 123 });
    expect(s.lastFocus).toBe('bluf');
  });

  it('validates settings, falling back to defaults', () => {
    expect(normalizeState({ settings: { minutes: 25, feedback: 'fast', voice: 'airy', rate: 1.2, readAloud: false, answerMode: 'type' } }).settings).toEqual({
      minutes: 25,
      feedback: 'fast',
      voice: 'airy',
      rate: 1.2,
      readAloud: false,
      answerMode: 'type',
    });
    expect(normalizeState({ settings: { minutes: 12, feedback: 'x', voice: 'loud', rate: 9 } }).settings).toEqual(DEFAULT_SETTINGS);
    expect(normalizeState({ lastFocus: 'gone' }).lastFocus).toBeNull();
  });

  it('round-trips through JSON', () => {
    let s = recordSkillResult(emptyState(), 'bluf', 0.9, '2026-03-01');
    s = markUsed(s, ['exec-cash'], 5);
    expect(normalizeState(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
});

describe('recording results', () => {
  it('starts and updates a skill without touching the input state', () => {
    const before = emptyState();
    const after = recordSkillResult(before, 'bluf', 0.9, '2026-03-01');
    expect(before.progress).toEqual({});
    expect(after.progress.bluf).toMatchObject({ sessions: 1, reps: 1, dueDay: '2026-03-02' });
    const again = recordSkillResult(after, 'bluf', 0.4, '2026-03-02');
    expect(again.progress.bluf).toMatchObject({ sessions: 2, lapses: 1, dueDay: '2026-03-03' });
  });

  it('marks content as used', () => {
    const s = markUsed(emptyState(), ['a', 'b'], 42);
    expect(s.usage).toEqual({ a: 42, b: 42 });
    expect(markUsed(s, [], 99)).toBe(s);
  });
});

describe('streak', () => {
  it('counts consecutive days ending today or yesterday', () => {
    expect(streak([], '2026-03-10')).toBe(0);
    expect(streak(['2026-03-10'], '2026-03-10')).toBe(1);
    expect(streak(['2026-03-08', '2026-03-09', '2026-03-10'], '2026-03-10')).toBe(3);
    expect(streak(['2026-03-08', '2026-03-09'], '2026-03-10')).toBe(2); // today not done yet
    expect(streak(['2026-03-07', '2026-03-09', '2026-03-10', '2026-03-10'], '2026-03-10')).toBe(2);
    expect(streak(['2026-03-07'], '2026-03-10')).toBe(0);
    expect(streak(['2026-02-28', '2026-03-01'], '2026-03-01')).toBe(2);
  });
});

describe('session records', () => {
  const attempt = (structure: number, fix: string) => ({
    structure,
    clarity: 3,
    concision: 3,
    confidence: 3,
    quality: 0.6,
    wpm: 150,
    fillers: 1,
    hedges: 0,
    fix,
  });
  const record = {
    items: [
      { skillId: 'bluf', itemId: 'a', title: 'A', attempts: [attempt(2, 'Lead with the number.'), attempt(4, 'Cut the last sentence.')] },
      { skillId: 'prep', itemId: 'b', title: 'B', attempts: [attempt(3, 'Lead with the number.')] },
      { skillId: 'star', itemId: 'c', title: 'C', attempts: [] },
    ],
  };

  it('averages first tries and lists the fixes to carry forward', () => {
    expect(firstTryStructure(record)).toBe(2.5);
    expect(firstTryStructure({ items: [] })).toBeNull();
    expect(fixesToCarry(record)).toEqual(['Cut the last sentence.', 'Lead with the number.']);
  });

  it('reads stored records tolerantly', () => {
    expect(normalizeSession(null)).toBeNull();
    expect(normalizeSession({ id: 'x', day: 'today' })).toBeNull();
    const s = normalizeSession({ id: 's1', day: '2026-03-01', items: [{ skillId: 'bluf', attempts: [{ structure: '4', wpm: 'x' }] }], recall: { covered: 2, total: 3 } });
    expect(s).toMatchObject({ id: 's1', custom: false, commitment: '', roleplay: null, recall: { covered: 2, total: 3 } });
    expect(s!.items[0]!.attempts[0]).toMatchObject({ structure: 4, wpm: null });
  });
});
