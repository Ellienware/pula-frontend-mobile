import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { colors } from '../constants/theme';
import { useAuth } from '../hooks/useAuth';
import { EmptyState } from './States';

/** Hides admin screens from non-administrators. A convenience only: the server rejects every admin request from a non-admin. */
export function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (user?.role === 'ADMIN') return <>{children}</>;
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper, justifyContent: 'center' }}>
      <EmptyState title="Administrators only" description="This area is for PULA administrators." actionLabel="Go to home" onAction={() => router.replace('/(tabs)')} />
    </View>
  );
}
