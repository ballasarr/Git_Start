import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, View } from 'react-native';
import { getDb } from '@/db/client';
import { transcribeBacklog } from '@/services/transcriber';
import { Body, Button, Screen, Title } from '@/ui/components';
import { usePalette } from '@/ui/theme';

export default function RootLayout() {
  const p = usePalette();
  const [state, setState] = useState<'loading' | 'ready' | { error: string }>('loading');

  const open = useCallback(() => {
    getDb()
      .then(() => setState('ready'))
      .catch((e: unknown) => setState({ error: e instanceof Error ? e.message : String(e) }));
  }, []);

  useEffect(open, [open]);

  const retry = () => {
    setState('loading');
    open();
  };

  // Recordings made without a key, or interrupted mid-upload, get transcribed on return.
  useEffect(() => {
    if (state !== 'ready') return;
    transcribeBacklog().catch(() => {});
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') transcribeBacklog().catch(() => {});
    });
    return () => sub.remove();
  }, [state]);

  if (state === 'loading') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: p.bg }}>
        <ActivityIndicator />
      </View>
    );
  }
  if (typeof state === 'object') {
    return (
      <Screen>
        <Title>Could not open the database</Title>
        <Body selectable>{state.error}</Body>
        <Button label="Try again" onPress={retry} />
      </Screen>
    );
  }

  return (
    <>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: p.bg },
          headerTintColor: p.text,
          contentStyle: { backgroundColor: p.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="attempt/[id]" options={{ title: 'Recording' }} />
      </Stack>
    </>
  );
}
