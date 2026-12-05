import { AudioModule, IOSOutputFormat, AudioQuality, type RecordingStatus } from 'expo-audio';
import { Platform } from 'react-native';

/** Speech-optimised: mono AAC in .m4a, ~0.5 MB per minute. Accepted directly by the STT API. */
const COMMON = {
  extension: '.m4a',
  sampleRate: 44100,
  numberOfChannels: 1,
  bitRate: 64000,
  isMeteringEnabled: true,
  directory: 'document' as const, // cache files can be purged by the OS; recordings are history
};

function platformOptions(fileName: string) {
  if (Platform.OS === 'ios') {
    return {
      ...COMMON,
      fileName,
      outputFormat: IOSOutputFormat.MPEG4AAC,
      audioQuality: AudioQuality.HIGH,
    };
  }
  return {
    ...COMMON,
    fileName,
    outputFormat: 'mpeg4' as const,
    audioEncoder: 'aac' as const,
    audioSource: 'voice_recognition' as const,
  };
}

export interface RecordedClip {
  uri: string;
  durationMs: number;
}

export interface LiveRecordingStatus {
  elapsedMs: number;
  /** Input level in dBFS (about -160 silent .. 0 max), when metering is available. */
  levelDb: number | null;
}

/**
 * One recorded answer. `finished` resolves when recording ends, either because `maxSeconds` was
 * reached (stopped natively, so it works with JS timers frozen in the background) or `stop()`.
 */
export interface RecordingHandle {
  readonly startedAt: number;
  readonly finished: Promise<RecordedClip>;
  stop(): Promise<void>;
  /** Foreground UI only: current elapsed time and input level. */
  live(): LiveRecordingStatus;
}

export async function startRecording(opts: { maxSeconds: number; fileName: string }): Promise<RecordingHandle> {
  // Same construction as expo-audio's useAudioRecorder hook, minus React: the recorder must
  // outlive any screen. (AudioModule is a native module object the import plugin can't inspect.)
  // eslint-disable-next-line import/namespace
  const recorder = new AudioModule.AudioRecorder(platformOptions(opts.fileName));
  let startedAt = Date.now();
  let resolveFinished!: (clip: RecordedClip) => void;
  let rejectFinished!: (error: Error) => void;
  const finished = new Promise<RecordedClip>((resolve, reject) => {
    resolveFinished = resolve;
    rejectFinished = reject;
  });

  let done = false;
  const cleanup = () => {
    done = true;
    subscription.remove();
    recorder.release();
  };
  const subscription = recorder.addListener('recordingStatusUpdate', (status: RecordingStatus) => {
    if (done) return;
    if (status.hasError) {
      cleanup();
      rejectFinished(new Error(status.error ?? 'Recording failed'));
    } else if (status.isFinished) {
      const uri = status.url ?? recorder.uri;
      const durationMs = Date.now() - startedAt;
      cleanup();
      if (uri) resolveFinished({ uri, durationMs });
      else rejectFinished(new Error('Recording finished without a file'));
    }
  });

  try {
    await recorder.prepareToRecordAsync();
    startedAt = Date.now();
    recorder.record({ forDuration: opts.maxSeconds });
  } catch (error) {
    cleanup();
    throw error;
  }

  return {
    get startedAt() {
      return startedAt;
    },
    finished,
    async stop() {
      if (!done) await recorder.stop();
    },
    live() {
      if (done) return { elapsedMs: Date.now() - startedAt, levelDb: null };
      const status = recorder.getStatus();
      return {
        elapsedMs: status.durationMillis,
        levelDb: typeof status.metering === 'number' ? status.metering : null,
      };
    },
  };
}
