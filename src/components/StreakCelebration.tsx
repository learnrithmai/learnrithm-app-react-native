/**
 * StreakCelebration — the trigger for StreakCompletionAnimation.
 *
 * Fires the full-screen streak party the moment the learner EARNS their
 * streak for the day: the backend advances the streak inside
 * GET /user/progress (grantDailyLoginBonus → daily_login task), so on the
 * first app open / login after the streak ticks over, the progress payload
 * that lands here already carries currentStreak + lastActive=today — and the
 * celebration pops immediately, pumped-up feeling intact.
 *
 * Once-per-day guard:
 *   - AsyncStorage `streak_celebration_last[:userId]` stores
 *     { day: 'YYYY-MM-DD', streak: number } for the last celebration shown.
 *   - A module-level `_celebratedDay` mirror guards the async read window so
 *     two fast mounts (or a remount) can't double-fire before the write
 *     lands.
 *
 * previousCount for the number-swap animation is the last celebrated streak
 * when it's lower (a true increment), otherwise streak - 1 (first celebration
 * on this device / restore / freeze-preserved day).
 */
import React, { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import StreakCompletionAnimation from '@/components/StreakCompletionAnimation';
import { useUserProgress } from '@/hooks/useUserProgress';

interface CelebrationState {
  previousCount: number;
  newCount: number;
}

interface StoredCelebration {
  day: string; // YYYY-MM-DD (device-local)
  streak: number;
}

// Module-level mirror of the persisted day — closes the async read/write gap.
let _celebratedDay: string | null = null;

function localDayString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export default function StreakCelebration({ userId }: { userId?: string }) {
  const { currentStreak, lastActive, isLoading } = useUserProgress();
  const [celebration, setCelebration] = useState<CelebrationState | null>(null);

  const storageKey = userId
    ? `streak_celebration_last:${userId}`
    : 'streak_celebration_last';

  useEffect(() => {
    if (isLoading || celebration) return;

    const streak = Math.max(0, Math.floor(currentStreak || 0));
    if (streak < 1) return;

    // The streak must have been earned TODAY (lastActive == today) — this is
    // what distinguishes "just earned" from "opened the app later while a
    // previous celebration already played".
    if (!lastActive) return;
    const last = new Date(lastActive);
    if (Number.isNaN(last.getTime()) || !isSameDay(last, new Date())) return;

    const today = localDayString(new Date());
    if (_celebratedDay === today) return; // in-memory guard won the race

    let cancelled = false;
    (async () => {
      let stored: StoredCelebration | null = null;
      try {
        const raw = await AsyncStorage.getItem(storageKey);
        if (raw) stored = JSON.parse(raw) as StoredCelebration;
      } catch {
        // Unreadable storage — treat as "never celebrated" rather than
        // silently skipping the party.
      }
      if (cancelled) return;
      if (stored?.day === today) {
        _celebratedDay = today; // sync the mirror; already celebrated today
        return;
      }

      const previousCount =
        stored != null && stored.streak < streak ? stored.streak : Math.max(0, streak - 1);

      // Claim the day BEFORE showing so a remount can't double-fire.
      _celebratedDay = today;
      try {
        await AsyncStorage.setItem(
          storageKey,
          JSON.stringify({ day: today, streak } satisfies StoredCelebration)
        );
      } catch {
        // Best-effort persistence — the in-memory guard still holds.
      }
      if (!cancelled) setCelebration({ previousCount, newCount: streak });
    })();

    return () => {
      cancelled = true;
    };
  }, [isLoading, currentStreak, lastActive, celebration, storageKey]);

  if (!celebration) return null;

  return (
    <StreakCompletionAnimation
      previousCount={celebration.previousCount}
      newCount={celebration.newCount}
      visible={!!celebration}
      onContinue={() => setCelebration(null)}
    />
  );
}
