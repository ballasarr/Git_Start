import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { radius, space, usePalette } from './theme';

export function Screen({ children }: { children: ReactNode }) {
  const p = usePalette();
  return (
    <ScrollView
      style={{ backgroundColor: p.bg }}
      contentContainerStyle={styles.screen}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const p = usePalette();
  return <View style={[styles.card, { backgroundColor: p.card, borderColor: p.border }, style]}>{children}</View>;
}

export function Title({ children }: { children: ReactNode }) {
  const p = usePalette();
  return <Text style={[styles.title, { color: p.text }]}>{children}</Text>;
}

export function Body({ children, muted, selectable }: { children: ReactNode; muted?: boolean; selectable?: boolean }) {
  const p = usePalette();
  return (
    <Text selectable={selectable} style={[styles.body, { color: muted ? p.muted : p.text }]}>
      {children}
    </Text>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'danger';

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  busy,
  large,
  accessibilityHint,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  busy?: boolean;
  large?: boolean;
  accessibilityHint?: string;
}) {
  const p = usePalette();
  const bg = variant === 'primary' ? p.accent : variant === 'danger' ? p.danger : 'transparent';
  const fg = variant === 'secondary' ? p.text : p.accentText;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        large && styles.buttonLarge,
        { backgroundColor: bg, borderColor: variant === 'secondary' ? p.border : bg },
        (pressed || disabled) && { opacity: disabled ? 0.4 : 0.8 },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={[styles.buttonLabel, large && styles.buttonLabelLarge, { color: fg }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.chip,
        { borderColor: selected ? p.accent : p.border, backgroundColor: selected ? p.accent : 'transparent' },
      ]}
    >
      <Text style={{ color: selected ? p.accentText : p.text, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

/** Input level bar for the mic check: -60 dBFS (empty) to 0 dBFS (full). */
export function LevelMeter({ levelDb }: { levelDb: number | null }) {
  const p = usePalette();
  const fraction = levelDb === null ? 0 : Math.min(1, Math.max(0, (levelDb + 60) / 60));
  return (
    <View
      accessibilityLabel={levelDb === null ? 'Input level unavailable' : `Input level ${Math.round(levelDb)} decibels`}
      style={[styles.meterTrack, { backgroundColor: p.border }]}
    >
      <View style={[styles.meterFill, { width: `${fraction * 100}%`, backgroundColor: p.success }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.md },
  title: { fontSize: 20, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 23 },
  button: {
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: space.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonLarge: { minHeight: 64 },
  buttonLabel: { fontSize: 16, fontWeight: '700' },
  buttonLabelLarge: { fontSize: 19 },
  chip: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: space.sm },
  meterTrack: { height: 10, borderRadius: radius.pill, overflow: 'hidden' },
  meterFill: { height: '100%' },
});
