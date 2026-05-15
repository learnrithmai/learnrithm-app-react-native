/**
 * Date Utility Functions
 *
 * Common date formatting and manipulation functions
 */

/**
 * Format a timestamp as a relative time string (e.g., "5 min ago")
 *
 * @param timestamp - ISO string timestamp
 * @returns Formatted relative time string
 */
export function getTimeAgo(timestamp: string): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / 60000);

  if (diffInMinutes < 1) return 'Just now';
  if (diffInMinutes < 60) return `${diffInMinutes} min ago`;
  if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
  return `${Math.floor(diffInMinutes / 1440)}d ago`;
}

/**
 * Format a timestamp as a short date string (e.g., "Jan 15, 2026")
 *
 * @param timestamp - ISO string timestamp
 * @returns Formatted date string
 */
export function formatDate(timestamp: string): string {
  const date = new Date(timestamp);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Format a timestamp as a short time string (e.g., "3:45 PM")
 *
 * @param timestamp - ISO string timestamp
 * @returns Formatted time string
 */
export function formatTime(timestamp: string): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Format a timestamp as a full date and time string
 *
 * @param timestamp - ISO string timestamp
 * @returns Formatted date and time string
 */
export function formatDateTime(timestamp: string): string {
  return `${formatDate(timestamp)} at ${formatTime(timestamp)}`;
}