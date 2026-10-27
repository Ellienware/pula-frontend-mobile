import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Button } from '../components/Button';
import { ProposalCard } from '../components/ProposalCard';
import { colors, fontSize, radius, spacing } from '../constants/theme';
import { useAskPulaImage } from '../hooks/useAskPulaImage';
import { useAskPulaVoice } from '../hooks/useAskPulaVoice';
import { ApiError, NetworkError } from '../lib/apiClient';
import { FALLBACK_CURRENCY } from '../lib/config';
import { assistantApi, configApi } from '../services/assistantApi';
import { marketApi } from '../services/marketApi';
import type { AssistantResponse, ProductResponse, ProposedAction } from '../types/api';

type ProposalStatus = 'pending' | 'confirming' | 'done' | 'cancelled';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imageUri?: string;
  action?: ProposedAction | null;
  proposalStatus?: ProposalStatus;
  searchResults?: ProductResponse[];
}

const SUGGESTIONS = [
  'Create a December Trip circle',
  'How much have we saved?',
  'Find a phone under R500',
  'Pay taxi 48291 R30',
];

export default function AskPulaScreen() {
  const queryClient = useQueryClient();
  const currencyQuery = useQuery({ queryKey: ['currency-config'], queryFn: configApi.currency });
  const fallbackCurrency = currencyQuery.data?.defaultCurrency ?? FALLBACK_CURRENCY;

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: "Hi, I'm PULA AI. Ask me to create a circle, check a balance, find something on the market, restock your business, or pay a taxi. You can also send a photo or use your voice.",
    },
  ]);
  const [input, setInput] = useState('');
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const listRef = useRef<FlatList>(null);

  const image = useAskPulaImage();
  const voice = useAskPulaVoice();

  const interpret = useMutation({
    mutationFn: (vars: { message: string; imageDataUrl?: string }) =>
      assistantApi.interpret({ message: vars.message, imageDataUrl: vars.imageDataUrl }),
    onSuccess: async (res: AssistantResponse) => {
      // SEARCH_MARKET is read-only — the backend hands back an unbound action
      // (requiresConfirmation: false) and expects the client to run the
      // search itself against the normal marketplace API, per
      // AssistantService's own documented contract.
      if (res.action && !res.action.requiresConfirmation && res.action.intent === 'SEARCH_MARKET') {
        const params = res.action.parameters as { q?: string; category?: string; maxPrice?: number };
        try {
          const page = await marketApi.products({ q: params.q, category: params.category, maxPrice: params.maxPrice, size: 5 });
          appendMessage({
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: res.reply,
            searchResults: page.content,
          });
        } catch {
          appendMessage({ id: `a-${Date.now()}`, role: 'assistant', text: res.reply });
        }
        return;
      }

      appendMessage({
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: res.reply,
        action: res.action ?? undefined,
        proposalStatus: res.action?.requiresConfirmation ? 'pending' : undefined,
      });
    },
    onError: (err) => {
      const text =
        err instanceof ApiError || err instanceof NetworkError
          ? err.message
          : "Sorry, I couldn't process that. Please try again.";
      appendMessage({ id: `a-err-${Date.now()}`, role: 'assistant', text });
    },
  });

  const execute = useMutation({
    mutationFn: (proposalId: string) => assistantApi.execute({ proposalId }),
    onSuccess: (res, proposalId) => {
      queryClient.invalidateQueries({ queryKey: ['circles'] });
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
      setMessages((prev) =>
        prev.map((m) => (m.action?.proposalId === proposalId ? { ...m, proposalStatus: 'done' as const } : m)),
      );
      appendMessage({ id: `a-exec-${Date.now()}`, role: 'assistant', text: res.message });
      if (res.redirectCircleId) {
        router.push(`/circle/${res.redirectCircleId}`);
      }
    },
    onError: (err, proposalId) => {
      const text =
        err instanceof NetworkError
          ? "I couldn't confirm whether that went through — please check Activity or your recent payments before trying again."
          : err instanceof ApiError
            ? err.message
            : 'Something went wrong completing that action.';
      setMessages((prev) =>
        prev.map((m) => (m.action?.proposalId === proposalId ? { ...m, proposalStatus: 'pending' as const } : m)),
      );
      appendMessage({ id: `a-exec-err-${Date.now()}`, role: 'assistant', text });
    },
  });

  function appendMessage(msg: ChatMessage) {
    setMessages((prev) => [...prev, msg]);
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
  }

  function handleSend(text?: string) {
    const message = (text ?? input).trim();
    if (!message && !image.image) return;

    appendMessage({
      id: `u-${Date.now()}`,
      role: 'user',
      text: message || '(photo)',
      imageUri: image.image?.previewUri,
    });

    const imageDataUrl = image.image?.dataUrl;
    setInput('');
    image.clear();
    voice.reset();
    interpret.mutate({ message: message || 'Look at this image and tell me what you can do with it.', imageDataUrl });
  }

  function confirmProposal(action: ProposedAction) {
    setMessages((prev) => prev.map((m) => (m.action?.proposalId === action.proposalId ? { ...m, proposalStatus: 'confirming' as const } : m)));
    execute.mutate(action.proposalId);
  }

  function cancelProposal(action: ProposedAction) {
    setMessages((prev) => prev.map((m) => (m.action?.proposalId === action.proposalId ? { ...m, proposalStatus: 'cancelled' as const } : m)));
  }

  // Once transcription finishes, drop it straight into the composer as
  // editable text — this is the "[Edit] [Send]" step from the spec: the
  // text input itself is the edit surface, and the existing send button is
  // the send action, rather than a separate confirmation screen.
  useEffect(() => {
    if (voice.transcript) {
      setInput(voice.transcript);
    }
  }, [voice.transcript]);

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View style={[styles.bubble, item.role === 'user' ? styles.bubbleUser : styles.bubbleAssistant]}>
            {item.imageUri ? <Image source={{ uri: item.imageUri }} style={styles.messageImage} /> : null}
            <Text style={[styles.bubbleText, item.role === 'user' && styles.bubbleTextUser]}>{item.text}</Text>

            {item.action?.requiresConfirmation ? (
              <ProposalCard
                action={item.action}
                fallbackCurrency={fallbackCurrency}
                status={item.proposalStatus ?? 'pending'}
                onConfirm={() => confirmProposal(item.action!)}
                onCancel={() => cancelProposal(item.action!)}
              />
            ) : null}

            {item.searchResults && item.searchResults.length > 0 ? (
              <View style={styles.searchResults}>
                {item.searchResults.map((p: ProductResponse) => (
                  <Pressable accessibilityRole="button" key={p.id} onPress={() => router.push(`/product/${p.id}`)} style={styles.searchResultRow}>
                    <Text style={styles.searchResultName} numberOfLines={1}>
                      {p.name}
                    </Text>
                    <Text style={styles.searchResultPrice}>{formatQuick(p.price, p.currency)}</Text>
                  </Pressable>
                ))}
                <Pressable accessibilityRole="button" onPress={() => router.push('/(tabs)/market')}>
                  <Text style={styles.viewAllLink}>View all in Market ›</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        )}
      />

      {messages.length <= 1 ? (
        <View style={styles.suggestionsRow}>
          {SUGGESTIONS.map((s) => (
            <Pressable accessibilityRole="button" key={s} onPress={() => handleSend(s)} style={styles.suggestionChip}>
              <Text style={styles.suggestionText}>{s}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {image.image ? (
        <View style={styles.attachedImageRow}>
          <Image source={{ uri: image.image.previewUri }} style={styles.attachedImageThumb} />
          <Text style={styles.attachedImageLabel}>Photo attached</Text>
          <Pressable accessibilityRole="button" onPress={image.clear}>
            <Text style={styles.attachedImageRemove}>Remove</Text>
          </Pressable>
        </View>
      ) : null}
      {image.error ? <Text style={styles.inlineError}>{image.error}</Text> : null}
      {image.isProcessing ? <Text style={styles.inlineHint}>Processing photo…</Text> : null}

      <View style={styles.inputRow}>
        <Pressable accessibilityRole="button" onPress={() => setAttachMenuOpen(true)} style={styles.attachButton}>
          <Text style={styles.attachButtonText}>＋</Text>
        </Pressable>

        <TextInput accessibilityLabel="Message to PULA AI"
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="Type a message…"
          placeholderTextColor={colors.muted2}
          onSubmitEditing={() => handleSend()}
          returnKeyType="send"
        />

        <Pressable accessibilityRole="button"
          onPress={() => (voice.state === 'recording' ? voice.stop() : voice.start())}
          style={[styles.micButton, voice.state === 'recording' && styles.micButtonActive]}
        >
          <Text style={styles.micButtonText}>{voice.state === 'recording' ? '■' : '🎙'}</Text>
        </Pressable>

        <Pressable accessibilityRole="button"
          onPress={() => handleSend()}
          disabled={interpret.isPending || (!input.trim() && !image.image)}
          style={styles.sendButton}
        >
          <Text style={styles.sendButtonText}>↑</Text>
        </Pressable>
      </View>

      {/* Attach menu: Camera / Gallery */}
      <Modal visible={attachMenuOpen} transparent animationType="fade" onRequestClose={() => setAttachMenuOpen(false)}>
        <Pressable accessibilityRole="button" style={styles.menuOverlay} onPress={() => setAttachMenuOpen(false)}>
          <View style={styles.menuSheet}>
            <Pressable accessibilityRole="button"
              style={styles.menuItem}
              onPress={() => {
                setAttachMenuOpen(false);
                image.pickFromCamera();
              }}
            >
              <Text style={styles.menuItemText}>📷 Take Photo</Text>
            </Pressable>
            <Pressable accessibilityRole="button"
              style={styles.menuItem}
              onPress={() => {
                setAttachMenuOpen(false);
                image.pickFromGallery();
              }}
            >
              <Text style={styles.menuItemText}>🖼 Choose from Gallery</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {/* Voice recording overlay */}
      <Modal visible={voice.state === 'recording' || voice.state === 'transcribing'} transparent animationType="fade">
        <View style={styles.voiceOverlay}>
          <View style={styles.voiceCard}>
            {voice.state === 'recording' ? (
              <>
                <View style={styles.voicePulse} />
                <Text style={styles.voiceStatus}>Listening…</Text>
                <Text style={styles.voiceDuration}>{formatDuration(voice.durationSeconds)}</Text>
                <View style={styles.voiceActions}>
                  <Button label="Cancel" onPress={voice.cancel} variant="ghost" style={{ flex: 1 }} />
                  <Button label="Stop" onPress={voice.stop} style={{ flex: 1 }} />
                </View>
              </>
            ) : (
              <>
                <Text style={styles.voiceStatus}>Transcribing…</Text>
              </>
            )}
          </View>
        </View>
      </Modal>

      {voice.state === 'error' && voice.error ? (
        <View style={styles.voiceErrorBanner}>
          <Text style={styles.voiceErrorText}>{voice.error}</Text>
          <Pressable accessibilityRole="button" onPress={voice.reset}>
            <Text style={styles.voiceErrorDismiss}>Dismiss</Text>
          </Pressable>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatQuick(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  list: { padding: spacing[4], gap: spacing[3] },
  bubble: {
    maxWidth: '85%',
    borderRadius: radius.lg,
    padding: spacing[3],
  },
  bubbleAssistant: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    alignSelf: 'flex-start',
  },
  bubbleUser: {
    backgroundColor: colors.teal,
    alignSelf: 'flex-end',
  },
  bubbleText: {
    fontSize: fontSize.base,
    color: colors.ink,
    lineHeight: 20,
  },
  bubbleTextUser: {
    color: colors.white,
  },
  messageImage: {
    width: 180,
    height: 180,
    borderRadius: radius.md,
    marginBottom: spacing[2],
  },
  searchResults: {
    marginTop: spacing[2],
    gap: spacing[1],
  },
  searchResultRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing[1],
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  searchResultName: {
    fontSize: fontSize.xs,
    color: colors.ink,
    flex: 1,
    marginRight: spacing[2],
  },
  searchResultPrice: {
    fontSize: fontSize.xs,
    fontWeight: '700',
    color: colors.ink,
  },
  viewAllLink: {
    fontSize: fontSize.xs,
    color: colors.tealStrong,
    fontWeight: '700',
    marginTop: spacing[1],
  },
  suggestionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
    paddingHorizontal: spacing[4],
    paddingBottom: spacing[2],
  },
  suggestionChip: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.full,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    backgroundColor: colors.card,
  },
  suggestionText: {
    fontSize: fontSize.xs,
    color: colors.ink,
    fontWeight: '600',
  },
  attachedImageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing[4],
    paddingTop: spacing[2],
    gap: spacing[2],
  },
  attachedImageThumb: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
  },
  attachedImageLabel: {
    fontSize: fontSize.xs,
    color: colors.muted,
    flex: 1,
  },
  attachedImageRemove: {
    fontSize: fontSize.xs,
    color: colors.dangerStrong,
    fontWeight: '600',
  },
  inlineError: {
    fontSize: fontSize.xs,
    color: colors.dangerStrong,
    paddingHorizontal: spacing[4],
    paddingTop: spacing[1],
  },
  inlineHint: {
    fontSize: fontSize.xs,
    color: colors.muted,
    paddingHorizontal: spacing[4],
    paddingTop: spacing[1],
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing[3],
    gap: spacing[2],
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.card,
  },
  attachButton: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.cardSunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachButtonText: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.ink,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.full,
    paddingHorizontal: spacing[4],
    paddingVertical: 10,
    fontSize: fontSize.base,
    backgroundColor: colors.paper,
    color: colors.ink,
  },
  micButton: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.cardSunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micButtonActive: {
    backgroundColor: colors.dangerSoft,
  },
  micButtonText: {
    fontSize: fontSize.md,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonText: {
    color: colors.ink,
    fontSize: fontSize.lg,
    fontWeight: '800',
  },
  menuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(21, 22, 26, 0.4)',
    justifyContent: 'flex-end',
  },
  menuSheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing[4],
    paddingBottom: spacing[8],
  },
  menuItem: {
    paddingVertical: spacing[4],
  },
  menuItemText: {
    fontSize: fontSize.base,
    fontWeight: '600',
    color: colors.ink,
  },
  voiceOverlay: {
    flex: 1,
    backgroundColor: 'rgba(21, 22, 26, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceCard: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    padding: spacing[8],
    alignItems: 'center',
    width: 260,
  },
  voicePulse: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    backgroundColor: colors.dangerSoft,
    borderWidth: 3,
    borderColor: colors.danger,
    marginBottom: spacing[4],
  },
  voiceStatus: {
    fontSize: fontSize.base,
    fontWeight: '700',
    color: colors.ink,
  },
  voiceDuration: {
    fontSize: fontSize['2xl'],
    fontWeight: '800',
    color: colors.ink,
    marginTop: spacing[2],
    fontVariant: ['tabular-nums'],
  },
  voiceActions: {
    flexDirection: 'row',
    gap: spacing[2],
    marginTop: spacing[6],
    width: '100%',
  },
  voiceErrorBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.dangerSoft,
    padding: spacing[3],
  },
  voiceErrorText: {
    fontSize: fontSize.xs,
    color: colors.dangerStrong,
    flex: 1,
    marginRight: spacing[2],
  },
  voiceErrorDismiss: {
    fontSize: fontSize.xs,
    fontWeight: '700',
    color: colors.dangerStrong,
  },
});
