import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { configureReviewAudio } from '@/audio/audioMode';
import { audioFileExists, deleteAudioFile, resolveAudioUri } from '@/audio/files';
import { getDb } from '@/db/client';
import { deleteAttempt, getAttempt, parseWords } from '@/db/repos/attempts';
import type { AttemptRow } from '@/db/types';
import { labTest } from '@/engine/labController';
import { countWords, formatClock } from '@/lib/time';
import { transcribeAttempt } from '@/services/transcriber';
import { Body, Button, Card, Screen, Title } from '@/ui/components';

export default function AttemptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const attemptId = Number(id);
  const [attempt, setAttempt] = useState<AttemptRow | null | undefined>(undefined);
  const [transcribing, setTranscribing] = useState(false);

  const reload = useCallback(async () => {
    setAttempt(await getAttempt(await getDb(), attemptId));
  }, [attemptId]);

  useEffect(() => {
    let active = true;
    getDb()
      .then((db) => getAttempt(db, attemptId))
      .then((row) => active && setAttempt(row));
    return () => {
      active = false;
    };
  }, [attemptId]);

  const fileOk = !!attempt?.audio_uri && audioFileExists(attempt.audio_uri);
  const player = useAudioPlayer(fileOk && attempt?.audio_uri ? resolveAudioUri(attempt.audio_uri) : null);
  const status = useAudioPlayerStatus(player);

  const togglePlay = async () => {
    if (status.playing) {
      player.pause();
      return;
    }
    // Don't change the audio session under a run that is recording in the background.
    if (!labTest.isBusy) await configureReviewAudio();
    if (status.duration > 0 && status.currentTime >= status.duration - 0.1) await player.seekTo(0);
    player.play();
  };

  const retranscribe = async () => {
    setTranscribing(true);
    const outcome = await transcribeAttempt(attemptId);
    setTranscribing(false);
    await reload();
    if (!outcome.ok) Alert.alert('Transcription failed', outcome.message);
  };

  const remove = () => {
    Alert.alert('Delete this recording?', 'The audio and transcript will be removed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          player.pause();
          deleteAudioFile(attempt?.audio_uri ?? null);
          await deleteAttempt(await getDb(), attemptId);
          router.back();
        },
      },
    ]);
  };

  if (attempt === undefined) return <Screen>{null}</Screen>;
  if (attempt === null) {
    return (
      <Screen>
        <Body>This recording no longer exists.</Body>
      </Screen>
    );
  }

  const words = parseWords(attempt);
  const transcript = attempt.transcript ?? '';

  return (
    <Screen>
      <Stack.Screen options={{ title: new Date(attempt.started_at).toLocaleString() }} />

      <Card>
        <Title>Recording · {formatClock(attempt.duration_ms)}</Title>
        {fileOk ? (
          <Button
            label={status.playing ? `Pause ${formatClock(status.currentTime * 1000)}` : 'Play'}
            onPress={togglePlay}
          />
        ) : (
          <Body muted>The audio file is missing on this device.</Body>
        )}
      </Card>

      <Card>
        <Title>Transcript</Title>
        {attempt.stt_status === 'done' ? (
          <>
            <Body selectable>{transcript || '(no speech detected)'}</Body>
            <Body muted>
              {countWords(transcript)} words · {attempt.stt_model}
              {words ? ` · ${words.length} timed words` : ''}
            </Body>
          </>
        ) : (
          <Body muted>
            {attempt.stt_status === 'processing'
              ? 'Transcribing…'
              : (attempt.stt_error ?? 'Not transcribed yet.')}
          </Body>
        )}
        {fileOk && (
          <Button
            label={attempt.stt_status === 'done' ? 'Transcribe again' : 'Transcribe'}
            variant={attempt.stt_status === 'done' ? 'secondary' : 'primary'}
            busy={transcribing}
            onPress={retranscribe}
          />
        )}
      </Card>

      <Button label="Delete recording" variant="danger" onPress={remove} />
    </Screen>
  );
}
