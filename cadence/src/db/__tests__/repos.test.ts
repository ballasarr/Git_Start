import { openTestDb } from '@/__testutils__/nodeSqlite';
import { DEFAULT_SETTINGS } from '@/settings/settings';
import { migrate } from '../migrations';
import {
  deleteAttempt,
  getAttempt,
  insertAttempt,
  listRecentAttempts,
  listUntranscribed,
  markPending,
  markTranscribing,
  parseWords,
  saveTranscript,
  saveTranscriptionError,
} from '../repos/attempts';
import { abandonStaleSessions, createSession, endSession, getSession } from '../repos/sessions';
import { loadSettings, saveSetting } from '../repos/settings';

async function freshDb() {
  const db = openTestDb();
  await migrate(db);
  return db;
}

describe('sessions repo', () => {
  it('creates, reads and ends a session with a local day', async () => {
    const db = await freshDb();
    const now = new Date(2026, 11, 5, 7, 30); // local time
    const id = await createSession(db, { kind: 'lab', now });
    const row = await getSession(db, id);
    expect(row).toMatchObject({ kind: 'lab', status: 'active', local_day: '2026-12-05', practiced_ms: 0 });

    await endSession(db, id, { status: 'completed', practicedMs: 61234.6, now: new Date(now.getTime() + 90_000) });
    expect(await getSession(db, id)).toMatchObject({
      status: 'completed',
      practiced_ms: 61235,
      ended_at: now.getTime() + 90_000,
    });
  });

  it('abandons sessions left active', async () => {
    const db = await freshDb();
    const old = await createSession(db, { kind: 'walk', now: new Date(1_000) });
    const done = await createSession(db, { kind: 'walk', now: new Date(2_000) });
    await endSession(db, done, { status: 'completed', practicedMs: 1 });
    await abandonStaleSessions(db, 0, 10_000);
    expect((await getSession(db, old))?.status).toBe('abandoned');
    expect((await getSession(db, done))?.status).toBe('completed');
  });
});

describe('attempts repo', () => {
  async function withSession() {
    const db = await freshDb();
    const sessionId = await createSession(db, { kind: 'lab', now: new Date(1_000) });
    return { db, sessionId };
  }

  it('stores a recording as pending, then a transcript with word timings', async () => {
    const { db, sessionId } = await withSession();
    const id = await insertAttempt(db, {
      sessionId,
      phase: 'lab',
      startedAt: 5_000,
      durationMs: 60_000.4,
      audioUri: 'ExpoAudio/lab-1.m4a',
      timeLimitS: 60,
      now: 66_000,
    });
    expect(await getAttempt(db, id)).toMatchObject({ stt_status: 'pending', duration_ms: 60_000, time_limit_s: 60 });

    await markTranscribing(db, id, 67_000);
    expect((await getAttempt(db, id))?.stt_status).toBe('processing');

    const words = [{ word: 'Hello', start: 0.1, end: 0.4 }];
    await saveTranscript(db, id, { text: 'Hello', model: 'whisper-1', words }, 68_000);
    const row = await getAttempt(db, id);
    expect(row).toMatchObject({ stt_status: 'done', transcript: 'Hello', stt_model: 'whisper-1', stt_error: null });
    expect(parseWords(row!)).toEqual(words);
  });

  it('records errors and pending reasons', async () => {
    const { db, sessionId } = await withSession();
    const id = await insertAttempt(db, { sessionId, phase: 'lab', startedAt: 1, durationMs: 1, audioUri: 'a.m4a' });
    await saveTranscriptionError(db, id, 'boom');
    expect(await getAttempt(db, id)).toMatchObject({ stt_status: 'error', stt_error: 'boom' });
    await markPending(db, id, 'no key');
    expect(await getAttempt(db, id)).toMatchObject({ stt_status: 'pending', stt_error: 'no key' });
  });

  it('lists the transcription backlog: pending and stale processing, not errors or fresh processing', async () => {
    const { db, sessionId } = await withSession();
    const base = { sessionId, phase: 'lab' as const, durationMs: 1, audioUri: 'x.m4a' };
    const pending = await insertAttempt(db, { ...base, startedAt: 1, now: 1 });
    const stale = await insertAttempt(db, { ...base, startedAt: 2, now: 2 });
    const fresh = await insertAttempt(db, { ...base, startedAt: 3, now: 3 });
    const failed = await insertAttempt(db, { ...base, startedAt: 4, now: 4 });
    const noAudio = await insertAttempt(db, { ...base, audioUri: null, startedAt: 5, now: 5 });
    await markTranscribing(db, stale, 1_000);
    await markTranscribing(db, fresh, 9_500);
    await saveTranscriptionError(db, failed, 'x');

    const backlog = await listUntranscribed(db, 5_000, 10_000);
    expect(backlog.map((r) => r.id)).toEqual([pending, stale]);
    expect(backlog.map((r) => r.id)).not.toContain(noAudio);
  });

  it('lists newest first and deletes', async () => {
    const { db, sessionId } = await withSession();
    const a = await insertAttempt(db, { sessionId, phase: 'lab', startedAt: 1, durationMs: 1, audioUri: 'a' });
    const b = await insertAttempt(db, { sessionId, phase: 'lab', startedAt: 2, durationMs: 1, audioUri: 'b' });
    expect((await listRecentAttempts(db)).map((r) => r.id)).toEqual([b, a]);
    await deleteAttempt(db, b);
    expect((await listRecentAttempts(db)).map((r) => r.id)).toEqual([a]);
  });

  it('parseWords tolerates missing or corrupt JSON', () => {
    expect(parseWords({ words_json: null })).toBeNull();
    expect(parseWords({ words_json: '{not json' })).toBeNull();
    expect(parseWords({ words_json: '{"a":1}' })).toBeNull();
  });
});

describe('settings repo', () => {
  it('returns defaults, then persisted values', async () => {
    const db = await freshDb();
    expect(await loadSettings(db)).toEqual(DEFAULT_SETTINGS);
    await saveSetting(db, 'labSeconds', 90);
    await saveSetting(db, 'sttModel', 'whisper-1');
    await saveSetting(db, 'sttModel', 'gpt-4o-transcribe'); // upsert
    expect(await loadSettings(db)).toMatchObject({ labSeconds: 90, sttModel: 'gpt-4o-transcribe' });
  });

  it('refuses invalid values', async () => {
    const db = await freshDb();
    // @ts-expect-error testing the runtime guard
    await expect(saveSetting(db, 'labSeconds', 45)).rejects.toThrow('Invalid value');
  });
});
