import { Share } from 'react-native';
import type { AchievementDefinition } from './types';

const APP_LINK = 'https://app.learnrithm.com';

export function achievementShareMessage(def: Pick<AchievementDefinition, 'title' | 'description' | 'emoji'>): string {
  return `${def.emoji} I just unlocked "${def.title}" on Learnrithm: ${def.description}. Study with me: ${APP_LINK}`;
}

export function summaryShareMessage(unlocked: number, total: number, bestStreak: number): string {
  const streak = bestStreak > 0 ? ` and a ${bestStreak}-day best streak` : '';
  return `🏆 ${unlocked}/${total} achievements${streak} on Learnrithm. Study with me: ${APP_LINK}`;
}

export async function shareText(message: string): Promise<void> {
  try {
    await Share.share({ message });
  } catch {
    // Share sheet dismissed or unavailable.
  }
}
