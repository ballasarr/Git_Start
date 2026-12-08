import { PASSAGES } from '@/curriculum/listening';
import { SCENARIOS } from '@/curriculum/scenarios';
import { getSkill } from '@/curriculum/skills';

import { describeDeltas, paceNote } from '../deltas';
import { computeMetrics, type SpeechMetrics } from '../metrics';
import { buildFeedbackMessages, FEEDBACK_SCHEMA, FeedbackParseError, parseFeedback, type Feedback } from '../prompt';
import { answerQuality, coachQuality, fillerQuality } from '../score';
import { clipWords, composeSpokenFeedback, SPOKEN_WORD_LIMIT } from '../spoken';

const bluf = getSkill('bluf')!;
const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');

function feedback(scores: Partial<Feedback['scores']> = {}): Feedback {
  return {
    scores: { structure: 3, clarity: 3, concision: 3, confidence: 3, ...scores },
    frameworkSteps: [],
    strength: 'You opened with the number.',
    fix: 'Cut the background and give two reasons.',
    betterVersion: '',
    fixApplied: null,
  };
}

function metrics(overrides: Partial<SpeechMetrics> = {}): SpeechMetrics {
  return { ...computeMetrics({ transcript: words(150), durationSec: 60 }), ...overrides };
}

describe('feedback prompt', () => {
  it('includes the skill, the scenario, the metrics and the transcript', () => {
    const s = SCENARIOS[0]!;
    const { system, user } = buildFeedbackMessages({
      skill: bluf,
      drill: { kind: 'scenario', scenario: s, harder: true },
      transcript: 'Um, we can close in five days.',
      metrics: computeMetrics({ transcript: 'Um, we can close in five days.', durationSec: 4 }),
      attempt: 2,
      previousFix: 'Lead with the number.',
    });
    expect(system).toContain('exactly one strength and exactly one fix');
    expect(user).toContain(`SKILL: ${bluf.name}`);
    expect(user).toContain(s.prompt);
    expect(user).toContain(`Twist added for this try: ${s.harder}`);
    expect(user).toContain('ATTEMPT: retry 1');
    expect(user).toContain('Previous fix: Lead with the number.');
    expect(user).toContain('Fillers: 1 (um ×1)');
    expect(user).toContain('Pace: too short to measure');
    expect(user).toContain('TRANSCRIPT:\nUm, we can close in five days.');
  });

  it('gives a listening drill the passage, key facts and core need', () => {
    const passage = PASSAGES[0]!;
    const { user } = buildFeedbackMessages({
      skill: getSkill('paraphrase')!,
      drill: { kind: 'paraphrase', passage },
      transcript: '',
      metrics: computeMetrics({ transcript: '', durationSec: 0 }),
      attempt: 1,
    });
    expect(user).toContain(passage.coreNeed);
    expect(user).toContain(passage.keyFacts[0]!);
    expect(user).toContain('(no speech detected)');
    expect(user).not.toContain('Previous fix');
  });

  it('schema is strict: every property required, no extras', () => {
    const { schema } = FEEDBACK_SCHEMA;
    expect(FEEDBACK_SCHEMA.strict).toBe(true);
    expect([...schema.required].sort()).toEqual(Object.keys(schema.properties).sort());
    expect(schema.additionalProperties).toBe(false);
    expect([...schema.properties.scores.required].sort()).toEqual(Object.keys(schema.properties.scores.properties).sort());
  });
});

describe('parseFeedback', () => {
  const valid = {
    scores: { structure: 4, clarity: 3, concision: 2, confidence: 5 },
    framework_steps: [
      { step: 'Answer', present: true },
      { step: 'Support', present: false },
    ],
    strength: '  You led   with the answer. ',
    fix: 'Give the second reason.',
    better_version: 'We close in five days.',
    fix_applied: true,
  };

  it('maps and tidies a valid response', () => {
    const f = parseFeedback(JSON.stringify(valid));
    expect(f.scores).toEqual({ structure: 4, clarity: 3, concision: 2, confidence: 5 });
    expect(f.strength).toBe('You led with the answer.');
    expect(f.frameworkSteps).toEqual([
      { step: 'Answer', present: true },
      { step: 'Support', present: false },
    ]);
    expect(f.betterVersion).toBe('We close in five days.');
    expect(f.fixApplied).toBe(true);
  });

  it('clamps and rounds scores, and defaults missing ones to 0', () => {
    const f = parseFeedback({ ...valid, scores: { structure: 9, clarity: -2, concision: '3.6' }, fix_applied: null });
    expect(f.scores).toEqual({ structure: 5, clarity: 0, concision: 4, confidence: 0 });
    expect(f.fixApplied).toBeNull();
  });

  it('rejects unusable responses', () => {
    expect(() => parseFeedback('not json')).toThrow(FeedbackParseError);
    expect(() => parseFeedback([])).toThrow(FeedbackParseError);
    expect(() => parseFeedback({ ...valid, fix: '' })).toThrow(FeedbackParseError);
  });
});

describe('answer quality', () => {
  it('weights structure most for framework skills', () => {
    expect(coachQuality(feedback({ structure: 5, clarity: 5, concision: 5, confidence: 5 }))).toBe(1);
    expect(coachQuality(feedback({ structure: 0, clarity: 0, concision: 0, confidence: 0 }))).toBe(0);
    expect(coachQuality(feedback({ structure: 5, clarity: 0, concision: 0, confidence: 0 }))).toBeCloseTo(0.6);
    expect(answerQuality({ skill: bluf, metrics: metrics(), feedback: feedback() })).toBeCloseTo(0.6);
  });

  it('scores pace from words per minute', () => {
    const pace = getSkill('pace')!;
    expect(answerQuality({ skill: pace, metrics: metrics({ wpm: 150 }) })).toBe(1);
    expect(answerQuality({ skill: pace, metrics: metrics({ wpm: 200 }) })).toBeCloseTo(0.2);
    // Blended with the coach when there is feedback.
    expect(answerQuality({ skill: pace, metrics: metrics({ wpm: 150 }), feedback: feedback() })).toBeCloseTo(0.7 + 0.3 * 0.6);
  });

  it('scores the filler skill from fillers a minute', () => {
    expect(fillerQuality(0)).toBe(1);
    expect(fillerQuality(3)).toBe(0.6);
    expect(fillerQuality(8)).toBe(0.2);
    const m = metrics({ fillers: { total: 8, breakdown: { um: 8 }, perMinute: 8 } });
    expect(answerQuality({ skill: getSkill('pause-not-filler')!, metrics: m })).toBeCloseTo(0.2);
  });

  it('penalizes going over time on the sixty-second skill', () => {
    const skill = getSkill('sixty-seconds')!;
    expect(answerQuality({ skill, metrics: metrics({ overLimitSec: 0 }) })).toBe(1);
    expect(answerQuality({ skill, metrics: metrics({ overLimitSec: 20 }) })).toBeCloseTo(0.1);
  });

  it('uses the self-rating for pitch skills', () => {
    const skill = getSkill('downward-inflection')!;
    expect(answerQuality({ skill, metrics: metrics(), feedback: feedback(), selfRating: 5 })).toBe(1);
    expect(answerQuality({ skill, metrics: metrics(), feedback: feedback(), selfRating: 1 })).toBe(0);
  });
});

describe('deltas', () => {
  const at = (m: Partial<SpeechMetrics>, structure?: number) => ({
    metrics: metrics(m),
    scores: structure === undefined ? null : feedback({ structure }).scores,
  });

  it('reports a filler drop and a pace fix, at most two', () => {
    const prev = at({ fillers: { total: 7, breakdown: {}, perMinute: 7 }, wpm: 185, overLimitSec: 10 }, 2);
    const curr = at({ fillers: { total: 2, breakdown: {}, perMinute: 2 }, wpm: 150, overLimitSec: 0 }, 4);
    expect(describeDeltas(prev, curr)).toEqual([
      'Fillers dropped from 7 to 2.',
      'Your pace moved into the target range, 150 words a minute.',
    ]);
    expect(describeDeltas(prev, curr, 5)).toHaveLength(4);
  });

  it('celebrates zero fillers', () => {
    const prev = at({ fillers: { total: 1, breakdown: {}, perMinute: 1 } });
    const curr = at({ fillers: { total: 0, breakdown: {}, perMinute: 0 } });
    expect(describeDeltas(prev, curr)).toEqual(['No fillers this time, down from 1.']);
  });

  it('compares fillers and timing only between spoken, timed tries', () => {
    const spoken = at({ fillers: { total: 3, breakdown: {}, perMinute: 3 }, overLimitSec: 10 });
    const typed = at({ fillers: { total: 0, breakdown: {}, perMinute: null }, wpm: null, overLimitSec: 0 });
    expect(describeDeltas(spoken, typed)).toEqual([]);
    expect(describeDeltas(typed, spoken)).toEqual([]);
  });

  it('reports structure gains', () => {
    expect(describeDeltas(at({}, 2), at({}, 4))).toEqual(['Structure went from 2 to 4 out of 5.']);
  });

  it('says nothing when nothing improved', () => {
    const prev = at({ fillers: { total: 2, breakdown: {}, perMinute: 2 } }, 3);
    const curr = at({ fillers: { total: 5, breakdown: {}, perMinute: 5 } }, 3);
    expect(describeDeltas(prev, curr)).toEqual([]);
  });

  it('describes an off-target pace', () => {
    expect(paceNote(150)).toBeNull();
    expect(paceNote(null)).toBeNull();
    expect(paceNote(120)).toContain('slow');
    expect(paceNote(190)).toContain('fast');
  });
});

describe('spoken feedback', () => {
  it('is strength, fix, delta, then try again', () => {
    const text = composeSpokenFeedback({ feedback: feedback(), deltas: ['Fillers dropped from 7 to 2.', 'ignored'] });
    expect(text).toBe(
      'What worked: You opened with the number. One fix: Cut the background and give two reasons. Fillers dropped from 7 to 2. Try it again.',
    );
  });

  it('ends with "Moving on." on the last try', () => {
    expect(composeSpokenFeedback({ feedback: feedback(), last: true })).toMatch(/Moving on\.$/);
  });

  it('stays within the word limit even with long coach text', () => {
    const long = feedback();
    long.strength = words(60);
    long.fix = words(60);
    const text = composeSpokenFeedback({ feedback: long, deltas: ['Fillers dropped from 7 to 2.'] });
    expect(text.split(/\s+/).length).toBeLessThanOrEqual(SPOKEN_WORD_LIMIT);
    expect(text).toMatch(/Try it again\.$/);
  });

  it('clips at a sentence boundary when one is close', () => {
    expect(clipWords('One two three four five six. Seven eight nine ten eleven.', 8)).toBe('One two three four five six.');
    expect(clipWords('Short.', 8)).toBe('Short.');
    expect(clipWords('a b c d e f g h i j', 4)).toBe('a b c d.');
  });
});
