/**
 * Called from index.js before expo-router boots, so the Android launcher's
 * headless widget task can run without the UI. Does nothing unless the
 * native widget module is linked (new build) — never throws.
 */
import { getAndroidWidgetLib } from './native';

export function registerAndroidWidgets(): boolean {
  const lib = getAndroidWidgetLib();
  if (!lib) return false;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { widgetTaskHandler } = require('./android/widgetTaskHandler');
    lib.registerWidgetTaskHandler(widgetTaskHandler);
    return true;
  } catch (error) {
    console.warn('[widgets] Android widget registration failed:', error);
    return false;
  }
}
