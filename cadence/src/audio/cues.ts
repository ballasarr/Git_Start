import { createAudioPlayer, type AudioStatus } from 'expo-audio';
import { CUE_SOURCES, type CueName } from './sounds';

/**
 * Plays a cue and resolves when it has finished (driven by native playback events, never by JS
 * timers: those are frozen on Android while the screen is locked). Never rejects: a cue that
 * fails to play must not break a practice run.
 */
export function playCue(name: CueName): Promise<void> {
  return new Promise((resolve) => {
    const player = createAudioPlayer(CUE_SOURCES[name], {
      updateInterval: 100,
      keepAudioSessionActive: true,
    });
    let sawPlaying = false;
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      subscription.remove();
      player.release();
      resolve();
    };
    const subscription = player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
      if (status.playing) sawPlaying = true;
      // Finished, failed, or stopped by an interruption (call, Siri): either way, move on.
      if (status.didJustFinish || status.error || (sawPlaying && !status.playing)) finish();
    });
    try {
      player.play();
    } catch {
      finish();
    }
  });
}
