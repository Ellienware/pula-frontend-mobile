import { router } from 'expo-router';
import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { MATCH_LEVEL_LABELS, prettyToken, ratingLabel, type FoodOffer } from '../../types/food';
import { Badge, Card } from '../Card';
import { Button } from '../Button';
import { formatMoney } from '../MoneyDisplay';
import { resolveImageUrl } from '../../lib/imageUrl';

/**
 * One orderable meal at one place. Shows what a customer needs to compare — price, portion, sides,
 * reviews, collection/delivery, preparation time, distance, availability — and, when the meal was
 * matched to a search, why it matches and what differs. There is deliberately no "best" or
 * "cheapest" badge: PULA gives comparable details and the customer chooses.
 */
export function FoodOfferCard({
  offer,
  onAdd,
  adding = false,
  showCompare = true,
}: {
  offer: FoodOffer;
  /** Only offered for dishes with no extras to choose; others go through the restaurant's menu. */
  onAdd?: (offer: FoodOffer) => void;
  adding?: boolean;
  showCompare?: boolean;
}) {
  const [imageFailed, setImageFailed] = React.useState(false);
  const where = [offer.branchName, offer.area].filter(Boolean).join(' · ');
  const openMenu = () =>
    router.push(`/restaurant/${offer.businessId}${offer.branchId ? `?branch=${offer.branchId}` : ''}`);
  const openCompare = () =>
    router.push(
      offer.canonicalProductId
        ? `/market/food/compare?canonicalId=${offer.canonicalProductId}`
        : `/market/food/compare?productId=${offer.productId}`,
    );

  const includes = [offer.protein, offer.starch, ...offer.sides].filter(Boolean).map((t) => prettyToken(t)).join(', ');
  const getIt =
    [
      offer.collectionAvailable ? 'Collection' : null,
      offer.deliveryAvailable ? `PULA delivery${offer.deliveryFee != null ? ` ${formatMoney(offer.deliveryFee, offer.currency)}` : ''}` : null,
    ]
      .filter(Boolean)
      .join(' · ') || 'Ask the restaurant';

  return (
    <Card style={[styles.card, !offer.available && styles.unavailable] as never}>
      <View style={styles.headRow}>
        {offer.imageUrl && !imageFailed ? (
          <Image
            source={{ uri: resolveImageUrl(offer.imageUrl) }}
            style={styles.mealImage}
            resizeMode="cover"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <View style={[styles.mealImage, styles.mealImagePlaceholder]}>
            <Text style={styles.mealImageInitial}>{offer.name.slice(0, 1).toUpperCase()}</Text>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{offer.name}</Text>
          <Pressable onPress={openMenu} accessibilityRole="link">
            <Text style={styles.link}>{offer.businessName}</Text>
          </Pressable>
          {where ? <Text style={styles.muted}>{where}</Text> : null}
        </View>
        <Text style={styles.price}>{formatMoney(offer.price, offer.currency)}</Text>
      </View>

      {offer.matchLevel ? (
        <View style={[styles.match, offer.matchLevel === 'EXACT_MATCH' && styles.matchExact, offer.matchUncertain && styles.matchUncertain]}>
          <Badge
            label={MATCH_LEVEL_LABELS[offer.matchLevel]}
            fg={offer.matchLevel === 'EXACT_MATCH' ? colors.successStrong : colors.ink}
            bg={offer.matchLevel === 'EXACT_MATCH' ? colors.successSoft : colors.tealSoft}
          />
          {offer.matchReasons.length > 0 ? <Text style={styles.matchText}>{offer.matchReasons.join('. ')}</Text> : null}
          {offer.matchUncertain ? (
            <Text style={styles.muted}>Some details aren't stated by the restaurant, so check before ordering.</Text>
          ) : null}
        </View>
      ) : null}

      <View style={styles.facts}>
        <Fact label="Portion" value={offer.portionDescription || (offer.portionSize ? `${prettyToken(offer.portionSize)} portion` : 'Not stated')} />
        <Fact label="Includes" value={`${includes || 'Not stated'}${offer.hasExtras ? ' · extras available' : ''}`} />
        <Fact
          label="Reviews"
          value={`${ratingLabel(offer.itemRating, offer.itemRatingCount, offer.restaurantRating, offer.restaurantRatingCount)}${
            offer.itemRatingCount > 0 || offer.restaurantRatingCount > 0 ? ' · verified PULA orders' : ''
          }`}
        />
        <Fact label="Get it" value={getIt} />
        {offer.prepMinutes != null || offer.distanceKm != null ? (
          <Text style={styles.muted}>
            {offer.prepMinutes != null ? `About ${offer.prepMinutes} min to prepare` : ''}
            {offer.prepMinutes != null && offer.distanceKm != null ? ' · ' : ''}
            {offer.distanceKm != null ? `${offer.distanceKm} km away` : ''}
          </Text>
        ) : null}
        {offer.allergens.length > 0 ? <Fact label="Allergens" value={offer.allergens.map(prettyToken).join(', ')} /> : null}
      </View>

      {!offer.available ? <Badge label={offer.unavailableReason ?? 'Unavailable'} fg={colors.dangerStrong} bg={colors.dangerSoft} /> : null}

      <View style={styles.actions}>
        {offer.available && !offer.hasExtras && onAdd ? (
          <Button label="Add to cart" onPress={() => onAdd(offer)} loading={adding} />
        ) : null}
        <Button label={offer.hasExtras ? 'Choose extras & order' : 'View menu'} onPress={openMenu} variant="secondary" />
        {showCompare ? <Button label="Compare" onPress={openCompare} variant="ghost" /> : null}
      </View>
    </Card>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <Text style={styles.fact}>
      <Text style={styles.factLabel}>{label}: </Text>
      {value}
    </Text>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing[4], gap: spacing[2] },
  unavailable: { opacity: 0.65 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  mealImage: { width: 88, height: 88, borderRadius: radius.md, backgroundColor: colors.cardSunken },
  mealImagePlaceholder: { alignItems: 'center', justifyContent: 'center' },
  mealImageInitial: { fontSize: fontSize['2xl'], fontWeight: '700', color: colors.muted2 },
  name: { fontSize: fontSize.md, fontWeight: '700', color: colors.ink },
  link: { fontSize: fontSize.sm, color: colors.goldStrong, fontWeight: '600', marginTop: 2 },
  muted: { fontSize: fontSize.xs, color: colors.muted },
  price: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink },
  match: { backgroundColor: colors.cardSunken, borderRadius: radius.md, padding: spacing[3], gap: spacing[1] },
  matchExact: { backgroundColor: colors.successSoft },
  matchUncertain: { borderLeftWidth: 3, borderLeftColor: colors.warning },
  matchText: { fontSize: fontSize.sm, color: colors.ink },
  facts: { gap: 4 },
  fact: { fontSize: fontSize.sm, color: colors.muted },
  factLabel: { fontWeight: '600', color: colors.ink },
  actions: { gap: spacing[2], marginTop: spacing[2] },
});
