import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useMemo } from 'react';
import { Pressable, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';
import { EmptyState, ErrorState } from '../../components/States';
import { SkeletonList } from '../../components/Skeleton';
import { colors, fontSize, radius, spacing, touch } from '../../constants/theme';
import { groupNotifications } from '../../lib/notificationGroups';
import { notificationApi } from '../../services/assistantApi';
import type { NotificationResponse } from '../../types/api';

/**
 * Notifications: the backend's cross-app feed (payments, orders, circle invitations, etc). It is intentionally NOT a merged
 * view of every circle's activity log: the backend exposes that per circle only, and there is no endpoint to aggregate it.
 * Opened from the Home bell or My PULA; the header (set in the tab layout) provides the title and a back button.
 */
export default function NotificationsScreen() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['notifications'], queryFn: () => notificationApi.list() });

  const markRead = useMutation({
    mutationFn: (id: string) => notificationApi.markRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
    },
  });

  const sections = useMemo(() => groupNotifications(query.data?.content, new Date()), [query.data]);

  if (query.isLoading) return <View style={styles.pad}><SkeletonList rows={4} label="Loading notifications" /></View>;
  if (query.isError) return <ErrorState message="We couldn't load your notifications." onRetry={query.refetch} error={query.error} />;

  return (
    <SectionList
      style={styles.flex}
      sections={sections}
      keyExtractor={(n) => n.id}
      contentContainerStyle={styles.content}
      stickySectionHeadersEnabled={false}
      refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={query.refetch} />}
      renderSectionHeader={({ section }) => <Text style={styles.section} accessibilityRole="header">{section.title}</Text>}
      renderItem={({ item }) => <NotificationRow notification={item} onPress={() => !item.read && markRead.mutate(item.id)} />}
      ItemSeparatorComponent={() => <View style={{ height: spacing[2] }} />}
      ListEmptyComponent={<EmptyState title="Nothing yet" description="Payments, orders and circle updates will show up here." />}
    />
  );
}

function NotificationRow({ notification, onPress }: { notification: NotificationResponse; onPress: () => void }) {
  const unread = !notification.read;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${unread ? 'New. ' : ''}${notification.message}. ${new Date(notification.createdAt).toLocaleString()}`}
      accessibilityHint={unread ? 'Marks it as read' : undefined}
      style={[styles.row, unread && styles.rowUnread]}
    >
      <View style={{ flex: 1 }}>
        {unread ? <Text style={styles.newTag}>New</Text> : null}
        <Text style={[styles.message, unread && styles.messageUnread]}>{notification.message}</Text>
        <Text style={styles.time}>{new Date(notification.createdAt).toLocaleString()}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  pad: { padding: spacing[5] },
  content: { padding: spacing[5], paddingBottom: spacing[16], flexGrow: 1 },
  section: { fontSize: fontSize.sm, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: spacing[3], marginBottom: spacing[2] },
  row: { minHeight: touch.min, backgroundColor: colors.card, borderRadius: radius.md, padding: spacing[3], borderWidth: 1, borderColor: colors.line },
  rowUnread: { backgroundColor: colors.goldSoft, borderColor: colors.textGreen },
  newTag: { alignSelf: 'flex-start', fontSize: fontSize.xs, fontWeight: '800', color: colors.textGreen, marginBottom: 2 },
  message: { fontSize: fontSize.sm, color: colors.ink },
  messageUnread: { fontWeight: '700' },
  time: { fontSize: fontSize.xs, color: colors.muted, marginTop: 2 },
});
