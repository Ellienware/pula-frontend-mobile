import { Link, router } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../components/Button';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { useAuth } from '../../hooks/useAuth';
import { ApiError, NetworkError } from '../../lib/apiClient';

export default function RegisterScreen() {
  const { register } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const canSubmit =
    fullName.trim().length > 0 &&
    email.trim().length > 0 &&
    phoneNumber.trim().length > 0 &&
    password.length >= 8 &&
    !loading;

  const handleSubmit = async () => {
    setError(null);
    setLoading(true);
    try {
      await register({
        fullName: fullName.trim(),
        email: email.trim(),
        phoneNumber: phoneNumber.trim(),
        password,
      });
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
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Create your account</Text>
        <Text style={styles.subtitle}>Join circles, shop the market, and pay for rides — all in one app.</Text>

        <View style={styles.form}>
          <Text style={styles.label}>Full name</Text>
          <TextInput accessibilityLabel="Full name" style={styles.input} value={fullName} onChangeText={setFullName} placeholder="Jane Doe" placeholderTextColor={colors.muted2} textContentType="name" />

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

          <Text style={styles.label}>Phone number</Text>
          <TextInput accessibilityLabel="Phone number"
            style={styles.input}
            value={phoneNumber}
            onChangeText={setPhoneNumber}
            placeholder="+27 71 234 5678"
            placeholderTextColor={colors.muted2}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
          />

          <Text style={styles.label}>Password</Text>
          <TextInput accessibilityLabel="Password"
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="At least 8 characters"
            placeholderTextColor={colors.muted2}
            secureTextEntry
            textContentType="newPassword"
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Button label="Create Account" onPress={handleSubmit} disabled={!canSubmit} loading={loading} fullWidth size="lg" style={{ marginTop: spacing[4] }} />

          <Link href="/(auth)/login" style={styles.link}>
            Already have an account? Log in
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing[6],
  },
  title: {
    fontSize: fontSize.xl,
    fontWeight: '800',
    color: colors.ink,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: fontSize.sm,
    color: colors.muted,
    textAlign: 'center',
    marginTop: spacing[2],
    marginBottom: spacing[6],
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
