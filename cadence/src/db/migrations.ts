import type { Db } from './types';

/**
 * Append-only schema migrations, tracked with `PRAGMA user_version`.
 * Never edit a shipped migration: add a new one. Timestamps are epoch milliseconds (INTEGER);
 * `local_day` is the device-local calendar day ('YYYY-MM-DD') used for streaks and trends.
 *
 * Later phases add (see docs/PLAN.md): `scores` (Phase 3), `skill_progress` (Phase 4),
 * `roleplay_turns` (Phase 5).
 */
export const MIGRATIONS: readonly { version: number; sql: string }[] = [
  {
    version: 1,
    sql: `
      CREATE TABLE settings (
        key   TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL            -- JSON-encoded
      );

      CREATE TABLE sessions (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        kind            TEXT NOT NULL CHECK (kind IN ('walk', 'lab')),
        started_at      INTEGER NOT NULL,
        ended_at        INTEGER,
        local_day       TEXT NOT NULL,
        planned_minutes INTEGER,
        status          TEXT NOT NULL DEFAULT 'active'
                        CHECK (status IN ('active', 'completed', 'abandoned')),
        focus_skill_id  TEXT,          -- the day's micro-lesson framework (tomorrow's recall)
        commitment      TEXT,          -- close: the one commitment for today
        practiced_ms    INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX idx_sessions_local_day ON sessions (local_day);

      CREATE TABLE attempts (
        id             INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id     INTEGER NOT NULL REFERENCES sessions (id) ON DELETE CASCADE,
        phase          TEXT NOT NULL
                       CHECK (phase IN ('lab', 'recall', 'drill', 'roleplay', 'close')),
        skill_id       TEXT,           -- curriculum skill id (static data in code)
        scenario_id    TEXT,           -- scenario bank id (static data in code)
        prompt         TEXT,           -- the exact prompt spoken to the user
        retry_of       INTEGER REFERENCES attempts (id) ON DELETE SET NULL,
        time_limit_s   INTEGER,
        started_at     INTEGER NOT NULL,
        duration_ms    INTEGER NOT NULL DEFAULT 0,
        audio_uri      TEXT,
        transcript     TEXT,
        words_json     TEXT,           -- TimedWord[] when the STT model returns word timings
        stt_model      TEXT,
        stt_status     TEXT NOT NULL DEFAULT 'pending'
                       CHECK (stt_status IN ('pending', 'processing', 'done', 'error')),
        stt_error      TEXT,
        stt_updated_at INTEGER,
        created_at     INTEGER NOT NULL
      );
      CREATE INDEX idx_attempts_session ON attempts (session_id);
      CREATE INDEX idx_attempts_skill ON attempts (skill_id, started_at);
      CREATE INDEX idx_attempts_stt_status ON attempts (stt_status);
    `,
  },
];

export const LATEST_SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1]?.version ?? 0;

/** Brings the database up to the latest schema. Returns the resulting schema version. */
export async function migrate(db: Db): Promise<number> {
  await db.execAsync('PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  let current = row?.user_version ?? 0;

  for (const migration of MIGRATIONS) {
    if (migration.version <= current) continue;
    await db.execAsync('BEGIN;');
    try {
      await db.execAsync(migration.sql);
      await db.execAsync(`PRAGMA user_version = ${migration.version};`);
      await db.execAsync('COMMIT;');
    } catch (error) {
      await db.execAsync('ROLLBACK;');
      throw error;
    }
    current = migration.version;
  }
  return current;
}
