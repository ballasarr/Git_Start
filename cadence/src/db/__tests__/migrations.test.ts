import { openTestDb } from '@/__testutils__/nodeSqlite';
import { LATEST_SCHEMA_VERSION, MIGRATIONS, migrate } from '../migrations';

describe('migrate', () => {
  it('creates the schema on an empty database and records the version', async () => {
    const db = openTestDb();
    const version = await migrate(db);
    expect(version).toBe(LATEST_SCHEMA_VERSION);
    const tables = await db.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
      [],
    );
    expect(tables.map((t) => t.name)).toEqual(['attempts', 'sessions', 'settings']);
    const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
    expect(row?.user_version).toBe(LATEST_SCHEMA_VERSION);
  });

  it('is idempotent', async () => {
    const db = openTestDb();
    await migrate(db);
    await expect(migrate(db)).resolves.toBe(LATEST_SCHEMA_VERSION);
  });

  it('uses strictly increasing versions', () => {
    const versions = MIGRATIONS.map((m) => m.version);
    expect(versions).toEqual([...versions].sort((a, b) => a - b));
    expect(new Set(versions).size).toBe(versions.length);
  });

  it('enforces foreign keys (deleting a session deletes its attempts)', async () => {
    const db = openTestDb();
    await migrate(db);
    const s = await db.runAsync(
      "INSERT INTO sessions (kind, started_at, local_day) VALUES ('lab', 1, '2026-12-05')",
      [],
    );
    await db.runAsync(
      "INSERT INTO attempts (session_id, phase, started_at, created_at) VALUES (?, 'lab', 1, 1)",
      [s.lastInsertRowId],
    );
    await db.runAsync('DELETE FROM sessions WHERE id = ?', [s.lastInsertRowId]);
    const count = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM attempts', []);
    expect(count?.n).toBe(0);
  });

  it('rejects invalid enum values via CHECK constraints', async () => {
    const db = openTestDb();
    await migrate(db);
    await expect(
      db.runAsync("INSERT INTO sessions (kind, started_at, local_day) VALUES ('nap', 1, 'x')", []),
    ).rejects.toThrow();
  });
});
