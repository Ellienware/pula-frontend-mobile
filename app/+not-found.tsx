import { router, Stack, usePathname } from 'expo-router';
import React from 'react';
import { EmptyState } from '../components/States';
import { colors } from '../constants/theme';
import { View } from 'react-native';

/** Any unknown link or screen lands here instead of a blank page. */
export default function NotFoundScreen() {
  const pathname = usePathname();
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper, justifyContent: 'center' }}>
      <Stack.Screen options={{ headerShown: true, title: 'Not found' }} />
      <EmptyState
        title="We couldn't find that screen"
        description={`There is nothing at ${pathname}. The link may be old or mistyped.`}
        actionLabel="Go to home"
        onAction={() => router.replace('/(tabs)')}
      />
    </View>
  );
}
