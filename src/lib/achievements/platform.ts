/**
 * Platform game services adapter.
 *
 * iOS: Game Center through modules/learnrithm-game-center. The native code is
 * only compiled in when the build sets EXPO_PUBLIC_ENABLE_GAME_CENTER=true
 * (see docs/achievements-setup.md); otherwise isSupported() is false.
 * Android: none. Play Games Services is only offered to apps published as
 * games, so Android uses the in-app system alone.
 *
 * Every function no-ops (resolves false) when the module is missing, so OTA
 * bundles, Expo Go, web and tests are all safe.
 */
import { Platform } from 'react-native';

export type DashboardMode = 'achievements' | 'leaderboards' | 'dashboard';

interface GameCenterNativeModule {
  isSupported(): boolean;
  isAuthenticated(): boolean;
  authenticate(interactive: boolean): Promise<boolean>;
  reportAchievement(id: string, percent: number, showBanner: boolean): Promise<boolean>;
  submitScore(leaderboardId: string, score: number): Promise<boolean>;
  showDashboard(mode: DashboardMode, leaderboardId: string | null): Promise<boolean>;
}

let cached: GameCenterNativeModule | null | undefined;

function getModule(): GameCenterNativeModule | null {
  if (cached !== undefined) return cached;
  cached = null;
  if (Platform.OS !== 'ios') return cached;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requireOptionalNativeModule } = require('expo-modules-core');
    const mod = requireOptionalNativeModule?.('LearnrithmGameCenter') as GameCenterNativeModule | null;
    if (mod && mod.isSupported()) cached = mod;
  } catch {
    cached = null;
  }
  return cached;
}

/** Test hook. */
export function __resetPlatformForTests(): void {
  cached = undefined;
}

async function guard(run: (mod: GameCenterNativeModule) => Promise<boolean>): Promise<boolean> {
  const mod = getModule();
  if (!mod) return false;
  try {
    return Boolean(await run(mod));
  } catch {
    return false;
  }
}

export const platformGames = {
  /** 'Game Center' when the native integration is in this binary. */
  serviceName(): string | null {
    return getModule() ? 'Game Center' : null;
  },
  isAvailable(): boolean {
    return getModule() !== null;
  },
  isAuthenticated(): boolean {
    const mod = getModule();
    if (!mod) return false;
    try {
      return Boolean(mod.isAuthenticated());
    } catch {
      return false;
    }
  },
  /** interactive=false never shows UI; it only succeeds if already signed in. */
  authenticate(interactive: boolean): Promise<boolean> {
    return guard((mod) => mod.authenticate(interactive));
  },
  reportAchievement(id: string, percent: number): Promise<boolean> {
    const clamped = Math.max(0, Math.min(100, percent));
    // The in-app modal already celebrates; keep the system banner off.
    return guard((mod) => mod.reportAchievement(id, clamped, false));
  },
  submitScore(leaderboardId: string, score: number): Promise<boolean> {
    return guard((mod) => mod.submitScore(leaderboardId, Math.max(0, Math.floor(score))));
  },
  showDashboard(mode: DashboardMode, leaderboardId?: string): Promise<boolean> {
    return guard((mod) => mod.showDashboard(mode, leaderboardId ?? null));
  },
};
