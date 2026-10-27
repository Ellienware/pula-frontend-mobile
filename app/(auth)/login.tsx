import { Link, router } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../components/Button';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { useAuth } from '../../hooks/useAuth';
import { consumeSessionExpired } from '../../lib/sessionNotice';
import { ApiError, NetworkError } from '../../lib/apiClient';

export default function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // True only when a 401 mid-session sent the user here; shown once so they know why they were signed out.
  const [sessionEnded] = useState(() => consumeSessionExpired());

  const canSubmit = email.trim().length > 0 && password.length > 0 && !loading;

  const handleSubmit = async () => {
    setError(null);
    setLoading(true);
    try {
      await login({ email: email.trim(), password });
      router.replace('/(tabs)');
    } catch (err) {
      if (err instanceof ApiError) setError(err.message);
      else if (err instanceof NetworkError) setError(err.message);
      else setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.brand}>
          <View style={styles.logoMark}>
            <Text style={styles.logoMarkText}>P</Text>
          </View>
          <Text style={styles.brandTitle}>PULA</Text>
          <Text style={styles.brandSubtitle}>Save. Shop. Move. Grow.</Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.label}>Email</Text>
          <TextInput accessibilityLabel="Email"
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor={colors.muted2}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
          />

          <Text style={styles.label}>Password</Text>
          <TextInput accessibilityLabel="••••••••"
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            placeholderTextColor={colors.muted2}
            secureTextEntry
            textContentType="password"
          />

          {sessionEnded && !error ? (
            <Text style={styles.sessionNotice} accessibilityRole="alert">Your session ended, so you've been signed out. Please log in again. Nothing was changed.</Text>
          ) : null}
          {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}

          <Button label="Log In" onPress={handleSubmit} disabled={!canSubmit} loading={loading} fullWidth size="lg" style={{ marginTop: spacing[4] }} />

          <Link href="/(auth)/register" style={styles.link}>
            New to PULA? Create an account
          </Link>
          <Link href="/(auth)/welcome" style={styles.link}>
            How PULA works
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  sessionNotice: { backgroundColor: colors.warningSoft, color: colors.ink, padding: spacing[3], borderRadius: radius.md, borderWidth: 1, borderColor: colors.warning, fontSize: fontSize.sm, marginTop: spacing[3] },
  flex: { flex: 1, backgroundColor: colors.paper },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing[6],
  },
  brand: {
    alignItems: 'center',
    marginBottom: spacing[10],
  },
  logoMark: {
    width: 64,
    height: 64,
    borderRadius: radius.lg,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing[3],
  },
  logoMarkText: {
    color: colors.ink,
    fontSize: fontSize['2xl'],
    fontWeight: '800',
  },
  brandTitle: {
    fontSize: fontSize['2xl'],
    fontWeight: '800',
    color: colors.ink,
  },
  brandSubtitle: {
    fontSize: fontSize.sm,
    color: colors.muted,
    marginTop: spacing[1],
    textAlign: 'center',
  },
  form: {
    gap: spacing[1],
  },
  label: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.ink,
    marginTop: spacing[3],
    marginBottom: spacing[1],
  },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: spacing[4],
    paddingVertical: 12,
    fontSize: fontSize.base,
    backgroundColor: colors.card,
    color: colors.ink,
  },
  error: {
    color: colors.dangerStrong,
    fontSize: fontSize.sm,
    marginTop: spacing[3],
  },
  link: {
    textAlign: 'center',
    color: colors.tealStrong,
    fontSize: fontSize.sm,
    fontWeight: '600',
    marginTop: spacing[5],
  },
});
