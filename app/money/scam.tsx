import { useMutation } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { ApiError, NetworkError } from '../../lib/apiClient';
import { moneyApi } from '../../services/moneyApi';
import type { ScamAssessmentResponse } from '../../types/api';
import type { ScamRiskLevel } from '../../types/enums';

const RISK_LABELS: Record<ScamRiskLevel, string> = {
  LOW: 'Low risk',
  MEDIUM: 'Medium risk',
  HIGH: 'High risk',
};

const RISK_COLORS: Record<ScamRiskLevel, string> = {
  LOW: colors.success,
  MEDIUM: colors.warning,
  HIGH: colors.dangerStrong,
};

export default function ScamScreen() {
  const [text, setText] = useState('');
  const [result, setResult] = useState<ScamAssessmentResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const check = useMutation({
    mutationFn: () => moneyApi.checkScam({ text }),
    onSuccess: (r) => {
      setResult(r);
      setError(null);
    },
    onError: (err) => {
      setError(err instanceof ApiError || err instanceof NetworkError ? err.message : 'Could not check this');
    },
  });

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: 'ScamShield', headerStyle: { backgroundColor: colors.paper } }} />

      <Text style={styles.helperText}>
        Paste a suspicious SMS, WhatsApp message, or payment request to check it for common warning signs. Never
        paste your actual PIN, password, or one-time code here or anywhere else — we'll remove anything that looks
        like one before saving your check, but the safest move is never sending it in the first place.
      </Text>

      <Card style={styles.formCard}>
        <TextInput accessibilityLabel="Message to check"
          style={[styles.input, styles.textarea]}
          value={text}
          onChangeText={setText}
          placeholder="Paste the message here…"
          placeholderTextColor={colors.muted2}
          multiline
          numberOfLines={5}
          textAlignVertical="top"
        />
        <Button
          label="Check this message"
          onPress={() => check.mutate()}
          disabled={!text.trim() || check.isPending}
          loading={check.isPending}
          style={{ marginTop: spacing[2] }}
        />
      </Card>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {result && (
        <Card style={{ borderLeftWidth: 4, borderLeftColor: RISK_COLORS[result.riskLevel], gap: spacing[2] }}>
          <Text style={[styles.resultTitle, { color: RISK_COLORS[result.riskLevel] }]}>{RISK_LABELS[result.riskLevel]}</Text>
          <Text style={styles.resultBody}>{result.guidance}</Text>
          {result.indicators.length > 0 && (
            <View style={styles.indicatorList}>
              {result.indicators.map((ind, i) => (
                <Text key={i} style={styles.indicatorText}>
                  • {ind}
                </Text>
              ))}
            </View>
          )}
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16], gap: spacing[3] },
  helperText: { fontSize: fontSize.sm, color: colors.muted },
  formCard: { gap: spacing[3] },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[3],
    fontSize: fontSize.sm,
    color: colors.ink,
  },
  textarea: { minHeight: 120 },
  error: { color: colors.dangerStrong, fontSize: fontSize.sm, textAlign: 'center' },
  resultCard: { borderLeftWidth: 4, gap: spacing[2] },
  resultTitle: { fontSize: fontSize.md, fontWeight: '700' },
  resultBody: { fontSize: fontSize.sm, color: colors.ink },
  indicatorList: { gap: spacing[1] },
  indicatorText: { fontSize: fontSize.xs, color: colors.muted },
});
