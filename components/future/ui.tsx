import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../../constants/theme';

/** Persistent honesty banner: planning and simulation are never real money movement. */
export function FutureNotice() {
  return (
    <View style={styles.notice} accessibilityRole="summary">
      <Text style={styles.noticeText}>
        <Text style={styles.bold}>Simulated balance — not real money.</Text> Planning estimate — no money has been transferred.
      </Text>
    </View>
  );
}

export function Field({
  label, value, onChangeText, hint, keyboard = 'decimal-pad', maxLength,
}: {
  label: string; value: string; onChangeText: (v: string) => void; hint?: string
  keyboard?: 'decimal-pad' | 'default' | 'number-pad'; maxLength?: number
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input} value={value} onChangeText={onChangeText} keyboardType={keyboard}
        maxLength={maxLength} placeholderTextColor={colors.muted2} accessibilityLabel={label}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

/** Single-select chips (avoids a native picker dependency). */
export function Chips({ options, value, onChange, label }: {
  options: { value: string; label: string }[]; value: string; onChange: (v: string) => void; label?: string
}) {
  return (
    <View style={styles.field}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {options.map((o) => (
          <Pressable
            key={o.value} onPress={() => onChange(o.value)} accessibilityRole="button"
            accessibilityState={{ selected: value === o.value }}
            style={[styles.chip, value === o.value && styles.chipOn]}
          >
            <Text style={[styles.chipText, value === o.value && styles.chipTextOn]}>{o.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

export function ErrorText({ children }: { children?: string | null }) {
  return children ? <Text style={styles.error} accessibilityRole="alert">{children}</Text> : null;
}

export function Hint({ children }: { children: React.ReactNode }) {
  return <Text style={styles.hint}>{children}</Text>;
}

export const futureStyles = StyleSheet.create({
  stack: { gap: spacing[3] },
  heading: { fontSize: fontSize.md, fontWeight: '700', color: colors.ink },
  strong: { fontWeight: '700', color: colors.ink },
  body: { fontSize: fontSize.sm, color: colors.ink },
  badge: { alignSelf: 'flex-start', fontSize: fontSize.xs, color: colors.muted, borderWidth: 1, borderColor: colors.line, borderRadius: radius.full, paddingHorizontal: spacing[2], paddingVertical: 2 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
});

const styles = StyleSheet.create({
  notice: { backgroundColor: colors.infoSoft, borderRadius: radius.md, padding: spacing[3] },
  noticeText: { fontSize: fontSize.sm, color: colors.ink },
  bold: { fontWeight: '700' },
  field: { gap: 4 },
  label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.ink },
  input: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, paddingHorizontal: spacing[3], paddingVertical: spacing[2], fontSize: fontSize.base, color: colors.ink, backgroundColor: colors.card },
  hint: { fontSize: fontSize.xs, color: colors.muted },
  error: { fontSize: fontSize.sm, color: colors.dangerStrong },
  chipRow: { gap: spacing[2], paddingVertical: 2 },
  chip: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.full, paddingHorizontal: spacing[3], paddingVertical: spacing[2] },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontSize: fontSize.sm, color: colors.ink },
  chipTextOn: { color: colors.white },
});
