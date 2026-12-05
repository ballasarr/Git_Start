import type { RecordedClip, RecordingHandle } from '@/audio/recorder';
import type { TranscribeOutcome } from '@/services/transcriber';
import { LabTest, type LabPorts, type LabState } from '../labTest';

/** Fake ports that log every call, with a recorder the test finishes by hand. */
function setup(outcome: TranscribeOutcome | Error = { ok: true, transcript: { text: 'Hello world', model: 'gpt-transcribe', words: null, durationSec: null } }) {
  const log: string[] = [];
  let finishRecording!: (clip: RecordedClip) => void;
  let failRecording!: (e: Error) => void;
  let stopCalls = 0;

  const ports: LabPorts = {
    now: () => 1_000,
    keepAlive: { start: (t) => log.push(`keepAlive.start:${t}`), stop: () => log.push('keepAlive.stop') },
    cue: async (name) => {
      log.push(`cue:${name}`);
    },
    record: async ({ maxSeconds, fileName }) => {
      log.push(`record:${maxSeconds}:${fileName}`);
      const finished = new Promise<RecordedClip>((resolve, reject) => {
        finishRecording = resolve;
        failRecording = reject;
      });
      const handle: RecordingHandle = {
        startedAt: 2_000,
        finished,
        async stop() {
          stopCalls++;
          finishRecording({ uri: 'file:///doc/ExpoAudio/lab.m4a', durationMs: 12_000 });
        },
        live: () => ({ elapsedMs: 0, levelDb: -30 }),
      };
      return handle;
    },
    store: {
      createSession: async () => {
        log.push('createSession');
        return 7;
      },
      saveRecording: async (sessionId, clip) => {
        log.push(`saveRecording:${sessionId}:${clip.uri}:${clip.durationMs}:${clip.startedAt}:${clip.timeLimitS}`);
        return 42;
      },
      endSession: async (sessionId, status, practicedMs) => {
        log.push(`endSession:${sessionId}:${status}:${practicedMs}`);
      },
      discardClip: (uri) => log.push(`discard:${uri}`),
    },
    transcribe: async (attemptId) => {
      log.push(`transcribe:${attemptId}`);
      if (outcome instanceof Error) throw outcome;
      return outcome;
    },
  };

  const lab = new LabTest(ports);
  const states: LabState['phase'][] = [];
  lab.subscribe((s) => states.push(s.phase));
  const waitForRecording = async () => {
    while (lab.getState().phase !== 'recording') await Promise.resolve();
  };
  return {
    lab,
    log,
    states,
    waitForRecording,
    finish: (clip: RecordedClip = { uri: 'file:///doc/ExpoAudio/lab.m4a', durationMs: 60_000 }) => finishRecording(clip),
    fail: (e: Error) => failRecording(e),
    stopCalls: () => stopCalls,
  };
}

describe('LabTest', () => {
  it('runs the full happy path in order, driven by the native recording finishing', async () => {
    const t = setup();
    const run = t.lab.start(60);
    await t.waitForRecording();
    expect(t.lab.getState()).toEqual({ phase: 'recording', startedAt: 2_000, maxSeconds: 60 });

    t.finish(); // native forDuration stop
    await run;

    expect(t.log).toEqual([
      'createSession',
      'keepAlive.start:Mic check',
      'cue:start',
      'record:60:lab-1000',
      'cue:stop',
      'saveRecording:7:file:///doc/ExpoAudio/lab.m4a:60000:2000:60',
      'transcribe:42',
      'endSession:7:completed:60000',
      'cue:done',
      'keepAlive.stop',
    ]);
    expect(t.lab.getState()).toEqual({
      phase: 'done',
      attemptId: 42,
      durationMs: 60_000,
      transcript: 'Hello world',
      model: 'gpt-transcribe',
    });
    expect(t.states).toEqual(['starting', 'recording', 'transcribing', 'done']);
  });

  it('keeps the session alive from before the first cue until after the last one', async () => {
    const t = setup();
    const run = t.lab.start(30);
    await t.waitForRecording();
    t.finish();
    await run;
    expect(t.log.indexOf('keepAlive.start:Mic check')).toBeLessThan(t.log.indexOf('cue:start'));
    expect(t.log.at(-1)).toBe('keepAlive.stop');
  });

  it('stopEarly ends the recording and still transcribes', async () => {
    const t = setup();
    const run = t.lab.start(60);
    await t.waitForRecording();
    await t.lab.stopEarly();
    await run;
    expect(t.stopCalls()).toBe(1);
    expect(t.lab.getState()).toMatchObject({ phase: 'done', durationMs: 12_000 });
  });

  it('cancel discards the clip, abandons the session and returns to idle', async () => {
    const t = setup();
    const run = t.lab.start(60);
    await t.waitForRecording();
    await t.lab.cancel();
    await run;
    expect(t.log).toContain('discard:file:///doc/ExpoAudio/lab.m4a');
    expect(t.log).toContain('endSession:7:abandoned:0');
    expect(t.log).not.toContain('transcribe:42');
    expect(t.log.at(-1)).toBe('keepAlive.stop');
    expect(t.lab.getState()).toEqual({ phase: 'idle' });
  });

  it('without an API key: saves the recording, reports it, plays the error cue', async () => {
    const t = setup({ ok: false, reason: 'no-key', message: 'No key' });
    const run = t.lab.start(60);
    await t.waitForRecording();
    t.finish();
    await run;
    expect(t.lab.getState()).toEqual({ phase: 'failed', message: 'No key', attemptId: 42, needsApiKey: true });
    expect(t.log).toContain('endSession:7:completed:60000');
    expect(t.log.slice(-2)).toEqual(['cue:error', 'keepAlive.stop']);
  });

  it('a recorder failure abandons the session and plays the error cue', async () => {
    const t = setup();
    const run = t.lab.start(60);
    await t.waitForRecording();
    t.fail(new Error('Mic in use'));
    await run;
    expect(t.lab.getState()).toEqual({ phase: 'failed', message: 'Mic in use', attemptId: null, needsApiKey: false });
    expect(t.log).toContain('endSession:7:abandoned:0');
    expect(t.log.slice(-2)).toEqual(['cue:error', 'keepAlive.stop']);
  });

  it('ignores start() while a run is in progress', async () => {
    const t = setup();
    const run = t.lab.start(60);
    await t.waitForRecording();
    await t.lab.start(30);
    expect(t.log.filter((l) => l === 'createSession')).toHaveLength(1);
    t.finish();
    await run;
  });

  it('reset() returns a finished run to idle', async () => {
    const t = setup();
    const run = t.lab.start(60);
    await t.waitForRecording();
    t.finish();
    await run;
    t.lab.reset();
    expect(t.lab.getState()).toEqual({ phase: 'idle' });
  });
});
