/**
 * Phase 1 acceptance run ("mic check"): cue → record N seconds (screen may be locked) → cue →
 * save → transcribe → cue. Pure orchestration over injected ports so it is unit tested without a
 * device. The same shape (ports + event-driven waits) is what the Phase 2 session engine builds on.
 *
 * Rule: nothing here may wait on setTimeout/setInterval. On Android those are frozen while the
 * screen is locked; every wait is a native event (cue finished, recorder finished, HTTP response).
 */
import type { CueName } from '@/audio/sounds';
import type { RecordedClip, RecordingHandle } from '@/audio/recorder';
import type { TranscribeOutcome } from '@/services/transcriber';

export interface LabPorts {
  keepAlive: { start(title: string): void; stop(): void };
  cue(name: CueName): Promise<void>;
  record(opts: { maxSeconds: number; fileName: string }): Promise<RecordingHandle>;
  store: {
    createSession(): Promise<number>;
    saveRecording(sessionId: number, clip: RecordedClip & { startedAt: number; timeLimitS: number }): Promise<number>;
    endSession(sessionId: number, status: 'completed' | 'abandoned', practicedMs: number): Promise<void>;
    discardClip(uri: string): void;
  };
  transcribe(attemptId: number): Promise<TranscribeOutcome>;
  now(): number;
}

export type LabState =
  | { phase: 'idle' }
  | { phase: 'starting' }
  | { phase: 'recording'; startedAt: number; maxSeconds: number }
  | { phase: 'transcribing'; attemptId: number; durationMs: number }
  | { phase: 'done'; attemptId: number; durationMs: number; transcript: string; model: string }
  | { phase: 'failed'; message: string; attemptId: number | null; needsApiKey: boolean };

export class LabTest {
  private state: LabState = { phase: 'idle' };
  private listeners = new Set<(s: LabState) => void>();
  private handle: RecordingHandle | null = null;
  private cancelled = false;

  constructor(private readonly ports: LabPorts) {}

  getState(): LabState {
    return this.state;
  }

  subscribe(listener: (s: LabState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  get isBusy(): boolean {
    return this.state.phase === 'starting' || this.state.phase === 'recording' || this.state.phase === 'transcribing';
  }

  /** Foreground UI only (elapsed time + input level while recording). */
  live() {
    return this.handle?.live() ?? null;
  }

  /** End the recording now and continue to transcription. */
  async stopEarly(): Promise<void> {
    await this.handle?.stop();
  }

  /** Abort: stop recording, discard it, no transcription. */
  async cancel(): Promise<void> {
    if (!this.isBusy) return;
    this.cancelled = true;
    await this.handle?.stop();
  }

  reset(): void {
    if (!this.isBusy) this.set({ phase: 'idle' });
  }

  async start(maxSeconds: number): Promise<void> {
    if (this.isBusy) return;
    const { ports } = this;
    this.cancelled = false;
    this.set({ phase: 'starting' });

    let sessionId: number | null = null;
    let keepAliveStarted = false;
    try {
      sessionId = await ports.store.createSession();
      ports.keepAlive.start('Mic check');
      keepAliveStarted = true;
      await ports.cue('start');
      if (this.cancelled) throw new Cancelled();

      this.handle = await ports.record({ maxSeconds, fileName: `lab-${ports.now()}` });
      const startedAt = this.handle.startedAt;
      this.set({ phase: 'recording', startedAt, maxSeconds });
      const clip = await this.handle.finished;
      this.handle = null;

      if (this.cancelled) {
        ports.store.discardClip(clip.uri);
        throw new Cancelled();
      }
      await ports.cue('stop');

      const attemptId = await ports.store.saveRecording(sessionId, { ...clip, startedAt, timeLimitS: maxSeconds });
      this.set({ phase: 'transcribing', attemptId, durationMs: clip.durationMs });
      const outcome = await ports.transcribe(attemptId);
      await ports.store.endSession(sessionId, 'completed', clip.durationMs);
      sessionId = null;

      if (outcome.ok) {
        this.set({
          phase: 'done',
          attemptId,
          durationMs: clip.durationMs,
          transcript: outcome.transcript.text,
          model: outcome.transcript.model,
        });
        await ports.cue('done');
      } else {
        this.set({ phase: 'failed', message: outcome.message, attemptId, needsApiKey: outcome.reason === 'no-key' });
        await ports.cue('error');
      }
    } catch (error) {
      this.handle = null;
      if (sessionId !== null) await ports.store.endSession(sessionId, 'abandoned', 0).catch(() => {});
      if (error instanceof Cancelled) {
        this.set({ phase: 'idle' });
      } else {
        this.set({
          phase: 'failed',
          message: error instanceof Error ? error.message : String(error),
          attemptId: null,
          needsApiKey: false,
        });
        await ports.cue('error');
      }
    } finally {
      if (keepAliveStarted) ports.keepAlive.stop();
    }
  }

  private set(next: LabState) {
    this.state = next;
    for (const listener of this.listeners) listener(next);
  }
}

class Cancelled extends Error {}
