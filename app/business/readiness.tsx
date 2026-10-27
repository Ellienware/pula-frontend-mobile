import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { LoadingState } from '../../components/States';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { ApiError, NetworkError } from '../../lib/apiClient';
import { BUSINESS_DOCUMENT_TYPE_LABELS } from '../../lib/marketLabels';
import { marketApi } from '../../services/marketApi';
import type { BusinessProfileCompleteness } from '../../types/api';
import type { BusinessDocumentType } from '../../types/enums';

const CHECKLIST: { key: keyof BusinessProfileCompleteness; label: string }[] = [
  { key: 'businessName', label: 'Business name' },
  { key: 'ownerInformation', label: 'Owner contact details' },
  { key: 'location', label: 'Location' },
  { key: 'businessType', label: 'Business type' },
  { key: 'hasProducts', label: 'Products or services listed' },
  { key: 'registrationDetails', label: 'Registration details' },
  { key: 'supportingDocuments', label: 'Supporting documents' },
];

const DOCUMENT_TYPES = Object.keys(BUSINESS_DOCUMENT_TYPE_LABELS) as BusinessDocumentType[];

function useReadiness() {
  return useQuery({ queryKey: ['business-readiness'], queryFn: marketApi.myBusinessReadiness });
}

/**
 * PULA Business Profile — brief §8. A plain ✓/○ checklist built entirely
 * from real PULA data. NOT a credit score: it never blocks anything, it
 * just shows the owner what's missing, alongside where to add supporting
 * documents (brief §7).
 */
export default function BusinessReadinessScreen() {
  const queryClient = useQueryClient();
  const readiness = useReadiness();
  const documents = useQuery({ queryKey: ['business-documents'], queryFn: marketApi.myBusinessDocuments });

  const [documentType, setDocumentType] = useState<BusinessDocumentType>('ID_DOCUMENT');
  const [fileUrl, setFileUrl] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const upload = useMutation({
    mutationFn: () => marketApi.uploadMyBusinessDocument({ documentType, fileUrl: fileUrl.trim(), note: note.trim() || undefined }),
    onSuccess: () => {
      setFileUrl('');
      setNote('');
      setError(null);
      queryClient.invalidateQueries({ queryKey: ['business-documents'] });
      queryClient.invalidateQueries({ queryKey: ['business-readiness'] });
    },
    onError: (err) => setError(err instanceof ApiError || err instanceof NetworkError ? err.message : 'Could not add that document.'),
  });

  const remove = useMutation({
    mutationFn: (documentId: string) => marketApi.deleteMyBusinessDocument(documentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['business-documents'] });
      queryClient.invalidateQueries({ queryKey: ['business-readiness'] });
    },
  });

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: 'PULA Business Profile', headerStyle: { backgroundColor: colors.paper } }} />

      <Card>
        <Text style={styles.heading}>PULA Business Profile</Text>
        {readiness.isLoading ? (
          <LoadingState label="Loading your checklist…" />
        ) : readiness.data ? (
          <>
            <Text style={styles.subtext}>
              {readiness.data.completedCount} of {readiness.data.totalCount} complete. Just a checklist to help you
              spot what's missing — it never limits what you can do on PULA.
            </Text>
            <View style={{ marginTop: spacing[3], gap: spacing[2] }}>
              {CHECKLIST.map(({ key, label }) => (
                <View key={key} style={styles.checkRow}>
                  <Text style={{ color: readiness.data![key] ? colors.success : colors.muted2 }}>
                    {readiness.data![key] ? '✓' : '○'}
                  </Text>
                  <Text style={styles.checkLabel}>{label}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}
      </Card>

      <Card style={{ marginTop: spacing[4] }}>
        <Text style={styles.heading}>Supporting documents</Text>
        <Text style={styles.subtext}>
          Link documents you've already got stored somewhere — ID, proof of address, a CIPC certificate if you have
          one. These stay private to you.
        </Text>

        {documents.isLoading ? (
          <LoadingState label="Loading documents…" />
        ) : documents.data && documents.data.length > 0 ? (
          <View style={{ marginTop: spacing[3], gap: spacing[3] }}>
            {documents.data.map((doc) => (
              <View key={doc.id} style={styles.docRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.docType}>{BUSINESS_DOCUMENT_TYPE_LABELS[doc.documentType]}</Text>
                  <Text style={styles.docUrl} numberOfLines={1}>{doc.fileUrl}</Text>
                </View>
                <Pressable accessibilityRole="button" onPress={() => remove.mutate(doc.id)}>
                  <Text style={styles.remove}>Remove</Text>
                </Pressable>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.subtext}>No documents added yet.</Text>
        )}

        <Text style={[styles.label, { marginTop: spacing[4] }]}>Document type</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginBottom: spacing[3] }}>
          {DOCUMENT_TYPES.map((t) => (
            <Pressable accessibilityRole="button"
              key={t}
              onPress={() => setDocumentType(t)}
              style={[styles.typeChip, documentType === t && styles.typeChipSelected]}
            >
              <Text style={[styles.typeChipText, documentType === t && styles.typeChipTextSelected]}>
                {BUSINESS_DOCUMENT_TYPE_LABELS[t]}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Link to the document</Text>
        <TextInput accessibilityLabel="https://"
          style={styles.input}
          value={fileUrl}
          onChangeText={setFileUrl}
          placeholder="https://…"
          placeholderTextColor={colors.muted2}
          autoCapitalize="none"
          keyboardType="url"
        />
        <Text style={styles.label}>Note (optional)</Text>
        <TextInput accessibilityLabel="Note (optional)"
          style={styles.input}
          value={note}
          onChangeText={setNote}
          placeholder="e.g. Municipal account, March"
          placeholderTextColor={colors.muted2}
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button
          label={upload.isPending ? 'Adding…' : 'Add document'}
          onPress={() => upload.mutate()}
          disabled={upload.isPending || !fileUrl.trim()}
          loading={upload.isPending}
          fullWidth
          style={{ marginTop: spacing[4] }}
        />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16] },
  heading: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink, marginBottom: spacing[2] },
  subtext: { fontSize: fontSize.sm, color: colors.muted },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  checkLabel: { fontSize: fontSize.base, color: colors.ink },
  docRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  docType: { fontSize: fontSize.sm, fontWeight: '700', color: colors.ink },
  docUrl: { fontSize: fontSize.xs, color: colors.muted },
  remove: { fontSize: fontSize.sm, color: colors.dangerStrong, fontWeight: '600' },
  label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.ink, marginBottom: spacing[1] },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: spacing[4],
    paddingVertical: 12,
    fontSize: fontSize.base,
    backgroundColor: colors.paper,
    color: colors.ink,
    marginBottom: spacing[3],
  },
  typeChip: {
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  typeChipSelected: { backgroundColor: colors.teal, borderColor: colors.teal },
  typeChipText: { fontSize: fontSize.xs, color: colors.ink },
  typeChipTextSelected: { color: colors.white, fontWeight: '700' },
  error: { color: colors.dangerStrong, fontSize: fontSize.sm, marginTop: spacing[2] },
});
