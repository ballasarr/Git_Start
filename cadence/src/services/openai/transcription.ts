/**
 * Pure transcription logic: model candidates, request parameters, response parsing, fallback.
 * No React Native imports, so all of it is unit tested. The network call lives in `api.ts`.
 */
import type { TimedWord } from '@/db/types';
import { isModelUnavailable, isUnsupportedParameter } from './errors';

/**
 * Tried in order when the setting is 'auto'. Newest first; older ids are fallbacks in case a
 * newer id is unavailable for this key or an older one has been retired. Verify against
 * GET /v1/models (Settings > Test key) and update this list as OpenAI ships new models.
 */
export const STT_CANDIDATES = ['gpt-transcribe', 'gpt-4o-transcribe', 'whisper-1'] as const;

/**
 * Transcription models tend to "clean up" speech. Coaching needs the opposite: every um, uh and
 * restart must survive so filler metrics are honest. A disfluent prompt nudges the model to keep
 * them (technique from OpenAI's speech-to-text prompting guidance).
 */
export const VERBATIM_PROMPT =
  'Umm, so, uh, I think — I mean — the, uh, the variance was, like, mostly timing. ' +
  'You know, we kind of, um, expected that. Okay, so... the, the main point is this.';

export interface TranscriptionRequest {
  model: string;
  language: string | null;
  /** Ask for the verbatim prompt; dropped automatically if the model rejects it. */
  verbatimPrompt: boolean;
}

/** Models known to support `verbose_json` with word-level timestamps. */
function supportsWordTimestamps(model: string): boolean {
  return model.startsWith('whisper');
}

/** The multipart text fields for POST /v1/audio/transcriptions (the file is added separately). */
export function transcriptionFields(req: TranscriptionRequest): [string, string][] {
  const fields: [string, string][] = [['model', req.model]];
  if (supportsWordTimestamps(req.model)) {
    fields.push(['response_format', 'verbose_json'], ['timestamp_granularities[]', 'word']);
  } else {
    fields.push(['response_format', 'json']);
  }
  if (req.language) fields.push(['language', req.language]);
  if (req.verbatimPrompt) fields.push(['prompt', VERBATIM_PROMPT]);
  return fields;
}

export interface Transcript {
  text: string;
  model: string;
  words: TimedWord[] | null;
  /** Audio duration in seconds as reported by the API (verbose_json only). */
  durationSec: number | null;
}

/** Parses a `json` or `verbose_json` transcription response. Throws on an unexpected shape. */
export function parseTranscription(model: string, body: unknown): Transcript {
  if (typeof body !== 'object' || body === null || typeof (body as { text?: unknown }).text !== 'string') {
    throw new Error('Unexpected transcription response: missing "text"');
  }
  const b = body as { text: string; words?: unknown; duration?: unknown };
  let words: TimedWord[] | null = null;
  if (Array.isArray(b.words)) {
    words = b.words
      .filter(
        (w): w is { word: string; start: number; end: number } =>
          typeof w === 'object' &&
          w !== null &&
          typeof (w as { word?: unknown }).word === 'string' &&
          typeof (w as { start?: unknown }).start === 'number' &&
          typeof (w as { end?: unknown }).end === 'number',
      )
      .map(({ word, start, end }) => ({ word, start, end }));
  }
  return {
    text: b.text.trim(),
    model,
    words,
    durationSec: typeof b.duration === 'number' ? b.duration : null,
  };
}

/** Candidate order for a setting: explicit id only, or 'auto' with the last good model first. */
export function modelCandidates(setting: string, lastResolved: string | null): string[] {
  if (setting !== 'auto') return [setting];
  const rest = STT_CANDIDATES.filter((id) => id !== lastResolved);
  return lastResolved ? [lastResolved, ...rest] : rest;
}

/**
 * Runs `call` for each candidate model until one succeeds. Moves on only when the model is
 * unavailable; retries once without the verbatim prompt if the model rejects that parameter.
 * Any other error (bad key, network, quota) is thrown immediately: trying more models won't help.
 */
export async function transcribeWithFallback(
  candidates: string[],
  base: Omit<TranscriptionRequest, 'model'>,
  call: (req: TranscriptionRequest) => Promise<Transcript>,
): Promise<Transcript> {
  if (candidates.length === 0) throw new Error('No transcription model configured');
  let lastError: unknown = null;
  for (const model of candidates) {
    try {
      return await call({ ...base, model });
    } catch (error) {
      if (base.verbatimPrompt && isUnsupportedParameter(error)) {
        try {
          return await call({ ...base, model, verbatimPrompt: false });
        } catch (retryError) {
          if (!isModelUnavailable(retryError)) throw retryError;
          lastError = retryError;
          continue;
        }
      }
      if (!isModelUnavailable(error)) throw error;
      lastError = error;
    }
  }
  throw lastError;
}

/** Of the candidates, which ones does this key's model list include (order preserved)? */
export function availableCandidates(modelIds: string[]): string[] {
  const set = new Set(modelIds);
  return STT_CANDIDATES.filter((id) => set.has(id));
}
