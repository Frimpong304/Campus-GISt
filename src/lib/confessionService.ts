import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { extractHashtags } from './timeUtils';
import {
  CARD_COLORS,
  EMPTY_REACTIONS,
  REACTION_KEYS,
  REPORT_REASONS,
  VALIDATION_LIMITS,
  type CardColor,
  type Confession,
  type ReactionCounts,
  type ReactionKey,
  type Reply,
  type ReportReason,
  type UserProfile,
} from '../types';

function assertValidEnum<T extends string>(val: string, list: readonly T[], field: string): T {
  if (!list.includes(val as T)) {
    throw new Error(`Invalid ${field}: ${val}`);
  }
  return val as T;
}

export async function ensureUserProfile(uid: string): Promise<UserProfile> {
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const initialProfile = {
      uid,
      karma: 100,
      locationName: 'Local Area',
      postCount: 0,
      replyCount: 0,
      voteCount: 0,
      pinnedIds: [] as string[],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(userRef, initialProfile);
    const createdSnap = await getDoc(userRef);
    return createdSnap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const userPath = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserProfile) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, userPath);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export function subscribeActiveConfessions(
  onData: (confessions: Confession[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'confessions';
  const q = query(collection(db, 'confessions'), where('status', '==', 'active'));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Confession[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Confession, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export function subscribeMyConfessions(
  uid: string,
  onData: (confessions: Confession[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'confessions';
  const q = query(collection(db, 'confessions'), where('authorUid', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Confession[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Confession, 'id'>),
      }));
      items.sort((a, b) => {
        const ta = a.createdAt?.toMillis() ?? Date.now();
        const tb = b.createdAt?.toMillis() ?? Date.now();
        return tb - ta;
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export function subscribeModerationConfessions(
  onData: (confessions: Confession[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'confessions';
  const q = query(collection(db, 'confessions'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Confession[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Confession, 'id'>),
      }));
      items.sort((a, b) => b.reportCount - a.reportCount);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export interface CreateConfessionInput {
  authorUid: string;
  body: string;
  color: CardColor;
  locationName: string;
  pollOptions?: string[];
  isEphemeral?: boolean;
  profile: UserProfile | null;
}

export async function createConfession(input: CreateConfessionInput): Promise<string> {
  const cleanBody = input.body.trim().slice(0, VALIDATION_LIMITS.CONFESSION_MAX_LENGTH);
  if (cleanBody.length < VALIDATION_LIMITS.CONFESSION_MIN_LENGTH) {
    throw new Error('Confession must be at least 3 characters long.');
  }

  const color = assertValidEnum(input.color, CARD_COLORS, 'color');
  const cleanLocation =
    input.locationName.trim().slice(0, VALIDATION_LIMITS.LOCATION_MAX_LENGTH) || 'Local Area';

  const cleanedPoll = (input.pollOptions ?? [])
    .map((o) => o.trim().slice(0, VALIDATION_LIMITS.POLL_OPTION_MAX_LENGTH))
    .filter((o) => o.length > 0)
    .slice(0, VALIDATION_LIMITS.MAX_POLL_OPTIONS);

  const hasPoll = cleanedPoll.length >= VALIDATION_LIMITS.MIN_POLL_OPTIONS;
  const pollOptions = hasPoll ? cleanedPoll : [];
  const pollCounts = hasPoll ? cleanedPoll.map(() => 0) : [];
  const hashtags = extractHashtags(cleanBody, VALIDATION_LIMITS.MAX_HASHTAGS);

  const isEphemeral = Boolean(input.isEphemeral);
  const expiresAt = isEphemeral
    ? Timestamp.fromMillis(Date.now() + 24 * 60 * 60 * 1000)
    : null;

  const newDocRef = doc(collection(db, 'confessions'));
  const path = `confessions/${newDocRef.id}`;

  try {
    const batch = writeBatch(db);
    batch.set(newDocRef, {
      authorUid: input.authorUid,
      body: cleanBody,
      channel: 'Confessions',
      color,
      locationName: cleanLocation,
      hashtags,
      score: 0,
      replyCount: 0,
      reportCount: 0,
      status: 'active',
      hasPoll,
      pollOptions,
      pollCounts,
      reactions: { ...EMPTY_REACTIONS },
      isEphemeral,
      expiresAt,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (input.profile) {
      batch.update(doc(db, 'users', input.authorUid), {
        karma: Math.min(1000000, input.profile.karma + 10),
        postCount: Math.min(100000, input.profile.postCount + 1),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return newDocRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserReactionForConfession(
  confessionId: string,
  uid: string
): Promise<ReactionKey | null> {
  const path = `confessions/${confessionId}/reactions/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'confessions', confessionId, 'reactions', uid));
    if (!snap.exists()) return null;
    const raw = snap.data().reaction;
    return REACTION_KEYS.includes(raw as ReactionKey) ? (raw as ReactionKey) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function toggleReactionOnConfession(
  confession: Confession,
  uid: string,
  targetReaction: ReactionKey,
  currentReaction: ReactionKey | null
): Promise<ReactionKey | null> {
  const validReaction = assertValidEnum(targetReaction, REACTION_KEYS, 'reaction');
  const nextReaction: ReactionKey | null =
    currentReaction === validReaction ? null : validReaction;

  const baseReactions: ReactionCounts = {
    laugh: confession.reactions?.laugh ?? 0,
    relatable: confession.reactions?.relatable ?? 0,
    shocked: confession.reactions?.shocked ?? 0,
    support: confession.reactions?.support ?? 0,
  };

  const nextReactions: ReactionCounts = { ...baseReactions };
  if (currentReaction) {
    nextReactions[currentReaction] = Math.max(0, nextReactions[currentReaction] - 1);
  }
  if (nextReaction) {
    nextReactions[nextReaction] = Math.min(100000, nextReactions[nextReaction] + 1);
  }

  const confessionRef = doc(db, 'confessions', confession.id);
  const reactionRef = doc(db, 'confessions', confession.id, 'reactions', uid);
  const path = `confessions/${confession.id}/reactions/${uid}`;

  try {
    const batch = writeBatch(db);
    if (nextReaction === null) {
      batch.delete(reactionRef);
    } else if (currentReaction === null) {
      batch.set(reactionRef, {
        uid,
        confessionId: confession.id,
        reaction: nextReaction,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(reactionRef, {
        reaction: nextReaction,
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(confessionRef, {
      reactions: nextReactions,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return nextReaction;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function voteOnConfession(
  confession: Confession,
  uid: string,
  targetValue: 1 | -1,
  currentVote: -1 | 0 | 1,
  profile: UserProfile | null
): Promise<-1 | 0 | 1> {
  const nextVote: -1 | 0 | 1 = currentVote === targetValue ? 0 : targetValue;
  const delta = nextVote - currentVote;
  if (delta === 0) return currentVote;

  const newScore = Math.max(-100, Math.min(100000, confession.score + delta));
  const shouldAutoHide = newScore <= VALIDATION_LIMITS.AUTO_HIDE_SCORE_THRESHOLD;

  const confessionRef = doc(db, 'confessions', confession.id);
  const voteRef = doc(db, 'confessions', confession.id, 'votes', uid);
  const path = `confessions/${confession.id}/votes/${uid}`;

  try {
    const batch = writeBatch(db);

    if (nextVote === 0) {
      batch.delete(voteRef);
    } else if (currentVote === 0) {
      batch.set(voteRef, {
        uid,
        confessionId: confession.id,
        value: nextVote,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(voteRef, {
        value: nextVote,
        updatedAt: serverTimestamp(),
      });
    }

    if (shouldAutoHide) {
      batch.update(confessionRef, {
        score: newScore,
        status: 'hidden',
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(confessionRef, {
        score: newScore,
        updatedAt: serverTimestamp(),
      });
    }

    if (currentVote === 0 && nextVote !== 0 && profile) {
      batch.update(doc(db, 'users', uid), {
        karma: Math.min(1000000, profile.karma + 2),
        voteCount: Math.min(100000, profile.voteCount + 1),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return nextVote;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserVoteForConfession(
  confessionId: string,
  uid: string
): Promise<-1 | 0 | 1> {
  const path = `confessions/${confessionId}/votes/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'confessions', confessionId, 'votes', uid));
    if (!snap.exists()) return 0;
    const val = snap.data().value;
    return val === 1 ? 1 : val === -1 ? -1 : 0;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchUserPollVote(
  confessionId: string,
  uid: string
): Promise<number | null> {
  const path = `confessions/${confessionId}/pollVotes/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'confessions', confessionId, 'pollVotes', uid));
    if (!snap.exists()) return null;
    const idx = snap.data().optionIndex;
    return typeof idx === 'number' ? idx : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function castPollVote(
  confession: Confession,
  uid: string,
  optionIndex: number,
  profile: UserProfile | null
): Promise<void> {
  if (!confession.hasPoll || optionIndex < 0 || optionIndex >= confession.pollOptions.length) {
    throw new Error('Invalid poll option.');
  }

  const nextCounts = confession.pollCounts.map((count, i) =>
    i === optionIndex ? count + 1 : count
  );

  const confessionRef = doc(db, 'confessions', confession.id);
  const pollVoteRef = doc(db, 'confessions', confession.id, 'pollVotes', uid);
  const path = `confessions/${confession.id}/pollVotes/${uid}`;

  try {
    const batch = writeBatch(db);
    batch.set(pollVoteRef, {
      uid,
      confessionId: confession.id,
      optionIndex,
      createdAt: serverTimestamp(),
    });
    batch.update(confessionRef, {
      pollCounts: nextCounts,
      updatedAt: serverTimestamp(),
    });

    if (profile) {
      batch.update(doc(db, 'users', uid), {
        karma: Math.min(1000000, profile.karma + 2),
        voteCount: Math.min(100000, profile.voteCount + 1),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function reportConfession(
  confession: Confession,
  uid: string,
  reason: ReportReason
): Promise<void> {
  const validReason = assertValidEnum(reason, REPORT_REASONS, 'reason');
  const confessionRef = doc(db, 'confessions', confession.id);
  const reportRef = doc(db, 'confessions', confession.id, 'reports', uid);
  const path = `confessions/${confession.id}/reports/${uid}`;

  try {
    const existingReport = await getDoc(reportRef);
    if (existingReport.exists()) {
      throw new Error('You have already flagged this confession.');
    }

    const batch = writeBatch(db);
    batch.set(reportRef, {
      uid,
      confessionId: confession.id,
      reason: validReason,
      createdAt: serverTimestamp(),
    });
    batch.update(confessionRef, {
      reportCount: confession.reportCount + 1,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    if (error instanceof Error && error.message.includes('already flagged')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeConfession(confessionId: string): Promise<void> {
  const path = `confessions/${confessionId}`;
  try {
    await updateDoc(doc(db, 'confessions', confessionId), {
      status: 'removed',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function permanentlyDeleteConfession(confessionId: string): Promise<void> {
  const path = `confessions/${confessionId}`;
  try {
    const repliesSnap = await getDocs(collection(db, 'confessions', confessionId, 'replies'));
    const batch = writeBatch(db);
    repliesSnap.docs.forEach((replyDoc) => {
      batch.delete(replyDoc.ref);
    });
    batch.delete(doc(db, 'confessions', confessionId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function moderateConfessionStatus(
  confessionId: string,
  status: 'active' | 'hidden' | 'removed'
): Promise<void> {
  const path = `confessions/${confessionId}`;
  try {
    await updateDoc(doc(db, 'confessions', confessionId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeReplies(
  confessionId: string,
  onData: (replies: Reply[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `confessions/${confessionId}/replies`;
  const q = query(
    collection(db, 'confessions', confessionId, 'replies'),
    where('status', '==', 'active')
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Reply[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Reply, 'id'>),
      }));
      items.sort((a, b) => {
        const ta = a.createdAt?.toMillis() ?? Date.now();
        const tb = b.createdAt?.toMillis() ?? Date.now();
        return ta - tb;
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export function computeAnonHandleForUser(
  confessionAuthorUid: string,
  existingReplies: Reply[],
  currentUid: string
): { anonHandle: string; isOJ: boolean } {
  if (currentUid === confessionAuthorUid) {
    return { anonHandle: 'OJ', isOJ: true };
  }

  const existing = existingReplies.find((r) => r.authorUid === currentUid && !r.isOJ);
  if (existing) {
    return { anonHandle: existing.anonHandle, isOJ: false };
  }

  const usedNumbers = new Set<number>();
  for (const reply of existingReplies) {
    if (!reply.isOJ && reply.anonHandle.startsWith('#')) {
      const n = Number.parseInt(reply.anonHandle.slice(1), 10);
      if (!Number.isNaN(n)) usedNumbers.add(n);
    }
  }

  let nextNum = 1;
  while (usedNumbers.has(nextNum) && nextNum < 999) {
    nextNum += 1;
  }
  return { anonHandle: `#${nextNum}`, isOJ: false };
}

export async function createReply(
  confession: Confession,
  existingReplies: Reply[],
  authorUid: string,
  body: string,
  profile: UserProfile | null
): Promise<string> {
  const cleanBody = body.trim().slice(0, VALIDATION_LIMITS.REPLY_MAX_LENGTH);
  if (cleanBody.length < VALIDATION_LIMITS.REPLY_MIN_LENGTH) {
    throw new Error('Reply cannot be empty.');
  }

  const { anonHandle, isOJ } = computeAnonHandleForUser(
    confession.authorUid,
    existingReplies,
    authorUid
  );

  const replyRef = doc(collection(db, 'confessions', confession.id, 'replies'));
  const confessionRef = doc(db, 'confessions', confession.id);
  const path = `confessions/${confession.id}/replies/${replyRef.id}`;

  try {
    const batch = writeBatch(db);
    batch.set(replyRef, {
      confessionId: confession.id,
      authorUid,
      anonHandle,
      isOJ,
      body: cleanBody,
      score: 0,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(confessionRef, {
      replyCount: confession.replyCount + 1,
      updatedAt: serverTimestamp(),
    });

    if (profile) {
      batch.update(doc(db, 'users', authorUid), {
        karma: Math.min(1000000, profile.karma + 5),
        replyCount: Math.min(100000, profile.replyCount + 1),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return replyRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function voteOnReply(
  confessionId: string,
  reply: Reply,
  uid: string,
  targetValue: 1 | -1,
  currentVote: -1 | 0 | 1
): Promise<-1 | 0 | 1> {
  const nextVote: -1 | 0 | 1 = currentVote === targetValue ? 0 : targetValue;
  const delta = nextVote - currentVote;
  if (delta === 0) return currentVote;

  const newScore = Math.max(-50, Math.min(10000, reply.score + delta));
  const replyRef = doc(db, 'confessions', confessionId, 'replies', reply.id);
  const voteRef = doc(db, 'confessions', confessionId, 'replies', reply.id, 'replyVotes', uid);
  const path = `confessions/${confessionId}/replies/${reply.id}/replyVotes/${uid}`;

  try {
    const batch = writeBatch(db);
    if (nextVote === 0) {
      batch.delete(voteRef);
    } else if (currentVote === 0) {
      batch.set(voteRef, {
        uid,
        replyId: reply.id,
        value: nextVote,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(voteRef, {
        value: nextVote,
        updatedAt: serverTimestamp(),
      });
    }
    batch.update(replyRef, {
      score: newScore,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return nextVote;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserReplyVotes(
  confessionId: string,
  replies: Reply[],
  uid: string
): Promise<Record<string, -1 | 0 | 1>> {
  const results: Record<string, -1 | 0 | 1> = {};
  await Promise.all(
    replies.map(async (reply) => {
      const path = `confessions/${confessionId}/replies/${reply.id}/replyVotes/${uid}`;
      try {
        const snap = await getDoc(
          doc(db, 'confessions', confessionId, 'replies', reply.id, 'replyVotes', uid)
        );
        if (snap.exists()) {
          const val = snap.data().value;
          results[reply.id] = val === 1 ? 1 : val === -1 ? -1 : 0;
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, path);
      }
    })
  );
  return results;
}

export async function removeReply(confessionId: string, replyId: string): Promise<void> {
  const path = `confessions/${confessionId}/replies/${replyId}`;
  try {
    await updateDoc(doc(db, 'confessions', confessionId, 'replies', replyId), {
      status: 'removed',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function permanentlyDeleteReply(
  confessionId: string,
  replyId: string
): Promise<void> {
  const path = `confessions/${confessionId}/replies/${replyId}`;
  try {
    await deleteDoc(doc(db, 'confessions', confessionId, 'replies', replyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function togglePinConfession(
  uid: string,
  profile: UserProfile,
  confessionId: string
): Promise<void> {
  const path = `users/${uid}`;
  const isPinned = profile.pinnedIds.includes(confessionId);
  const nextPinned = isPinned
    ? profile.pinnedIds.filter((id) => id !== confessionId)
    : [confessionId, ...profile.pinnedIds].slice(0, VALIDATION_LIMITS.MAX_PINNED_IDS);

  try {
    await updateDoc(doc(db, 'users', uid), {
      pinnedIds: nextPinned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserLocationName(uid: string, locationName: string): Promise<void> {
  const cleanLocation =
    locationName.trim().slice(0, VALIDATION_LIMITS.LOCATION_MAX_LENGTH) || 'Local Area';
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      locationName: cleanLocation,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function seedStarterConfessions(
  uid: string,
  locationName = 'Local Area'
): Promise<void> {
  const cleanLocation =
    locationName.trim().slice(0, VALIDATION_LIMITS.LOCATION_MAX_LENGTH) || 'Local Area';

  const starterPosts: Array<{
    body: string;
    color: CardColor;
    pollOptions?: string[];
    isEphemeral?: boolean;
  }> = [
    {
      body: 'Unpopular confession: I have rewritten my final year project architecture three times this semester and my supervisor still thinks I am on Chapter 2. #project #campuslife',
      color: 'tangerine',
    },
    {
      body: 'Quick campus poll before exam week officially destroys our sleep schedules: where do you actually get real studying done? #exams #study',
      color: 'cobalt',
      pollOptions: ['Library top floor', 'Empty lecture hall at night', 'Hostel desk at 2am', 'Pure adrenaline'],
    },
    {
      body: 'Late night rant before this disappears in 24 hours: why do my best ideas only show up at 1:45 AM when my laptop is on 9% battery? #latenight #qotd',
      color: 'slate',
      isEphemeral: true,
    },
    {
      body: 'To whoever returned my laptop charger to the security desk yesterday without taking anything: I genuinely hope your GPA climbs by 0.5 this semester. #kindness',
      color: 'emerald',
    },
    {
      body: 'Overheard in the food queue tonight: "My code runs in O(n!) but at least it compiles before the deadline." Honestly, relatable. #campus #debugging',
      color: 'crimson',
    },
  ];

  const existingSnap = await getDocs(
    query(collection(db, 'confessions'), where('status', '==', 'active'))
  );
  if (!existingSnap.empty) return;

  const batch = writeBatch(db);
  for (const post of starterPosts) {
    const ref = doc(collection(db, 'confessions'));
    const hasPoll = Boolean(post.pollOptions && post.pollOptions.length >= 2);
    const pollOptions = hasPoll ? post.pollOptions! : [];
    const pollCounts = hasPoll ? pollOptions.map(() => 0) : [];
    const isEphemeral = Boolean(post.isEphemeral);
    batch.set(ref, {
      authorUid: uid,
      body: post.body,
      channel: 'Confessions',
      color: post.color,
      locationName: cleanLocation,
      hashtags: extractHashtags(post.body, VALIDATION_LIMITS.MAX_HASHTAGS),
      score: 0,
      replyCount: 0,
      reportCount: 0,
      status: 'active',
      hasPoll,
      pollOptions,
      pollCounts,
      reactions: { ...EMPTY_REACTIONS },
      isEphemeral,
      expiresAt: isEphemeral ? Timestamp.fromMillis(Date.now() + 24 * 60 * 60 * 1000) : null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'confessions');
  }
}

export interface CustomDailyPromptData {
  question: string;
  hashtag: string;
}

export function subscribeCustomDailyPrompt(
  onData: (prompt: CustomDailyPromptData | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'settings/dailyPrompt';
  return onSnapshot(
    doc(db, 'settings', 'dailyPrompt'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      if (typeof data.question === 'string' && typeof data.hashtag === 'string') {
        onData({ question: data.question, hashtag: data.hashtag });
      } else {
        onData(null);
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function saveCustomDailyPrompt(
  question: string,
  hashtag = '#qotd'
): Promise<void> {
  const cleanQuestion = question.trim().slice(0, VALIDATION_LIMITS.DAILY_PROMPT_MAX_LENGTH);
  if (cleanQuestion.length < VALIDATION_LIMITS.DAILY_PROMPT_MIN_LENGTH) {
    throw new Error('Daily prompt must be at least 8 characters long.');
  }
  const normalizedTag = hashtag.trim().startsWith('#') ? hashtag.trim() : `#${hashtag.trim()}`;
  const cleanTag = /^#[a-zA-Z0-9_]{1,23}$/.test(normalizedTag) ? normalizedTag.toLowerCase() : '#qotd';

  const path = 'settings/dailyPrompt';
  try {
    await setDoc(doc(db, 'settings', 'dailyPrompt'), {
      question: cleanQuestion,
      hashtag: cleanTag,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function clearCustomDailyPrompt(): Promise<void> {
  const path = 'settings/dailyPrompt';
  try {
    await deleteDoc(doc(db, 'settings', 'dailyPrompt'));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function permanentlyDeleteConfessionsBatch(confessionIds: string[]): Promise<void> {
  for (const id of confessionIds) {
    await permanentlyDeleteConfession(id);
  }
}
