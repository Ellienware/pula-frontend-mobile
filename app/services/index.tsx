import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { paymentStatusLabel } from '../../lib/statusLabels';
import { Stack } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { formatMoney } from '../../components/MoneyDisplay';
import { ErrorState, LoadingState } from '../../components/States';
import { colors, fontSize, spacing } from '../../constants/theme';
import { servicesApi } from '../../services/servicesApi';
import { resolveImageUrl } from '../../lib/imageUrl';
import {
  clearActiveSaveToBuy,
  getActiveSaveToBuy,
} from '../../services/saveToBuyContext';
import {
  MATERIALS_LABELS,
  PRICING_LABELS,
} from '../../types/services';
import type {
  ServiceInsights,
  ServiceListing,
} from '../../types/services';

type Tab = 'discover' | 'requests' | 'bookings';

const newKey = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const message = (e: unknown) =>
  e instanceof Error ? e.message : 'Something went wrong';

/**
 * Customer side of PULA Market - Services.
 * Prices and totals come from the server.
 * The app never sends an amount.
 * Accepting a quote, booking and paying are always explicit taps.
 */
export default function ServicesScreen() {
  const qc = useQueryClient();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);

  const [tab, setTab] = useState<Tab>('discover');
  const [q, setQ] = useState('');
  const [area, setArea] = useState('');
  const [requesting, setRequesting] = useState<ServiceListing | null>(null);
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [explain, setExplain] = useState<Record<string, ServiceInsights>>({});
  const [walletBusy, setWalletBusy] = useState(false);

  const results = useQuery({
    queryKey: ['svc-search', q, area],
    queryFn: () => servicesApi.search({ q, area }),
  });

  const requests = useQuery({
    queryKey: ['svc-requests'],
    queryFn: servicesApi.myRequests,
  });

  const bookings = useQuery({
    queryKey: ['svc-bookings'],
    queryFn: servicesApi.myBookings,
  });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['svc-requests'] });
    void qc.invalidateQueries({ queryKey: ['svc-bookings'] });
  };

  const run = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => {
      setNotice(null);
      refresh();
    },
    onError: (e) => setNotice(message(e)),
  });

  async function pay(id: string) {
    try {
      const active = getActiveSaveToBuy('SERVICE');
      const s = await servicesApi.pay(id, active?.id);

      if (active) clearActiveSaveToBuy();

      if (s.checkoutUrl) {
        await Linking.openURL(s.checkoutUrl);
      }

      refresh();
    } catch (e) {
      setNotice(message(e));
    }
  }

  // SIMULATED demo-wallet payment.
  // No real money moves and the provider is not paid in the real world.
  async function payFromWallet(id: string) {
    if (walletBusy) return;

    setWalletBusy(true);

    try {
      const active = getActiveSaveToBuy('SERVICE');
      const s = await servicesApi.walletStart(id, active?.id);

      if (active) clearActiveSaveToBuy();

      const ok = await new Promise<boolean>((resolve) =>
        Alert.alert(
          'Pay from demo wallet?',
          `Pay ${formatMoney(s.amount, s.currency)} from your DEMO wallet. Simulated funds only: no real money moves and the provider is not paid in the real world.`,
          [
            {
              text: 'Cancel',
              style: 'cancel',
              onPress: () => resolve(false),
            },
            {
              text: 'Confirm',
              onPress: () => resolve(true),
            },
          ],
          {
            cancelable: true,
            onDismiss: () => resolve(false),
          },
        ),
      );

      if (ok) {
        const r = await servicesApi.walletPay(id, s.amount);

        if (!r.paid) {
          setNotice(
            'The payment is not confirmed yet. Check the booking status shortly.',
          );
        }
      }

      refresh();
    } catch (e) {
      setNotice(message(e));
    } finally {
      setWalletBusy(false);
    }
  }

  if (results.isLoading && tab === 'discover') {
    return <LoadingState />;
  }

  if (results.isError) {
    return (
      <ErrorState
        message={message(results.error)}
        onRetry={() => results.refetch()}
      />
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Services' }} />

      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={
            Platform.OS === 'ios' ? 'interactive' : 'on-drag'
          }
          onContentSizeChange={() => {
            if (requesting) {
              scrollRef.current?.scrollToEnd({ animated: true });
            }
          }}
          contentContainerStyle={[
            styles.content,
            { paddingTop: insets.top + spacing[3] },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={false}
              onRefresh={refresh}
            />
          }
        >
          {notice && <Text style={styles.error}>{notice}</Text>}

          <View style={styles.row}>
            {(['discover', 'requests', 'bookings'] as Tab[]).map((t) => (
              <Button
                key={t}
                label={
                  t === 'discover'
                    ? 'Find'
                    : t === 'requests'
                      ? 'Requests'
                      : 'Bookings'
                }
                variant={tab === t ? 'primary' : 'secondary'}
                onPress={() => setTab(t)}
                style={styles.tabButton}
              />
            ))}
          </View>

          {tab === 'discover' && (
            <>
              <TextInput
                accessibilityLabel="Search services"
                style={styles.input}
                placeholderTextColor={colors.muted2}
                placeholder="Search services"
                value={q}
                onChangeText={setQ}
              />

              <TextInput
                accessibilityLabel="Area"
                style={styles.input}
                placeholderTextColor={colors.muted2}
                placeholder="Area (e.g. Soweto)"
                value={area}
                onChangeText={setArea}
              />

              {results.data?.content.length === 0 && (
                <Text style={styles.muted}>No services match.</Text>
              )}

              {results.data?.content.map((l) => (
                <Card key={l.id}>
                  <ServiceListingImage
                    imageUrls={l.imageUrls}
                    name={l.name}
                  />

                  <Text style={styles.h}>{l.name}</Text>

                  <Text style={styles.row2}>
                    {l.businessName}
                    {l.providerVerification === 'VERIFIED'
                      ? ' · Verified'
                      : ''}
                  </Text>

                  <Text style={styles.muted}>
                    {l.categoryName} · {PRICING_LABELS[l.pricingModel]}
                    {l.price != null
                      ? ` ${formatMoney(l.price, l.currency)}`
                      : ''}{' '}
                    · {MATERIALS_LABELS[l.materialsResponsibility]}
                  </Text>

                  <Text style={styles.muted}>
                    {l.ratingCount > 0
                      ? `${l.ratingAverage.toFixed(1)} (${l.ratingCount})`
                      : 'No reviews yet'}
                  </Text>

                  <Button
                    label="Request this service"
                    onPress={() => {
                      setDescription('');
                      setLocation('');
                      setNotice(null);
                      setRequesting(l);
                    }}
                  />
                </Card>
              ))}

              {requesting && (
                <Card>
                  <Text style={styles.h}>
                    Request: {requesting.name}
                  </Text>

                  <TextInput
                    accessibilityLabel="What do you need done?"
                    style={[styles.input, styles.descriptionInput]}
                    placeholderTextColor={colors.muted2}
                    placeholder="What do you need done?"
                    value={description}
                    onChangeText={setDescription}
                    multiline
                    textAlignVertical="top"
                    returnKeyType="next"
                  />

                  <TextInput
                    accessibilityLabel="Address / location"
                    style={styles.input}
                    placeholderTextColor={colors.muted2}
                    placeholder="Address / location"
                    value={location}
                    onChangeText={setLocation}
                    returnKeyType="done"
                  />

                  <Text style={styles.muted}>
                    The provider sends you a quote. Nothing is booked or
                    charged until you accept it.
                  </Text>

                  <Button
                    label="Send request"
                    disabled={
                      !description.trim() || !location.trim()
                    }
                    loading={run.isPending}
                    onPress={() => {
                      run.mutate(
                        () =>
                          servicesApi.createRequest({
                            listingId: requesting.id,
                            description: description.trim(),
                            location: location.trim(),
                            submit: true,
                            idempotencyKey: newKey(),
                          }),
                        {
                          onSuccess: () => {
                            setRequesting(null);
                            setDescription('');
                            setLocation('');
                            setTab('requests');
                          },
                        },
                      );
                    }}
                  />

                  <Button
                    label="Cancel"
                    variant="secondary"
                    onPress={() => {
                      setRequesting(null);
                      setDescription('');
                      setLocation('');
                    }}
                  />
                </Card>
              )}
            </>
          )}

          {tab === 'requests' && (
            <>
              {requests.data?.length === 0 && (
                <Text style={styles.muted}>No requests yet.</Text>
              )}

              {requests.data?.map((r) => (
                <Card key={r.id}>
                  <Text style={styles.h}>
                    {r.listingName} · {r.status}
                  </Text>

                  <Text style={styles.row2}>{r.businessName}</Text>

                  <Text>{r.description}</Text>

                  {r.quotes.map((qt) => (
                    <View key={qt.id}>
                      <Text style={styles.muted}>
                        Quote v{qt.versionNo} ·{' '}
                        {formatMoney(qt.total, qt.currency)} ({qt.status})
                        {' · labour '}
                        {formatMoney(qt.labourAmount, qt.currency)}
                        {qt.materialsAmount > 0
                          ? ` · materials ${formatMoney(
                              qt.materialsAmount,
                              qt.currency,
                            )}`
                          : ''}
                      </Text>

                      {qt.status === 'SUBMITTED' && (
                        <View style={styles.row}>
                          <Button
                            label="Accept"
                            loading={run.isPending}
                            onPress={() =>
                              run.mutate(() =>
                                servicesApi.acceptQuote(r.id, qt.id),
                              )
                            }
                          />

                          <Button
                            label="Decline"
                            variant="secondary"
                            onPress={() =>
                              run.mutate(() =>
                                servicesApi.rejectQuote(r.id, qt.id),
                              )
                            }
                          />
                        </View>
                      )}

                      <Button
                        label="Explain"
                        variant="ghost"
                        onPress={async () => {
                          try {
                            setExplain({
                              ...explain,
                              [qt.id]: await servicesApi.explainQuote(
                                r.id,
                                qt.id,
                              ),
                            });
                          } catch (e) {
                            setNotice(message(e));
                          }
                        }}
                      />

                      {explain[qt.id] && (
                        <View>
                          {explain[qt.id].points.map((p) => (
                            <Text key={p} style={styles.muted}>
                              • {p}
                            </Text>
                          ))}

                          <Text style={styles.muted}>
                            {explain[qt.id].notice}
                          </Text>
                        </View>
                      )}
                    </View>
                  ))}

                  {['DRAFT', 'SUBMITTED', 'QUOTED'].includes(r.status) && (
                    <Button
                      label="Cancel request"
                      variant="secondary"
                      onPress={() =>
                        run.mutate(() =>
                          servicesApi.cancelRequest(r.id),
                        )
                      }
                    />
                  )}
                </Card>
              ))}
            </>
          )}

          {tab === 'bookings' && (
            <>
              {bookings.data?.length === 0 && (
                <Text style={styles.muted}>No bookings yet.</Text>
              )}

              {bookings.data?.map((b) => (
                <Card key={b.id}>
                  <Text style={styles.h}>
                    {b.listingName} · {b.status}
                  </Text>

                  <Text style={styles.row2}>
                    {b.businessName} · {formatMoney(b.total, b.currency)}
                    {' · payment: '}
                    {paymentStatusLabel(b.paymentStatus).label}
                  </Text>

                  {b.status === 'COMPLETED' &&
                    b.paymentStatus !== 'PAID' && (
                      <>
                        <Button
                          label={
                            b.paymentStatus === 'PROCESSING'
                              ? 'Resume payment'
                              : `Pay ${formatMoney(b.total, b.currency)}`
                          }
                          onPress={() => pay(b.id)}
                        />

                        <Button
                          label={
                            walletBusy
                              ? 'Working…'
                              : 'Pay from demo wallet (simulated)'
                          }
                          variant="secondary"
                          onPress={() => payFromWallet(b.id)}
                        />
                      </>
                    )}

                  {['BOOKED', 'IN_PROGRESS'].includes(b.status) &&
                    b.paymentStatus === 'UNPAID' && (
                      <Button
                        label="Cancel booking"
                        variant="secondary"
                        onPress={() =>
                          run.mutate(() =>
                            servicesApi.cancelBooking(
                              b.id,
                              'Cancelled by customer',
                            ),
                          )
                        }
                      />
                    )}

                  {b.canReview && (
                    <View style={styles.row}>
                      {[5, 4, 3, 2, 1].map((n) => (
                        <Button
                          key={n}
                          label={`${n}★`}
                          variant="secondary"
                          onPress={() =>
                            run.mutate(() =>
                              servicesApi.review(b.id, n, ''),
                            )
                          }
                        />
                      ))}
                    </View>
                  )}

                  {b.reviewed && (
                    <Text style={styles.muted}>Reviewed</Text>
                  )}
                </Card>
              ))}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}

function ServiceListingImage({
  imageUrls,
  name,
}: {
  imageUrls?: string[];
  name: string;
}) {
  const [failed, setFailed] = useState(false);

  const imageUrl = imageUrls?.find(
    (url) => typeof url === 'string' && url.trim().length > 0,
  );

  if (!imageUrl || failed) {
    return (
      <View style={styles.serviceImageFallback}>
        <Text style={styles.serviceImageInitial}>
          {name?.charAt(0)?.toUpperCase() || 'S'}
        </Text>
      </View>
    );
  }

  return (
    <Image
      source={{ uri: resolveImageUrl(imageUrl) }}
      style={styles.serviceImage}
      resizeMode="cover"
      onError={() => setFailed(true)}
      accessibilityLabel={`${name} service image`}
    />
  );
}

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
  },
  serviceImage: {
    width: '100%',
    height: 150,
    borderRadius: 10,
    marginBottom: spacing[2],
    backgroundColor: colors.cardSunken,
  },
  serviceImageFallback: {
    width: '100%',
    height: 110,
    borderRadius: 10,
    marginBottom: spacing[2],
    backgroundColor: colors.cardSunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceImageInitial: {
    fontSize: fontSize['2xl'],
    fontWeight: '700',
    color: colors.muted,
  },
  content: {
    padding: spacing[4],
    paddingTop: spacing[3],
    paddingBottom: spacing[8],
    gap: spacing[3],
    flexGrow: 1,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    gap: spacing[2],
    width: '100%',
  },
  tabButton: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[3],
  },
  h: {
    fontSize: fontSize.lg,
    fontWeight: '700',
  },
  row2: {
    fontSize: fontSize.md,
  },
  muted: {
    fontSize: fontSize.sm,
    color: colors.muted,
  },
  error: {
    fontSize: fontSize.sm,
    color: colors.dangerStrong,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    padding: spacing[3],
    marginVertical: spacing[1],
    color: colors.ink,
    backgroundColor: colors.card,
    minHeight: 48,
    fontSize: fontSize.base,
  },
  descriptionInput: {
    minHeight: 100,
  },
});
