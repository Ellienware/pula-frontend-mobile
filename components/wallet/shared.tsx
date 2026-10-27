import { CameraView, useCameraPermissions } from 'expo-camera';
import React, { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { encodeQr } from '../../lib/qrEncode';
import { extractPaymentCode } from '../../lib/walletLogic';
import { Button } from '../Button';

/** On every wallet screen: demo balances must never be mistaken for cash or real-world settlement. */
export function SimulatedBanner({ compact = false }: { compact?: boolean }) {
  return (
    <View style={styles.banner} accessible accessibilityRole="alert" accessibilityLabel="Demo funds only. Simulated PULA Money, not real money.">
      <Text style={styles.bannerText}>
        <Text style={styles.bannerStrong}>Demo funds only. </Text>
        {compact
          ? 'Simulated PULA Money. Not real money.'
          : 'This is a simulated PULA Money balance. It is not cash, it is not held in a bank, and it cannot pay real orders, payouts or taxi fares.'}
      </Text>
    </View>
  );
}

export function LabeledInput({
  label, hint, error, ...rest
}: { label: string; hint?: string; error?: string | null } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={{ marginBottom: spacing[3] }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted2}
        style={[styles.input, error ? styles.inputError : null]}
        autoCapitalize="none"
        autoCorrect={false}
        {...rest}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
    </View>
  );
}

/** QR image drawn with react-native-svg from the built-in encoder (no extra dependency). The code holds no amount. */
export function QrImage({ value, size = 220 }: { value: string; size?: number }) {
  const matrix = useMemo(() => encodeQr(value), [value]);
  const n = matrix.length + 8;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="QR code for this payment request. Scanning it opens the request for review; it does not pay."
      style={styles.qrWrap}>
      <Svg width={size} height={size} viewBox={`0 0 ${n} ${n}`}>
        <Rect x={0} y={0} width={n} height={n} fill="#ffffff" />
        {matrix.flatMap((row, r) => row.map((dark, c) => (dark ? <Rect key={`${r}-${c}`} x={c + 4} y={r + 4} width={1.02} height={1.02} fill="#000000" /> : null)))}
      </Svg>
    </View>
  );
}

/**
 * Camera scan for a PULA payment code. It extracts the code by shape and hands it to the caller for REVIEW only; a scan
 * never pays. Separate from the taxi QrScanModal, which is left untouched.
 */
export function WalletQrScanModal({ visible, onCode, onClose }: { visible: boolean; onCode: (code: string) => void; onClose: () => void }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [done, setDone] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  function onScanned(result: { data: string }) {
    if (done) return;
    const code = extractPaymentCode(result.data);
    if (!code) { setHint('That is not a PULA payment code.'); return; }
    setDone(true);
    onCode(code);
  }
  function close() { setDone(false); setHint(null); onClose(); }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close}>
      <View style={styles.flex}>
        {!permission ? <View style={styles.center} /> : !permission.granted ? (
          <View style={styles.center}>
            <Text style={styles.permTitle}>Camera access needed</Text>
            <Text style={styles.permBody}>PULA needs the camera to scan a payment QR code. You can also paste the code instead.</Text>
            <Button label="Allow Camera" onPress={requestPermission} style={{ marginTop: spacing[5] }} />
            <Pressable onPress={close} style={{ marginTop: spacing[4] }} accessibilityRole="button" accessibilityLabel="Cancel scanning"><Text style={styles.permBody}>Cancel</Text></Pressable>
          </View>
        ) : (
          <>
            <CameraView style={styles.flex} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={done ? undefined : onScanned} />
            <View style={styles.overlay} pointerEvents="none">
              <View style={styles.frame} />
              <Text style={styles.overlayText}>{hint ?? 'Scanning only opens the request for review. Nothing is paid until you confirm.'}</Text>
            </View>
            <Pressable onPress={close} style={styles.closeBtn} accessibilityRole="button" accessibilityLabel="Cancel scanning"><Text style={styles.closeText}>Cancel</Text></Pressable>
          </>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  banner: { backgroundColor: colors.warningSoft, borderRadius: radius.md, padding: spacing[3], marginBottom: spacing[4], borderWidth: 1, borderColor: colors.warning },
  bannerText: { color: colors.ink, fontSize: fontSize.sm },
  bannerStrong: { fontWeight: '700' },
  label: { fontSize: fontSize.sm, color: colors.ink, fontWeight: '600', marginBottom: spacing[1] },
  input: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, backgroundColor: colors.card, paddingHorizontal: spacing[3], paddingVertical: spacing[3], fontSize: fontSize.md, color: colors.ink },
  inputError: { borderColor: colors.dangerStrong },
  hint: { fontSize: fontSize.xs, color: colors.muted, marginTop: spacing[1] },
  error: { fontSize: fontSize.sm, color: colors.dangerStrong, marginTop: spacing[1] },
  qrWrap: { alignSelf: 'center', backgroundColor: '#fff', padding: spacing[2], borderRadius: radius.md, marginVertical: spacing[3] },
  flex: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing[6], backgroundColor: colors.paper },
  permTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink },
  permBody: { fontSize: fontSize.base, color: colors.muted, textAlign: 'center', marginTop: spacing[2] },
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  frame: { width: 240, height: 240, borderWidth: 3, borderColor: '#fff', borderRadius: radius.lg },
  overlayText: { color: '#fff', marginTop: spacing[4], paddingHorizontal: spacing[6], textAlign: 'center' },
  closeBtn: { position: 'absolute', bottom: 48, alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: spacing[6], paddingVertical: spacing[3], borderRadius: radius.full },
  closeText: { color: '#fff', fontSize: fontSize.md },
});
