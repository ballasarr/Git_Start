import { resolveAudioUri } from '@/audio/files';
import { getDb } from '@/db/client';
import {
  getAttempt,
  listUntranscribed,
  markPending,
  markTranscribing,
  saveTranscript,
  saveTranscriptionError,
} from '@/db/repos/attempts';
import { loadSettings, saveSetting } from '@/db/repos/settings';
import { getApiKey } from '@/settings/secrets';
import { transcribeFile } from './openai/api';
import { describeError } from './openai/errors';
import { modelCandidates, transcribeWithFallback, type Transcript } from './openai/transcription';

export const NO_API_KEY = 'No OpenAI API key yet. Add one in Settings, then tap Transcribe.';

export type TranscribeOutcome =
  | { ok: true; transcript: Transcript }
  | { ok: false; reason: 'no-key' | 'error'; message: string };

const inFlight = new Map<number, Promise<TranscribeOutcome>>();

/**
 * Transcribes a saved attempt and records the result (or error) in SQLite. Safe to call twice for
 * the same attempt: concurrent calls share one request.
 */
export function transcribeAttempt(attemptId: number): Promise<TranscribeOutcome> {
  const existing = inFlight.get(attemptId);
  if (existing) return existing;
  const job = run(attemptId).finally(() => inFlight.delete(attemptId));
  inFlight.set(attemptId, job);
  return job;
}

async function run(attemptId: number): Promise<TranscribeOutcome> {
  const db = await getDb();
  const attempt = await getAttempt(db, attemptId);
  if (!attempt?.audio_uri) {
    return { ok: false, reason: 'error', message: 'This attempt has no recording.' };
  }
  const apiKey = await getApiKey();
  if (!apiKey) {
    await markPending(db, attemptId, NO_API_KEY);
    return { ok: false, reason: 'no-key', message: NO_API_KEY };
  }
  const settings = await loadSettings(db);
  const uri = resolveAudioUri(attempt.audio_uri);
  await markTranscribing(db, attemptId);
  try {
    const transcript = await transcribeWithFallback(
      modelCandidates(settings.sttModel, settings.sttModelResolved),
      { language: settings.language, verbatimPrompt: true },
      (req) => transcribeFile(apiKey, uri, req),
    );
    await saveTranscript(db, attemptId, transcript);
    if (settings.sttModel === 'auto' && settings.sttModelResolved !== transcript.model) {
      await saveSetting(db, 'sttModelResolved', transcript.model);
    }
    return { ok: true, transcript };
  } catch (error) {
    const message = describeError(error);
    await saveTranscriptionError(db, attemptId, message);
    return { ok: false, reason: 'error', message };
  }
}

/**
 * Transcribes anything left pending (recorded without a key, or interrupted by the app being
 * killed). Called when the app returns to the foreground. Returns how many succeeded.
 */
export async function transcribeBacklog(): Promise<number> {
  const db = await getDb();
  if (!(await getApiKey())) return 0;
  const rows = await listUntranscribed(db, 2 * 60 * 1000);
  let ok = 0;
  for (const row of rows) {
    if (inFlight.has(row.id)) continue;
    const outcome = await transcribeAttempt(row.id);
    if (outcome.ok) ok++;
  }
  return ok;
}
