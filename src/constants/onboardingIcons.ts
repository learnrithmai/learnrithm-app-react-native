/**
 * Drawn icons for onboarding answer tiles, keyed by option id.
 * Replaces the emoji that used to stand in for icons, using only brand tints.
 */
import type { OptionIcon } from '@/components/OptionTile';

const BLUE = '#0269E0';
const GREEN = '#198754';
const GOLD = '#E39B00';
const CORAL = '#E5533D';
const INK = '#0A0910';

export const ONBOARDING_ICONS: Record<string, OptionIcon> = {
  // Grades
  struggling: { name: 'trending-down', tint: CORAL },
  average: { name: 'remove', tint: GOLD },
  'pretty-good': { name: 'trending-up', tint: BLUE },
  'top-of-class': { name: 'trophy', tint: GREEN },
  // Study level
  'secondary-school': { name: 'book', tint: BLUE },
  university: { name: 'school', tint: GREEN },
  'professional-exam': { name: 'briefcase', tint: INK },
  'language-skill': { name: 'language', tint: GOLD },
  'primary-school': { name: 'pencil', tint: CORAL },
  'something-else': { name: 'ellipsis-horizontal', tint: INK },
  // Pain points
  'nothing-sticks': { name: 'water', tint: BLUE },
  'run-out-of-time': { name: 'alarm', tint: CORAL },
  'textbooks-overwhelming': { name: 'library', tint: GOLD },
  'dont-know-where-to-start': { name: 'compass', tint: GREEN },
  'lose-focus': { name: 'eye-off', tint: INK },
  'dont-know-how-to-test': { name: 'help-circle', tint: BLUE },
  procrastination: { name: 'hourglass', tint: GOLD },
  'forget-everything': { name: 'refresh', tint: CORAL },
  // Daily goal
  '5-minutes': { name: 'flash', tint: GOLD },
  '10-minutes': { name: 'flame', tint: CORAL },
  '20-minutes': { name: 'barbell', tint: BLUE },
  '30-minutes-plus': { name: 'trophy', tint: GREEN },
};

/** Sign-up "who are you" roles. */
export const ROLE_ICONS: Record<string, OptionIcon> = {
  student: { name: 'school', tint: BLUE },
  teacher: { name: 'easel', tint: GREEN },
  parent: { name: 'people', tint: GOLD },
  professional: { name: 'briefcase', tint: INK },
  other: { name: 'sparkles', tint: CORAL },
};

/** Sign-up "how did you hear about us" sources. */
export const DISCOVERY_ICONS: Record<string, OptionIcon> = {
  instagram: { name: 'logo-instagram', tint: CORAL },
  tiktok: { name: 'logo-tiktok', tint: INK },
  friend: { name: 'people', tint: GREEN },
  school: { name: 'business', tint: BLUE },
  google: { name: 'logo-google', tint: BLUE },
  youtube: { name: 'logo-youtube', tint: CORAL },
  event: { name: 'calendar', tint: GOLD },
  other: { name: 'chatbubble-ellipses', tint: INK },
};

export const iconForOption = (id: string): OptionIcon =>
  ONBOARDING_ICONS[id] ?? { name: 'ellipse', tint: BLUE };
