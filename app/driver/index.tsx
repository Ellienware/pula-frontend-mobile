import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../components/Button';
import { Badge, Card } from '../../components/Card';
import { DriverDeliveries } from '../../components/DriverDeliveries';
import { DriverPayouts } from '../../components/DriverPayouts';
import { PoolInvites } from '../../components/PoolInvites';
import { formatMoney } from '../../components/MoneyDisplay';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { colors, fontSize, radius, spacing, statusTone } from '../../constants/theme';
import { ApiError, NetworkError } from '../../lib/apiClient';
import { rideApi } from '../../services/rideApi';
import type { DriverResponse } from '../../types/api';

export default function DriverModeScreen() {
  const queryClient = useQueryClient();
  const driverQuery = useQuery({ queryKey: ['my-driver'], queryFn: rideApi.myDriver, retry: false });
  // Not-yet-registered vs a genuine load error look the same over HTTP (both
  // surface as ApiError) — but a fresh account with no driver record yet is
  // an expected state, not a failure, so it gets the registration form
  // instead of an error screen.
  const notRegistered = driverQuery.isError;

  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ headerShown: true, title: 'Driver Mode', headerStyle: { backgroundColor: colors.paper } }} />

      {driverQuery.isLoading ? (
        <LoadingState label="Loading driver info…" />
      ) : notRegistered || !driverQuery.data ? (
        <DriverRegistrationForm onRegistered={() => queryClient.invalidateQueries({ queryKey: ['my-driver'] })} />
      ) : (
        <DriverDashboard driver={driverQuery.data} />
      )}
    </View>
  );
}

function DriverRegistrationForm({ onRegistered }: { onRegistered: () => void }) {
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [makeModel, setMakeModel] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  const register = useMutation({
    mutationFn: () => rideApi.registerDriver({ registrationNumber: registrationNumber.trim(), makeModel: makeModel.trim() || undefined, pin }),
    onSuccess: onRegistered,
    onError: (err) => {
      if (err instanceof ApiError || err instanceof NetworkError) setError(err.message);
      else setError('Could not register as a driver.');
    },
  });

  const canSubmit = registrationNumber.trim().length > 0 && /^\d{4,6}$/.test(pin) && !register.isPending;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.heading}>Become a Driver</Text>
      <Text style={styles.description}>
        Register your taxi to start receiving payments and offering rides. No taxi association membership required.
      </Text>

      <Text style={styles.label}>Registration number</Text>
      <TextInput accessibilityLabel="Registration number" style={styles.input} value={registrationNumber} onChangeText={setRegistrationNumber} placeholder="e.g. ND 12 AB GP" placeholderTextColor={colors.muted2} autoCapitalize="characters" />

      <Text style={styles.label}>Make / model (optional)</Text>
      <TextInput accessibilityLabel="Make and model (optional)" style={styles.input} value={makeModel} onChangeText={setMakeModel} placeholder="e.g. Toyota Quantum" placeholderTextColor={colors.muted2} />

      <Text style={styles.label}>4–6 digit PIN</Text>
      <TextInput accessibilityLabel="••••" style={styles.input} value={pin} onChangeText={setPin} placeholder="••••" placeholderTextColor={colors.muted2} keyboardType="number-pad" secureTextEntry maxLength={6} />
      <Text style={styles.hint}>Used to authorize USSD payment actions from this taxi.</Text>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button label="Register as Driver" onPress={() => register.mutate()} disabled={!canSubmit} loading={register.isPending} fullWidth size="lg" style={{ marginTop: spacing[6] }} />
    </ScrollView>
  );
}

function DriverDashboard({ driver }: { driver: DriverResponse }) {
  const tone = statusTone(driver.status);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card style={{ marginBottom: spacing[4] }}>
        <View style={styles.dashHeaderRow}>
          <Text style={styles.dashName}>{driver.driverName}</Text>
          <Badge label={driver.status} fg={tone.fg} bg={tone.bg} />
        </View>
        {driver.taxi ? (
          <>
            <Text style={styles.taxiRegLabel}>Payment code</Text>
            <Text style={styles.paymentCode}>{driver.taxi.paymentCode}</Text>
            <Text style={styles.taxiMeta}>
              {driver.taxi.registrationNumber}
              {driver.taxi.makeModel ? ` · ${driver.taxi.makeModel}` : ''}
            </Text>
            <Text style={styles.taxiMeta}>Public ID: {driver.taxi.publicTaxiId}</Text>
          </>
        ) : (
          <Text style={styles.taxiMeta}>No taxi on file yet.</Text>
        )}
      </Card>

      <Pressable accessibilityRole="button" onPress={() => router.push('/driver/payment-activity')} style={styles.paymentActivityLink}>
        <Text style={styles.paymentActivityLinkText}>View Payment Activity ›</Text>
      </Pressable>

      <DriverDeliveries />
      <PoolInvites />
      <DriverPayouts />

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16] },
  heading: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.ink,
  },
  description: {
    fontSize: fontSize.sm,
    color: colors.muted,
    marginTop: spacing[1],
    marginBottom: spacing[4],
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
  hint: {
    fontSize: fontSize.xs,
    color: colors.muted,
    marginTop: spacing[1],
  },
  error: {
    color: colors.dangerStrong,
    fontSize: fontSize.sm,
    marginTop: spacing[3],
  },
  dashHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dashName: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.ink,
  },
  taxiRegLabel: {
    fontSize: fontSize.xs,
    color: colors.muted,
    textTransform: 'uppercase',
    marginTop: spacing[3],
  },
  paymentCode: {
    fontSize: fontSize['2xl'],
    fontWeight: '800',
    color: colors.goldStrong,
    letterSpacing: 2,
  },
  taxiMeta: {
    fontSize: fontSize.xs,
    color: colors.muted,
    marginTop: 2,
  },
  paymentActivityLink: {
    marginBottom: spacing[4],
  },
  paymentActivityLinkText: {
    color: colors.tealStrong,
    fontWeight: '700',
    fontSize: fontSize.sm,
  },
  sectionTitle: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.ink,
  },
});
