import { OpenAIError } from '../errors';
import {
  availableCandidates,
  modelCandidates,
  parseTranscription,
  STT_CANDIDATES,
  transcribeWithFallback,
  transcriptionFields,
  VERBATIM_PROMPT,
  type Transcript,
  type TranscriptionRequest,
} from '../transcription';

const ok = (model: string): Transcript => ({ text: 'hi', model, words: null, durationSec: null });
const notFound = () => new OpenAIError('The model `x` does not exist', { status: 404, code: 'model_not_found' });

describe('transcriptionFields', () => {
  it('asks gpt-* models for json with language and the verbatim prompt', () => {
    expect(transcriptionFields({ model: 'gpt-4o-transcribe', language: 'en', verbatimPrompt: true })).toEqual([
      ['model', 'gpt-4o-transcribe'],
      ['response_format', 'json'],
      ['language', 'en'],
      ['prompt', VERBATIM_PROMPT],
    ]);
  });

  it('asks whisper for verbose_json with word timestamps', () => {
    const fields = transcriptionFields({ model: 'whisper-1', language: null, verbatimPrompt: false });
    expect(fields).toEqual([
      ['model', 'whisper-1'],
      ['response_format', 'verbose_json'],
      ['timestamp_granularities[]', 'word'],
    ]);
  });

  it('keeps filler words in the prompt so the model preserves them', () => {
    expect(VERBATIM_PROMPT).toMatch(/\bum/i);
    expect(VERBATIM_PROMPT).toMatch(/\buh\b/i);
  });
});

describe('parseTranscription', () => {
  it('parses plain json', () => {
    expect(parseTranscription('gpt-transcribe', { text: '  Hello there. ' })).toEqual({
      text: 'Hello there.',
      model: 'gpt-transcribe',
      words: null,
      durationSec: null,
    });
  });

  it('parses verbose_json words and duration, dropping malformed words', () => {
    const t = parseTranscription('whisper-1', {
      text: 'Um hello',
      duration: 2.5,
      words: [
        { word: 'Um', start: 0, end: 0.3 },
        { word: 'hello', start: 0.9, end: 1.2 },
        { word: 'bad' },
      ],
    });
    expect(t.words).toEqual([
      { word: 'Um', start: 0, end: 0.3 },
      { word: 'hello', start: 0.9, end: 1.2 },
    ]);
    expect(t.durationSec).toBe(2.5);
  });

  it('throws on an unexpected shape', () => {
    expect(() => parseTranscription('m', { nope: true })).toThrow('missing "text"');
    expect(() => parseTranscription('m', null)).toThrow();
  });
});

describe('modelCandidates', () => {
  it('uses only the explicit model when one is chosen', () => {
    expect(modelCandidates('whisper-1', 'gpt-transcribe')).toEqual(['whisper-1']);
  });

  it('auto: tries the last model that worked first, then the rest in order', () => {
    expect(modelCandidates('auto', null)).toEqual([...STT_CANDIDATES]);
    expect(modelCandidates('auto', 'whisper-1')).toEqual(['whisper-1', 'gpt-transcribe', 'gpt-4o-transcribe']);
    expect(modelCandidates('auto', 'custom-model')).toEqual(['custom-model', ...STT_CANDIDATES]);
  });
});

describe('transcribeWithFallback', () => {
  const base = { language: 'en', verbatimPrompt: true };

  it('returns the first model that works', async () => {
    const call = jest.fn(async (req: TranscriptionRequest) => ok(req.model));
    await expect(transcribeWithFallback(['a', 'b'], base, call)).resolves.toMatchObject({ model: 'a' });
    expect(call).toHaveBeenCalledTimes(1);
  });

  it('falls through unavailable models', async () => {
    const call = jest.fn(async (req: TranscriptionRequest) => {
      if (req.model !== 'c') throw notFound();
      return ok(req.model);
    });
    await expect(transcribeWithFallback(['a', 'b', 'c'], base, call)).resolves.toMatchObject({ model: 'c' });
    expect(call.mock.calls.map(([r]) => r.model)).toEqual(['a', 'b', 'c']);
  });

  it('stops immediately on errors another model would not fix (bad key, network)', async () => {
    const call = jest.fn(async () => {
      throw new OpenAIError('Incorrect API key', { status: 401, code: 'invalid_api_key' });
    });
    await expect(transcribeWithFallback(['a', 'b'], base, call)).rejects.toMatchObject({ status: 401 });
    expect(call).toHaveBeenCalledTimes(1);
  });

  it('retries once without the prompt when a model rejects that parameter', async () => {
    const call = jest.fn(async (req: TranscriptionRequest) => {
      if (req.verbatimPrompt) {
        throw new OpenAIError("Unsupported parameter: 'prompt'", { status: 400, param: 'prompt' });
      }
      return ok(req.model);
    });
    await expect(transcribeWithFallback(['a'], base, call)).resolves.toMatchObject({ model: 'a' });
    expect(call.mock.calls.map(([r]) => r.verbatimPrompt)).toEqual([true, false]);
  });

  it('throws the last unavailable-model error when nothing works', async () => {
    const call = jest.fn(async () => {
      throw notFound();
    });
    await expect(transcribeWithFallback(['a', 'b'], base, call)).rejects.toMatchObject({ code: 'model_not_found' });
  });

  it('rejects an empty candidate list', async () => {
    await expect(transcribeWithFallback([], base, jest.fn())).rejects.toThrow('No transcription model');
  });
});

describe('availableCandidates', () => {
  it('keeps candidate order and filters to what the key can use', () => {
    expect(availableCandidates(['whisper-1', 'gpt-4o', 'gpt-transcribe'])).toEqual(['gpt-transcribe', 'whisper-1']);
  });
});
