/**
 * Cadence coach: the daily practice loop as a Claude artifact page.
 * Content, scoring and scheduling come from the tested modules in src/; this file is the page:
 * screens, the session runner, and the Claude runtime (ask Claude, dictation, read aloud,
 * private per-person storage). Every capability may be missing; the page works without each.
 */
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
  type AttemptRecord,
  type CoachState,
  type ItemRecord,
  type SessionRecord,
} from '@/coach/state';
import { IMPROMPTU_QUESTIONS } from '@/curriculum/impromptu';
import { PASSAGES } from '@/curriculum/listening';
import { PERSONAS } from '@/curriculum/personas';
import { getScenario } from '@/curriculum/scenarios';
import {
  createRng,
  daysBetween,
  planSession,
  planSkillPractice,
  type Segment,
  type SessionMinutes,
  type SessionPlan,
} from '@/curriculum/scheduler';
import { CLOSE_PROMPT, commitmentEcho, lessonScript, recallPrompt, WARMUPS } from '@/curriculum/scripts';
import { CATEGORY_LABELS, CURRICULUM_ORDER, getSkill } from '@/curriculum/skills';
import type { Persona, Skill } from '@/curriculum/types';
import { describeDeltas, type AttemptSummary } from '@/feedback/deltas';
import { computeMetrics, paceBand, type SpeechMetrics } from '@/feedback/metrics';
import { buildFeedbackPrompt, parseFeedback, type DrillContext, type Feedback } from '@/feedback/prompt';
import { buildRecallPrompt, parseRecall } from '@/feedback/recall';
import { buildDebriefPrompt, cleanReply, parseDebrief, roleplayMessages, ROLEPLAY_TURNS, type Turn } from '@/feedback/roleplay';
import { answerQuality } from '@/feedback/score';
import { composeSpokenFeedback } from '@/feedback/spoken';
import { localDay } from '@/lib/time';

import { capability, type Db, type DocRef, type Dictation, type DictationState, type Sample, type SampleError, type Tts, type TtsVoice } from './claude';

// ── DOM helpers ──────────────────────────────────────────────────────────────────────────

type Kid = Node | string | number | null | undefined | false;
type Props = Record<string, string | number | boolean | EventListener | undefined>;

/** Builds an element. Text always goes in as text nodes, never as markup. */
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const kid of kids) if (kid !== null && kid !== undefined && kid !== false) el.append(typeof kid === 'number' ? String(kid) : kid);
  return el;
}

const present = (k: Kid): k is Node | string | number => k !== null && k !== undefined && k !== false;
const asNode = (k: Node | string | number) => (typeof k === 'number' ? String(k) : k);
/** replaceChildren / append that skip empty kids. */
const fill = (el: Element, ...kids: Kid[]) => el.replaceChildren(...kids.filter(present).map(asNode));
const add = (el: Element, ...kids: Kid[]) => el.append(...kids.filter(present).map(asNode));

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;
const view = $('#view');

function clock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function dayLabel(day: string): string {
  return new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

function hash(s: string): number {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
  return x >>> 0;
}

const today = () => localDay(new Date());
const micIcon = () => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML =
    '<rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M8 21h8" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>';
  return svg;
};

// ── Runtime and state ────────────────────────────────────────────────────────────────────

const caps = {
  sample: null as Sample | null,
  dictation: null as Dictation | null,
  tts: null as Tts | null,
  micBlocked: false,
};

type ViewName = 'today' | 'progress' | 'settings' | 'run';
type LoadState = 'loading' | 'saved' | 'local';

const S = {
  state: emptyState() as CoachState,
  sessions: [] as SessionRecord[],
  load: 'loading' as LoadState,
  edited: false,
  view: 'today' as ViewName,
  minutes: DEFAULT_SETTINGS.minutes as SessionMinutes,
  run: null as Run | null,
  sound: { drawn: false, on: false },
};

let stateRef: DocRef | null = null;
let writes: Promise<void> = Promise.resolve();

function saveState(): void {
  S.edited = true;
  if (S.load !== 'saved' || !stateRef) return;
  const ref = stateRef;
  const body = JSON.parse(JSON.stringify(S.state)) as Record<string, unknown>;
  writes = writes.then(() => ref.set(body)).catch(() => notice('Could not save your progress just now. It will save with your next answer.'));
}

function saveSession(r: SessionRecord): void {
  if (S.load !== 'saved' || !stateRef) return;
  const ref = stateRef.collection('sessions').doc(r.id);
  const body = JSON.parse(JSON.stringify(r)) as Record<string, unknown>;
  writes = writes.then(() => ref.set(body)).catch(() => notice('Could not save this session.'));
}

function notice(text: string): void {
  const n = h('p', { class: 'note', role: 'status' }, text);
  view.prepend(n);
  setTimeout(() => n.remove(), 8000);
}

async function connectStore(): Promise<void> {
  const timer = setTimeout(() => {
    if (S.load === 'loading') {
      S.load = 'local';
      backgroundRefresh();
    }
  }, 10_000);
  const [db, user] = await Promise.all([capability('db'), capability('user')]);
  const uid = user ? await user.id().catch(() => null) : null;
  if (db && uid) await loadFrom(db, uid);
  clearTimeout(timer);
  if (S.load === 'loading') S.load = 'local';
  backgroundRefresh();
}

async function loadFrom(db: Db, uid: string): Promise<void> {
  try {
    const ref = db.doc(`data/users/${uid}/coach`);
    const [snap, hist] = await Promise.all([ref.get(), ref.collection('sessions').orderBy('startedAt', 'desc').limit(90).get()]);
    if (S.edited) return; // practised before the store answered: keep this visit local
    S.state = snap.exists ? normalizeState(snap.data()) : emptyState();
    S.sessions = hist.docs.map((d) => normalizeSession(d.data())).filter((r): r is SessionRecord => r !== null);
    S.minutes = S.state.settings.minutes;
    stateRef = ref;
    S.load = 'saved';
  } catch {
    // stays local for this visit
  }
}

// ── Reading aloud ────────────────────────────────────────────────────────────────────────

let speechToken = 0;

function canSpeak(): boolean {
  if (!caps.tts || !S.state.settings.readAloud) return false;
  return !S.sound.drawn || S.sound.on;
}

/** Speaks lines in order; [pause Ns] markers become real pauses. Never rejects. */
async function say(text: string | string[], voice?: TtsVoice): Promise<void> {
  if (!canSpeak()) return;
  const token = ++speechToken;
  const parts = (Array.isArray(text) ? text.join('\n\n') : text).split(/\s*\[pause (\d+)s\]\s*/);
  for (let i = 0; i < parts.length; i += 2) {
    if (token !== speechToken) return;
    const chunk = (parts[i] ?? '').trim();
    if (chunk) {
      const lines = chunk
        .split(/\n{2,}/)
        .map((t) => t.trim().slice(0, 2000))
        .filter(Boolean)
        .map((t) => ({ text: t, voice: voice ?? S.state.settings.voice }));
      try {
        await caps.tts!.speak(lines, { rate: S.state.settings.rate, language: 'en' });
      } catch {
        return;
      }
    }
    const pause = Number(parts[i + 1] ?? 0);
    if (pause > 0) await new Promise((r) => setTimeout(r, pause * 1000));
  }
}

function hush(): void {
  speechToken += 1;
  caps.tts?.stop().catch(() => undefined);
}

function otherVoice(): TtsVoice {
  return S.state.settings.voice === 'glassy' ? 'rounded' : 'glassy';
}

// ── Answer box: dictation or typing, with a running clock ───────────────────────────────

interface Answer {
  text: string;
  durationSec: number;
  spoken: boolean;
}

interface AnswerBox {
  el: HTMLElement;
  reset(): void;
  busy(b: boolean): void;
  focus(): void;
  onMic(state: DictationState, reason?: string): void;
  onPartial(text: string): void;
  onFinal(text: string): void;
}

let activeBox: AnswerBox | null = null;

function answerBox(o: { limitSec: number; label: string; placeholder?: string; onSubmit(a: Answer): void }): AnswerBox {
  let startedAt = 0;
  let listenStart = 0;
  let listenedMs = 0;
  let usedMic = false;
  let timer = 0;

  const ta = h('textarea', { rows: 5, placeholder: o.placeholder ?? 'Your answer', 'aria-label': 'Your answer' });
  const partial = h('p', { class: 'partial', 'aria-live': 'polite' });
  const time = h('span', { class: 'clock', 'aria-label': 'Time' }, `0:00 / ${clock(o.limitSec)}`);
  const micLabel = h('span', { class: 'miclabel' }, 'Speak');
  const mic = h('button', { type: 'button', class: 'mic', 'aria-label': 'Speak your answer', onclick: toggleMic }, micIcon());
  const hint = h(
    'p',
    { class: 'hint' },
    caps.dictation && !caps.micBlocked
      ? 'Tap the red button and answer out loud. Tap again when you finish.'
      : S.state.settings.answerMode === 'speak'
        ? 'Tap the box, then the microphone on your keyboard, and answer out loud.'
        : 'Type your answer.',
  );
  const submit = h('button', { type: 'button', class: 'primary', onclick: () => void doSubmit() }, o.label);
  const micOn = caps.dictation && !caps.micBlocked;
  const el = h(
    'div',
    { class: 'answer' },
    h('div', { class: 'row' }, micOn ? mic : null, micOn ? micLabel : null, time),
    hint,
    ta,
    partial,
    h('div', { class: 'actions' }, submit),
  );

  ta.addEventListener('input', () => {
    if (!startedAt && ta.value.trim()) startClock();
  });

  function startClock(): void {
    if (!startedAt) startedAt = Date.now();
    if (!timer) timer = window.setInterval(tick, 250);
    tick();
  }
  function elapsed(): number {
    if (usedMic) return (listenedMs + (listenStart ? Date.now() - listenStart : 0)) / 1000;
    return startedAt ? (Date.now() - startedAt) / 1000 : 0;
  }
  function tick(): void {
    const s = elapsed();
    time.textContent = `${clock(s)} / ${clock(o.limitSec)}`;
    time.classList.toggle('over', s > o.limitSec);
  }
  function toggleMic(): void {
    const d = caps.dictation;
    if (!d) return;
    if (d.active()) {
      d.stop().catch(() => undefined);
      return;
    }
    hush();
    activeBox = api;
    d.start().catch((e: { code?: string }) => micFailed(e.code));
  }
  function micFailed(code?: string): void {
    if (code === 'not_granted' || code === 'unavailable') {
      caps.micBlocked = true;
      mic.remove();
      micLabel.remove();
      hint.textContent = 'The microphone is off for this page. Use your keyboard’s microphone, or type.';
    } else if (code && code !== 'stopped' && code !== 'dismissed') {
      hint.textContent = 'The microphone did not start. Try again in a moment, or type.';
    }
  }
  async function doSubmit(): Promise<void> {
    if (caps.dictation?.active() && activeBox === api) await caps.dictation.stop().catch(() => undefined);
    const text = ta.value.trim();
    if (!text) {
      hint.textContent = 'Say or type an answer first.';
      return;
    }
    window.clearInterval(timer);
    timer = 0;
    // With built-in dictation, only a mic answer is timed as speech; without it, the
    // settings say whether the keyboard mic (speech) or typing was used.
    const spoken = usedMic || (!(caps.dictation && !caps.micBlocked) && S.state.settings.answerMode === 'speak');
    o.onSubmit({ text, durationSec: Math.round(elapsed()), spoken });
  }

  const api: AnswerBox = {
    el,
    reset() {
      ta.value = '';
      partial.textContent = '';
      startedAt = listenStart = listenedMs = 0;
      usedMic = false;
      window.clearInterval(timer);
      timer = 0;
      tick();
    },
    busy(b) {
      submit.disabled = b;
      ta.disabled = b;
      mic.disabled = b;
    },
    focus() {
      if (!micOn) ta.focus({ preventScroll: true });
    },
    onMic(state, reason) {
      const on = state === 'listening' || state === 'starting';
      mic.classList.toggle('on', on);
      micLabel.textContent = on ? 'Listening… tap to stop' : 'Speak';
      if (state === 'listening' && !listenStart) {
        usedMic = true;
        listenStart = Date.now();
        startClock();
      } else if (state !== 'listening' && listenStart) {
        listenedMs += Date.now() - listenStart;
        listenStart = 0;
      }
      if (state === 'idle' && reason && !['stopped', 'viewer_stopped', 'hidden', 'time_limit'].includes(reason)) micFailed(reason);
    },
    onPartial(text) {
      partial.textContent = text;
    },
    onFinal(text) {
      ta.value = ta.value ? ta.value + text : text.trimStart();
      partial.textContent = '';
    },
  };
  return api;
}

// ── Asking Claude ────────────────────────────────────────────────────────────────────────

function tier() {
  return S.state.settings.feedback === 'fast' ? ({ modelTier: 'quick' } as const) : ({ modelTier: 'default', effort: 'low' } as const);
}

function sampleError(e: unknown): string | null {
  const code = (e as SampleError | null)?.code ?? 'upstream_error';
  if (code === 'cancelled') return null;
  if (code === 'not_granted' || code === 'sampling_disabled' || code === 'not_declared' || code === 'capability_disabled') {
    caps.sample = null;
    return 'Claude isn’t available to this page, so you’ll get a self-check instead.';
  }
  if (code === 'rate_limited') return 'Claude is busy or you’ve reached a usage limit. Try again in a little while.';
  if (code === 'invalid_json') return 'The coach’s reply came back garbled. Try again.';
  return 'Something went wrong reaching Claude. Try again.';
}

function thinking(label: string, onStop?: () => void): HTMLElement {
  return h(
    'div',
    { class: 'actions' },
    h('span', { class: 'thinking', role: 'status' }, label),
    onStop ? h('button', { type: 'button', class: 'ghost', onclick: onStop }, 'Stop') : null,
  );
}

// ── Session runner ───────────────────────────────────────────────────────────────────────

interface Run {
  plan: SessionPlan;
  index: number;
  record: SessionRecord;
  /** First-try quality per skill this session, applied to progress when the drill ends. */
  firstTry: Map<string, number>;
  applied: Set<string>;
  /** Item records by segment index, so returning to a drill continues its record. */
  items: Map<number, ItemRecord>;
  cleanup: (() => void) | null;
}

function startRun(plan: SessionPlan, custom: boolean): void {
  hush();
  const now = Date.now();
  S.run = {
    plan,
    index: 0,
    firstTry: new Map(),
    applied: new Set(),
    items: new Map(),
    cleanup: null,
    record: {
      id: `s${now.toString(36)}`,
      day: today(),
      startedAt: now,
      endedAt: null,
      minutes: plan.minutes,
      focus: plan.focusSkillId,
      custom,
      items: [],
      recall: null,
      roleplay: null,
      commitment: '',
    },
  };
  if (!custom) S.state = { ...S.state, lastFocus: plan.focusSkillId };
  S.edited = true;
  S.view = 'run';
  refresh();
}

function applyResults(): void {
  const run = S.run;
  if (!run) return;
  let changed = false;
  for (const [skillId, q] of run.firstTry) {
    if (run.applied.has(skillId)) continue;
    S.state = recordSkillResult(S.state, skillId, q, run.record.day);
    run.applied.add(skillId);
    changed = true;
  }
  if (changed) saveState();
}

function nextSegment(): void {
  const run = S.run;
  if (!run) return;
  run.cleanup?.();
  applyResults();
  run.index += 1;
  if (run.index >= run.plan.segments.length) finishRun();
  else refresh();
  window.scrollTo({ top: 0 });
}

function finishRun(): void {
  const run = S.run;
  if (!run) return;
  run.cleanup?.();
  applyResults();
  run.record.endedAt = Date.now();
  saveState();
  if (run.record.items.length || run.record.commitment || run.record.recall) {
    saveSession(run.record);
    S.sessions = [run.record, ...S.sessions.filter((s) => s.id !== run.record.id)];
  }
  S.run = null;
  renderSummary(run.record);
}

function used(ids: string[]): void {
  S.state = markUsed(S.state, ids, Date.now());
}

const SEGMENT_LABEL: Record<Segment['kind'], string> = {
  warmup: 'Warm-up',
  recall: 'Recall',
  lesson: 'Lesson',
  drill: 'Drill',
  roleplay: 'Role-play',
  close: 'Close',
};

function renderRun(): void {
  const run = S.run!;
  const seg = run.plan.segments[run.index]!;
  const n = run.plan.segments.length;
  const drillNo = run.plan.segments.slice(0, run.index + 1).filter((s) => s.kind === 'drill').length;
  const body = h('div');
  fill(view, 
    h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': n, 'aria-valuenow': run.index + 1 }, progressFill((run.index + 1) / n)),
    h(
      'div',
      { class: 'actions', style: 'margin-top:0' },
      h('p', { class: 'kicker' }, `Step ${run.index + 1} of ${n} · ${SEGMENT_LABEL[seg.kind]}${seg.kind === 'drill' ? ` ${drillNo}` : ''}`),
      h('button', { type: 'button', class: 'ghost', style: 'margin-left:auto', onclick: () => finishRun() }, 'End session'),
    ),
    body,
  );
  run.cleanup = renderSegment(seg, body);
}

function progressFill(frac: number): HTMLElement {
  return h('b', { style: `width:${Math.round(frac * 100)}%` });
}

function renderSegment(seg: Segment, host: HTMLElement): () => void {
  switch (seg.kind) {
    case 'warmup':
      return warmupView(seg.warmupId, host);
    case 'recall':
      return recallView(getSkill(seg.skillId)!, host);
    case 'lesson':
      return lessonView(getSkill(seg.skillId)!, seg.reason, host);
    case 'drill':
      return drillView(seg, host);
    case 'roleplay':
      return roleplayView(PERSONAS.find((p) => p.id === seg.personaId) ?? PERSONAS[0]!, host);
    case 'close':
      return closeView(host);
  }
}

function nextButton(label = 'Next'): HTMLButtonElement {
  return h('button', { type: 'button', class: 'primary', onclick: () => nextSegment() }, label);
}

// ── Segments ─────────────────────────────────────────────────────────────────────────────

function warmupView(id: string, host: HTMLElement): () => void {
  const w = WARMUPS.find((x) => x.id === id) ?? WARMUPS[0]!;
  used([w.id]);
  const parts = w.script.split(/\s*\[pause (\d+)s\]\s*/);
  const lines: Kid[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    if (parts[i]) lines.push(h('p', {}, parts[i]!));
    if (parts[i + 1]) lines.push(h('p', { class: 'hint' }, `Pause ${parts[i + 1]} seconds`));
  }
  add(host, 
    h('h1', {}, w.name),
    h('p', { class: 'lede' }, 'Two minutes to wake up your breath and your consonants. Do it out loud.'),
    h('div', { class: 'cue' }, h('div', { class: 'head' }, h('b', {}, 'Warm-up'), h('span', {}, 'about 2 minutes')), h('div', { class: 'body' }, ...lines)),
    h('div', { class: 'actions' }, canSpeak() ? h('button', { type: 'button', class: 'secondary', onclick: () => void say(w.script) }, 'Guide me through it') : null, nextButton()),
  );
  void say(w.script);
  return hush;
}

function recallView(skill: Skill, host: HTMLElement): () => void {
  let ctl: AbortController | null = null;
  const result = h('section', { class: 'feedback', 'aria-live': 'polite' });
  const prompt = recallPrompt(skill);
  const box = answerBox({ limitSec: 30, label: 'Check my recall', onSubmit: check });
  const actions = h('div', { class: 'actions' }, h('button', { type: 'button', class: 'ghost', onclick: () => nextSegment() }, 'Skip'));
  add(host, 
    h('h1', {}, `Recall: ${skill.name}`),
    h('div', { class: 'cue' }, h('div', { class: 'head' }, h('b', {}, 'From memory'), h('span', {}, '30 seconds')), h('div', { class: 'body' }, h('p', { class: 'ask' }, prompt))),
    box.el,
    result,
    actions,
  );
  void say(prompt);

  async function check(a: Answer): Promise<void> {
    box.busy(true);
    const points = skill.recallPoints;
    const show = (covered: boolean[] | null, note: string) => {
      S.run!.record.recall = { skillId: skill.id, covered: covered ? covered.filter(Boolean).length : 0, total: points.length };
      fill(result, 
        h('h3', {}, covered ? `${covered.filter(Boolean).length} of ${points.length} key points` : 'The key points'),
        h('ul', { class: 'steps' }, ...points.map((p, i) => h('li', { class: covered ? (covered[i] ? 'yes' : 'no') : '' }, p))),
        note ? h('p', {}, note) : null,
      );
      fill(actions, nextButton());
      if (note) void say(note);
    };
    if (!caps.sample) return show(null, 'Compare your answer with these.');
    ctl = new AbortController();
    fill(result, thinking('Checking…', () => ctl?.abort()));
    try {
      const raw = await caps.sample.json(buildRecallPrompt(skill, a.text), { modelTier: 'quick', signal: ctl.signal });
      const r = parseRecall(raw, points.length);
      show(r.covered, r.note);
    } catch (e) {
      const msg = sampleError(e);
      show(null, msg ?? '');
    }
  }
  return () => {
    ctl?.abort();
    hush();
  };
}

function lessonView(skill: Skill, reason: string, host: HTMLElement): () => void {
  const why = reason === 'reteach' ? 'Back for another pass: this one hasn’t stuck yet.' : reason === 'weakest' ? 'Your weakest skill right now.' : 'A new skill for today.';
  add(host, 
    h('p', { class: 'kicker' }, `${CATEGORY_LABELS[skill.category]} · ${why}`),
    h('h1', {}, skill.name),
    h('p', { class: 'lede' }, skill.goal),
    h('div', { class: 'cue' }, h('div', { class: 'head' }, h('b', {}, 'The steps'), h('span', {}, `${skill.timeLimitSec}-second answers`)), h('div', { class: 'body' }, h('ol', {}, ...skill.steps.map((s) => h('li', {}, s))))),
    h('p', {}, skill.whyItWorks),
    h('p', { class: 'label' }, 'Weak'),
    h('p', { class: 'quote' }, skill.weakExample),
    h('p', { class: 'label' }, 'Strong'),
    h('p', { class: 'quote good' }, skill.goodExample),
    h('p', {}, skill.contrast),
    h('details', {}, h('summary', {}, 'Pitfalls and how it’s scored'), h('ul', {}, ...skill.pitfalls.map((p) => h('li', {}, p))), h('p', {}, skill.rubric)),
    h('div', { class: 'actions' }, canSpeak() ? h('button', { type: 'button', class: 'secondary', onclick: () => void say(lessonScript(skill)) }, 'Read it again') : null, nextButton('Start practising')),
  );
  void say(lessonScript(skill));
  return hush;
}

interface DrillItemView {
  id: string;
  title: string;
  ctx: DrillContext;
  card: HTMLElement;
  speak: string;
  /** Impromptu: the answer waits until the question is revealed. */
  gated?: (open: () => void) => void;
}

function drillItem(seg: Extract<Segment, { kind: 'drill' }>, skill: Skill): DrillItemView {
  const head = (left: string, right: string) => h('div', { class: 'head' }, h('b', {}, left), h('span', {}, right));
  if (seg.item.type === 'passage') {
    const p = PASSAGES.find((x) => x.id === seg.item.id) ?? PASSAGES[0]!;
    const first = p.speaker.split(',')[0] ?? 'They';
    const text = h('p', {}, p.text);
    const hidden = canSpeak();
    const details = h('details', {}, h('summary', {}, 'Show what they said'), text);
    return {
      id: p.id,
      title: `Listening: ${p.speaker}`,
      ctx: { kind: 'paraphrase', passage: p },
      speak: `${p.speaker}. ${p.text}`,
      card: h(
        'div',
        { class: 'cue' },
        head('Listening drill', p.speaker),
        h(
          'div',
          { class: 'body' },
          hidden ? details : text,
          h('p', { class: 'ask' }, `Paraphrase what ${first} said: the facts, how they feel, and what they need. End by checking you got it right.`),
          hidden ? null : h('p', { class: 'hint' }, 'Read it once, then answer without looking.'),
        ),
      ),
    };
  }
  if (seg.item.type === 'impromptu') {
    const q = IMPROMPTU_QUESTIONS.find((x) => x.id === seg.item.id) ?? IMPROMPTU_QUESTIONS[0]!;
    const ask = h('p', { class: 'ask', hidden: true }, q.question);
    const count = h('p', { class: 'hint' }, 'Five seconds to think, sixty to answer.');
    const reveal = h('button', { type: 'button', class: 'primary red' }, 'Reveal the question');
    return {
      id: q.id,
      title: q.question,
      ctx: { kind: 'impromptu', question: q.question },
      speak: '',
      card: h('div', { class: 'cue' }, head('Impromptu', '60 seconds'), h('div', { class: 'body' }, ask, count, reveal)),
      gated(open) {
        reveal.addEventListener('click', () => {
          reveal.remove();
          ask.hidden = false;
          void say(q.question);
          let n = 5;
          count.textContent = `Think… ${n}`;
          const t = window.setInterval(() => {
            n -= 1;
            count.textContent = n > 0 ? `Think… ${n}` : 'Go.';
            if (n <= 0) {
              window.clearInterval(t);
              open();
            }
          }, 1000);
        });
      },
    };
  }
  const s = getScenario(seg.item.id)!;
  return {
    id: s.id,
    title: s.title,
    ctx: { kind: 'scenario', scenario: s },
    speak: `${s.setup}\n\n${s.prompt}`,
    card: h('div', { class: 'cue' }, head(s.title, `${s.audience} · ${skill.timeLimitSec} s`), h('div', { class: 'body' }, h('p', {}, s.setup), h('p', { class: 'ask' }, s.prompt))),
  };
}

function measure(skill: Skill, a: Answer): SpeechMetrics {
  const m = computeMetrics({ transcript: a.text, durationSec: a.durationSec, timeLimitSec: skill.timeLimitSec });
  return a.spoken ? m : { ...m, wpm: null, fillers: { ...m.fillers, perMinute: null }, overLimitSec: 0 };
}

function drillView(seg: Extract<Segment, { kind: 'drill' }>, host: HTMLElement): () => void {
  const run = S.run!;
  const skill = getSkill(seg.skillId)!;
  const item = drillItem(seg, skill);
  used([item.id]);
  let rec = run.items.get(run.index);
  if (!rec) {
    rec = { skillId: skill.id, itemId: item.id, title: item.title, attempts: [] };
    run.items.set(run.index, rec);
    run.record.items.push(rec);
  }
  const itemRec = rec;

  let attempt = 1;
  let prev: AttemptSummary | null = null;
  let prevFix: string | null = null;
  let harder = false;
  let ctl: AbortController | null = null;

  const panel = h('section', { class: 'feedback', 'aria-live': 'polite' });
  const box = answerBox({ limitSec: skill.timeLimitSec, label: 'Get feedback', onSubmit: (a) => void submit(a) });
  const harderBtn =
    item.ctx.kind === 'scenario'
      ? h('button', { type: 'button', class: 'ghost', onclick: makeHarder }, 'Make it harder')
      : null;
  const actions = h('div', { class: 'actions' }, harderBtn, h('button', { type: 'button', class: 'ghost', onclick: () => nextSegment() }, 'Skip'));

  add(host, 
    h('p', { class: 'kicker' }, `${skill.name} · try ${attempt}`),
    item.card,
    box.el,
    panel,
    actions,
  );
  const kicker = host.firstElementChild as HTMLElement;
  if (item.gated) {
    box.busy(true);
    item.gated(() => box.busy(false));
  } else {
    void say(item.speak);
  }

  function makeHarder(): void {
    if (harder || item.ctx.kind !== 'scenario') return;
    harder = true;
    item.ctx = { ...item.ctx, harder: true };
    item.card.querySelector('.body')!.append(h('p', { class: 'twist' }, item.ctx.scenario.harder));
    harderBtn?.remove();
    void say(item.ctx.scenario.harder);
  }

  async function submit(a: Answer): Promise<void> {
    hush();
    box.busy(true);
    const metrics = measure(skill, a);
    if (!caps.sample) {
      selfCheck(metrics);
      return;
    }
    ctl = new AbortController();
    fill(panel, thinking('Your coach is listening back…', () => ctl?.abort()));
    try {
      const raw = await caps.sample.json(
        buildFeedbackPrompt({
          skill,
          drill: item.ctx,
          transcript: a.text,
          metrics,
          attempt,
          previousFix: prevFix,
          answerMode: a.spoken ? 'spoken' : 'typed',
        }),
        { ...tier(), signal: ctl.signal },
      );
      const fb = parseFeedback(raw);
      showFeedback(fb, metrics);
    } catch (e) {
      const msg = sampleError(e);
      box.busy(false);
      if (!caps.sample) return selfCheck(metrics);
      fill(panel, msg ? h('p', { class: 'note' }, msg) : '');
    }
  }

  function record(fb: Pick<Feedback, 'scores' | 'fix'>, metrics: SpeechMetrics, quality: number): void {
    const r: AttemptRecord = {
      ...fb.scores,
      quality: Math.round(quality * 1000) / 1000,
      wpm: metrics.wpm,
      fillers: metrics.fillers.perMinute === null ? null : metrics.fillers.total,
      hedges: metrics.hedges.total,
      fix: fb.fix,
    };
    itemRec.attempts.push(r);
    if (attempt === 1 && !run.firstTry.has(skill.id)) run.firstTry.set(skill.id, quality);
  }

  function showFeedback(fb: Feedback, metrics: SpeechMetrics): void {
    const pitch = skill.id === 'downward-inflection' || skill.id === 'vocal-variety';
    let quality = answerQuality({ skill, metrics, feedback: fb });
    record(fb, metrics, quality);
    const deltas = prev ? describeDeltas(prev, { metrics, scores: fb.scores }) : [];
    prev = { metrics, scores: fb.scores };
    prevFix = fb.fix;

    const rating = pitch
      ? h(
          'div',
          {},
          h('p', { class: 'label' }, 'A transcript can’t hear your voice. How did it sound, 1 to 5?'),
          h(
            'div',
            { class: 'seg', role: 'group', 'aria-label': 'Rate your voice' },
            ...[1, 2, 3, 4, 5].map((n) =>
              h('button', {
                type: 'button',
                'aria-pressed': 'false',
                onclick: (ev: Event) => {
                  quality = answerQuality({ skill, metrics, feedback: fb, selfRating: n });
                  const last = itemRec.attempts[itemRec.attempts.length - 1];
                  if (last) last.quality = quality;
                  if (itemRec.attempts.length === 1 && !run.applied.has(skill.id)) run.firstTry.set(skill.id, quality);
                  for (const b of (ev.currentTarget as HTMLElement).parentElement!.children) b.setAttribute('aria-pressed', String(b === ev.currentTarget));
                },
              }, n),
            ),
          ),
        )
      : null;

    fill(panel, 
      h('p', { class: 'label' }, 'What worked'),
      h('p', { class: 'serif', style: 'font-size:19px' }, fb.strength),
      h('p', { class: 'label' }, 'One fix'),
      h('p', { class: 'serif fix', style: 'font-size:19px' }, fb.fix),
      ...deltas.map((d) => h('p', { style: 'color:var(--slate)' }, d)),
      h(
        'div',
        { class: 'fbgrid' },
        h('div', { class: 'bars' }, ...(['structure', 'clarity', 'concision', 'confidence'] as const).map((k) => scoreBar(k, fb.scores[k]))),
        h('div', {}, metricChips(metrics, skill.timeLimitSec), fb.frameworkSteps.length ? h('ul', { class: 'steps' }, ...fb.frameworkSteps.map((s) => h('li', { class: s.present ? 'yes' : 'no' }, s.step))) : null),
      ),
      fb.betterVersion ? h('details', {}, h('summary', {}, 'Hear a stronger version'), h('p', { class: 'quote good' }, fb.betterVersion)) : null,
      rating,
    );
    const again = h('button', { type: 'button', class: attempt >= 2 ? 'secondary' : 'primary red', onclick: retry }, attempt >= 2 ? 'One more try' : 'Try it again');
    fill(actions, again, attempt >= 2 ? nextButton() : h('button', { type: 'button', class: 'ghost', onclick: () => nextSegment() }, 'Next'));
    void say(composeSpokenFeedback({ feedback: fb, deltas, last: attempt >= 2 }));
  }

  function selfCheck(metrics: SpeechMetrics): void {
    const boxes = skill.steps.map((s) => h('label', { style: 'display:block;padding:6px 0' }, h('input', { type: 'checkbox' }), ` ${s}`));
    const done = h('button', {
      type: 'button',
      class: 'primary',
      onclick: () => {
        const ticked = boxes.filter((b) => (b.querySelector('input') as HTMLInputElement).checked).length;
        const structure = Math.round((ticked / boxes.length) * 5);
        const fix = `Work on: ${skill.steps.find((_, i) => !(boxes[i]!.querySelector('input') as HTMLInputElement).checked) ?? skill.recallPoints[0]}`;
        record({ scores: { structure, clarity: structure, concision: structure, confidence: structure }, fix }, metrics, ticked / boxes.length);
        prevFix = fix;
        fill(actions, h('button', { type: 'button', class: 'secondary', onclick: retry }, 'Try it again'), nextButton());
        done.remove();
      },
    }, 'Done');
    fill(panel, 
      h('h3', {}, 'Check yourself: which steps did you hit?'),
      ...boxes,
      metricChips(metrics, skill.timeLimitSec),
      h('p', { class: 'label' }, 'A strong version'),
      h('p', { class: 'quote good' }, skill.goodExample),
      done,
    );
  }

  function retry(): void {
    hush();
    attempt += 1;
    kicker.textContent = `${skill.name} · try ${attempt}`;
    box.reset();
    box.busy(false);
    panel.prepend(h('p', { class: 'note' }, `Carry this into try ${attempt}: ${prevFix ?? ''}`));
    fill(actions, h('button', { type: 'button', class: 'ghost', onclick: () => nextSegment() }, 'Next'));
    box.el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    box.focus();
  }

  return () => {
    ctl?.abort();
    if (activeBox === box && caps.dictation?.active()) caps.dictation.stop().catch(() => undefined);
    hush();
  };
}

function scoreBar(name: string, v: number): HTMLElement {
  return h('div', { class: 'bar' }, h('span', {}, name[0]!.toUpperCase() + name.slice(1)), h('i', {}, h('b', { style: `width:${v * 20}%` })), h('span', {}, `${v}/5`));
}

function metricChips(m: SpeechMetrics, limit: number): HTMLElement {
  const chips: HTMLElement[] = [];
  if (m.wpm !== null) {
    const band = paceBand(m.wpm);
    chips.push(h('span', { class: band === 'on-target' ? 'chip' : 'chip warn' }, `${m.wpm} words/min`));
  }
  if (m.fillers.perMinute !== null) {
    const top = Object.entries(m.fillers.breakdown).sort((a, b) => b[1] - a[1])[0];
    chips.push(h('span', { class: m.fillers.perMinute >= 2 ? 'chip warn' : 'chip' }, m.fillers.total ? `${m.fillers.total} fillers${top ? ` (“${top[0]}” ×${top[1]})` : ''}` : 'No fillers'));
  }
  chips.push(h('span', { class: m.hedges.total > 1 ? 'chip warn' : 'chip' }, m.hedges.total ? `${m.hedges.total} hedge${m.hedges.total > 1 ? 's' : ''}: ${Object.keys(m.hedges.breakdown).slice(0, 2).join(', ')}` : 'No hedges'));
  if (m.wpm !== null) chips.push(h('span', { class: m.overLimitSec ? 'chip warn' : 'chip' }, m.overLimitSec ? `${m.overLimitSec} s over ${limit} s` : `Inside ${limit} s`));
  return h('div', { class: 'chips', style: 'margin-bottom:8px' }, ...chips);
}

function roleplayView(p: Persona, host: HTMLElement): () => void {
  const run = S.run!;
  used([p.id]);
  const turns: Turn[] = [];
  let ctl: AbortController | null = null;
  const chat = h('ul', { class: 'chat', 'aria-live': 'polite' });
  const status = h('div');
  const box = answerBox({ limitSec: 60, label: 'Say it', placeholder: 'Your reply', onSubmit: (a) => void reply(a) });
  const endBtn = h('button', { type: 'button', class: 'secondary', onclick: () => void debrief() }, 'End and debrief');
  const startBtn = h('button', { type: 'button', class: 'primary red', onclick: () => void opening() }, `Start: ${p.name} speaks first`);
  const actions = h('div', { class: 'actions' }, startBtn, h('button', { type: 'button', class: 'ghost', onclick: () => nextSegment() }, 'Skip'));
  box.el.hidden = true;
  add(host, 
    h('h1', {}, `Role-play: ${p.name}`),
    h('p', { class: 'kicker' }, p.role),
    h(
      'div',
      { class: 'cue' },
      h('div', { class: 'head' }, h('b', {}, 'The situation'), h('span', {}, 'about 5 minutes')),
      h('div', { class: 'body' }, h('p', {}, p.brief), h('p', { class: 'ask' }, `Your goal: ${p.userGoal}`), h('p', { class: 'hint' }, p.temperament)),
    ),
    chat,
    status,
    box.el,
    actions,
  );
  if (!caps.sample) {
    fill(status, h('p', { class: 'note' }, `Claude isn’t available here. Practise answering ${p.name}’s objections out loud instead:`), h('ul', {}, ...p.objections.map((o) => h('li', {}, o))));
    startBtn.remove();
    actions.prepend(nextButton());
  }

  function addTurn(t: Turn): void {
    turns.push(t);
    add(chat, h('li', {}, h('span', { class: 'who' }, t.who === 'you' ? 'You' : p.name), h('span', { class: t.who === 'them' ? 'them' : '' }, t.text)));
    chat.lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  async function speakAs(): Promise<void> {
    ctl = new AbortController();
    fill(status, thinking(`${p.name} is thinking…`, () => ctl?.abort()));
    try {
      const { text } = await caps.sample!(roleplayMessages(p, turns), { modelTier: 'quick', cache: false, signal: ctl.signal });
      const line = cleanReply(text, p.name);
      fill(status, );
      addTurn({ who: 'them', text: line });
      void say(line, otherVoice());
    } catch (e) {
      const msg = sampleError(e);
      fill(status, msg ? h('p', { class: 'note' }, msg) : '');
    }
  }

  async function opening(): Promise<void> {
    startBtn.remove();
    box.el.hidden = false;
    fill(actions, endBtn);
    await speakAs();
  }

  async function reply(a: Answer): Promise<void> {
    hush();
    addTurn({ who: 'you', text: a.text });
    box.reset();
    box.busy(true);
    await speakAs();
    box.busy(false);
    if (turns.filter((t) => t.who === 'you').length >= ROLEPLAY_TURNS) fill(status, h('p', { class: 'note' }, 'Good time to wrap up. Tap “End and debrief” when you’re ready.'));
  }

  async function debrief(): Promise<void> {
    hush();
    box.el.hidden = true;
    endBtn.disabled = true;
    if (!turns.some((t) => t.who === 'you')) {
      fill(actions, nextButton());
      return;
    }
    ctl = new AbortController();
    fill(status, thinking('Your coach is reviewing the conversation…', () => ctl?.abort()));
    try {
      const d = parseDebrief(await caps.sample!.json(buildDebriefPrompt(p, turns), { ...tier(), signal: ctl.signal }));
      run.record.roleplay = { personaId: p.id, outcome: d.outcome };
      const label = d.outcome === 'achieved' ? 'Goal reached' : d.outcome === 'partly' ? 'Partly there' : 'Not yet';
      fill(status, 
        h('h2', {}, label),
        h('p', { class: 'label' }, 'What worked'),
        h('p', { class: 'serif', style: 'font-size:19px' }, d.strength),
        h('p', { class: 'label' }, 'One fix'),
        h('p', { class: 'serif fix', style: 'font-size:19px' }, d.fix),
      );
      void say(`${label}. What worked: ${d.strength} One fix: ${d.fix}`);
    } catch (e) {
      const msg = sampleError(e);
      fill(status, msg ? h('p', { class: 'note' }, msg) : '');
    }
    fill(actions, nextButton());
  }

  return () => {
    ctl?.abort();
    hush();
  };
}

function closeView(host: HTMLElement): () => void {
  const run = S.run!;
  const box = answerBox({
    limitSec: 30,
    label: 'Commit',
    placeholder: 'Today I will…',
    onSubmit: (a) => {
      run.record.commitment = a.text;
      void say(commitmentEcho(a.text));
      finishRun();
    },
  });
  add(host, 
    h('h1', {}, 'One thing for today'),
    h('div', { class: 'cue' }, h('div', { class: 'head' }, h('b', {}, 'Close'), h('span', {}, 'one sentence')), h('div', { class: 'body' }, h('p', { class: 'ask' }, CLOSE_PROMPT))),
    box.el,
    h('div', { class: 'actions' }, h('button', { type: 'button', class: 'ghost', onclick: () => finishRun() }, 'Finish without one')),
  );
  void say(CLOSE_PROMPT);
  return () => undefined;
}

function renderSummary(r: SessionRecord): void {
  S.view = 'today';
  setNav('today');
  const days = S.sessions.map((s) => s.day);
  const fixes = fixesToCarry(r);
  fill(view, 
    h('p', { class: 'kicker' }, `${dayLabel(r.day)} · ${streak(days, today())}-day streak`),
    h('h1', {}, r.items.length ? 'Session done. Nicely worked.' : 'Session ended.'),
    r.commitment ? h('div', { class: 'cue' }, h('div', { class: 'head' }, h('b', {}, 'Your commitment'), h('span', {}, 'today')), h('div', { class: 'body' }, h('p', { class: 'ask' }, r.commitment))) : null,
    fixes.length ? h('h2', {}, 'Carry these into today') : null,
    fixes.length ? h('ul', {}, ...fixes.map((f) => h('li', {}, f))) : null,
    r.items.length ? h('h2', {}, 'How each drill went') : null,
    r.items.length
      ? h(
          'ul',
          { class: 'hist' },
          ...r.items.map((i) => {
            const a = i.attempts;
            const score = a.length ? (a.length > 1 ? `${a[0]!.structure} → ${a[a.length - 1]!.structure}` : `${a[0]!.structure}`) : 'skipped';
            return h('li', { class: 'two' }, h('span', {}, i.title, h('small', {}, getSkill(i.skillId)?.name ?? i.skillId)), h('span', { class: 'n' }, a.length ? `${score} /5` : score));
          }),
        )
      : null,
    S.load !== 'saved' ? h('p', { class: 'note' }, 'This session wasn’t saved: your progress store wasn’t reachable from this view.') : null,
    h('div', { class: 'actions' }, h('button', { type: 'button', class: 'primary', onclick: () => go('today') }, 'Back to today'), h('button', { type: 'button', class: 'ghost', onclick: () => go('progress') }, 'See progress')),
  );
}

// ── Today ────────────────────────────────────────────────────────────────────────────────

function todaysPlan(): SessionPlan {
  const day = today();
  const doneToday = S.sessions.filter((s) => s.day === day && !s.custom).length;
  return planSession({
    minutes: S.minutes,
    today: day,
    progress: S.state.progress,
    yesterdayFocus: S.state.lastFocus,
    usage: S.state.usage,
    rng: createRng(hash(`${day}|${S.minutes}|${doneToday}`)),
  });
}

function segmentLine(seg: Segment): [string, string] {
  switch (seg.kind) {
    case 'warmup':
      return ['Warm-up', WARMUPS.find((w) => w.id === seg.warmupId)?.name ?? ''];
    case 'recall':
      return [`Recall: ${getSkill(seg.skillId)?.name}`, 'Explain it from memory'];
    case 'lesson':
      return [`Lesson: ${getSkill(seg.skillId)?.name}`, getSkill(seg.skillId)?.goal ?? ''];
    case 'drill': {
      const skill = getSkill(seg.skillId)?.name ?? '';
      const title =
        seg.item.type === 'scenario'
          ? getScenario(seg.item.id)?.title
          : seg.item.type === 'passage'
            ? `Listening: ${PASSAGES.find((p) => p.id === seg.item.id)?.speaker}`
            : 'An impromptu question';
      return [skill, title ?? ''];
    }
    case 'roleplay': {
      const p = PERSONAS.find((x) => x.id === seg.personaId);
      return [`Role-play with ${p?.name}`, p?.role ?? ''];
    }
    case 'close':
      return ['Close', 'One commitment for today'];
  }
}

function renderToday(): void {
  if (S.load === 'loading') {
    fill(view, h('p', { class: 'loading' }, 'Loading your progress…'));
    return;
  }
  const plan = todaysPlan();
  const focus = getSkill(plan.focusSkillId)!;
  const lesson = plan.segments.find((s) => s.kind === 'lesson');
  const reason = lesson?.kind === 'lesson' ? lesson.reason : 'new';
  const started = Object.keys(S.state.progress).length;
  const days = S.sessions.map((s) => s.day);
  const doneToday = days.includes(today());
  const notes: Kid[] = [];
  if (!caps.sample) notes.push(h('p', { class: 'note' }, 'Claude feedback isn’t available in this view yet. If it stays off, you’ll get a self-check after each answer.'));
  if (S.load === 'local') notes.push(h('p', { class: 'note' }, 'Your saved progress isn’t reachable from this view, so today’s session won’t be saved.'));

  fill(view, 
    h('p', { class: 'kicker' }, `${dayLabel(today())}${doneToday ? ' · done today, go again if you like' : ''}`),
    h('h1', {}, focus.name),
    h('p', { class: 'lede' }, `${reason === 'reteach' ? 'Back for another pass. ' : reason === 'weakest' ? 'Your weakest skill. ' : 'Today’s new skill. '}${focus.goal}`),
    h('fieldset', {}, h('legend', {}, 'Session length'), h('div', { class: 'seg', role: 'group' }, ...([10, 15, 25, 35] as const).map((m) => h('button', { type: 'button', 'aria-pressed': String(m === S.minutes), onclick: () => setMinutes(m) }, `${m} min`)))),
    h(
      'ol',
      { class: 'plan' },
      ...plan.segments.map((seg) => {
        const [a, b] = segmentLine(seg);
        return h('li', {}, h('span', { class: 't' }, `${Math.max(1, Math.round(seg.estSec / 60))} min`), h('span', {}, a, b ? h('small', {}, b) : null));
      }),
    ),
    h('div', { class: 'actions' }, h('button', { type: 'button', class: 'primary red', onclick: () => startRun(plan, false) }, 'Start session')),
    h(
      'p',
      { class: 'stats' },
      h('span', {}, h('b', {}, streak(days, today())), '-day streak'),
      h('span', {}, h('b', {}, S.sessions.length), S.sessions.length === 1 ? ' session' : ' sessions'),
      h('span', {}, h('b', {}, `${started} of ${CURRICULUM_ORDER.length}`), ' skills started'),
    ),
    ...notes,
  );
}

function setMinutes(m: SessionMinutes): void {
  S.minutes = m;
  if (S.state.settings.minutes !== m) {
    S.state = { ...S.state, settings: { ...S.state.settings, minutes: m } };
    saveState();
  }
  renderToday();
}

// ── Progress ─────────────────────────────────────────────────────────────────────────────

function renderProgress(): void {
  const day = today();
  const days = S.sessions.map((s) => s.day);
  const recent = S.sessions.slice(0, 7).map(firstTryStructure).filter((n): n is number => n !== null);
  const avg = recent.length ? (recent.reduce((a, b) => a + b, 0) / recent.length).toFixed(1) : '–';
  const rows = CURRICULUM_ORDER.map((id) => {
    const skill = getSkill(id)!;
    const p = S.state.progress[id];
    const due = !p?.dueDay ? 'not started' : daysBetween(day, p.dueDay) <= 0 ? 'review due' : `review in ${daysBetween(day, p.dueDay)} d`;
    return h(
      'li',
      {},
      h('span', {}, skill.name, h('small', {}, CATEGORY_LABELS[skill.category])),
      h('span', { class: 'm' }, h('span', { class: 'meter', title: p ? `Mastery ${Math.round(p.mastery * 100)}%` : 'Not started' }, h('b', { style: `width:${Math.round((p?.mastery ?? 0) * 100)}%` })), h('span', { class: 'due' }, due)),
      h('button', { type: 'button', class: 'ghost', onclick: () => startRun(planSkillPractice(id, S.state.progress, S.state.usage, createRng(Date.now())), true) }, 'Practise'),
    );
  });
  fill(view, 
    h('p', { class: 'kicker' }, 'Progress'),
    h('h1', {}, `${streak(days, day)}-day streak`),
    h(
      'p',
      { class: 'stats' },
      h('span', {}, h('b', {}, S.sessions.length), S.sessions.length === 1 ? ' session' : ' sessions'),
      h('span', {}, h('b', {}, `${Object.keys(S.state.progress).length} of ${CURRICULUM_ORDER.length}`), ' skills started'),
      h('span', {}, h('b', {}, avg), ' average first-try structure, last 7 sessions'),
    ),
    h('h2', {}, 'Skills'),
    h('p', { class: 'hint' }, 'The bar is mastery from your first tries. Weak skills come back sooner; strong ones space out to two months.'),
    h('ul', { class: 'skills' }, ...rows),
    h('h2', {}, 'Recent sessions'),
    S.sessions.length
      ? h(
          'ul',
          { class: 'hist' },
          ...S.sessions.slice(0, 20).map((s) => {
            const st = firstTryStructure(s);
            return h('li', {}, h('span', { class: 'd' }, dayLabel(s.day)), h('span', {}, getSkill(s.focus)?.name ?? s.focus, s.commitment ? h('small', { style: 'display:block;color:var(--muted)' }, `“${s.commitment}”`) : null), h('span', { class: 'n' }, st === null ? '–' : `${st}/5`));
          }),
        )
      : h('p', { class: 'hint' }, 'Your sessions will show here.'),
  );
}

// ── Settings ─────────────────────────────────────────────────────────────────────────────

function choice<T extends string | number | boolean>(legend: string, value: T, options: [T, string][], set: (v: T) => void, hint?: string): HTMLElement {
  return h(
    'fieldset',
    {},
    h('legend', {}, legend),
    hint ? h('p', { class: 'hint' }, hint) : null,
    h('div', { class: 'seg', role: 'group' }, ...options.map(([v, label]) => h('button', { type: 'button', 'aria-pressed': String(v === value), onclick: () => set(v) }, label))),
  );
}

function updateSettings(patch: Partial<CoachState['settings']>): void {
  S.state = { ...S.state, settings: { ...S.state.settings, ...patch } };
  if (patch.rate !== undefined) caps.tts?.setRate?.(patch.rate).catch(() => undefined);
  saveState();
  renderSettings();
}

function renderSettings(): void {
  const st = S.state.settings;
  fill(view, 
    h('p', { class: 'kicker' }, 'Settings'),
    h('h1', {}, 'How you practise'),
    choice('Feedback', st.feedback, [['standard', 'Thorough'], ['fast', 'Fast']], (v) => updateSettings({ feedback: v }), 'Thorough takes a few more seconds and is a sharper coach.'),
    choice('Answers', st.answerMode, [['speak', 'I speak them'], ['type', 'I type them']], (v) => updateSettings({ answerMode: v }), 'Spoken answers get pace, filler and time feedback. Your keyboard’s microphone counts as speaking, though it often drops “um” and “uh”.'),
    caps.tts
      ? h(
          'div',
          {},
          S.sound.drawn ? h('p', { class: 'hint' }, 'Use the sound button at the top of the page to turn reading aloud on or off.') : choice('Read aloud', st.readAloud, [[true, 'On'], [false, 'Off']], (v) => updateSettings({ readAloud: v })),
          choice('Coach’s voice', st.voice, [['buttery', 'Buttery'], ['airy', 'Airy'], ['glassy', 'Glassy'], ['rounded', 'Rounded']], (v) => updateSettings({ voice: v })),
          choice('Reading pace', st.rate, [[0.85, 'Slower'], [1, 'Normal'], [1.15, 'Faster']], (v) => updateSettings({ rate: v })),
        )
      : h('p', { class: 'note' }, 'Reading aloud isn’t available in this view. In Chrome or the Claude desktop app, the coach can read prompts and feedback to you.'),
    h('h2', {}, 'Your data'),
    h('p', {}, S.load === 'saved' ? 'Progress is saved privately to you in this page’s store. Nobody else, including anyone you share the page with, can see it.' : 'Progress isn’t being saved in this view.'),
    S.load === 'saved' ? h('button', { type: 'button', class: 'secondary', onclick: confirmReset }, 'Reset my progress') : null,
  );
}

function confirmReset(): void {
  const dlg = $('#confirm') as unknown as HTMLDialogElement;
  $('#confirmText').textContent = 'Reset all skill progress? Your session history stays; skills start from scratch.';
  $('#confirmNo').onclick = () => dlg.close();
  $('#confirmYes').onclick = () => {
    dlg.close();
    S.state = { ...emptyState(), settings: S.state.settings };
    saveState();
    renderSettings();
  };
  dlg.showModal();
}

// ── Navigation ───────────────────────────────────────────────────────────────────────────

function setNav(v: ViewName): void {
  for (const b of document.querySelectorAll<HTMLButtonElement>('nav button')) {
    if (b.dataset.view === v || (v === 'run' && b.dataset.view === 'today')) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  }
}

function go(v: ViewName): void {
  S.view = v === 'today' && S.run ? 'run' : v;
  refresh();
  window.scrollTo({ top: 0 });
}

/** Re-renders the current view. A running session's segment restarts from its card. */
function refresh(): void {
  setNav(S.view);
  if (S.run?.cleanup) {
    S.run.cleanup();
    S.run.cleanup = null;
  }
  if (S.view === 'run' && S.run) renderRun();
  else if (S.view === 'progress') renderProgress();
  else if (S.view === 'settings') renderSettings();
  else renderToday();
}

/** For background updates (the store or Claude arriving): never interrupts a session. */
function backgroundRefresh(): void {
  if (S.view !== 'run') refresh();
}

// ── Start ────────────────────────────────────────────────────────────────────────────────

{
  for (const b of document.querySelectorAll<HTMLButtonElement>('nav button')) {
    b.addEventListener('click', () => go(b.dataset.view as ViewName));
  }
  $('#stopReading').addEventListener('click', hush);
  renderToday();

  void connectStore();

  void capability('sample').then((s) => {
    caps.sample = s;
    backgroundRefresh();
  });

  void capability('dictation').then((d) => {
    if (!d) return;
    caps.dictation = d;
    d.onPartial(({ text }) => activeBox?.onPartial(text));
    d.onFinal(({ text }) => activeBox?.onFinal(text));
    d.onState(({ state, reason }) => activeBox?.onMic(state, reason));
  });

  void capability('tts').then(async (t) => {
    if (!t) return;
    caps.tts = t;
    const pill = $('#reading');
    t.onState(({ state }) => {
      pill.hidden = state === 'idle';
    });
    const slot = $('#sound');
    slot.hidden = false;
    const drawn = (await t.soundButton?.(slot).catch(() => false)) ?? false;
    S.sound.drawn = drawn;
    if (drawn) t.onSound?.(({ on }) => (S.sound.on = on));
    else slot.hidden = true;
    t.setRate?.(S.state.settings.rate).catch(() => undefined);
  });
}
