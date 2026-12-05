import type { AttemptPhase, AttemptRow, Db, TimedWord } from '../types';

export interface NewAttempt {
  sessionId: number;
  phase: AttemptPhase;
  startedAt: number;
  durationMs: number;
  audioUri: string | null;
  skillId?: string | null;
  scenarioId?: string | null;
  prompt?: string | null;
  retryOf?: number | null;
  timeLimitS?: number | null;
  now?: number;
}

export async function insertAttempt(db: Db, a: NewAttempt): Promise<number> {
  const result = await db.runAsync(
    `INSERT INTO attempts
       (session_id, phase, skill_id, scenario_id, prompt, retry_of, time_limit_s,
        started_at, duration_ms, audio_uri, stt_status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
    [
      a.sessionId,
      a.phase,
      a.skillId ?? null,
      a.scenarioId ?? null,
      a.prompt ?? null,
      a.retryOf ?? null,
      a.timeLimitS ?? null,
      a.startedAt,
      Math.round(a.durationMs),
      a.audioUri,
      a.now ?? Date.now(),
    ],
  );
  return result.lastInsertRowId;
}

export async function markTranscribing(db: Db, id: number, now = Date.now()): Promise<void> {
  await db.runAsync(
    `UPDATE attempts SET stt_status = 'processing', stt_error = NULL, stt_updated_at = ? WHERE id = ?`,
    [now, id],
  );
}

export async function saveTranscript(
  db: Db,
  id: number,
  t: { text: string; model: string; words?: TimedWord[] | null },
  now = Date.now(),
): Promise<void> {
  await db.runAsync(
    `UPDATE attempts
     SET transcript = ?, words_json = ?, stt_model = ?, stt_status = 'done', stt_error = NULL,
         stt_updated_at = ?
     WHERE id = ?`,
    [t.text, t.words?.length ? JSON.stringify(t.words) : null, t.model, now, id],
  );
}

export async function saveTranscriptionError(
  db: Db,
  id: number,
  message: string,
  now = Date.now(),
): Promise<void> {
  await db.runAsync(
    `UPDATE attempts SET stt_status = 'error', stt_error = ?, stt_updated_at = ? WHERE id = ?`,
    [message.slice(0, 2000), now, id],
  );
}

/** Leaves the attempt untranscribed (e.g. no API key yet) so it can be retried later. */
export async function markPending(db: Db, id: number, reason: string, now = Date.now()) {
  await db.runAsync(
    `UPDATE attempts SET stt_status = 'pending', stt_error = ?, stt_updated_at = ? WHERE id = ?`,
    [reason, now, id],
  );
}

export async function getAttempt(db: Db, id: number): Promise<AttemptRow | null> {
  return db.getFirstAsync<AttemptRow>('SELECT * FROM attempts WHERE id = ?', [id]);
}

export async function listRecentAttempts(db: Db, limit = 100): Promise<AttemptRow[]> {
  return db.getAllAsync<AttemptRow>(
    'SELECT * FROM attempts ORDER BY started_at DESC, id DESC LIMIT ?',
    [limit],
  );
}

/**
 * Attempts that still need a transcript: never tried, or stuck 'processing' because the app was
 * killed mid-request (older than `staleProcessingMs`). Errors are retried only on request.
 */
export async function listUntranscribed(
  db: Db,
  staleProcessingMs: number,
  now = Date.now(),
): Promise<AttemptRow[]> {
  return db.getAllAsync<AttemptRow>(
    `SELECT * FROM attempts
     WHERE audio_uri IS NOT NULL
       AND (stt_status = 'pending'
            OR (stt_status = 'processing' AND COALESCE(stt_updated_at, created_at) < ?))
     ORDER BY started_at ASC`,
    [now - staleProcessingMs],
  );
}

export async function deleteAttempt(db: Db, id: number): Promise<void> {
  await db.runAsync('DELETE FROM attempts WHERE id = ?', [id]);
}

export function parseWords(row: Pick<AttemptRow, 'words_json'>): TimedWord[] | null {
  if (!row.words_json) return null;
  try {
    const parsed: unknown = JSON.parse(row.words_json);
    return Array.isArray(parsed) ? (parsed as TimedWord[]) : null;
  } catch {
    return null;
  }
}
