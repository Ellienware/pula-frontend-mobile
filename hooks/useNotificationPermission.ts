import { useCallback, useState } from 'react';

/**
 * Push-notification architecture stub (spec §26: "create the architecture/
 * hooks needed for future Expo notifications and clearly document the
 * remaining backend requirements").
 *
 * This intentionally does NOT wire up real push notifications yet — expo-
 * notifications isn't installed, and no permission is requested. Doing that
 * without a backend to register device tokens against would just be UI
 * theater: users would grant a permission that does nothing.
 *
 * ---- What's missing on the backend before this can go live ----
 *
 * 1. A device-token registration endpoint, e.g.
 *      POST /api/devices/register   { expoPushToken: string, platform: 'ios'|'android' }
 *      DELETE /api/devices/{token}  (on logout / permission revoke)
 *
 * 2. A place in the backend's notification-creation path (wherever
 *    NotificationController's records get created — payments, orders,
 *    circle invitations, etc.) that also sends an Expo push via
 *    https://exp.host/--/api/v2/push/send using the registered token(s)
 *    for that user.
 *
 * ---- What the frontend integration will look like once that exists ----
 *
 * 1. `npx expo install expo-notifications`
 * 2. Add the `expo-notifications` config plugin to app.json (needs an EAS
 *    project ID for remote push — local/dev pushes work without one).
 * 3. Request permission (`Notifications.requestPermissionsAsync()`),
 *    get the Expo push token (`Notifications.getExpoPushTokenAsync()`),
 *    and POST it to the new backend endpoint above — probably right after
 *    login, alongside the existing session-restore logic in useAuth.tsx.
 * 4. Handle foreground/background notification taps
 *    (`Notifications.addNotificationResponseReceivedListener`) to deep-link
 *    into the right screen — the momocircle:// scheme is already registered
 *    in app.json for this.
 *
 * ---- What exists today ----
 *
 * `useNotificationPermissionState` below tracks a purely local "has the
 * person said yes to being asked" preference (kept in memory only — not
 * persisted, not synced anywhere) so a Settings toggle can be built against
 * a real hook shape now, without it lying about doing more than it does.
 */

export type NotificationPermissionState = 'unrequested' | 'granted' | 'denied' | 'unavailable';

interface UseNotificationPermissionResult {
  state: NotificationPermissionState;
  /**
   * Stub — does not request an OS permission or register a device token.
   * Once expo-notifications is installed and the backend endpoint above
   * exists, replace this implementation with the real permission +
   * registration flow described above.
   */
  requestPermission: () => Promise<void>;
}

export function useNotificationPermissionState(): UseNotificationPermissionResult {
  const [state, setState] = useState<NotificationPermissionState>('unavailable');

  const requestPermission = useCallback(async () => {
    // Deliberately a no-op beyond local state — see file header. Flipping
    // this to 'granted' without a real permission prompt would misrepresent
    // what happened, so it stays 'unavailable' until the real integration
    // lands.
    setState('unavailable');
  }, []);

  return { state, requestPermission };
}
