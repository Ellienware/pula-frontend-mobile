import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fontSize, radius, spacing } from '../../../constants/theme';
import { Icon } from '../../../components/Icon';

export default function RideScreen() {
  const insets = useSafeAreaInsets();

  return (
    <ScrollView style={styles.flex} contentContainerStyle={[styles.container, { paddingTop: insets.top + spacing[4] }]}>
      <Text style={styles.title}>PULA Ride</Text>
      <Text style={styles.subtitle}>Pay for minibus taxis and manage your taxi activity.</Text>

      <View style={styles.actionsGrid}>
        <Pressable accessibilityRole="button" onPress={() => router.push('/ride/pay-taxi')} style={[styles.actionCard, styles.actionCardPrimary]}>
          <Icon name="ride" size={26} color={colors.ink} />
          <Text style={styles.actionTitlePrimary}>Pay Taxi</Text>
          <Text style={styles.actionSubtitlePrimary}>Enter a taxi code and pay instantly</Text>
        </Pressable>

        <Pressable accessibilityRole="button" onPress={() => router.push('/driver')} style={styles.actionCard}>
          <Icon name="user" size={26} color={colors.ink} />
          <Text style={styles.actionTitle}>Driver Mode</Text>
          <Text style={styles.actionSubtitle}>Manage your taxi payment services</Text>
        </Pressable>

        <Pressable onPress={() => router.push('/ride/receipts')} style={styles.actionCard} accessibilityRole="button">
          <Icon name="receipt" size={26} color={colors.ink} />
          <Text style={styles.actionTitle}>Receipts and history</Text>
          <Text style={styles.actionSubtitle}>See what was recorded for your payments</Text>
        </Pressable>
      </View>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { paddingHorizontal: spacing[5], paddingBottom: spacing[16] },
  title: {
    fontSize: fontSize.xl,
    fontWeight: '800',
    color: colors.ink,
  },
  subtitle: {
    fontSize: fontSize.sm,
    color: colors.muted,
    marginTop: 2,
    marginBottom: spacing[5],
  },
  actionsGrid: {
    gap: spacing[3],
    marginBottom: spacing[6],
  },
  actionCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing[5],
  },
  actionCardPrimary: {
    backgroundColor: colors.teal,
    borderColor: colors.teal,
  },
  actionGlyph: {
    fontSize: 28,
    marginBottom: spacing[2],
  },
  actionTitle: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.ink,
  },
  actionSubtitle: {
    fontSize: fontSize.xs,
    color: colors.muted,
    marginTop: 2,
  },
  actionTitlePrimary: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.white,
  },
  actionSubtitlePrimary: {
    fontSize: fontSize.xs,
    color: colors.tealSoft,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: spacing[3],
  },
  bookingText: {
    fontSize: fontSize.sm,
    color: colors.ink,
  },
});
