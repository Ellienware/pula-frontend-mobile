import { CameraView, useCameraPermissions } from 'expo-camera';
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { colors, fontSize, radius, spacing } from '../constants/theme';

interface QrScanModalProps {
  visible: boolean;
  onScanned: (token: string) => void;
  onClose: () => void;
}

/**
 * Scans a QR code and hands the raw scanned value to the caller as the QR
 * token — it does not interpret, construct, or validate the token's format
 * itself. The backend's `GET /momoride/taxis/by-qr/{token}` endpoint is the
 * only thing that decides whether a scanned value is a real taxi's code;
 * this component's job ends at "here's what the camera read."
 */
export function QrScanModal({ visible, onScanned, onClose }: QrScanModalProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);

  function handleBarcodeScanned(result: { data: string }) {
    if (scanned) return; // avoid firing repeatedly while the camera keeps reading the same code
    setScanned(true);
    onScanned(result.data);
  }

  function handleClose() {
    setScanned(false);
    onClose();
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose}>
      <View style={styles.flex}>
        {!permission ? (
          <View style={styles.center} />
        ) : !permission.granted ? (
          <View style={styles.center}>
            <Text style={styles.permissionTitle}>Camera access needed</Text>
            <Text style={styles.permissionBody}>PULA needs camera access to scan a taxi's QR payment code.</Text>
            <Button label="Allow Camera" onPress={requestPermission} style={{ marginTop: spacing[5] }} />
            <Pressable accessibilityRole="button" onPress={handleClose} style={{ marginTop: spacing[4] }}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <CameraView
              style={styles.flex}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
            />
            <View style={styles.overlay} pointerEvents="none">
              <View style={styles.frame} />
              <Text style={styles.hint}>Point the camera at the taxi's QR code</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={handleClose} style={styles.closeButton}>
              <Text style={styles.closeButtonText}>Cancel</Text>
            </Pressable>
          </>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.ink },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing[6],
    backgroundColor: colors.paper,
  },
  permissionTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.ink,
    textAlign: 'center',
  },
  permissionBody: {
    fontSize: fontSize.sm,
    color: colors.muted,
    textAlign: 'center',
    marginTop: spacing[2],
  },
  cancelText: {
    color: colors.muted,
    fontSize: fontSize.sm,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    width: 240,
    height: 240,
    borderWidth: 3,
    borderColor: colors.gold,
    borderRadius: radius.lg,
  },
  hint: {
    color: colors.white,
    fontSize: fontSize.sm,
    fontWeight: '600',
    marginTop: spacing[4],
  },
  closeButton: {
    position: 'absolute',
    top: spacing[10],
    right: spacing[5],
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
    borderRadius: radius.full,
  },
  closeButtonText: {
    color: colors.white,
    fontWeight: '600',
  },
});
