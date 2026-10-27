import { Stack } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, spacing } from '../../constants/theme';

/**
 * Spec calls for a "Payment Activity" screen under Driver Mode. The backend
 * (MoMoRideController / MoMoRideService) has no endpoint that lists a
 * driver's received taxi payments — only the payer's side is queryable
 * (payment requests via /momoride/payment-requests/me). Rather than invent
 * an endpoint or fake data, this screen says so plainly. Once the backend
 * adds something like `GET /api/momoride/payments/driver`, wire it in here.
 */
export default function DriverPaymentActivityScreen() {
  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ headerShown: true, title: 'Payment Activity', headerStyle: { backgroundColor: colors.paper } }} />
      <View style={styles.container}>
        <Text style={styles.title}>Not available yet</Text>
        <Text style={styles.body}>
          The backend doesn't currently have a way to list payments a driver has received — only the payer's side is
          queryable right now. This screen will show your payment history here once that's added.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing[6],
  },
  title: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: spacing[2],
  },
  body: {
    fontSize: fontSize.sm,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
});
