import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, spacing } from '../constants/theme';
import { Button } from './Button';

interface State { failed: boolean }

/** A render error in any screen shows a recoverable message instead of a blank screen. Never shows technical detail. */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('PULA render error:', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View style={styles.wrap} accessibilityRole="alert">
        <Text style={styles.title}>Something went wrong on this screen</Text>
        <Text style={styles.body}>Nothing was charged or changed by this error. You can try again, or go back to your home screen.</Text>
        <Button label="Try again" onPress={() => this.setState({ failed: false })} />
        <Button
          label="Go to home"
          variant="secondary"
          onPress={() => {
            this.setState({ failed: false });
            router.replace('/(tabs)');
          }}
          style={{ marginTop: spacing[3] }}
        />
      </View>
    );
  }
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'center', padding: spacing[6], backgroundColor: colors.paper, gap: spacing[3] },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink },
  body: { fontSize: fontSize.sm, color: colors.ink, lineHeight: 20 },
});
