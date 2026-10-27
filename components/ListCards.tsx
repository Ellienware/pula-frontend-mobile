import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../constants/theme';
import { Card } from './Card';
import { MoneyDisplay, formatMoney } from './MoneyDisplay';
import { ProgressBar } from './ProgressBar';
import { resolveImageUrl } from '../lib/imageUrl';
import type { CircleResponse, ProductResponse, RideResponse } from '../types/api';

const circleTypeLabel: Record<string, string> = {
  SAVINGS_GOAL: 'Savings Goal',
  ROTATING: 'Rotating',
  EXPENSE_POOL: 'Expense Pool',
  STOKVEL: 'Stokvel',
};

export function CircleCard({ circle, onPress }: { circle: CircleResponse; onPress: () => void }) {
  const percent = circle.progressPercent ?? 0;
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      <Card style={styles.circleCard}>
        <View style={styles.circleHeaderRow}>
          <Text style={styles.circleName} numberOfLines={1}>
            {circle.name}
          </Text>
          <Text style={styles.circleType}>{circleTypeLabel[circle.type] ?? circle.type}</Text>
        </View>
        <MoneyDisplay amount={circle.totalContributed} currency={circle.currency} size="lg" />
        {circle.goalAmount ? (
          <>
            <View style={{ height: spacing[2] }} />
            <ProgressBar percent={percent} />
            <Text style={styles.circleMeta}>
              {percent}% of {formatMoney(circle.goalAmount, circle.currency)}
            </Text>
          </>
        ) : null}
        <Text style={styles.circleMembers}>
          {circle.memberCount} member{circle.memberCount === 1 ? '' : 's'}
        </Text>
      </Card>
    </Pressable>
  );
}

export function ProductCard({ product, onPress }: { product: ProductResponse; onPress: () => void }) {
  const outOfStock = product.status === 'OUT_OF_STOCK' || (!product.isService && product.stock <= 0);

  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.productCardWrap}>
      <View style={styles.productImageWrap}>
        {product.imageUrls?.[0] ? (
          <Image source={{ uri: resolveImageUrl(product.imageUrls[0]) }} style={styles.productImage} resizeMode="cover" />
        ) : (
          <View style={[styles.productImage, styles.productImagePlaceholder]}>
            <Text style={styles.productImagePlaceholderText}>{product.name.slice(0, 1).toUpperCase()}</Text>
          </View>
        )}
        {outOfStock ? (
          <View style={styles.outOfStockBadge}>
            <Text style={styles.outOfStockText}>Out of stock</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.productName} numberOfLines={2}>
        {product.name}
      </Text>
      <MoneyDisplay amount={product.price} currency={product.currency} size="md" />
      <Text style={styles.productSeller} numberOfLines={1}>
        {product.businessName}
      </Text>
    </Pressable>
  );
}

export function RideCard({ ride, onPress }: { ride: RideResponse; onPress: () => void }) {
  const departure = new Date(ride.departureTime);
  const dateLabel = departure.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const timeLabel = departure.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      <Card style={styles.rideCard}>
        <View style={styles.rideRouteRow}>
          <Text style={styles.rideRoute} numberOfLines={1}>
            {ride.origin} → {ride.destination}
          </Text>
          <MoneyDisplay amount={ride.pricePerPassenger} currency={ride.currency} size="md" />
        </View>
        <Text style={styles.rideMeta}>
          {dateLabel} · {timeLabel} · {ride.driverName}
        </Text>
        <View style={styles.rideFooterRow}>
          <Text style={styles.rideSeats}>{ride.availableSeats} seat{ride.availableSeats === 1 ? '' : 's'} left</Text>
          <Text style={styles.rideStatus}>{ride.status}</Text>
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  circleCard: {
    gap: spacing[1],
  },
  circleHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  circleName: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.ink,
    flex: 1,
    marginRight: spacing[2],
  },
  circleType: {
    fontSize: fontSize.xs,
    color: colors.tealStrong,
    backgroundColor: colors.tealSoft,
    paddingHorizontal: spacing[2],
    paddingVertical: 3,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  circleMeta: {
    fontSize: fontSize.xs,
    color: colors.muted,
  },
  circleMembers: {
    fontSize: fontSize.xs,
    color: colors.muted,
    marginTop: spacing[1],
  },

  productCardWrap: {
    width: '48%',
  },
  productImageWrap: {
    aspectRatio: 1,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.cardSunken,
    marginBottom: spacing[2],
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  productImagePlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  productImagePlaceholderText: {
    fontSize: fontSize['2xl'],
    color: colors.muted2,
    fontWeight: '700',
  },
  outOfStockBadge: {
    position: 'absolute',
    top: spacing[2],
    left: spacing[2],
    backgroundColor: colors.ink,
    paddingHorizontal: spacing[2],
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  outOfStockText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: '700',
  },
  productName: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.ink,
    marginBottom: 2,
  },
  productSeller: {
    fontSize: fontSize.xs,
    color: colors.muted,
    marginTop: 2,
  },

  rideCard: {
    gap: spacing[1],
  },
  rideRouteRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rideRoute: {
    fontSize: fontSize.base,
    fontWeight: '700',
    color: colors.ink,
    flex: 1,
    marginRight: spacing[2],
  },
  rideMeta: {
    fontSize: fontSize.xs,
    color: colors.muted,
  },
  rideFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing[1],
  },
  rideSeats: {
    fontSize: fontSize.xs,
    color: colors.tealStrong,
    fontWeight: '600',
  },
  rideStatus: {
    fontSize: fontSize.xs,
    color: colors.muted,
  },
});
