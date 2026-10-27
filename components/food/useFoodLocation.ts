/**
 * Customer location for PULA Food distance search.
 *
 * Location is only ever used with the customer's permission, only to work out distances (the server
 * does not store or return it), and is never required: customers can always type an area such as
 * "Soweto" instead.
 *
 * This app does not yet include a device-location library (expo-location is not in package.json), so
 * `available` is false and the screens fall back to typed areas. To turn GPS on: add the package with
 * `npx expo install expo-location`, then implement `request()` below with
 * `Location.requestForegroundPermissionsAsync()` + `Location.getCurrentPositionAsync()` and return
 * { lat, lng }. Nothing else in the app needs to change — every screen already reads this hook and
 * passes lat/lng to the API when present.
 */
export interface FoodLocation { lat: number; lng: number }

export function useFoodLocation(): {
  location: FoodLocation | null;
  available: boolean;
  locating: boolean;
  request: () => Promise<void>;
  clear: () => void;
} {
  return {
    location: null,
    available: false,
    locating: false,
    request: async () => {},
    clear: () => {},
  };
}
