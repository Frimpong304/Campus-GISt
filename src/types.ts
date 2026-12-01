import type { Timestamp } from 'firebase/firestore';

export const CHANNELS = ['Confessions'] as const;

export type ChannelName = (typeof CHANNELS)[number];

export const CARD_COLORS = [
  'tangerine',
  'cobalt',
  'emerald',
  'crimson',
  'ochre',
  'slate',
] as const;

export type CardColor = (typeof CARD_COLORS)[number];

export const REPORT_REASONS = [
  'Harassment',
  'Personal Info / Doxxing',
  'Spam',
  'Hate Speech',
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export const ADMIN_EMAIL = 'paulfrimpong304@gmail.com';

// Strictly synchronized with firebase-blueprint.json bounds
export const VALIDATION_LIMITS = {
  CONFESSION_MIN_LENGTH: 3,
  CONFESSION_MAX_LENGTH: 500,
  REPLY_MIN_LENGTH: 1,
  REPLY_MAX_LENGTH: 400,
  LOCATION_MAX_LENGTH: 80,
  DAILY_PROMPT_MIN_LENGTH: 8,
  DAILY_PROMPT_MAX_LENGTH: 220,
  MAX_HASHTAGS: 5,
  MIN_POLL_OPTIONS: 2,
  MAX_POLL_OPTIONS: 4,
  POLL_OPTION_MAX_LENGTH: 80,
  MAX_PINNED_IDS: 50,
  AUTO_HIDE_SCORE_THRESHOLD: -5,
  BLUR_REPORT_THRESHOLD: 3,
  ID_PATTERN: /^[a-zA-Z0-9_-]{1,128}$/,
} as const;

export interface CardColorTheme {
  id: CardColor;
  label: string;
  bgClass: string;
  swatchClass: string;
  subtleSurfaceClass: string;
  borderClass: string;
}

export const CARD_COLOR_THEMES: Record<CardColor, CardColorTheme> = {
  tangerine: {
    id: 'tangerine',
    label: 'Tangerine',
    bgClass: 'bg-[#D95000]',
    swatchClass: 'bg-[#D95000]',
    subtleSurfaceClass: 'bg-black/15 hover:bg-black/25',
    borderClass: 'border-white/15',
  },
  cobalt: {
    id: 'cobalt',
    label: 'Cobalt',
    bgClass: 'bg-[#1D4ED8]',
    swatchClass: 'bg-[#1D4ED8]',
    subtleSurfaceClass: 'bg-black/15 hover:bg-black/25',
    borderClass: 'border-white/15',
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald',
    bgClass: 'bg-[#047857]',
    swatchClass: 'bg-[#047857]',
    subtleSurfaceClass: 'bg-black/15 hover:bg-black/25',
    borderClass: 'border-white/15',
  },
  crimson: {
    id: 'crimson',
    label: 'Crimson',
    bgClass: 'bg-[#BE123C]',
    swatchClass: 'bg-[#BE123C]',
    subtleSurfaceClass: 'bg-black/15 hover:bg-black/25',
    borderClass: 'border-white/15',
  },
  ochre: {
    id: 'ochre',
    label: 'Ochre',
    bgClass: 'bg-[#A16207]',
    swatchClass: 'bg-[#A16207]',
    subtleSurfaceClass: 'bg-black/15 hover:bg-black/25',
    borderClass: 'border-white/15',
  },
  slate: {
    id: 'slate',
    label: 'Charcoal',
    bgClass: 'bg-[#262626]',
    swatchClass: 'bg-[#262626]',
    subtleSurfaceClass: 'bg-black/25 hover:bg-black/35',
    borderClass: 'border-white/15',
  },
};

export interface UserProfile {
  uid: string;
  karma: number;
  locationName?: string;
  postCount: number;
  replyCount: number;
  voteCount: number;
  pinnedIds: string[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export const REACTION_KEYS = ['laugh', 'relatable', 'shocked', 'support'] as const;
export type ReactionKey = (typeof REACTION_KEYS)[number];

export interface ReactionOption {
  key: ReactionKey;
  emoji: string;
  label: string;
}

export const REACTION_OPTIONS: readonly ReactionOption[] = [
  { key: 'laugh', emoji: '😂', label: 'Funny' },
  { key: 'relatable', emoji: '💯', label: 'Relatable' },
  { key: 'shocked', emoji: '🤯', label: 'Wild' },
  { key: 'support', emoji: '❤️', label: 'Support' },
] as const;

export type ReactionCounts = Record<ReactionKey, number>;

export const EMPTY_REACTIONS: ReactionCounts = {
  laugh: 0,
  relatable: 0,
  shocked: 0,
  support: 0,
};

export interface Confession {
  id: string;
  authorUid: string;
  body: string;
  channel: string;
  color: CardColor;
  locationName?: string;
  hashtags: string[];
  score: number;
  replyCount: number;
  reportCount: number;
  status: 'active' | 'hidden' | 'removed';
  hasPoll: boolean;
  pollOptions: string[];
  pollCounts: number[];
  reactions?: ReactionCounts;
  isEphemeral?: boolean;
  expiresAt?: Timestamp | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Reply {
  id: string;
  confessionId: string;
  authorUid: string;
  anonHandle: string;
  isOJ: boolean;
  body: string;
  score: number;
  status: 'active' | 'removed';
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type FeedSort = 'newest' | 'most_commented' | 'loudest';
export type NavSection = 'feed' | 'pinned' | 'karma' | 'moderation';
