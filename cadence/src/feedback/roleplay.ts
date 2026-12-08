/**
 * Role-play: the coach plays a persona for a few minutes, then steps out and debriefs.
 * Pure: builds the conversation for a chat-style model call and parses the debrief.
 */
import type { Persona } from '@/curriculum/types';

export interface Turn {
  who: 'you' | 'them';
  text: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

/** After this many of your turns the persona starts to wrap up. */
export const ROLEPLAY_TURNS = 6;

export function roleplayRules(p: Persona): string {
  return [
    `Role-play. You are ${p.name}, ${p.role}. Stay in character for the whole conversation.`,
    `Temperament: ${p.temperament}`,
    `You care about: ${p.priorities.join('; ')}.`,
    `Objections to raise one at a time, roughly in this order, when they come up naturally: ${p.objections.map((o) => `"${o}"`).join(' ')}`,
    `What wins you over (never say this out loud): ${p.winsThem}`,
    `The situation: ${p.brief}`,
    `The other person's goal (keep it to yourself): ${p.userGoal}`,
    'Rules: reply in one to three short spoken sentences, as you would talk in the room. No stage directions, no name label, no coaching, no lists. Push back the way this person really would; soften only when the other person earns it.',
    `After about ${ROLEPLAY_TURNS} exchanges, or once they reach their goal, wrap up naturally in character.`,
    'Start now: say your opening line to them.',
  ].join('\n');
}

/** The turns as a model conversation: the rules first, then alternating replies; ends on the user. */
export function roleplayMessages(p: Persona, turns: readonly Turn[]): ChatMessage[] {
  const messages: ChatMessage[] = [{ role: 'user', content: roleplayRules(p) }];
  for (const t of turns) {
    messages.push({ role: t.who === 'them' ? 'assistant' : 'user', content: t.text });
  }
  if (messages[messages.length - 1]!.role !== 'user') {
    messages.push({ role: 'user', content: '(The other person is silent. Continue in character.)' });
  }
  return messages;
}

/** Strips a leading name label and stage directions the model sometimes adds anyway. */
export function cleanReply(text: string, name: string): string {
  return text
    .replace(new RegExp(`^\\s*\\**${escapeRegExp(name)}\\**\\s*:\\**\\s*`, 'i'), '')
    .replace(/\*[^*]+\*/g, '')
    .replace(/^\s*\([^)]*\)\s*/, '')
    .replace(/^"(.*)"$/s, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export type Outcome = 'achieved' | 'partly' | 'not-yet';

export interface Debrief {
  outcome: Outcome;
  strength: string;
  fix: string;
}

export function buildDebriefPrompt(p: Persona, turns: readonly Turn[]): string {
  const transcript = turns.map((t) => `${t.who === 'you' ? 'Learner' : p.name}: ${t.text}`).join('\n');
  return [
    'You are an executive communication coach debriefing a role-play. The learner is a CPA and finance leader.',
    `They spoke with ${p.name}, ${p.role}. Situation: ${p.brief}`,
    `Their goal: ${p.userGoal}`,
    `What wins ${p.name} over: ${p.winsThem}`,
    `Transcript (the learner's lines are speech-to-text):\n${transcript || '(no conversation)'}`,
    'Judge whether they reached the goal. Give exactly one strength (specific, quote their words if you can) and exactly one fix for next time, each one spoken sentence under twenty-five words.',
    'Reply with only JSON: {"outcome": "achieved" | "partly" | "not-yet", "strength": "…", "fix": "…"}',
  ].join('\n\n');
}

export function parseDebrief(raw: unknown): Debrief {
  const obj = typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const outcome: Outcome = obj.outcome === 'achieved' || obj.outcome === 'partly' ? obj.outcome : 'not-yet';
  const text = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
  return { outcome, strength: text(obj.strength), fix: text(obj.fix) };
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
