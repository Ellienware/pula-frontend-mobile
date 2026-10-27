import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Backend base URL resolution.
 *
 * Set EXPO_PUBLIC_API_URL in your environment (e.g. in a `.env` file, which Expo
 * loads automatically for EXPO_PUBLIC_* vars) to point at your Spring Boot
 * instance, e.g.:
 *
 *   EXPO_PUBLIC_API_URL=http://192.168.1.20:8080
 *
 * For a deployed backend, set this to its real HTTPS URL instead — the app
 * never hardcodes a production API URL anywhere in source.
 *
 * A LAN IP (not "localhost") is required for physical devices and most
 * simulators/emulators to reach a backend running on your dev machine.
 * "localhost" only works for the iOS Simulator.
 *
 * resolveDefaultApiUrl() below is a LOCAL-DEV-ONLY convenience fallback —
 * it only ever runs if EXPO_PUBLIC_API_URL is unset, which should never be
 * true in a real build. It is not, and must not become, a production URL.
 */
function resolveDefaultApiUrl(): string {
  if (Platform.OS === 'android') {
    // Android emulator's alias for the host machine's localhost.
    return 'http://10.0.2.2:8080';
  }
  return 'http://localhost:8080';
}

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  (Constants.expoConfig?.extra?.apiUrl as string | undefined) ??
  resolveDefaultApiUrl();

export const API_PREFIX = '/api';

/**
 * Used only if the /api/config/currency call hasn't resolved yet (e.g. a
 * component renders before its query settles) — always prefer the live
 * config value over this. What currency actually shows here in practice is
 * whatever the backend's DEFAULT_CURRENCY env var is set to; this constant
 * is just a reasonable placeholder for a South African deployment and has
 * no effect on what the backend actually validates or stores.
 */
export const FALLBACK_CURRENCY = 'ZAR';
