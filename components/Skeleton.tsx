import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../constants/theme';

/** Placeholder block shown while data loads. Never stands in for real data; pulses only when reduce-motion is off. */
export function Skeleton({ height = 16, width = '100%', style }: { height?: number; width?: number | `${number}%`; style?: object }) {
  const opacity = useRef(new Animated.Value(0.55)).current;
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((v) => mounted && setReduce(v)).catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.55, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduce]);

  return <Animated.View style={[styles.block, { height, width, opacity: reduce ? 0.7 : opacity }, style]} />;
}

/** A few card-shaped placeholders. Announced once as "Loading" rather than as many empty elements. */
export function SkeletonList({ rows = 3, label = 'Loading' }: { rows?: number; label?: string }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={{ gap: spacing[3] }}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={styles.card}>
          <Skeleton height={16} width="55%" />
          <Skeleton height={12} width="85%" style={{ marginTop: spacing[2] }} />
          <Skeleton height={12} width="40%" style={{ marginTop: spacing[2] }} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { backgroundColor: colors.lineStrong, borderRadius: radius.sm },
  card: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: spacing[4] },
});
