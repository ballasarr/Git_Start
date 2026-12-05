import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { configurePracticeAudio } from '@/audio/audioMode';
import { ensureMicPermission, ensureNotificationPermission } from '@/audio/permissions';
import type { LiveRecordingStatus } from '@/audio/recorder';
import { getDb } from '@/db/client';
import { loadSettings, saveSetting } from '@/db/repos/settings';
import { labTest, useLabState } from '@/engine/labController';
import { countWords, formatClock } from '@/lib/time';
import { getApiKey } from '@/settings/secrets';
import type { Settings } from '@/settings/settings';
import { Body, Button, Card, Chip, LevelMeter, Screen, Title } from '@/ui/components';
import { space } from '@/ui/theme';

const DURATIONS: Settings['labSeconds'][] = [30, 60, 90];

/** Polls the recorder for the on-screen clock and level meter. UI only: never drives the run. */
function useLiveRecording(active: boolean): LiveRecordingStatus | null {
  const [live, setLive] = useState<LiveRecordingStatus | null>(null);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setLive(labTest.live()), 200);
    return () => clearInterval(id);
  }, [active]);
  return active ? live : null;
}

export default function PracticeScreen() {
  const state = useLabState();
  const [seconds, setSeconds] = useState<Settings['labSeconds']>(60);
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [preparing, setPreparing] = useState(false);
  const live = useLiveRecording(state.phase === 'recording');

  useFocusEffect(
    useCallback(() => {
      getApiKey().then((k) => setHasKey(!!k));
      getDb()
        .then(loadSettings)
        .then((s) => setSeconds(s.labSeconds));
    }, []),
  );

  const chooseSeconds = async (value: Settings['labSeconds']) => {
    setSeconds(value);
    await saveSetting(await getDb(), 'labSeconds', value);
  };

  const start = async () => {
    setPreparing(true);
    try {
      // Everything that needs the foreground happens here, before the phone is locked.
      if (!(await ensureMicPermission())) {
        Alert.alert('Microphone access needed', 'Allow microphone access for Cadence in Settings.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => Linking.openSettings() },
        ]);
        return;
      }
      await ensureNotificationPermission();
      await configurePracticeAudio();
      void labTest.start(seconds);
    } catch (e) {
      Alert.alert('Could not start', e instanceof Error ? e.message : String(e));
    } finally {
      setPreparing(false);
    }
  };

  const busy = state.phase === 'starting' || state.phase === 'recording' || state.phase === 'transcribing';

  return (
    <Screen>
      <Card>
        <Title>Mic check ({seconds} seconds)</Title>
        <Body muted>
          Tests recording with the phone locked. Put your earbuds in and tap Start. At the rising
          chime, lock the phone, pocket it and start talking. A falling chime means recording
          stopped. Three rising notes mean the transcript is ready; two low notes mean something
          went wrong.
        </Body>
        {!busy && (
          <View style={{ flexDirection: 'row', gap: space.sm }} accessibilityRole="radiogroup">
            {DURATIONS.map((d) => (
              <Chip key={d} label={`${d}s`} selected={d === seconds} onPress={() => chooseSeconds(d)} />
            ))}
          </View>
        )}
        {hasKey === false && (
          <Body muted>
            No OpenAI API key yet. Recordings will be saved and transcribed once you add one in
            Settings.
          </Body>
        )}
      </Card>

      {state.phase === 'idle' && (
        <Button label="Start mic check" large busy={preparing} onPress={start} />
      )}

      {state.phase === 'starting' && (
        <Card>
          <Body>Starting… listen for the rising chime.</Body>
          <Button label="Cancel" variant="secondary" onPress={() => labTest.cancel()} />
        </Card>
      )}

      {state.phase === 'recording' && (
        <Card>
          <Title>
            Recording {formatClock(live?.elapsedMs ?? 0)} / {formatClock(state.maxSeconds * 1000)}
          </Title>
          <LevelMeter levelDb={live?.levelDb ?? null} />
          <Body muted>You can lock the phone now. Recording stops on its own.</Body>
          <Button label="Stop now and transcribe" onPress={() => labTest.stopEarly()} />
          <Button label="Cancel (discard)" variant="secondary" onPress={() => labTest.cancel()} />
        </Card>
      )}

      {state.phase === 'transcribing' && (
        <Card>
          <Title>Transcribing…</Title>
          <Body muted>Recorded {formatClock(state.durationMs)}. Uploading to OpenAI.</Body>
        </Card>
      )}

      {state.phase === 'done' && (
        <Card>
          <Title>Transcript</Title>
          <Body selectable>{state.transcript || '(no speech detected)'}</Body>
          <Body muted>
            {countWords(state.transcript)} words in {formatClock(state.durationMs)} · {state.model}
          </Body>
          <Button
            label="Play recording"
            variant="secondary"
            onPress={() => router.push({ pathname: '/attempt/[id]', params: { id: String(state.attemptId) } })}
          />
          <Button label="Run again" onPress={() => labTest.reset()} />
        </Card>
      )}

      {state.phase === 'failed' && (
        <Card>
          <Title>{state.attemptId ? 'Saved, but not transcribed' : 'Mic check failed'}</Title>
          <Body selectable>{state.message}</Body>
          {state.needsApiKey && (
            <Button label="Add API key" onPress={() => router.navigate('/settings')} />
          )}
          {state.attemptId !== null && (
            <Button
              label="Open recording"
              variant="secondary"
              onPress={() => router.push({ pathname: '/attempt/[id]', params: { id: String(state.attemptId) } })}
            />
          )}
          <Button label="Try again" variant="secondary" onPress={() => labTest.reset()} />
        </Card>
      )}

      <Card>
        <Title>Coming next</Title>
        <Body muted>
          Phase 2 adds the guided walk: spoken prompts, think timer, auto-stop on silence, voice
          commands and earbud controls.
        </Body>
      </Card>
    </Screen>
  );
}
