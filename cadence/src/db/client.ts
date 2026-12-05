import { openDatabaseAsync } from 'expo-sqlite';
import { migrate } from './migrations';
import { abandonStaleSessions } from './repos/sessions';
import type { Db } from './types';

const DB_NAME = 'cadence.db';
let dbPromise: Promise<Db> | null = null;

/**
 * The app-wide database handle. A module singleton (not React context) because the session
 * engine keeps running with the screen locked, outside any component tree.
 */
export function getDb(): Promise<Db> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await openDatabaseAsync(DB_NAME);
      await db.execAsync('PRAGMA journal_mode = WAL;');
      await migrate(db);
      // A fresh JS process has no run in flight, so any 'active' session is an orphan.
      await abandonStaleSessions(db, 0);
      return db;
    })().catch((error: unknown) => {
      dbPromise = null; // allow a retry on next call
      throw error;
    });
  }
  return dbPromise;
}
