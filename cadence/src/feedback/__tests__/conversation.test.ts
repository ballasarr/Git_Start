import { PERSONAS } from '@/curriculum/personas';
import { SCENARIOS } from '@/curriculum/scenarios';
import { getSkill } from '@/curriculum/skills';

import { computeMetrics } from '../metrics';
import { buildFeedbackPrompt, parseFeedback } from '../prompt';
import { buildRecallPrompt, parseRecall } from '../recall';
import { buildDebriefPrompt, cleanReply, parseDebrief, roleplayMessages, roleplayRules } from '../roleplay';

const bluf = getSkill('bluf')!;
const persona = PERSONAS[0]!;

describe('single-prompt feedback (Claude artifact)', () => {
  const base = {
    skill: bluf,
    drill: { kind: 'scenario' as const, scenario: SCENARIOS[0]! },
    transcript: 'We are at six days and on track for five by June.',
    metrics: computeMetrics({ transcript: 'We are at six days and on track for five by June.', durationSec: 5 }),
    attempt: 1,
  };

  it('contains the coach rules, the request and the JSON shape, in that order', () => {
    const prompt = buildFeedbackPrompt(base);
    const order = ['exactly one strength', `SKILL: ${bluf.name}`, 'TRANSCRIPT:', 'Reply with only a JSON object', '"fix_applied":null'].map(
      (t) => prompt.indexOf(t),
    );
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('a typed answer reports no pace or fillers', () => {
    const prompt = buildFeedbackPrompt({ ...base, answerMode: 'typed' });
    expect(prompt).toContain('the answer was typed');
    expect(prompt).not.toContain('Pace:');
    expect(buildFeedbackPrompt(base)).toContain('Pace:');
  });

  it('the example shape parses as valid feedback', () => {
    const shape = buildFeedbackPrompt(base).split('\n').at(-1)!;
    expect(() => parseFeedback(shape)).not.toThrow();
  });
});

describe('recall check', () => {
  it('lists the recall points and asks for one boolean each', () => {
    const prompt = buildRecallPrompt(bluf, 'Answer first, then reasons.');
    for (const p of bluf.recallPoints) expect(prompt).toContain(p);
    expect(prompt).toContain(`exactly ${bluf.recallPoints.length} booleans`);
    expect(buildRecallPrompt(bluf, '  ')).toContain('(nothing said)');
  });

  it('parses to exactly one entry per point', () => {
    expect(parseRecall({ covered: [true, false, true, true], note: ' Good.  ' }, 3)).toEqual({
      covered: [true, false, true],
      note: 'Good.',
    });
    expect(parseRecall({ covered: [true] }, 3)).toEqual({ covered: [true, false, false], note: '' });
    expect(parseRecall('nonsense', 2)).toEqual({ covered: [false, false], note: '' });
  });
});

describe('role-play', () => {
  it('rules carry the persona, the objections and the brief', () => {
    const rules = roleplayRules(persona);
    expect(rules).toContain(persona.name);
    expect(rules).toContain(persona.brief);
    for (const o of persona.objections) expect(rules).toContain(o);
  });

  it('builds a conversation that starts and ends on the user', () => {
    expect(roleplayMessages(persona, [])).toHaveLength(1);
    const msgs = roleplayMessages(persona, [
      { who: 'them', text: 'You have two minutes.' },
      { who: 'you', text: 'I need three hundred fifty thousand.' },
    ]);
    expect(msgs.map((m) => m.role)).toEqual(['user', 'assistant', 'user']);
    const trailing = roleplayMessages(persona, [{ who: 'them', text: 'Well?' }]);
    expect(trailing.at(-1)!.role).toBe('user');
  });

  it('cleans name labels, stage directions and wrapping quotes from replies', () => {
    expect(cleanReply('Diane: Get to the point.', 'Diane')).toBe('Get to the point.');
    expect(cleanReply('**Diane:** *sighs* What does it cost?', 'Diane')).toBe('What does it cost?');
    expect(cleanReply('(leaning back) "Fine. Go on."', 'Diane')).toBe('Fine. Go on.');
    expect(cleanReply('Plain reply.', 'Diane')).toBe('Plain reply.');
  });

  it('debrief prompt includes the transcript and parses safely', () => {
    const prompt = buildDebriefPrompt(persona, [
      { who: 'them', text: 'Get to the point.' },
      { who: 'you', text: 'Payback in fourteen months.' },
    ]);
    expect(prompt).toContain('Learner: Payback in fourteen months.');
    expect(prompt).toContain(`${persona.name}: Get to the point.`);
    expect(parseDebrief({ outcome: 'partly', strength: 'Clear number.', fix: 'Ask for the decision.' })).toEqual({
      outcome: 'partly',
      strength: 'Clear number.',
      fix: 'Ask for the decision.',
    });
    expect(parseDebrief({ outcome: 'won' }).outcome).toBe('not-yet');
  });
});
