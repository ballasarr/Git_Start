/**
 * The minimal async SQL surface the app uses. `expo-sqlite`'s SQLiteDatabase satisfies it on
 * device; tests satisfy it with an adapter over Node's built-in `node:sqlite`. Repositories
 * depend on this interface only, never on expo-sqlite directly.
 */
export type SqlValue = string | number | null;

export interface Db {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: SqlValue[]): Promise<{ lastInsertRowId: number; changes: number }>;
  getFirstAsync<T>(sql: string, params: SqlValue[]): Promise<T | null>;
  getAllAsync<T>(sql: string, params: SqlValue[]): Promise<T[]>;
}

export type SessionKind = 'walk' | 'lab';
export type SessionStatus = 'active' | 'completed' | 'abandoned';

export interface SessionRow {
  id: number;
  kind: SessionKind;
  started_at: number;
  ended_at: number | null;
  local_day: string;
  planned_minutes: number | null;
  status: SessionStatus;
  focus_skill_id: string | null;
  commitment: string | null;
  practiced_ms: number;
}

export type AttemptPhase = 'lab' | 'recall' | 'drill' | 'roleplay' | 'close';
export type SttStatus = 'pending' | 'processing' | 'done' | 'error';

export interface AttemptRow {
  id: number;
  session_id: number;
  phase: AttemptPhase;
  skill_id: string | null;
  scenario_id: string | null;
  prompt: string | null;
  retry_of: number | null;
  time_limit_s: number | null;
  started_at: number;
  duration_ms: number;
  audio_uri: string | null;
  transcript: string | null;
  words_json: string | null;
  stt_model: string | null;
  stt_status: SttStatus;
  stt_error: string | null;
  stt_updated_at: number | null;
  created_at: number;
}

/** A word with timings in seconds from the start of the clip (only some STT models return these). */
export interface TimedWord {
  word: string;
  start: number;
  end: number;
}
