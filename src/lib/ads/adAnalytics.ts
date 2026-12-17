/**
 * Ad outcome events in Firebase Analytics, so fill rates can be compared:
 *  - koah_ad { result: adServed | noAdFill | slotTooSmall | impressionTracked | adViewed | adClicked }
 *  - hola_ad { result: filled | empty }
 * Loaded lazily and never throws: analytics must never break an ad slot.
 */
export function logAdOutcome(network: 'koah' | 'hola', result: string) {
  try {
    // Lazy: keeps Firebase out of the ad components' import chain (and tests).
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { logEvent } = require('@/services/analytics');
    void logEvent(`${network}_ad`, { result }).catch(() => {});
  } catch {
    /* analytics unavailable */
  }
}
