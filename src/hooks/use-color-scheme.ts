/**
 * The app is light-only. Every screen is designed against the light palette,
 * so the device's dark setting is ignored rather than half-applied.
 */
export function useColorScheme(): 'light' {
  return 'light';
}
