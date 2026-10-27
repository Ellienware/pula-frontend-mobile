import { router, Stack } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { Card } from '../../components/Card';
import { DemoPaymentNotice } from '../../components/DemoPaymentNotice';
import { RequireAdmin } from '../../components/RequireAdmin';
import { colors, fontSize, spacing } from '../../constants/theme';

/** Admin landing. Mobile covers account management; the finance, services and wallet consoles stay on the web. */
export default function AdminHubScreen() {
  return (
    <RequireAdmin>
      <Stack.Screen options={{ headerShown: true, title: 'Administration', headerStyle: { backgroundColor: colors.paper } }} />
      <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
        <Text style={styles.muted}>Actions here affect other people's accounts.</Text>
        <DemoPaymentNotice kind="payout" />
        <Pressable onPress={() => router.push('/admin/users')} accessibilityRole="button">
          <Card>
            <Text style={styles.h}>Users</Text>
            <Text style={styles.muted}>See accounts and suspend or reactivate them.</Text>
          </Card>
        </Pressable>
        <Card sunken>
          <Text style={styles.h}>Finance, services and wallet consoles</Text>
          <Text style={styles.muted}>These larger tables are available on the PULA web app.</Text>
        </Card>
      </ScrollView>
    </RequireAdmin>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  content: { padding: spacing[5], gap: spacing[3] },
  h: { fontSize: fontSize.md, fontWeight: '700', color: colors.ink },
  muted: { fontSize: fontSize.sm, color: '#6b6b69' },
});
