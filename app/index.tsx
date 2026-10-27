import { Redirect } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { LoadingState } from '../components/States';
import { useAuth } from '../hooks/useAuth';
import { colors } from '../constants/theme';
import { loadOnboardingSeen } from '../lib/onboardingStorage';

export default function Index() {
  const { isAuthenticated, isLoading } = useAuth();
  // null = still checking whether the welcome screens were seen on this device.
  const [seen, setSeen] = useState<boolean | null>(null);
  useEffect(() => {
    void loadOnboardingSeen().then(setSeen);
  }, []);

  if (isLoading || (!isAuthenticated && seen === null)) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.paper, justifyContent: 'center' }}>
        <LoadingState label="Getting things ready…" />
      </View>
    );
  }

  if (isAuthenticated) return <Redirect href="/(tabs)" />;
  return <Redirect href={seen ? '/(auth)/login' : '/(auth)/welcome'} />;
}
