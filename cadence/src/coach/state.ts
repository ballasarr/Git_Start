/**
 * The saved state of the Claude-artifact coach (web/): settings, spaced-repetition progress,
 * content rotation, and the per-session record. Pure: the page reads and writes it through the
 * artifact's private per-person store; everything here is plain data in, plain data out.
 */
import { addDays, updateProgress, type SessionMinutes, type SkillProgress } from '@/curriculum/scheduler';
import { getSkill } from '@/curriculum/skills';

export type Voice = 'buttery' | 'airy' | 'glassy' | 'rounded';

export interface CoachSettings {
  minutes: SessionMinutes;
  /** standard: the balanced model, thinking briefly. fast: the quickest model. */
  feedback: 'standard' | 'fast';
  readAloud: boolean;
  voice: Voice;
  /** Reading pace, 0.7 to 1.5. */
  rate: number;
  /** speak: answers are spoken (pace and fillers measured). type: typed answers. */
  answerMode: 'speak' | 'type';
}

export const DEFAULT_SETTINGS: CoachSettings = {
  minutes: 15,
  feedback: 'standard',
  readAloud: true,
  voice: 'buttery',
  rate: 1,
  answerMode: 'speak',
};

export interface CoachState {
  v: 1;
  progress: Record<string, SkillProgress>;
  /** Content id → epoch ms last used (scenarios, passages, questions, personas, warm-ups). */
  usage: Record<string, number>;
  /** The last session's lesson skill: tomorrow's recall, and not tomorrow's lesson. */
  lastFocus: string | null;
  settings: CoachSettings;
}

export function emptyState(): CoachState {
  return { v: 1, progress: {}, usage: {}, lastFocus: null, settings: { ...DEFAULT_SETTINGS } };
}

const MINUTES = [10, 15, 25, 35] as const;
const VOICES: readonly Voice[] = ['buttery', 'airy', 'glassy', 'rounded'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Reads a stored state tolerantly: unknown skills and malformed fields are dropped. */
export function normalizeState(raw: unknown): CoachState {
  const out = emptyState();
  if (!isRecord(raw)) return out;

  if (isRecord(raw.progress)) {
    for (const [id, p] of Object.entries(raw.progress)) {
      const prog = normalizeProgress(id, p);
      if (prog) out.progress[id] = prog;
    }
  }
  if (isRecord(raw.usage)) {
    for (const [id, t] of Object.entries(raw.usage)) {
      if (typeof t === 'number' && Number.isFinite(t)) out.usage[id] = t;
    }
  }
  if (typeof raw.lastFocus === 'string' && getSkill(raw.lastFocus)) out.lastFocus = raw.lastFocus;

  const s = isRecord(raw.settings) ? raw.settings : {};
  out.settings = {
    minutes: MINUTES.includes(s.minutes as SessionMinutes) ? (s.minutes as SessionMinutes) : DEFAULT_SETTINGS.minutes,
    feedback: s.feedback === 'fast' ? 'fast' : 'standard',
    readAloud: typeof s.readAloud === 'boolean' ? s.readAloud : DEFAULT_SETTINGS.readAloud,
    voice: VOICES.includes(s.voice as Voice) ? (s.voice as Voice) : DEFAULT_SETTINGS.voice,
    rate: typeof s.rate === 'number' && s.rate >= 0.7 && s.rate <= 1.5 ? s.rate : DEFAULT_SETTINGS.rate,
    answerMode: s.answerMode === 'type' ? 'type' : 'speak',
  };
  return out;
}

function normalizeProgress(id: string, p: unknown): SkillProgress | null {
  if (!getSkill(id) || !isRecord(p)) return null;
  const num = (v: unknown, lo: number, hi: number, d: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
  const day = (v: unknown) => (typeof v === 'string' && DAY.test(v) ? v : null);
  const sessions = Math.round(num(p.sessions, 0, 1e6, 0));
  if (sessions === 0) return null;
  return {
    skillId: id,
    mastery: num(p.mastery, 0, 1, 0),
    ease: num(p.ease, 1.3, 3, 2.5),
    intervalDays: Math.round(num(p.intervalDays, 0, 365, 1)),
    reps: Math.round(num(p.reps, 0, 1e6, 0)),
    lapses: Math.round(num(p.lapses, 0, 1e6, 0)),
    sessions,
    lastPracticedDay: day(p.lastPracticedDay),
    dueDay: day(p.dueDay),
  };
}

/** Records one session's result for a skill (call once per skill per session, first try). */
export function recordSkillResult(state: CoachState, skillId: string, quality: number, today: string): CoachState {
  const prev = state.progress[skillId] ?? { ...emptyProgress(skillId) };
  return { ...state, progress: { ...state.progress, [skillId]: updateProgress(prev, quality, today) } };
}

function emptyProgress(skillId: string): SkillProgress {
  return { skillId, mastery: 0, ease: 2.5, intervalDays: 0, reps: 0, lapses: 0, sessions: 0, lastPracticedDay: null, dueDay: null };
}

export function markUsed(state: CoachState, ids: readonly string[], now: number): CoachState {
  if (ids.length === 0) return state;
  const usage = { ...state.usage };
  for (const id of ids) usage[id] = now;
  return { ...state, usage };
}

/** Consecutive practice days ending today (or yesterday, if today has no session yet). */
export function streak(days: readonly string[], today: string): number {
  const set = new Set(days);
  let day = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(day)) {
    n += 1;
    day = addDays(day, -1);
  }
  return n;
}

// ── Session record (one document per session) ────────────────────────────────────────────

export interface AttemptRecord {
  structure: number;
  clarity: number;
  concision: number;
  confidence: number;
  quality: number;
  wpm: number | null;
  fillers: number | null;
  hedges: number;
  fix: string;
}

export interface ItemRecord {
  skillId: string;
  /** scenario / passage / impromptu id. */
  itemId: string;
  title: string;
  attempts: AttemptRecord[];
}

export interface SessionRecord {
  id: string;
  day: string;
  startedAt: number;
  endedAt: number | null;
  minutes: number;
  focus: string;
  /** A practice run on one chosen skill, outside the daily plan. */
  custom: boolean;
  items: ItemRecord[];
  recall: { skillId: string; covered: number; total: number } | null;
  roleplay: { personaId: string; outcome: string } | null;
  commitment: string;
}

/** Average first-try structure score, for the history list. */
export function firstTryStructure(r: Pick<SessionRecord, 'items'>): number | null {
  const firsts = r.items.map((i) => i.attempts[0]?.structure).filter((n): n is number => typeof n === 'number');
  if (firsts.length === 0) return null;
  return Math.round((firsts.reduce((a, b) => a + b, 0) / firsts.length) * 10) / 10;
}

/** The fix from each item's last attempt: what to carry into the day. */
export function fixesToCarry(r: Pick<SessionRecord, 'items'>, max = 3): string[] {
  const fixes = r.items.map((i) => i.attempts[i.attempts.length - 1]?.fix ?? '').filter(Boolean);
  return [...new Set(fixes)].slice(0, max);
}

/** Reads a stored session record; null when it is not one. */
export function normalizeSession(raw: unknown): SessionRecord | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.day !== 'string' || !DAY.test(raw.day)) return null;
  const items = Array.isArray(raw.items) ? raw.items.filter(isRecord) : [];
  return {
    id: raw.id,
    day: raw.day,
    startedAt: typeof raw.startedAt === 'number' ? raw.startedAt : 0,
    endedAt: typeof raw.endedAt === 'number' ? raw.endedAt : null,
    minutes: typeof raw.minutes === 'number' ? raw.minutes : 0,
    focus: typeof raw.focus === 'string' ? raw.focus : '',
    custom: raw.custom === true,
    items: items.map((i) => ({
      skillId: String(i.skillId ?? ''),
      itemId: String(i.itemId ?? ''),
      title: String(i.title ?? ''),
      attempts: (Array.isArray(i.attempts) ? i.attempts.filter(isRecord) : []).map((a) => ({
        structure: Number(a.structure) || 0,
        clarity: Number(a.clarity) || 0,
        concision: Number(a.concision) || 0,
        confidence: Number(a.confidence) || 0,
        quality: Number(a.quality) || 0,
        wpm: typeof a.wpm === 'number' ? a.wpm : null,
        fillers: typeof a.fillers === 'number' ? a.fillers : null,
        hedges: Number(a.hedges) || 0,
        fix: typeof a.fix === 'string' ? a.fix : '',
      })),
    })),
    recall: isRecord(raw.recall)
      ? { skillId: String(raw.recall.skillId ?? ''), covered: Number(raw.recall.covered) || 0, total: Number(raw.recall.total) || 0 }
      : null,
    roleplay: isRecord(raw.roleplay)
      ? { personaId: String(raw.roleplay.personaId ?? ''), outcome: String(raw.roleplay.outcome ?? '') }
      : null,
    commitment: typeof raw.commitment === 'string' ? raw.commitment : '',
  };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
