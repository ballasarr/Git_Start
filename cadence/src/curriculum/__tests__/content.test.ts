/** Content integrity: the curriculum is data, so these tests are its type checker. */
import { buildCoachPack, buildVoiceCoachPrompt } from '../coachPack';
import { IMPROMPTU_QUESTIONS } from '../impromptu';
import { PASSAGES } from '../listening';
import { PERSONAS } from '../personas';
import { SCENARIO_TYPE_LABELS, SCENARIOS } from '../scenarios';
import { lessonScript, stripPauses, WARMUPS } from '../scripts';
import { CURRICULUM_ORDER, SKILLS } from '../skills';

const wordsIn = (s: string) => s.split(/\s+/).filter(Boolean).length;

describe('content integrity', () => {
  it('every id is unique across all content', () => {
    const ids = [
      ...SKILLS.map((s) => s.id),
      ...SCENARIOS.map((s) => s.id),
      ...PASSAGES.map((p) => p.id),
      ...PERSONAS.map((p) => p.id),
      ...WARMUPS.map((w) => w.id),
      ...IMPROMPTU_QUESTIONS.map((q) => q.id),
    ];
    const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
    expect(dupes).toEqual([]);
  });

  it('has enough of each kind', () => {
    expect(SKILLS.length).toBeGreaterThanOrEqual(25);
    expect(SCENARIOS.length).toBeGreaterThanOrEqual(50);
    expect(PASSAGES.length).toBeGreaterThanOrEqual(8);
    expect(PERSONAS.length).toBeGreaterThanOrEqual(5);
    expect(IMPROMPTU_QUESTIONS.length).toBeGreaterThanOrEqual(20);
    expect(WARMUPS.length).toBeGreaterThanOrEqual(3);
  });

  it('the curriculum order lists every skill exactly once', () => {
    expect([...CURRICULUM_ORDER].sort()).toEqual(SKILLS.map((s) => s.id).sort());
  });

  it('covers all ten skill categories', () => {
    expect(new Set(SKILLS.map((s) => s.category)).size).toBe(10);
  });
});

describe.each(SKILLS.map((s) => [s.id, s] as const))('skill %s', (_id, skill) => {
  it('is complete', () => {
    expect(skill.steps.length).toBeGreaterThanOrEqual(2);
    expect(skill.steps.length).toBeLessThanOrEqual(6);
    expect(skill.pitfalls.length).toBeGreaterThanOrEqual(2);
    expect(skill.recallPoints.length).toBeGreaterThanOrEqual(2);
    expect(skill.name.trim()).not.toBe('');
    for (const field of [skill.goal, skill.whyItWorks, skill.weakExample, skill.goodExample, skill.contrast, skill.rubric]) {
      expect(field.trim().length).toBeGreaterThan(10);
    }
    expect(skill.timeLimitSec).toBeGreaterThanOrEqual(30);
    expect(skill.timeLimitSec).toBeLessThanOrEqual(120);
  });

  it('has scenarios to drill on', () => {
    if (skill.drill === 'scenario') {
      expect(skill.scenarioTypes?.length).toBeGreaterThan(0);
      for (const t of skill.scenarioTypes!) {
        expect(SCENARIOS.filter((s) => s.type === t).length).toBeGreaterThanOrEqual(5);
      }
    } else {
      expect(skill.scenarioTypes).toBeUndefined();
    }
  });

  it('has a micro-lesson of about two minutes when spoken', () => {
    const n = wordsIn(stripPauses(lessonScript(skill)));
    expect(n).toBeGreaterThan(120);
    expect(n).toBeLessThanOrEqual(330); // ~2 min at 150–160 words a minute
  });
});

describe('scenarios', () => {
  it('every type has at least five scenarios across difficulties', () => {
    for (const type of Object.keys(SCENARIO_TYPE_LABELS)) {
      const ofType = SCENARIOS.filter((s) => s.type === type);
      expect(ofType.length).toBeGreaterThanOrEqual(5);
      expect(new Set(ofType.map((s) => s.difficulty)).size).toBeGreaterThanOrEqual(2);
    }
  });

  it.each(SCENARIOS.map((s) => [s.id, s] as const))('%s is complete and short enough to hear once', (_id, s) => {
    expect(SCENARIO_TYPE_LABELS[s.type]).toBeDefined();
    expect(s.title.trim()).not.toBe('');
    expect(s.prompt.trim()).not.toBe('');
    expect(s.audience.trim()).not.toBe('');
    expect(s.harder.trim()).not.toBe('');
    expect(wordsIn(s.setup)).toBeLessThanOrEqual(80);
  });
});

describe('listening passages', () => {
  it.each(PASSAGES.map((p) => [p.id, p] as const))('%s runs 60–90 seconds aloud', (_id, p) => {
    const n = wordsIn(p.text);
    expect(n).toBeGreaterThanOrEqual(120);
    expect(n).toBeLessThanOrEqual(230);
    expect(p.keyFacts.length).toBeGreaterThanOrEqual(3);
    expect(p.coreNeed.trim()).not.toBe('');
  });
});

describe('personas', () => {
  it.each(PERSONAS.map((p) => [p.id, p] as const))('%s is complete', (_id, p) => {
    expect(p.objections.length).toBeGreaterThanOrEqual(3);
    expect(p.priorities.length).toBeGreaterThanOrEqual(2);
    for (const field of [p.name, p.role, p.temperament, p.winsThem, p.brief, p.userGoal]) expect(field.trim()).not.toBe('');
  });
});

describe('scripts', () => {
  it('lesson script reads in order: name, goal, steps, examples', () => {
    const skill = SKILLS[0]!;
    const script = lessonScript(skill);
    const order = [skill.name, skill.goal, skill.steps[0]!, skill.weakExample, skill.goodExample, skill.contrast].map((t) =>
      script.indexOf(t),
    );
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('strips pause markers', () => {
    expect(stripPauses('Breathe in. [pause 4s] Hold. [pause 10s]  Out.')).toBe('Breathe in. Hold. Out.');
  });

  it('warm-ups are about two minutes including pauses', () => {
    for (const w of WARMUPS) {
      const pauseSec = [...w.script.matchAll(/\[pause (\d+)s\]/g)].reduce((t, m) => t + Number(m[1]), 0);
      const speakSec = (wordsIn(stripPauses(w.script)) / 150) * 60;
      expect(pauseSec + speakSec).toBeGreaterThan(70);
      expect(pauseSec + speakSec).toBeLessThan(200);
    }
  });
});

describe('coach pack', () => {
  const pack = buildCoachPack();

  it('includes every skill, scenario, passage and persona', () => {
    for (const s of SKILLS) expect(pack).toContain(s.name);
    for (const s of SCENARIOS) expect(pack).toContain(s.title);
    for (const p of PASSAGES) expect(pack).toContain(p.coreNeed);
    for (const p of PERSONAS) expect(pack).toContain(p.brief);
    for (const q of IMPROMPTU_QUESTIONS) expect(pack).toContain(q.question);
  });

  it('voice-coach instructions fit a custom-instructions box and list the curriculum', () => {
    const prompt = buildVoiceCoachPrompt();
    expect(prompt.length).toBeLessThan(8000);
    for (const s of SKILLS) expect(prompt).toContain(s.name);
  });
});
