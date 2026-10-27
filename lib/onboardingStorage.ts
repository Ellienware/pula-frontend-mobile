import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { ONBOARDING_KEY } from './onboardingState';

// expo-secure-store keys may only contain letters, digits, '.', '-' and '_'. ONBOARDING_KEY satisfies that.
let webMemory = false;

/** Has the welcome sequence been completed on this device? Any storage failure counts as "not yet", never as an error. */
export async function loadOnboardingSeen(): Promise<boolean> {
  if (Platform.OS === 'web') return webMemory;
  try {
    return (await SecureStore.getItemAsync(ONBOARDING_KEY)) === 'done';
  } catch {
    return false;
  }
}

export async function saveOnboardingSeen(): Promise<void> {
  if (Platform.OS === 'web') {
    webMemory = true;
    return;
  }
  try {
    await SecureStore.setItemAsync(ONBOARDING_KEY, 'done');
  } catch {
    /* non-fatal: the intro may show again next launch */
  }
}
