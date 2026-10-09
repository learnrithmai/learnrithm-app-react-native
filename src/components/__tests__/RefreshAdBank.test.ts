/// <reference types="jest" />
/**
 * RefreshAdBank — static ad bank test.
 *
 * The bank renders `slots` Hola banners that mount once and stay put; all
 * creative rotation is handled inside the WebView by Hola's SDK
 * (`adDisplaySeconds: 30, adMaxRefresh: 3` — contract locked in
 * ChatAdBanner.test.ts). These tests lock what's left here:
 *
 *  - exactly `slots` banners, each carrying the messages + context;
 *  - the small-screen trim: short devices get ONE slot so two filled
 *    banners never crowd out the content.
 *
 * (The old timer/stagger tests were removed with the rotation itself,
 * 2026-10-08.)
 */

const mockWindow = { current: { width: 390, height: 844 } };

jest.mock('@/components/ChatAdBanner', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('react-native', () => ({
  StyleSheet: { create: (s: unknown) => s },
  View: 'View',
  useWindowDimensions: () => mockWindow.current,
}));

jest.mock('@/styles/theme', () => ({
  Spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
}));

import RefreshAdBank, { SMALL_SCREEN_MAX_HEIGHT } from '@/components/RefreshAdBank';
import type { TpcMessage } from '@/components/ChatAdBanner';

const MESSAGES: TpcMessage[] = [{ role: 'user', content: 'Learnrithm study app' }];
const CONTEXT = 'user is waiting for their biology course to generate';

type BankChild = { key: string | null; props: { messages?: TpcMessage[]; context?: string } };
type SlotWrapper = { key: string | null; props: { children?: unknown } };

/**
 * Invoke the component; returns its banner elements. Each slot renders as a
 * View wrapper around the banner (the wrapper carries the fixed height that
 * keeps the WebView frame from collapsing) — unwrap to the banner element.
 */
function renderBank(props: { slots?: number; context?: string } = {}): BankChild[] {
  const tree = (RefreshAdBank as unknown as (p: Record<string, unknown>) => { props: { children: BankChild | BankChild[] } })({
    messages: MESSAGES,
    ...props,
  });
  const { children } = tree.props;
  const wrappers = (Array.isArray(children) ? children : [children]) as SlotWrapper[];
  return wrappers.map((w) => {
    const inner = w.props.children;
    const banner = (Array.isArray(inner) ? inner[0] : inner) as BankChild;
    return { key: w.key, props: banner.props };
  });
}

describe('RefreshAdBank (static ad bank)', () => {
  it('renders two banners by default, both carrying messages and the wait context', () => {
    const slots = renderBank({ context: CONTEXT });
    expect(slots).toHaveLength(2);
    for (const slot of slots) {
      expect(slot.props.messages).toEqual(MESSAGES);
      expect(slot.props.context).toBe(CONTEXT);
    }
  });

  it('omits context when none is given', () => {
    const [slot] = renderBank();
    expect(slot.props.context).toBeUndefined();
  });

  it('honors a custom slot count', () => {
    expect(renderBank({ slots: 3 })).toHaveLength(3);
  });

  it('drops to one slot on short screens so the bank never crowds the content', () => {
    // iPhone SE/8 = 667pt, small Androids ≈ 640pt: two filled banners would
    // be ~40% of the viewport there, so the requested 2 collapses to 1.
    mockWindow.current = { width: 375, height: 667 };
    expect(renderBank({ slots: 2 })).toHaveLength(1);
    mockWindow.current = { width: 360, height: 640 };
    expect(renderBank({ slots: 2 })).toHaveLength(1);
  });

  it('keeps both slots on modern phone heights', () => {
    mockWindow.current = { width: 390, height: 844 };
    expect(renderBank({ slots: 2 })).toHaveLength(2);
    mockWindow.current = { width: 390, height: 812 };
    expect(renderBank({ slots: 2 })).toHaveLength(2);
  });

  it('small-screen threshold sits between SE-class and modern phones', () => {
    // Must trim the 667pt class but never trim an 812pt+ phone.
    expect(SMALL_SCREEN_MAX_HEIGHT).toBeGreaterThan(667);
    expect(SMALL_SCREEN_MAX_HEIGHT).toBeLessThanOrEqual(812);
  });
});
