import { localDay } from '@/lib/time';
import type { Db, SessionKind, SessionRow, SessionStatus } from '../types';

export async function createSession(
  db: Db,
  input: { kind: SessionKind; plannedMinutes?: number | null; now?: Date },
): Promise<number> {
  const now = input.now ?? new Date();
  const result = await db.runAsync(
    `INSERT INTO sessions (kind, started_at, local_day, planned_minutes)
     VALUES (?, ?, ?, ?)`,
    [input.kind, now.getTime(), localDay(now), input.plannedMinutes ?? null],
  );
  return result.lastInsertRowId;
}

export async function endSession(
  db: Db,
  id: number,
  input: { status: Exclude<SessionStatus, 'active'>; practicedMs: number; now?: Date },
): Promise<void> {
  await db.runAsync(
    `UPDATE sessions SET status = ?, ended_at = ?, practiced_ms = ? WHERE id = ?`,
    [input.status, (input.now ?? new Date()).getTime(), Math.round(input.practicedMs), id],
  );
}

export async function getSession(db: Db, id: number): Promise<SessionRow | null> {
  return db.getFirstAsync<SessionRow>('SELECT * FROM sessions WHERE id = ?', [id]);
}

/**
 * Marks sessions left 'active' (app killed mid-run) as abandoned. Called at startup so a
 * crashed run never blocks or skews streaks.
 */
export async function abandonStaleSessions(db: Db, olderThanMs: number, now = Date.now()) {
  await db.runAsync(
    `UPDATE sessions SET status = 'abandoned', ended_at = COALESCE(ended_at, ?)
     WHERE status = 'active' AND started_at < ?`,
    [now, now - olderThanMs],
  );
}
