import { createAudioPlayer, type AudioPlayer, type AudioStatus } from 'expo-audio';
import { SILENCE_LOOP } from './sounds';

/**
 * The "session bed": a looping silent track that plays for the whole practice run.
 *
 * Why: the OS keeps a backgrounded app alive only while it is actively playing or recording.
 * Between recordings (cues, uploads, waiting on the API) nothing else is playing, so:
 *  - iOS would suspend the app a few seconds after the recorder stops.
 *  - Android would drop the microphone foreground service and could freeze the process.
 * Playing the bed with lock-screen controls active keeps the iOS audio session running and holds
 * Android's media-playback foreground service. Start it while the app is in the foreground.
 *
 * Phase 2 will also use this player's media session for earbud play/pause controls.
 */
export class SessionBed {
  private player: AudioPlayer | null = null;
  private subscription: { remove(): void } | null = null;

  start(title: string): void {
    if (this.player) return;
    const player = createAudioPlayer(SILENCE_LOOP, {
      updateInterval: 1000,
      keepAudioSessionActive: true,
    });
    player.loop = true;
    this.subscription = player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
      // Something paused the bed (e.g. an earbud press in Phase 1). Keep the run alive.
      if (this.player && status.isLoaded && !status.playing && !status.isBuffering) {
        this.player.play();
      }
    });
    player.play();
    player.setActiveForLockScreen(true, { title, artist: 'Cadence' }, { isLiveStream: true });
    this.player = player;
  }

  stop(): void {
    const player = this.player;
    if (!player) return;
    this.player = null;
    this.subscription?.remove();
    this.subscription = null;
    try {
      player.setActiveForLockScreen(false);
      player.pause();
    } finally {
      player.release();
    }
  }
}
