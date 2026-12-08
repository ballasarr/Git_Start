import { SCENARIOS } from '../scenarios';
import {
  addDays,
  BUDGET,
  chooseFocusSkill,
  createRng,
  daysBetween,
  MAX_INTERVAL_DAYS,
  newProgress,
  pickLeastRecent,
  pickScenario,
  planSession,
  planSkillPractice,
  selectDrillSkills,
  targetDifficulty,
  updateProgress,
  type ProgressMap,
  type SkillProgress,
} from '../scheduler';
import { CURRICULUM_ORDER, getSkill } from '../skills';

const TODAY = '2026-03-10';

function practiced(skillId: string, overrides: Partial<SkillProgress> = {}): SkillProgress {
  return { ...newProgress(skillId), sessions: 1, mastery: 0.6, lastPracticedDay: '2026-03-09', dueDay: '2026-03-12', ...overrides };
}

function progressOf(...items: SkillProgress[]): ProgressMap {
  return Object.fromEntries(items.map((p) => [p.skillId, p]));
}

describe('updateProgress (spaced repetition)', () => {
  it('first success: review tomorrow; second: in 3 days; then interval × ease', () => {
    let p = updateProgress(newProgress('bluf'), 0.9, '2026-03-01');
    expect(p).toMatchObject({ reps: 1, intervalDays: 1, dueDay: '2026-03-02', sessions: 1, lapses: 0 });
    expect(p.mastery).toBe(0.9);

    p = updateProgress(p, 0.9, '2026-03-02');
    expect(p).toMatchObject({ reps: 2, intervalDays: 3, dueDay: '2026-03-05' });

    p = updateProgress(p, 0.9, '2026-03-05');
    expect(p.reps).toBe(3);
    expect(p.intervalDays).toBe(Math.round(3 * p.ease));
    expect(p.intervalDays).toBeGreaterThanOrEqual(7);
  });

  it('caps the interval at sixty days', () => {
    let p = newProgress('bluf');
    for (let i = 0; i < 30; i++) p = updateProgress(p, 1, TODAY);
    expect(p.intervalDays).toBe(MAX_INTERVAL_DAYS);
    expect(p.dueDay).toBe(addDays(TODAY, MAX_INTERVAL_DAYS));
  });

  it('a failed review resets to tomorrow and counts a lapse', () => {
    let p = updateProgress(newProgress('bluf'), 0.9, '2026-03-01');
    p = updateProgress(p, 0.9, '2026-03-02');
    p = updateProgress(p, 0.4, '2026-03-05');
    expect(p).toMatchObject({ reps: 0, lapses: 1, intervalDays: 1, dueDay: '2026-03-06' });
  });

  it('mastery is an exponentially weighted average (0.7 old, 0.3 new)', () => {
    let p = updateProgress(newProgress('bluf'), 0.5, TODAY);
    expect(p.mastery).toBe(0.5);
    p = updateProgress(p, 1, TODAY);
    expect(p.mastery).toBe(0.65);
  });

  it('ease rises on easy reviews, falls on hard ones, and stays within 1.3 to 3.0', () => {
    let p = newProgress('bluf');
    for (let i = 0; i < 20; i++) p = updateProgress(p, 1, TODAY);
    expect(p.ease).toBe(3);
    for (let i = 0; i < 20; i++) p = updateProgress(p, 0, TODAY);
    expect(p.ease).toBe(1.3);
    const hard = updateProgress(newProgress('bluf'), 0.7, TODAY);
    expect(hard.ease).toBeLessThan(2.5);
  });

  it('clamps quality into 0..1', () => {
    expect(updateProgress(newProgress('bluf'), 7, TODAY).mastery).toBe(1);
    expect(updateProgress(newProgress('bluf'), -1, TODAY).mastery).toBe(0);
  });
});

describe('chooseFocusSkill', () => {
  it('starts with the first skill in the curriculum', () => {
    expect(chooseFocusSkill({}, TODAY)).toEqual({ skillId: CURRICULUM_ORDER[0], reason: 'new' });
  });

  it('introduces the next new skill when nothing needs reteaching', () => {
    const p = progressOf(practiced(CURRICULUM_ORDER[0]!, { mastery: 0.8 }));
    expect(chooseFocusSkill(p, TODAY)).toEqual({ skillId: CURRICULUM_ORDER[1], reason: 'new' });
  });

  it('reteaches a due skill that has not stuck, most overdue first', () => {
    const p = progressOf(
      practiced('bluf', { mastery: 0.3, dueDay: '2026-03-09' }),
      practiced('prep', { mastery: 0.2, dueDay: '2026-03-05' }),
      practiced('star', { mastery: 0.1, dueDay: '2026-03-20' }), // weak but not due yet
    );
    expect(chooseFocusSkill(p, TODAY)).toEqual({ skillId: 'prep', reason: 'reteach' });
  });

  it("skips yesterday's focus", () => {
    const p = progressOf(practiced('bluf', { mastery: 0.2, dueDay: TODAY }));
    expect(chooseFocusSkill(p, TODAY, 'bluf')).toEqual({ skillId: CURRICULUM_ORDER[1], reason: 'new' });
  });

  it('works on the weakest skill once every skill is introduced', () => {
    const all = CURRICULUM_ORDER.map((id, i) => practiced(id, { mastery: 0.6 + i * 0.01 }));
    all[5] = { ...all[5]!, mastery: 0.55 };
    expect(chooseFocusSkill(progressOf(...all), TODAY)).toEqual({ skillId: CURRICULUM_ORDER[5], reason: 'weakest' });
    expect(chooseFocusSkill(progressOf(...all), TODAY, CURRICULUM_ORDER[5]).skillId).toBe(CURRICULUM_ORDER[0]);
  });
});

describe('selectDrillSkills (interleaving)', () => {
  it('starts with the focus skill and fills with it when nothing else is known', () => {
    expect(selectDrillSkills('bluf', {}, TODAY, 3, createRng(1))).toEqual(['bluf', 'bluf', 'bluf']);
    expect(selectDrillSkills('bluf', {}, TODAY, 0, createRng(1))).toEqual([]);
  });

  it('never repeats a skill and avoids back-to-back categories when it can', () => {
    const known = ['bluf', 'prep', 'cut-hedges', 'pace', 'star', 'labeling', 'sbi', 'one-idea'];
    const p = progressOf(...known.map((id) => practiced(id)));
    for (let seed = 1; seed <= 25; seed++) {
      const drills = selectDrillSkills('bluf', p, TODAY, 6, createRng(seed));
      expect(drills[0]).toBe('bluf');
      expect(new Set(drills).size).toBe(drills.length);
      for (let i = 1; i < drills.length; i++) {
        expect(getSkill(drills[i]!)!.category).not.toBe(getSkill(drills[i - 1]!)!.category);
      }
    }
  });

  it('weak and overdue skills come up more often', () => {
    const p = progressOf(
      practiced('prep', { mastery: 0.1, dueDay: '2026-03-01' }),
      practiced('star', { mastery: 0.95, dueDay: '2026-04-01' }),
      practiced('labeling', { mastery: 0.95, dueDay: '2026-04-01' }),
    );
    let prepFirst = 0;
    for (let seed = 1; seed <= 200; seed++) {
      if (selectDrillSkills('pace', p, TODAY, 2, createRng(seed))[1] === 'prep') prepFirst += 1;
    }
    expect(prepFirst).toBeGreaterThan(120);
  });
});

describe('content choice', () => {
  it('matches difficulty to mastery', () => {
    expect(targetDifficulty(0)).toBe(1);
    expect(targetDifficulty(0.5)).toBe(2);
    expect(targetDifficulty(0.9)).toBe(3);
  });

  it('picks a scenario of a type that fits the skill, at the right difficulty', () => {
    const skill = getSkill('sbi')!;
    for (let seed = 1; seed <= 20; seed++) {
      const s = pickScenario(skill, 0.9, {}, createRng(seed));
      expect(skill.scenarioTypes).toContain(s.type);
    }
    const easy = pickScenario(getSkill('bluf')!, 0, {}, createRng(3));
    expect(easy.difficulty).toBe(1);
  });

  it('any-scenario skills can draw from the whole bank', () => {
    const types = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) types.add(pickScenario(getSkill('pace')!, 0.5, {}, createRng(seed)).type);
    expect(types.size).toBeGreaterThan(3);
  });

  it('prefers never-used, then least recently used items', () => {
    const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(pickLeastRecent(items, { a: 5, b: 1 }, createRng(1)).id).toBe('c');
    expect(pickLeastRecent(items, { a: 5, b: 1, c: 3 }, createRng(1)).id).toBe('b');
    expect(pickLeastRecent(items, {}, createRng(1), new Set(['a', 'b'])).id).toBe('c');
    expect(() => pickLeastRecent([], {}, createRng(1))).toThrow();
  });

  it('excludes scenarios already used in the session', () => {
    const skill = getSkill('bluf')!;
    const first = pickScenario(skill, 0, {}, createRng(1));
    for (let seed = 1; seed <= 20; seed++) {
      expect(pickScenario(skill, 0, {}, createRng(seed), new Set([first.id])).id).not.toBe(first.id);
    }
  });
});

describe('planSession', () => {
  const kinds = (plan: ReturnType<typeof planSession>) => plan.segments.map((s) => s.kind);

  it('first ever session: no recall, a lesson on skill one, every drill on it', () => {
    const plan = planSession({ minutes: 15, today: TODAY, progress: {}, rng: createRng(1) });
    expect(plan.focusSkillId).toBe(CURRICULUM_ORDER[0]);
    expect(kinds(plan)).toEqual(['warmup', 'lesson', 'drill', 'drill', 'drill', 'close']);
    const drills = plan.segments.filter((s) => s.kind === 'drill');
    expect(drills.every((d) => d.skillId === CURRICULUM_ORDER[0])).toBe(true);
    expect(new Set(drills.map((d) => d.item.id)).size).toBe(drills.length);
  });

  it.each([10, 15, 25, 35] as const)('a %i-minute session fits its time', (minutes) => {
    const p = progressOf(...CURRICULUM_ORDER.slice(0, 8).map((id) => practiced(id)));
    const plan = planSession({ minutes, today: TODAY, progress: p, yesterdayFocus: CURRICULUM_ORDER[7], rng: createRng(minutes) });
    expect(plan.estSec).toBeLessThanOrEqual(minutes * 60);
    expect(plan.estSec).toBeGreaterThan(minutes * 60 - BUDGET.drillRound);
    expect(kinds(plan)[0]).toBe(minutes === 10 ? 'recall' : 'warmup');
    expect(kinds(plan).includes('roleplay')).toBe(minutes >= 25);
    expect(kinds(plan).at(-1)).toBe('close');
    const recall = plan.segments.find((s) => s.kind === 'recall');
    expect(recall).toMatchObject({ skillId: CURRICULUM_ORDER[7] });
    const firstDrill = plan.segments.find((s) => s.kind === 'drill');
    expect(firstDrill).toMatchObject({ skillId: plan.focusSkillId });
  });

  it('uses the right content type for each drill', () => {
    const p = progressOf(practiced('paraphrase', { mastery: 0.1, dueDay: TODAY }), practiced('impromptu'));
    const plan = planSession({ minutes: 35, today: TODAY, progress: p, rng: createRng(4) });
    for (const seg of plan.segments) {
      if (seg.kind !== 'drill') continue;
      const mode = getSkill(seg.skillId)!.drill;
      const expected = mode === 'paraphrase' ? 'passage' : mode === 'impromptu' ? 'impromptu' : 'scenario';
      expect(seg.item.type).toBe(expected);
    }
    expect(plan.focusSkillId).toBe('paraphrase');
  });

  it('is deterministic for a seed', () => {
    const p = progressOf(...CURRICULUM_ORDER.slice(0, 10).map((id) => practiced(id)));
    const a = planSession({ minutes: 25, today: TODAY, progress: p, rng: createRng(42) });
    const b = planSession({ minutes: 25, today: TODAY, progress: p, rng: createRng(42) });
    expect(a).toEqual(b);
  });

  it('rotates scenarios using the usage record', () => {
    const fresh = planSession({ minutes: 15, today: TODAY, progress: {}, rng: createRng(1) });
    const usage = Object.fromEntries(
      fresh.segments.flatMap((s) => (s.kind === 'drill' ? [[s.item.id, 1]] : [])),
    );
    const next = planSession({ minutes: 15, today: TODAY, progress: {}, usage, rng: createRng(1) });
    const nextIds = next.segments.flatMap((s) => (s.kind === 'drill' ? [s.item.id] : []));
    const easyFits = SCENARIOS.filter((s) => getSkill('bluf')!.scenarioTypes!.includes(s.type) && s.difficulty === 1);
    expect(easyFits.length).toBeGreaterThanOrEqual(6); // enough for two sessions without a repeat
    expect(nextIds.some((id) => usage[id])).toBe(false);
  });
});

describe('planSkillPractice', () => {
  it('is a lesson and two different drills on the chosen skill', () => {
    const plan = planSkillPractice('sbi', {}, {}, createRng(1));
    expect(plan.segments.map((s) => s.kind)).toEqual(['lesson', 'drill', 'drill']);
    expect(plan.segments.every((s) => 'skillId' in s && s.skillId === 'sbi')).toBe(true);
    const ids = plan.segments.flatMap((s) => (s.kind === 'drill' ? [s.item.id] : []));
    expect(new Set(ids).size).toBe(2);
    expect(planSkillPractice('paraphrase', {}, {}, createRng(1)).segments[1]).toMatchObject({ item: { type: 'passage' } });
    expect(() => planSkillPractice('nope', {}, {}, createRng(1))).toThrow();
  });
});

describe('day arithmetic', () => {
  it('adds days across months, years and DST changes', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-07', 2)).toBe('2026-03-09');
    expect(addDays('2026-03-10', -10)).toBe('2026-02-28');
  });

  it('counts days between', () => {
    expect(daysBetween('2026-03-01', '2026-03-10')).toBe(9);
    expect(daysBetween('2026-03-10', '2026-03-01')).toBe(-9);
    expect(daysBetween('2026-10-31', '2026-11-02')).toBe(2);
  });
});
