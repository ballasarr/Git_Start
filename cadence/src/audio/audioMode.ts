import { setAudioModeAsync } from 'expo-audio';

/**
 * Audio session for a practice run: play + record, keep running with the screen locked, and take
 * exclusive focus (pauses podcasts/music; required for lock-screen media controls).
 * On iOS this maps to AVAudioSession .playAndRecord with Bluetooth HFP allowed, so earbud mics work.
 */
export async function configurePracticeAudio(): Promise<void> {
  await setAudioModeAsync({
    playsInSilentMode: true,
    allowsRecording: true,
    shouldPlayInBackground: true,
    allowsBackgroundRecording: true,
    interruptionMode: 'doNotMix',
    shouldRouteThroughEarpiece: false,
  });
}

/** Ordinary playback (reviewing a recording on screen): no mic, mix politely with other audio. */
export async function configureReviewAudio(): Promise<void> {
  await setAudioModeAsync({
    playsInSilentMode: true,
    allowsRecording: false,
    shouldPlayInBackground: false,
    allowsBackgroundRecording: false,
    interruptionMode: 'duckOthers',
    shouldRouteThroughEarpiece: false,
  });
}
