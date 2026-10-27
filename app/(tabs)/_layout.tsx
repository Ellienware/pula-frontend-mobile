import { useQuery } from '@tanstack/react-query';
import { Redirect, router, Tabs } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../components/Icon';
import { HeaderBackButton } from '../../components/HeaderBackButton';
import { LoadingState } from '../../components/States';
import { colors, fontSize, radius, shadow, touch } from '../../constants/theme';
import { useAuth } from '../../hooks/useAuth';
import { notificationApi } from '../../services/assistantApi';

/** Height of the tab bar content, excluding the bottom safe-area inset (added at render time so it fits every device). */
const TAB_CONTENT_HEIGHT = 56;

function tabIcon(name: IconName) {
  return function TabBarIcon({ focused }: { focused: boolean }) {
    // Active = text-safe green (5.4:1 on white); inactive = muted charcoal grey. The focused tab also gets a heavier stroke,
    // so the active state is not carried by colour alone.
    return <Icon name={name} size={24} color={focused ? colors.textGreen : colors.muted} strokeWidth={focused ? 2.4 : 1.8} />;
  };
}

/**
 * Five destinations: Home, Market, Ride, Savings, My PULA.
 *  - Savings is the existing `circles` route, retitled; it hosts circles, stokvels, Save-to-Buy and PULA Future.
 *  - My PULA is the existing `profile` route, widened into the account hub: wallet, Money Confidence, notifications, help,
 *    settings, and (only for people who have one) the business workspace.
 * `money` and `activity` stay as routes (so every existing deep link still works) but are no longer tabs.
 */
export default function TabsLayout() {
  const { isAuthenticated, isLoading } = useAuth();
  const insets = useSafeAreaInsets();
  const unread = useQuery({ queryKey: ['notifications-unread'], queryFn: notificationApi.unreadCount, enabled: isAuthenticated, retry: false });

  if (isLoading) return <LoadingState />;
  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;

  const unreadCount = unread.data?.unread ?? 0;
  const tabBarHeight = TAB_CONTENT_HEIGHT + insets.bottom;

  return (
    <View style={styles.flex}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.textGreen,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line, height: tabBarHeight, paddingTop: 6, paddingBottom: Math.max(insets.bottom, 6) },
          tabBarLabelStyle: styles.tabLabel,
          tabBarHideOnKeyboard: true,
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: tabIcon('home'), tabBarAccessibilityLabel: 'Home' }} />
        <Tabs.Screen name="market/index" options={{ title: 'Market', tabBarIcon: tabIcon('market'), tabBarAccessibilityLabel: 'Market' }} />
        <Tabs.Screen name="ride/index" options={{ title: 'Ride', tabBarIcon: tabIcon('ride'), tabBarAccessibilityLabel: 'Ride' }} />
        <Tabs.Screen name="circles/index" options={{ title: 'Savings', tabBarIcon: tabIcon('savings'), tabBarAccessibilityLabel: 'Savings' }} />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'My PULA',
            tabBarIcon: tabIcon('user'),
            tabBarAccessibilityLabel: unreadCount > 0 ? `My PULA, ${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}` : 'My PULA',
            tabBarBadge: unreadCount > 0 ? (unreadCount > 9 ? '9+' : unreadCount) : undefined,
            tabBarBadgeStyle: { backgroundColor: colors.dangerStrong, color: colors.white },
          }}
        />

        {/* Pushed on top of the tabs rather than shown as their own tab. Kept as routes so existing links still work. */}
        <Tabs.Screen name="circles/create" options={{ href: null }} />
        <Tabs.Screen name="market/cart" options={{ href: null }} />
        <Tabs.Screen name="market/orders" options={{ href: null }} />
        {/* These two are opened from My PULA / the Home bell, so they get a real header with a back button. */}
        <Tabs.Screen name="money/index" options={{ href: null, headerShown: true, title: 'Money Confidence', headerLeft: () => <HeaderBackButton />, headerStyle: { backgroundColor: colors.paper } }} />
        <Tabs.Screen name="activity" options={{ href: null, headerShown: true, title: 'Notifications', headerLeft: () => <HeaderBackButton />, headerStyle: { backgroundColor: colors.paper } }} />
      </Tabs>

      {/* PULA AI is reachable globally without cluttering the tab bar. Offset follows the real tab-bar height and safe area. */}
      <Pressable
        onPress={() => router.push('/ask-pula')}
        style={[styles.askFab, { bottom: tabBarHeight + 16 }]}
        accessibilityRole="button"
        accessibilityLabel="Ask PULA AI"
        accessibilityHint="Opens the PULA assistant"
        hitSlop={6}
      >
        <Icon name="message" size={24} color={colors.white} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tabLabel: { fontSize: fontSize.xs, fontWeight: '600' },
  askFab: {
    position: 'absolute',
    right: 18,
    width: touch.min + 10,
    height: touch.min + 10,
    borderRadius: radius.full,
    backgroundColor: colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.lg,
  },
});
