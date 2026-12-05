import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { getDb } from '@/db/client';
import { listRecentAttempts } from '@/db/repos/attempts';
import type { AttemptRow, SttStatus } from '@/db/types';
import { formatClock } from '@/lib/time';
import { radius, space, usePalette } from '@/ui/theme';

const STATUS_LABEL: Record<SttStatus, string> = {
  pending: 'Not transcribed',
  processing: 'Transcribing…',
  done: '',
  error: 'Transcription failed',
};

export default function HistoryScreen() {
  const p = usePalette();
  const [rows, setRows] = useState<AttemptRow[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getDb()
        .then((db) => listRecentAttempts(db, 200))
        .then((r) => active && setRows(r));
      return () => {
        active = false;
      };
    }, []),
  );

  return (
    <FlatList
      style={{ backgroundColor: p.bg }}
      contentContainerStyle={{ padding: space.lg, gap: space.md }}
      data={rows ?? []}
      keyExtractor={(r) => String(r.id)}
      ListEmptyComponent={
        rows ? (
          <Text style={{ color: p.muted, fontSize: 16 }}>No recordings yet. Run a mic check first.</Text>
        ) : undefined
      }
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/attempt/[id]', params: { id: String(item.id) } })}
          style={({ pressed }) => [
            styles.row,
            { backgroundColor: p.card, borderColor: p.border, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <View style={styles.rowHeader}>
            <Text style={{ color: p.text, fontWeight: '700' }}>
              {new Date(item.started_at).toLocaleString()}
            </Text>
            <Text style={{ color: p.muted }}>{formatClock(item.duration_ms)}</Text>
          </View>
          <Text numberOfLines={2} style={{ color: item.stt_status === 'done' ? p.text : p.warn }}>
            {item.stt_status === 'done' ? item.transcript || '(no speech detected)' : STATUS_LABEL[item.stt_status]}
          </Text>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  row: { borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.xs },
  rowHeader: { flexDirection: 'row', justifyContent: 'space-between' },
});
