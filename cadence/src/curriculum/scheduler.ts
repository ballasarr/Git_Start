/**
 * What to practice today. Spaced repetition (an SM-2 variant) decides when each skill comes
 * back; the planner builds a session around one focus skill, with interleaved review drills.
 * Pure module: progress and content-usage records come in, a plan goes out. Deterministic for a
 * given RNG, so tests pass a seeded one.
 */
import { IMPROMPTU_QUESTIONS } from './impromptu';
import { PASSAGES } from './listening';
import { PERSONAS } from './personas';
import { SCENARIOS } from './scenarios';
import { WARMUPS } from './scripts';
import { CURRICULUM_ORDER, getSkill } from './skills';
import type { Scenario, Skill } from './types';

// ── Progress (spaced repetition) ─────────────────────────────────────────────────────────

export interface SkillProgress {
  skillId: string;
  /** Running estimate of skill, 0..1 (exponentially weighted). */
  mastery: number;
  /** SM-2 ease factor, 1.3..3.0. */
  ease: number;
  intervalDays: number;
  /** Consecutive successful reviews. */
  reps: number;
  lapses: number;
  /** Sessions in which the skill was practiced. */
  sessions: number;
  lastPracticedDay: string | null;
  /** 'YYYY-MM-DD'. Null until first practiced. */
  dueDay: string | null;
}

export const PASS = 0.7;
const START_EASE = 2.5;
const MIN_EASE = 1.3;
const MAX_EASE = 3.0;
/** Even a mastered skill comes back within two months. */
export const MAX_INTERVAL_DAYS = 60;

export function newProgress(skillId: string): SkillProgress {
  return {
    skillId,
    mastery: 0,
    ease: START_EASE,
    intervalDays: 0,
    reps: 0,
    lapses: 0,
    sessions: 0,
    lastPracticedDay: null,
    dueDay: null,
  };
}

/**
 * Records one session's result for a skill. Pass the quality (0..1) of the session's FIRST
 * attempt at the skill: it measures what you retained. Retries measure what you just learned.
 */
export function updateProgress(p: SkillProgress, quality: number, today: string): SkillProgress {
  const q = clamp(quality, 0, 1);
  const mastery = p.sessions === 0 ? q : 0.7 * p.mastery + 0.3 * q;
  // SM-2 ease update on a 0–5 grade.
  const g = q * 5;
  const ease = clamp(p.ease + (0.1 - (5 - g) * (0.08 + (5 - g) * 0.02)), MIN_EASE, MAX_EASE);
  let { reps, lapses, intervalDays } = p;
  if (q >= PASS) {
    reps += 1;
    intervalDays = reps === 1 ? 1 : reps === 2 ? 3 : Math.min(MAX_INTERVAL_DAYS, Math.round(p.intervalDays * ease));
  } else {
    lapses += 1;
    reps = 0;
    intervalDays = 1;
  }
  return {
    ...p,
    mastery: round3(mastery),
    ease: round3(ease),
    intervalDays,
    reps,
    lapses,
    sessions: p.sessions + 1,
    lastPracticedDay: today,
    dueDay: addDays(today, intervalDays),
  };
}

export type ProgressMap = Readonly<Record<string, SkillProgress | undefined>>;

const introduced = (p: SkillProgress | undefined): p is SkillProgress => !!p && p.sessions > 0;

export function daysOverdue(p: SkillProgress, today: string): number {
  return p.dueDay ? daysBetween(p.dueDay, today) : 0;
}

// ── Focus skill ──────────────────────────────────────────────────────────────────────────

export type FocusReason = 'reteach' | 'new' | 'weakest';

/**
 * Today's lesson: reteach a due skill that has not stuck (mastery under 0.5), else introduce
 * the next new skill, else work on the weakest. Yesterday's focus is skipped when possible.
 */
export function chooseFocusSkill(
  progress: ProgressMap,
  today: string,
  yesterdayFocus?: string | null,
): { skillId: string; reason: FocusReason } {
  const notYesterday = (id: string) => id !== yesterdayFocus;
  const seen = CURRICULUM_ORDER.map((id) => progress[id]).filter(introduced);

  const reteach = seen
    .filter((p) => notYesterday(p.skillId) && p.mastery < 0.5 && daysOverdue(p, today) >= 0)
    .sort((a, b) => daysOverdue(b, today) - daysOverdue(a, today) || a.mastery - b.mastery)[0];
  if (reteach) return { skillId: reteach.skillId, reason: 'reteach' };

  const next = CURRICULUM_ORDER.find((id) => !introduced(progress[id]) && notYesterday(id));
  if (next) return { skillId: next, reason: 'new' };

  const weakest = [...seen].filter((p) => notYesterday(p.skillId)).sort((a, b) => a.mastery - b.mastery)[0] ?? seen[0];
  return { skillId: weakest?.skillId ?? CURRICULUM_ORDER[0]!, reason: 'weakest' };
}

// ── Review drills (interleaved) ──────────────────────────────────────────────────────────

/**
 * The skills for a session's drills: the focus skill first, then a weighted draw from skills
 * already introduced (weaker and more overdue skills come up more), with no two consecutive
 * drills from the same category when it can be avoided. Early on, when few skills are known,
 * the focus skill fills the remaining slots.
 */
export function selectDrillSkills(
  focusId: string,
  progress: ProgressMap,
  today: string,
  count: number,
  rng: Rng,
): string[] {
  if (count <= 0) return [];
  const out = [focusId];
  const pool = CURRICULUM_ORDER.map((id) => progress[id])
    .filter(introduced)
    .filter((p) => p.skillId !== focusId)
    .map((p) => ({ id: p.skillId, weight: reviewWeight(p, today) }));

  while (out.length < count && pool.length > 0) {
    const prevCategory = getSkill(out[out.length - 1]!)?.category;
    const differ = pool.filter((c) => getSkill(c.id)?.category !== prevCategory);
    const choice = weightedPick(differ.length > 0 ? differ : pool, rng);
    out.push(choice.id);
    pool.splice(pool.indexOf(choice), 1);
  }
  while (out.length < count) out.push(focusId);
  return out;
}

export function reviewWeight(p: SkillProgress, today: string): number {
  const overdue = Math.min(Math.max(daysOverdue(p, today), 0), 7) / 7;
  return 1 - p.mastery + 0.5 * overdue + 0.05;
}

// ── Content choice ───────────────────────────────────────────────────────────────────────

/** Content id → epoch ms when last used. Never-used items come first. */
export type UsageMap = Readonly<Record<string, number | undefined>>;

export function targetDifficulty(mastery: number): 1 | 2 | 3 {
  if (mastery < 0.4) return 1;
  if (mastery < 0.75) return 2;
  return 3;
}

/** A scenario that fits the skill, at a difficulty matched to mastery, least recently used. */
export function pickScenario(
  skill: Skill,
  mastery: number,
  usage: UsageMap,
  rng: Rng,
  exclude: ReadonlySet<string> = new Set(),
): Scenario {
  const types = skill.drill === 'scenario' && skill.scenarioTypes?.length ? new Set(skill.scenarioTypes) : null;
  const fits = SCENARIOS.filter((s) => (!types || types.has(s.type)) && !exclude.has(s.id));
  const pool = fits.length > 0 ? fits : SCENARIOS.filter((s) => !types || types.has(s.type));
  const want = targetDifficulty(mastery);
  const nearest = Math.min(...pool.map((s) => Math.abs(s.difficulty - want)));
  return pickLeastRecent(pool.filter((s) => Math.abs(s.difficulty - want) === nearest), usage, rng);
}

/** Among the items used longest ago (never-used first), a random one. */
export function pickLeastRecent<T extends { id: string }>(
  items: readonly T[],
  usage: UsageMap,
  rng: Rng,
  exclude: ReadonlySet<string> = new Set(),
): T {
  const candidates = items.filter((i) => !exclude.has(i.id));
  const pool = candidates.length > 0 ? candidates : items;
  if (pool.length === 0) throw new Error('pickLeastRecent: no items');
  const oldest = Math.min(...pool.map((i) => usage[i.id] ?? -Infinity));
  const tied = pool.filter((i) => (usage[i.id] ?? -Infinity) === oldest);
  return tied[Math.floor(rng() * tied.length)]!;
}

// ── Session plan ─────────────────────────────────────────────────────────────────────────

export type SessionMinutes = 10 | 15 | 25 | 35;

export type DrillItem =
  | { type: 'scenario'; id: string }
  | { type: 'passage'; id: string }
  | { type: 'impromptu'; id: string };

export type Segment =
  | { kind: 'warmup'; warmupId: string; estSec: number }
  | { kind: 'recall'; skillId: string; estSec: number }
  | { kind: 'lesson'; skillId: string; reason: FocusReason; estSec: number }
  | { kind: 'drill'; skillId: string; item: DrillItem; estSec: number }
  | { kind: 'roleplay'; personaId: string; estSec: number }
  | { kind: 'close'; estSec: number };

export interface SessionPlan {
  minutes: SessionMinutes;
  focusSkillId: string;
  segments: Segment[];
  estSec: number;
}

export interface PlanInput {
  minutes: SessionMinutes;
  today: string;
  progress: ProgressMap;
  yesterdayFocus?: string | null;
  usage?: UsageMap;
  rng: Rng;
}

/** Seconds per segment. A drill round: prompt, answer, feedback, one retry, feedback. */
export const BUDGET = { warmup: 120, recall: 45, lesson: 150, drillRound: 165, close: 60 } as const;
const ROLEPLAY_SEC: Record<SessionMinutes, number> = { 10: 0, 15: 0, 25: 360, 35: 480 };

export function planSession({ minutes, today, progress, yesterdayFocus, usage = {}, rng }: PlanInput): SessionPlan {
  const focus = chooseFocusSkill(progress, today, yesterdayFocus);
  const segments: Segment[] = [];

  // A 10-minute session skips the warm-up to leave room for practice.
  if (minutes > 10) segments.push({ kind: 'warmup', warmupId: pickLeastRecent(WARMUPS, usage, rng).id, estSec: BUDGET.warmup });

  const recallId = recallSkill(progress, yesterdayFocus);
  if (recallId) segments.push({ kind: 'recall', skillId: recallId, estSec: BUDGET.recall });

  segments.push({ kind: 'lesson', skillId: focus.skillId, reason: focus.reason, estSec: BUDGET.lesson });

  const roleplaySec = ROLEPLAY_SEC[minutes];
  const fixed = segments.reduce((t, s) => t + s.estSec, 0) + roleplaySec + BUDGET.close;
  const rounds = Math.max(1, Math.floor((minutes * 60 - fixed) / BUDGET.drillRound));
  const used = new Set<string>();
  for (const skillId of selectDrillSkills(focus.skillId, progress, today, rounds, rng)) {
    const skill = getSkill(skillId)!;
    const item = drillItem(skill, progress[skillId]?.mastery ?? 0, usage, rng, used);
    used.add(item.id);
    segments.push({ kind: 'drill', skillId, item, estSec: BUDGET.drillRound });
  }

  if (roleplaySec > 0) {
    segments.push({ kind: 'roleplay', personaId: pickLeastRecent(PERSONAS, usage, rng).id, estSec: roleplaySec });
  }
  segments.push({ kind: 'close', estSec: BUDGET.close });

  return { minutes, focusSkillId: focus.skillId, segments, estSec: segments.reduce((t, s) => t + s.estSec, 0) };
}

/** A short run on one chosen skill: its lesson, then two drills on it. */
export function planSkillPractice(skillId: string, progress: ProgressMap, usage: UsageMap, rng: Rng): SessionPlan {
  const skill = getSkill(skillId);
  if (!skill) throw new Error(`Unknown skill: ${skillId}`);
  const mastery = progress[skillId]?.mastery ?? 0;
  const used = new Set<string>();
  const segments: Segment[] = [{ kind: 'lesson', skillId, reason: progress[skillId]?.sessions ? 'weakest' : 'new', estSec: BUDGET.lesson }];
  for (let i = 0; i < 2; i++) {
    const item = drillItem(skill, mastery, usage, rng, used);
    used.add(item.id);
    segments.push({ kind: 'drill', skillId, item, estSec: BUDGET.drillRound });
  }
  const minutes = 10 as const;
  return { minutes, focusSkillId: skillId, segments, estSec: segments.reduce((t, s) => t + s.estSec, 0) };
}

/** Recall yesterday's lesson; failing that, the most recently practiced skill. */
function recallSkill(progress: ProgressMap, yesterdayFocus?: string | null): string | null {
  if (yesterdayFocus && introduced(progress[yesterdayFocus])) return yesterdayFocus;
  const latest = Object.values(progress)
    .filter(introduced)
    .sort((a, b) => (b.lastPracticedDay ?? '').localeCompare(a.lastPracticedDay ?? ''))[0];
  return latest?.skillId ?? null;
}

function drillItem(skill: Skill, mastery: number, usage: UsageMap, rng: Rng, used: Set<string>): DrillItem {
  switch (skill.drill) {
    case 'paraphrase':
      return { type: 'passage', id: pickLeastRecent(PASSAGES, usage, rng, used).id };
    case 'impromptu':
      return { type: 'impromptu', id: pickLeastRecent(IMPROMPTU_QUESTIONS, usage, rng, used).id };
    default:
      return { type: 'scenario', id: pickScenario(skill, mastery, usage, rng, used).id };
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────

export type Rng = () => number;

/** Small seeded PRNG (mulberry32): same seed, same plan. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function weightedPick<T extends { weight: number }>(items: readonly T[], rng: Rng): T {
  const total = items.reduce((t, i) => t + i.weight, 0);
  let r = rng() * total;
  for (const item of items) {
    r -= item.weight;
    if (r < 0) return item;
  }
  return items[items.length - 1]!;
}

/** 'YYYY-MM-DD' + n days, calendar arithmetic in UTC (no DST drift). */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Whole days from a to b (positive when b is later). */
export function daysBetween(a: string, b: string): number {
  const t = (s: string) => {
    const [y, m, d] = s.split('-').map(Number) as [number, number, number];
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((t(b) - t(a)) / 86_400_000);
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}
