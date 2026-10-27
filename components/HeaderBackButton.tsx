import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { colors, touch } from '../constants/theme';
import { Icon } from './Icon';

/** Back button for hidden-tab screens, which have no stack header of their own. Falls back to Home if there is nothing to go back to. */
export function HeaderBackButton() {
  return (
    <Pressable
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
      accessibilityRole="button"
      accessibilityLabel="Back"
      hitSlop={8}
      style={styles.btn}
    >
      <Icon name="chevronLeft" size={24} color={colors.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({ btn: { minWidth: touch.min, minHeight: touch.min, alignItems: 'center', justifyContent: 'center' } });
