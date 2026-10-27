import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { LoadingState } from '../../components/States';
import { JourneyCard } from '../../components/JourneyCard';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { ApiError, NetworkError } from '../../lib/apiClient';
import { BUSINESS_TYPE_LABELS, BUSINESS_REGISTRATION_STATUS_LABELS } from '../../lib/marketLabels';
import { marketApi } from '../../services/marketApi';
import type { BusinessType, BusinessCapability, BusinessRegistrationStatus } from '../../types/enums';
import { isFoodBusinessType } from '../../types/enums';
import { Icon } from '../../components/Icon';

const BUSINESS_TYPE_CHOICES: BusinessType[] = [
  'LOCAL_BUSINESS',
  'INFORMAL_TRADER',
  'FORMAL_RETAILER',
  'SERVICE_PROVIDER',
  'WHOLESALER_SUPPLIER',
  'OTHER_SMALL_BUSINESS',
  // PULA Food
  'RESTAURANT',
  'HOME_KITCHEN',
  'CAFE',
  'FAST_FOOD',
  'FOOD_VENDOR',
  'SPAZA',
  'BAKERY',
  'CATERING',
];
const CAPABILITY_CHOICES: { value: BusinessCapability; label: string }[] = [
  { value: 'CAN_SELL_TO_CONSUMERS', label: 'Sell to consumers' },
  { value: 'CAN_BUY_STOCK', label: 'Buy stock from suppliers' },
  { value: 'CAN_SUPPLY_BUSINESSES', label: 'Supply other businesses' },
  { value: 'CAN_MANAGE_DELIVERY_FLEET', label: 'Manage a delivery fleet' },
  { value: 'CAN_PROVIDE_SERVICES', label: 'Provide services' },
];
const REGISTRATION_STATUS_CHOICES: BusinessRegistrationStatus[] = [
  'NOT_REGISTERED',
  'REGISTRATION_IN_PROGRESS',
  'FORMALLY_REGISTERED',
];

/** Starting capabilities per business type — the owner can change them. */
const DEFAULT_CAPABILITIES: Record<string, BusinessCapability[]> = {
  LOCAL_BUSINESS: ['CAN_SELL_TO_CONSUMERS', 'CAN_BUY_STOCK'],
  INFORMAL_TRADER: ['CAN_SELL_TO_CONSUMERS', 'CAN_BUY_STOCK'],
  FORMAL_RETAILER: ['CAN_SELL_TO_CONSUMERS'],
  SERVICE_PROVIDER: ['CAN_PROVIDE_SERVICES', 'CAN_BUY_STOCK'],
  WHOLESALER_SUPPLIER: ['CAN_SUPPLY_BUSINESSES', 'CAN_MANAGE_DELIVERY_FLEET'],
  OTHER_SMALL_BUSINESS: ['CAN_SELL_TO_CONSUMERS'],
};

export default function SellerHubScreen() {
  const queryClient = useQueryClient();
  const businessQuery = useQuery({ queryKey: ['my-business'], queryFn: marketApi.myBusiness, retry: false });
  const notRegistered = businessQuery.isError;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [businessType, setBusinessType] = useState<BusinessType>('LOCAL_BUSINESS');
  const [location, setLocation] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [capabilities, setCapabilities] = useState<BusinessCapability[]>(['CAN_SELL_TO_CONSUMERS']);
  const [registrationStatus, setRegistrationStatus] = useState<BusinessRegistrationStatus>('NOT_REGISTERED');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [minimumOrderAmount, setMinimumOrderAmount] = useState('');
  const [deliveryFee, setDeliveryFee] = useState('');
  const [active, setActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function toggleCapability(capability: BusinessCapability) {
    setCapabilities((current) =>
      current.includes(capability) ? current.filter((c) => c !== capability) : [...current, capability],
    );
  }

  useEffect(() => {
    if (businessQuery.data) {
      setName(businessQuery.data.name);
      setDescription(businessQuery.data.description ?? '');
      setCategory(businessQuery.data.category);
      setBusinessType(businessQuery.data.businessType);
      setLocation(businessQuery.data.location ?? '');
      setContactPhone(businessQuery.data.contactPhone ?? '');
      setCapabilities(businessQuery.data.capabilities);
      setRegistrationStatus(businessQuery.data.registrationStatus);
      setRegistrationNumber(businessQuery.data.registrationNumber ?? '');
      setMinimumOrderAmount(businessQuery.data.minimumOrderAmount != null ? String(businessQuery.data.minimumOrderAmount) : '');
      setDeliveryFee(businessQuery.data.deliveryFee != null ? String(businessQuery.data.deliveryFee) : '');
      setActive(businessQuery.data.active);
    }
  }, [businessQuery.data]);

  const create = useMutation({
    mutationFn: () =>
      marketApi.createBusiness({
        name: name.trim(),
        description: description.trim() || undefined,
        category: category.trim(),
        businessType,
        location: location.trim() || undefined,
        contactPhone: contactPhone.trim() || undefined,
        capabilities,
        registrationStatus,
        registrationNumber: registrationNumber.trim() || undefined,
        minimumOrderAmount: minimumOrderAmount ? Number(minimumOrderAmount) : null,
        deliveryFee: deliveryFee ? Number(deliveryFee) : null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-business'] });
      setError(null);
    },
    onError: (err) => setError(err instanceof ApiError || err instanceof NetworkError ? err.message : 'Could not create your business.'),
  });

  const update = useMutation({
    mutationFn: () =>
      marketApi.updateMyBusiness({
        name: name.trim(),
        description: description.trim() || undefined,
        category: category.trim(),
        businessType,
        location: location.trim() || undefined,
        contactPhone: contactPhone.trim() || undefined,
        capabilities,
        registrationStatus,
        registrationNumber: registrationNumber.trim(),
        active,
        minimumOrderAmount: minimumOrderAmount ? Number(minimumOrderAmount) : null,
        deliveryFee: deliveryFee ? Number(deliveryFee) : null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-business'] });
      setError(null);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    },
    onError: (err) => setError(err instanceof ApiError || err instanceof NetworkError ? err.message : 'Could not save changes.'),
  });

  // New businesses go through a 3-step setup; existing ones edit everything on one screen.
  const [step, setStep] = useState(0);
  const wizard = notRegistered;
  const show = (n: number) => !wizard || step === n;
  const STEP_TITLES = ['Business type', 'Business details', "What you'll do & registration"];
  const canNext = step !== 1 || (name.trim().length > 0 && category.trim().length > 0);

  const canSubmit = name.trim().length > 0 && category.trim().length > 0 && capabilities.length > 0;

  // A user with no business is handed to the complete guided setup (app/business/new.tsx), which also collects fulfilment options,
  // validates every field and sends the registration number only when one applies. The inline create form below is therefore no
  // longer reachable for new businesses; the same screen still edits an existing business.
  if (notRegistered && !businessQuery.isLoading) {
    return (
      <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
        <Stack.Screen options={{ headerShown: true, title: 'Sell on PULA Market', headerStyle: { backgroundColor: colors.paper } }} />
        <JourneyCard />
        <Text style={styles.heading}>You have not set up a business yet.</Text>
        <Text style={styles.label}>Set up your PULA Business to list products, receive orders and use the supplier tools. It takes about two minutes.</Text>
        <Button label="Set up my business" onPress={() => router.push('/business/new')} />
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: 'Sell on PULA Market', headerStyle: { backgroundColor: colors.paper } }} />
      <JourneyCard />

      {businessQuery.isLoading ? (
        <LoadingState label="Loading your business…" />
      ) : (
        <>
          {!notRegistered && businessQuery.data ? (
            <View style={styles.linksRow}>
              <Pressable accessibilityRole="button" onPress={() => router.push('/seller/branches')} style={styles.linkCard}>
                <Icon name="store" size={24} color={colors.ink} />
                <Text style={styles.linkLabel}>Branches</Text>
              </Pressable>
              <Pressable onPress={() => router.push('/seller/team')} style={styles.linkCard} accessibilityRole="button" accessibilityLabel="Team">
                <Icon name="users" size={24} color={colors.ink} />
                <Text style={styles.linkLabel}>Team</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => router.push('/seller/settlements')} style={styles.linkCard}>
                <Icon name="wallet" size={24} color={colors.ink} />
                <Text style={styles.linkLabel}>Settlements</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => router.push('/seller/dashboard')} style={styles.linkCard}>
                <Icon name="chart" size={24} color={colors.ink} />
                <Text style={styles.linkLabel}>Dashboard</Text>
              </Pressable>
              {isFoodBusinessType(businessQuery.data.businessType) ? (
                <Pressable accessibilityRole="button" onPress={() => router.push('/seller/food')} style={styles.linkCard}>
                  <Icon name="food" size={24} color={colors.ink} />
                  <Text style={styles.linkLabel}>Kitchen & Menu</Text>
                </Pressable>
              ) : null}
              <Pressable accessibilityRole="button" onPress={() => router.push('/seller/products')} style={styles.linkCard}>
                <Text style={styles.linkGlyph}>▤</Text>
                <Text style={styles.linkLabel}>My Products</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => router.push('/seller/orders')} style={styles.linkCard}>
                <Icon name="truck" size={24} color={colors.ink} />
                <Text style={styles.linkLabel}>Orders to Fulfil</Text>
              </Pressable>

              <Pressable accessibilityRole="button" onPress={() => router.push('/business/readiness')} style={styles.linkCard}>
                <Icon name="briefcase" size={24} color={colors.ink} />
                <Text style={styles.linkLabel}>Business Profile</Text>
              </Pressable>
            </View>
          ) : (
            <Text style={styles.heading}>Set up your business to start selling on PULA Market.</Text>
          )}

          <Card style={{ marginTop: spacing[4] }}>
            {wizard ? <Text style={styles.label}>Step {step + 1} of 3 — {STEP_TITLES[step]}</Text> : null}
            {show(1) && (
<>
<Text style={styles.label}>Business name</Text>
            <TextInput accessibilityLabel="Business name" style={styles.input} value={name} onChangeText={setName} placeholder="e.g. Thandi's Fresh Produce" placeholderTextColor={colors.muted2} />

            <Text style={styles.label}>Category</Text>
            <TextInput accessibilityLabel="Category" style={styles.input} value={category} onChangeText={setCategory} placeholder="e.g. Food" placeholderTextColor={colors.muted2} />
</>
)}

            {show(0) && (
<>
<Text style={styles.label}>What kind of seller are you?</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginBottom: spacing[3] }}>
              {BUSINESS_TYPE_CHOICES.map((t) => (
                <Pressable accessibilityRole="button"
                  key={t}
                  onPress={() => {
                    setBusinessType(t);
                    // New business only: suggest capabilities for the type (editable below). Never overwrite an existing business's choices.
                    if (!businessQuery.data) setCapabilities(DEFAULT_CAPABILITIES[t] ?? ['CAN_SELL_TO_CONSUMERS']);
                  }}
                  style={[styles.typeChip, businessType === t && styles.typeChipSelected]}
                >
                  <Text style={[styles.typeChipText, businessType === t && styles.typeChipTextSelected]}>
                    {BUSINESS_TYPE_LABELS[t]}
                  </Text>
                </Pressable>
              ))}
            </View>
</>
)}

            {show(2) && (
<>
<Text style={styles.label}>What will you do on PULA?</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginBottom: spacing[3] }}>
              {CAPABILITY_CHOICES.map(({ value, label }) => (
                <Pressable accessibilityRole="button"
                  key={value}
                  onPress={() => toggleCapability(value)}
                  style={[styles.typeChip, capabilities.includes(value) && styles.typeChipSelected]}
                >
                  <Text style={[styles.typeChipText, capabilities.includes(value) && styles.typeChipTextSelected]}>
                    {label}
                  </Text>
                </Pressable>
              ))}
            </View>
</>
)}

            {show(1) && (
<>
<Text style={styles.label}>Description</Text>
            <TextInput accessibilityLabel="What do you sell?"
              style={[styles.input, styles.textArea]}
              value={description}
              onChangeText={setDescription}
              placeholder="What do you sell?"
              placeholderTextColor={colors.muted2}
              multiline
            />

            <Text style={styles.label}>Location</Text>
            <TextInput accessibilityLabel="Location" style={styles.input} value={location} onChangeText={setLocation} placeholder="e.g. Durban CBD" placeholderTextColor={colors.muted2} />

            <Text style={styles.label}>Contact phone</Text>
            <TextInput accessibilityLabel="Contact phone" style={styles.input} value={contactPhone} onChangeText={setContactPhone} placeholder="+27 71 234 5678" placeholderTextColor={colors.muted2} keyboardType="phone-pad" />
</>
)}

            {show(2) && (
<>
<Text style={styles.label}>Registration status</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginBottom: spacing[1] }}>
              {REGISTRATION_STATUS_CHOICES.map((s) => (
                <Pressable accessibilityRole="button"
                  key={s}
                  onPress={() => setRegistrationStatus(s)}
                  style={[styles.typeChip, registrationStatus === s && styles.typeChipSelected]}
                >
                  <Text style={[styles.typeChipText, registrationStatus === s && styles.typeChipTextSelected]}>
                    {BUSINESS_REGISTRATION_STATUS_LABELS[s]}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.label}>Registration number (optional)</Text>
            <TextInput accessibilityLabel="Registration number (optional)"
              style={styles.input}
              value={registrationNumber}
              onChangeText={setRegistrationNumber}
              placeholder="e.g. a CIPC enterprise number, if you have one"
              placeholderTextColor={colors.muted2}
            />
            <Text style={[styles.label, { fontWeight: '400', fontSize: fontSize.xs, color: colors.muted, marginBottom: spacing[3] }]}>
              Self-reported — PULA doesn't verify this against CIPC or file any registration on your behalf.
            </Text>

            <Text style={styles.label}>Minimum order amount</Text>
            <TextInput accessibilityLabel="No minimum"
              style={styles.input}
              value={minimumOrderAmount}
              onChangeText={setMinimumOrderAmount}
              placeholder="No minimum"
              placeholderTextColor={colors.muted2}
              keyboardType="decimal-pad"
            />

            <Text style={styles.label}>Delivery fee</Text>
            <TextInput accessibilityLabel="Not set"
              style={styles.input}
              value={deliveryFee}
              onChangeText={setDeliveryFee}
              placeholder="Not set"
              placeholderTextColor={colors.muted2}
              keyboardType="decimal-pad"
            />
            <Text style={[styles.label, { fontWeight: '400', fontSize: fontSize.xs, color: colors.muted, marginBottom: spacing[3] }]}>
              Used in basket comparisons so buyers can see your real minimum order and delivery cost.
            </Text>
</>
)}

            {!notRegistered && businessQuery.data ? (
              <View style={styles.activeRow}>
                <Text style={styles.label}>Storefront active</Text>
                <Switch value={active} onValueChange={setActive} trackColor={{ true: colors.teal }} />
              </View>
            ) : null}

            {error ? <Text style={styles.error}>{error}</Text> : null}
            {saved ? <Text style={styles.success}>Saved</Text> : null}

            {wizard && step > 0 ? (
              <Pressable accessibilityRole="button" onPress={() => setStep((n) => n - 1)} style={{ marginTop: spacing[4], alignSelf: 'flex-start' }}>
                <Text style={styles.linkLabel}>← Back</Text>
              </Pressable>
            ) : null}
            {wizard && step < 2 ? (
              <Button label="Next" onPress={() => setStep((n) => n + 1)} disabled={!canNext} fullWidth size="lg" style={{ marginTop: spacing[4] }} />
            ) : (
              <Button
                label={notRegistered ? 'Create my PULA Business' : 'Save Changes'}
                onPress={() => (notRegistered ? create.mutate() : update.mutate())}
                disabled={!canSubmit || create.isPending || update.isPending}
                loading={create.isPending || update.isPending}
                fullWidth
                size="lg"
                style={{ marginTop: spacing[5] }}
              />
            )}
          </Card>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16] },
  typeChip: {
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  typeChipSelected: {
    backgroundColor: colors.teal,
    borderColor: colors.teal,
  },
  typeChipText: {
    fontSize: fontSize.xs,
    color: colors.ink,
  },
  typeChipTextSelected: {
    color: colors.white,
    fontWeight: '700',
  },
  heading: {
    fontSize: fontSize.base,
    color: colors.muted,
    marginBottom: spacing[2],
  },
  linksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[3],
  },
  linkCard: {
    flexBasis: '45%',
    flexGrow: 1,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing[4],
    alignItems: 'center',
  },
  linkGlyph: {
    fontSize: 24,
    marginBottom: spacing[1],
  },
  linkLabel: {
    fontSize: fontSize.xs,
    fontWeight: '700',
    color: colors.ink,
    textAlign: 'center',
  },
  label: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.ink,
    marginTop: spacing[3],
    marginBottom: spacing[1],
  },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: spacing[4],
    paddingVertical: 12,
    fontSize: fontSize.base,
    backgroundColor: colors.paper,
    color: colors.ink,
  },
  textArea: {
    minHeight: 70,
    textAlignVertical: 'top',
  },
  activeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing[4],
  },
  error: {
    color: colors.dangerStrong,
    fontSize: fontSize.sm,
    marginTop: spacing[3],
  },
  success: {
    color: colors.successStrong,
    fontSize: fontSize.sm,
    fontWeight: '600',
    marginTop: spacing[3],
  },
});
