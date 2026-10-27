import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Secure storage for the auth JWT. Uses the Keychain on iOS and Keystore-backed
 * EncryptedSharedPreferences on Android via expo-secure-store. Falls back to an
 * in-memory value on web (expo-secure-store has no web implementation) — this is
 * fine for the "npx expo start --web" dev/demo path but not a substitute for real
 * secure storage; the primary targets are iOS/Android.
 */

const TOKEN_KEY = 'momocircle_auth_token';

let webMemoryToken: string | null = null;

export async function getToken(): Promise<string | null> {
  if (Platform.OS === 'web') return webMemoryToken;
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function setToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    webMemoryToken = token;
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function clearToken(): Promise<void> {
  if (Platform.OS === 'web') {
    webMemoryToken = null;
    return;
  }
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // nothing stored — fine
  }
}
