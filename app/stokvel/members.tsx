import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card } from '../../components/Card';
import { ErrorState, LoadingState } from '../../components/States';
import { colors, fontSize, spacing } from '../../constants/theme';
import { stokvelMembershipApi } from '../../services/stokvelMembershipApi';

/** The stokvel's existing membership list. People who joined through an invite or an approved request appear here. */
export default function StokvelMembers() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useQuery({ queryKey: ['stokvel-members', id], queryFn: () => stokvelMembershipApi.members(id) });
  return (
    <ScrollView style={s.flex} contentContainerStyle={s.container}>
      <Stack.Screen options={{ headerShown: true, title: 'Members', headerStyle: { backgroundColor: colors.paper } }} />
      {q.isLoading ? <LoadingState /> : q.isError || !q.data ? <ErrorState message="Could not load members." onRetry={() => q.refetch()} /> : (
        <Card>
          <Text style={s.title}>Members ({q.data.length})</Text>
          {q.data.map((m) => (
            <View key={m.membershipId} style={s.row} accessible accessibilityLabel={`${m.fullName}, ${m.role.toLowerCase()}`}>
              <Text style={s.name}>{m.fullName}</Text>
              <Text style={s.hint}>{m.role.charAt(0) + m.role.slice(1).toLowerCase()}</Text>
            </View>
          ))}
        </Card>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16] },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink, marginBottom: spacing[2] },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing[2], borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  name: { fontSize: fontSize.base, color: colors.ink },
  hint: { fontSize: fontSize.sm, color: colors.muted },
});
