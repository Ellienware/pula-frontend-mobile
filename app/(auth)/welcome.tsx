import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { colors, fontSize, spacing } from '../../constants/theme';
import { ONBOARDING_STEPS } from '../../lib/guideContent';
import { clampStep } from '../../lib/onboardingState';
import { saveOnboardingSeen } from '../../lib/onboardingStorage';
import { useAuth } from '../../hooks/useAuth';

/** Three short welcome steps. States before sign-up that money in PULA is simulated. Skippable at any point. */
export default function WelcomeScreen() {
  const { isAuthenticated } = useAuth();
  const [index, setIndex] = useState(0);
  const total = ONBOARDING_STEPS.length;
  const step = ONBOARDING_STEPS[clampStep(index, total)];
  const last = index >= total - 1;

  const finish = async () => {
    await saveOnboardingSeen();
    // Signed-in users reopen this from Profile; send them back rather than to the login screen.
    router.replace(isAuthenticated ? '/(tabs)' : '/(auth)/login');
  };

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      <Text style={styles.brand} accessibilityElementsHidden importantForAccessibility="no">◎</Text>
      <Text style={styles.count} accessibilityLiveRegion="polite">Step {index + 1} of {total}</Text>
      <Text style={styles.title} accessibilityRole="header">{step.title}</Text>
      <Text style={styles.body}>{step.body}</Text>

      <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no">
        {ONBOARDING_STEPS.map((s, i) => <View key={s.id} style={[styles.dot, i === index && styles.dotOn]} />)}
      </View>

      <Button label={last ? 'Get started' : 'Next'} size="lg" fullWidth onPress={last ? finish : () => setIndex(index + 1)} />
      {index > 0 ? <Button label="Back" variant="ghost" onPress={() => setIndex(index - 1)} style={{ marginTop: spacing[2] }} /> : null}
      {!last ? <Button label="Skip" variant="ghost" onPress={finish} style={{ marginTop: spacing[2] }} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { flexGrow: 1, justifyContent: 'center', padding: spacing[6], gap: spacing[3] },
  brand: { fontSize: 44, textAlign: 'center', color: colors.ink },
  count: { textAlign: 'center', fontSize: fontSize.sm, color: '#6b6b69' },
  title: { fontSize: fontSize.xl, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  body: { fontSize: fontSize.md, color: colors.ink, lineHeight: 24, textAlign: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginVertical: spacing[3] },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#cfcfcd' },
  dotOn: { width: 22, backgroundColor: '#1f7a1e' },
});
