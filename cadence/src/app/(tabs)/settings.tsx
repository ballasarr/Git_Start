import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, TextInput, View } from 'react-native';
import { getDb } from '@/db/client';
import { loadSettings, saveSetting } from '@/db/repos/settings';
import { looksLikeOpenAIKey, maskApiKey } from '@/lib/apiKey';
import { listModels } from '@/services/openai/api';
import { describeError } from '@/services/openai/errors';
import { availableCandidates, STT_CANDIDATES } from '@/services/openai/transcription';
import { clearApiKey, getApiKey, setApiKey } from '@/settings/secrets';
import type { Settings } from '@/settings/settings';
import { Body, Button, Card, Chip, Screen, Title } from '@/ui/components';
import { radius, space, usePalette } from '@/ui/theme';

export default function SettingsScreen() {
  const p = usePalette();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [keyDraft, setKeyDraft] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [customModel, setCustomModel] = useState('');

  const reload = useCallback(async () => {
    const s = await loadSettings(await getDb());
    setSettings(s);
    setSavedKey(await getApiKey());
    if (s.sttModel !== 'auto' && !(STT_CANDIDATES as readonly string[]).includes(s.sttModel)) {
      setCustomModel(s.sttModel);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const saveKey = async () => {
    const value = keyDraft.trim();
    if (!looksLikeOpenAIKey(value)) {
      Alert.alert('That does not look like an OpenAI key', 'Keys start with "sk-". Paste the full key.');
      return;
    }
    await setApiKey(value);
    setKeyDraft('');
    setSavedKey(value);
    await testKey(value);
  };

  const removeKey = () => {
    Alert.alert('Remove the API key from this phone?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          await clearApiKey();
          setSavedKey(null);
          setTestResult(null);
        },
      },
    ]);
  };

  const testKey = async (key = savedKey) => {
    if (!key) return;
    setTesting(true);
    setTestResult(null);
    try {
      const ids = await listModels(key);
      const stt = availableCandidates(ids);
      setTestResult(
        `Key works. ${ids.length} models available.\n` +
          `Transcription models found: ${stt.length ? stt.join(', ') : 'none of the known ones'}.`,
      );
    } catch (e) {
      setTestResult(describeError(e));
    } finally {
      setTesting(false);
    }
  };

  const chooseModel = async (value: string) => {
    const db = await getDb();
    await saveSetting(db, 'sttModel', value);
    await reload();
  };

  if (!settings) return <Screen>{null}</Screen>;

  const inputStyle = [styles.input, { color: p.text, borderColor: p.border, backgroundColor: p.bg }];

  return (
    <Screen>
      <Card>
        <Title>OpenAI API key</Title>
        <Body muted>
          Stored only on this phone, in the system keychain/keystore. Used for transcription now;
          for voice and feedback in later phases.
        </Body>
        {savedKey ? (
          <>
            <Body>Saved key: {maskApiKey(savedKey)}</Body>
            <View style={styles.row}>
              <View style={styles.flex}>
                <Button label="Test key" variant="secondary" busy={testing} onPress={() => testKey()} />
              </View>
              <View style={styles.flex}>
                <Button label="Remove" variant="danger" onPress={removeKey} />
              </View>
            </View>
          </>
        ) : null}
        <TextInput
          style={inputStyle}
          value={keyDraft}
          onChangeText={setKeyDraft}
          placeholder={savedKey ? 'Paste a new key to replace it' : 'sk-…'}
          placeholderTextColor={p.muted}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
          accessibilityLabel="OpenAI API key"
        />
        <Button label="Save key" disabled={!keyDraft.trim()} onPress={saveKey} />
        {testResult && <Body selectable>{testResult}</Body>}
      </Card>

      <Card>
        <Title>Transcription model</Title>
        <Body muted>
          Auto tries the newest model first and falls back if your key can’t use it. Currently
          using: {settings.sttModel === 'auto' ? (settings.sttModelResolved ?? 'not resolved yet') : settings.sttModel}
        </Body>
        <View style={styles.wrap}>
          <Chip label="Auto" selected={settings.sttModel === 'auto'} onPress={() => chooseModel('auto')} />
          {STT_CANDIDATES.map((m) => (
            <Chip key={m} label={m} selected={settings.sttModel === m} onPress={() => chooseModel(m)} />
          ))}
        </View>
        <TextInput
          style={inputStyle}
          value={customModel}
          onChangeText={setCustomModel}
          placeholder="Other model id"
          placeholderTextColor={p.muted}
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="Custom transcription model id"
        />
        <Button
          label="Use this model id"
          variant="secondary"
          disabled={!customModel.trim()}
          onPress={() => chooseModel(customModel.trim())}
        />
      </Card>

      <Body muted>
        Cadence {Constants.expoConfig?.version ?? ''} · Phase 1 (recording, transcription, history)
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, minHeight: 48, fontSize: 16 },
  row: { flexDirection: 'row', gap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  flex: { flex: 1 },
});
