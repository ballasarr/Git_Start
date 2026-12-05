/** Wires the LabTest to the real device ports. A singleton so a run outlives screen navigation. */
import { useSyncExternalStore } from 'react';
import { playCue } from '@/audio/cues';
import { deleteAudioFile, toStoredAudioPath } from '@/audio/files';
import { SessionBed } from '@/audio/keepAlive';
import { startRecording } from '@/audio/recorder';
import { getDb } from '@/db/client';
import { insertAttempt } from '@/db/repos/attempts';
import { createSession, endSession } from '@/db/repos/sessions';
import { transcribeAttempt } from '@/services/transcriber';
import { LabTest, type LabState } from './labTest';

const bed = new SessionBed();

export const labTest = new LabTest({
  keepAlive: bed,
  cue: playCue,
  record: startRecording,
  now: () => Date.now(),
  transcribe: transcribeAttempt,
  store: {
    async createSession() {
      return createSession(await getDb(), { kind: 'lab' });
    },
    async saveRecording(sessionId, clip) {
      return insertAttempt(await getDb(), {
        sessionId,
        phase: 'lab',
        startedAt: clip.startedAt,
        durationMs: clip.durationMs,
        audioUri: toStoredAudioPath(clip.uri),
        timeLimitS: clip.timeLimitS,
        prompt: 'Mic check: speak naturally until the closing chime.',
      });
    },
    async endSession(sessionId, status, practicedMs) {
      await endSession(await getDb(), sessionId, { status, practicedMs });
    },
    discardClip(uri) {
      deleteAudioFile(uri);
    },
  },
});

export function useLabState(): LabState {
  return useSyncExternalStore(
    (onChange) => labTest.subscribe(onChange),
    () => labTest.getState(),
  );
}
