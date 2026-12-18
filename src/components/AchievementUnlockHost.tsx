/**
 * Mounted once in the root layout. Shows the existing AchievementUnlockModal
 * for whatever reportProgress() unlocks, one at a time.
 */
import React, { useCallback, useEffect, useState } from 'react';
import AchievementUnlockModal from '@/components/AchievementUnlockModal';
import { subscribeToUnlocks } from '@/lib/achievements/store';
import { achievementShareMessage, shareText } from '@/lib/achievements/share';
import type { UnlockNotice } from '@/lib/achievements/types';
import type { AchievementUnlockEvent } from '@/types/quizGamification';

export function toUnlockEvent(notice: UnlockNotice): AchievementUnlockEvent {
  const { definition, unlockedAt } = notice;
  return {
    achievement: {
      id: definition.id,
      title: definition.title,
      description: definition.description,
      icon: definition.emoji,
      category: definition.category === 'streaks' ? 'streak' : 'completion',
      rarity: definition.rarity,
      unlocked: true,
      unlockedAt,
      progress: { current: definition.target, required: definition.target, percentage: 100 },
      rewards: [],
    },
    unlockedAt,
    xpEarned: 0,
    celebrationShown: false,
  };
}

export default function AchievementUnlockHost() {
  const [queue, setQueue] = useState<UnlockNotice[]>([]);

  useEffect(
    () => subscribeToUnlocks((notices) => setQueue((current) => [...current, ...notices])),
    []
  );

  const handleClose = useCallback(() => setQueue((current) => current.slice(1)), []);

  const head = queue[0];
  if (!head) return null;

  return (
    <AchievementUnlockModal
      key={head.definition.id}
      visible
      achievement={toUnlockEvent(head)}
      achievementsQueue={queue.map(toUnlockEvent)}
      onClose={handleClose}
      onShare={() => shareText(achievementShareMessage(head.definition))}
      autoCloseDelay={4500}
    />
  );
}
