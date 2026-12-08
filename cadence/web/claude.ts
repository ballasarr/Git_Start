/**
 * The parts of the Claude artifact runtime (`window.claude.use`) this page uses. Every
 * capability may resolve null: the page works without each one.
 */
export type ChatTurn = { role: 'user' | 'assistant'; content: string };

export interface SampleOptions {
  modelTier?: 'quick' | 'default' | 'complex';
  effort?: 'low' | 'medium' | 'high';
  cache?: boolean;
  signal?: AbortSignal;
}

export interface SampleError {
  code: string;
  message: string;
  text?: string;
  reason?: string;
}

export interface Sample {
  (input: string | ChatTurn[], options?: SampleOptions): Promise<{ text: string; truncated: boolean }>;
  json(input: string | ChatTurn[], options?: SampleOptions): Promise<unknown>;
}

export type DictationState = 'idle' | 'starting' | 'listening' | 'finishing';

export interface Dictation {
  start(options?: { language?: string }): Promise<void>;
  stop(): Promise<void>;
  active(): boolean;
  onPartial(h: (e: { text: string }) => void): () => void;
  onFinal(h: (e: { text: string }) => void): () => void;
  onState(h: (e: { state: DictationState; reason?: string }) => void): () => void;
}

export type TtsVoice = 'buttery' | 'airy' | 'glassy' | 'rounded';
export interface TtsLine {
  text: string;
  voice?: TtsVoice;
  rate?: number;
  id?: string;
}

export interface Tts {
  speak(what: string | TtsLine[], options?: { voice?: TtsVoice; rate?: number; language?: string }): Promise<{ playedMs: number }>;
  stop(): Promise<void>;
  onState(h: (e: { state: 'idle' | 'starting' | 'speaking' | 'paused'; reason?: string }) => void): () => void;
  setRate?(rate: number): Promise<void>;
  soundButton?(slot: Element | null, options?: { tone?: 'light' | 'dark' }): Promise<boolean>;
  onSound?(h: (e: { drawn: boolean; on: boolean }) => void): () => void;
}

export interface DocSnapshot {
  id: string;
  exists: boolean;
  data(): Record<string, unknown> | undefined;
  metadata: { fromCache: boolean; hasPendingWrites: boolean };
}

export interface QuerySnapshot {
  docs: DocSnapshot[];
  empty: boolean;
  metadata: { fromCache: boolean; hasPendingWrites: boolean };
}

export interface Query {
  orderBy(field: string, dir?: 'asc' | 'desc'): Query;
  limit(n: number): Query;
  get(): Promise<QuerySnapshot>;
}

export interface CollectionRef extends Query {
  path: string;
  doc(id?: string): DocRef;
}

export interface DocRef {
  id: string;
  path: string;
  get(): Promise<DocSnapshot>;
  set(data: Record<string, unknown>): Promise<void>;
  delete(): Promise<void>;
  collection(path: string): CollectionRef;
}

export interface Db {
  doc(path: string): DocRef;
  collection(path: string): CollectionRef;
}

export interface User {
  id(): Promise<string | null>;
}

interface CapabilityMap {
  sample: Sample;
  dictation: Dictation;
  tts: Tts;
  db: Db;
  user: User;
}

interface Runtime {
  use<K extends keyof CapabilityMap>(name: K): Promise<CapabilityMap[K] | null>;
}

/** Resolves a capability, or null when this view has no Claude runtime or cannot run it. */
export function capability<K extends keyof CapabilityMap>(name: K): Promise<CapabilityMap[K] | null> {
  const runtime = (globalThis as { claude?: Runtime }).claude;
  if (!runtime?.use) return Promise.resolve(null);
  return runtime.use(name).catch(() => null);
}
