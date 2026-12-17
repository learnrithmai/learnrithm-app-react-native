/**
 * In-app notices — a tiny event bus for messages that belong INSIDE the app
 * (usage-limit warnings, "course ready", Pro welcome) rather than in the OS
 * notification tray. These used to be local notifications with a 1-second
 * trigger, which looked like pushes but only ever fired while the app was open.
 *
 * <InAppNoticeHost /> (mounted once in the root layout) renders them as a
 * banner. With no host mounted, a notice is simply dropped.
 */

export interface InAppNotice {
  id: number;
  title: string;
  body?: string;
  /** Optional route opened when the banner is tapped. */
  route?: string;
  /** Free-form tag, for analytics/tests (e.g. 'usage_limit_warning'). */
  kind?: string;
}

type Listener = (notice: InAppNotice) => void;

const listeners = new Set<Listener>();
let seq = 0;

export function showInAppNotice(input: Omit<InAppNotice, 'id'>): InAppNotice {
  const notice: InAppNotice = { ...input, id: ++seq };
  listeners.forEach((listener) => {
    try {
      listener(notice);
    } catch (error) {
      console.warn('[InAppNotice] listener failed:', error);
    }
  });
  return notice;
}

export function subscribeInAppNotices(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
