/**
 * Global JS error handlers — wired to Sentry when available.
 * RN has no window.onerror; ErrorUtils is the React Native global.
 */

// Idempotence guard: RootLayout re-renders (font load, auth state changes)
// call installGlobalErrorHandlers() on every render. Without this we would
// re-wrap the handlers on each render, chaining them into an ever-growing
// stack that logs/captures the same error N times.
let installed = false;

export function installGlobalErrorHandlers(): void {
  if (installed) return;
  installed = true;

  // Unhandled promise rejections (fetch failures, async logic bugs).
  // Hermes-backed runtimes invoke global.onunhandledrejection when defined.
  const HermesInternal = (global as any).HermesInternal;
  if (HermesInternal?.hasPromise) {
    const originalHandler = (global as any).onunhandledrejection;
    (global as any).onunhandledrejection = (event: any) => {
      const error =
        event?.reason instanceof Error
          ? event.reason
          : new Error(String(event?.reason || 'Unknown rejection'));
      console.error('[UnhandledRejection]', error.message, error.stack);
      try {
        require('../sentry').captureError(error);
      } catch {
        /* Sentry unavailable — the console.error above still fires */
      }
      originalHandler?.(event);
    };
  }

  // Global JS error handler (uncaught exceptions outside React's tree).
  const ErrorUtilsRef = (global as any).ErrorUtils;
  if (ErrorUtilsRef?.setGlobalHandler) {
    const originalHandler = ErrorUtilsRef.getGlobalHandler?.();
    ErrorUtilsRef.setGlobalHandler((error: any, isFatal?: boolean) => {
      console.error(
        `[GlobalError${isFatal ? ' FATAL' : ''}]`,
        error?.message || error
      );
      try {
        require('../sentry').captureError(error);
      } catch {
        /* Sentry unavailable */
      }
      originalHandler?.(error, isFatal);
    });
  }
}
