import type { Timestamp } from 'firebase/firestore';

export function formatRelativeTime(timestamp: Timestamp | null | undefined): string {
  if (!timestamp) return 'Just now';
  const date = typeof timestamp.toDate === 'function' ? timestamp.toDate() : new Date();
  const diffSeconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));

  if (diffSeconds < 45) return 'Just now';
  if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`;
  if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)}h ago`;
  if (diffSeconds < 604800) return `${Math.floor(diffSeconds / 86400)}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function extractHashtags(text: string, maxTags = 5): string[] {
  const matches = text.match(/#([a-zA-Z0-9_]{2,24})/g) || [];
  const unique: string[] = [];
  for (const raw of matches) {
    const clean = raw.toLowerCase();
    if (!unique.includes(clean)) {
      unique.push(clean);
    }
    if (unique.length >= maxTags) break;
  }
  return unique;
}

export function getKarmaTier(karma: number): { title: string; nextThreshold: number } {
  if (karma >= 1000) return { title: 'Campus Legend', nextThreshold: 2500 };
  if (karma >= 500) return { title: 'Campus Voice', nextThreshold: 1000 };
  if (karma >= 250) return { title: 'Campus Regular', nextThreshold: 500 };
  return { title: 'Campus Newcomer', nextThreshold: 250 };
}

export function isConfessionExpired(
  isEphemeral?: boolean,
  expiresAt?: Timestamp | null
): boolean {
  if (!isEphemeral || !expiresAt) return false;
  const ms = typeof expiresAt.toMillis === 'function' ? expiresAt.toMillis() : 0;
  return ms > 0 && Date.now() >= ms;
}

export function formatTimeRemaining(expiresAt?: Timestamp | null): string | null {
  if (!expiresAt || typeof expiresAt.toMillis !== 'function') return null;
  const diffMs = expiresAt.toMillis() - Date.now();
  if (diffMs <= 0) return 'Expired';
  const totalMinutes = Math.ceil(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours > 0) {
    return `${hours}h ${mins}m left`;
  }
  return `${mins}m left`;
}
