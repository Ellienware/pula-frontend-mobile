import { useNetInfo } from '@react-native-community/netinfo';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fontSize, spacing } from '../constants/theme';

/** Shown only when the device reports no connection (null = unknown, treated as online). */
export function OfflineBanner() {
  const { isConnected } = useNetInfo();
  const insets = useSafeAreaInsets();
  if (isConnected !== false) return null;
  return (
    <View style={[styles.banner, { paddingTop: insets.top + spacing[2] }]} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Text style={styles.text}>You're offline. Payments and changes won't go through until you're back online.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { backgroundColor: '#fbf1dc', paddingHorizontal: spacing[4], paddingVertical: spacing[2], borderBottomWidth: 1, borderBottomColor: '#e6c77e' },
  text: { color: '#8a5a00', fontSize: fontSize.sm },
});
