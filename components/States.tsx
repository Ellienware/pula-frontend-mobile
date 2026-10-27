import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, spacing } from '../constants/theme';
import { Button } from './Button';
import { ApiError, NetworkError } from '../lib/apiClient';
import { describeFailure } from '../lib/errorView';

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.gold} size="large" />
      <Text style={styles.loadingLabel}>{label}</Text>
    </View>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <View style={styles.center}>
      {icon}
      <Text style={styles.emptyTitle}>{title}</Text>
      {description ? <Text style={styles.emptyDescription}>{description}</Text> : null}
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} variant="secondary" style={{ marginTop: spacing[4] }} />
      ) : null}
    </View>
  );
}

/**
 * Never renders raw error.message from an unexpected exception — that could
 * leak internal details. Pass a human `message` explicitly; the backend's
 * own error responses are already user-safe (see GlobalExceptionHandler),
 * so it's fine to surface those directly when available.
 */
export function ErrorState({
  message,
  onRetry,
  error,
}: {
  message: string;
  onRetry?: () => void;
  /** The error from the failed query/mutation. When given, permission, not-found, offline and similar cases get specific wording. */
  error?: unknown;
}) {
  const view = describeFailure({
    status: error instanceof ApiError ? error.status : null,
    network: error instanceof NetworkError,
  });
  const title = view.kind === 'unknown' ? 'Something went wrong' : view.title;
  const text = view.message ?? message;
  return (
    <View style={styles.center} accessibilityRole="alert">
      <Text style={styles.errorTitle}>{title}</Text>
      <Text style={styles.emptyDescription}>{text}</Text>
      {onRetry && view.retryable ? <Button label="Try Again" onPress={onRetry} variant="secondary" style={{ marginTop: spacing[4] }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing[10],
    paddingHorizontal: spacing[6],
  },
  loadingLabel: {
    marginTop: spacing[3],
    color: colors.muted,
    fontSize: fontSize.sm,
  },
  emptyTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.ink,
    marginTop: spacing[3],
    textAlign: 'center',
  },
  emptyDescription: {
    fontSize: fontSize.sm,
    color: colors.muted,
    marginTop: spacing[1],
    textAlign: 'center',
  },
  errorTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.dangerStrong,
    textAlign: 'center',
  },
});
