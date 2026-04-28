/**
 * Onboarding Options Data
 *
 * Predefined options for onboarding selections.
 * Includes roles, discovery sources, and other select options.
 */

export interface RoleOption {
  id: string;
  label: string;
  emoji: string;
  subtitle: string;
}

export interface DiscoveryOption {
  id: string;
  label: string;
  emoji: string;
}

/**
 * Role options for "Who are you?" step
 */
export const roleOptions: RoleOption[] = [
  {
    id: 'student',
    label: 'Student',
    emoji: '🎓',
    subtitle: "I'm here to learn",
  },
  {
    id: 'teacher',
    label: 'Teacher',
    emoji: '📚',
    subtitle: 'I help others learn',
  },
  {
    id: 'parent',
    label: 'Parent',
    emoji: '👨‍👧',
    subtitle: 'Supporting my child',
  },
  {
    id: 'professional',
    label: 'Professional',
    emoji: '💼',
    subtitle: 'Learning for work',
  },
  {
    id: 'other',
    label: 'Other',
    emoji: '✨',
    subtitle: 'Something else',
  },
];

/**
 * Discovery source options for "How did you hear about us?" step
 */
export const discoveryOptions: DiscoveryOption[] = [
  { id: 'instagram', label: 'Instagram', emoji: '📸' },
  { id: 'tiktok', label: 'TikTok', emoji: '🎵' },
  { id: 'friend', label: 'A Friend', emoji: '👋' },
  { id: 'school', label: 'School', emoji: '🏫' },
  { id: 'google', label: 'Google', emoji: '🔍' },
  { id: 'youtube', label: 'YouTube', emoji: '▶️' },
  { id: 'event', label: 'Event', emoji: '🎪' },
  { id: 'other', label: 'Other', emoji: '💬' },
];
