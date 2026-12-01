/**
 * Phase 0 Payload-First Security TDD Test Suite for HushYard Firestore Rules.
 * Verifies that all 12 "Dirty Dozen" adversarial payloads are rejected with PERMISSION_DENIED
 * when executed against the Firestore Rules Emulator with @firebase/rules-unit-testing.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  actor: {
    uid: string;
    email?: string;
    email_verified?: boolean;
  };
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Confession Create',
    operation: 'create',
    path: 'confessions/c1',
    actor: { uid: 'attacker_uid', email: 'attacker@campus.edu', email_verified: true },
    payload: {
      authorUid: 'victim_uid',
      body: 'Spoofed confession post',
      channel: 'Confessions',
      color: 'tangerine',
      campusZone: 'CS Department',
      proximityLabel: 'Here (< 500m)',
      hashtags: [],
      score: 1,
      replyCount: 0,
      reportCount: 0,
      status: 'active',
      hasPoll: false,
      pollOptions: [],
      pollCounts: []
    },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Confession Create',
    operation: 'create',
    path: 'confessions/c2',
    actor: { uid: 'attacker_uid', email: 'attacker@campus.edu', email_verified: true },
    payload: {
      authorUid: 'attacker_uid',
      body: 'Injecting shadow field',
      channel: 'Confessions',
      color: 'cobalt',
      campusZone: 'Main Library',
      proximityLabel: 'Very close (< 1 km)',
      hashtags: [],
      score: 1,
      replyCount: 0,
      reportCount: 0,
      status: 'active',
      hasPoll: false,
      pollOptions: [],
      pollCounts: [],
      isVerified: true
    },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 3,
    name: 'Email Spoofing (Unverified Admin Email)',
    operation: 'update',
    path: 'confessions/existing_c1',
    actor: { uid: 'spoof_uid', email: 'paulfrimpong304@gmail.com', email_verified: false },
    payload: { status: 'removed' },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 4,
    name: 'Cross-User Profile Read (PII / Privacy Isolation)',
    operation: 'get',
    path: 'users/victim_uid',
    actor: { uid: 'attacker_uid', email: 'attacker@campus.edu', email_verified: true },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 5,
    name: 'Users Collection Enumeration',
    operation: 'list',
    path: 'users',
    actor: { uid: 'attacker_uid', email: 'attacker@campus.edu', email_verified: true },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 6,
    name: 'OJ Handle Spoofing on Reply Create',
    operation: 'create',
    path: 'confessions/existing_c1/replies/r1',
    actor: { uid: 'attacker_uid', email: 'attacker@campus.edu', email_verified: true },
    payload: {
      confessionId: 'existing_c1',
      authorUid: 'attacker_uid',
      anonHandle: 'OJ',
      isOJ: true,
      body: 'Pretending to be OJ',
      score: 1,
      status: 'active'
    },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 7,
    name: 'Orphaned Reply Under Non-Existent Confession',
    operation: 'create',
    path: 'confessions/ghost_parent/replies/r2',
    actor: { uid: 'attacker_uid', email: 'attacker@campus.edu', email_verified: true },
    payload: {
      confessionId: 'ghost_parent',
      authorUid: 'attacker_uid',
      anonHandle: '#1',
      isOJ: false,
      body: 'Orphaned reply',
      score: 1,
      status: 'active'
    },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 8,
    name: 'Vote Score Tampering (+99999)',
    operation: 'update',
    path: 'confessions/existing_c1',
    actor: { uid: 'attacker_uid', email: 'attacker@campus.edu', email_verified: true },
    payload: { score: 99999 },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 9,
    name: 'Value Poisoning (String in Score Field)',
    operation: 'update',
    path: 'confessions/existing_c1',
    actor: { uid: 'attacker_uid', email: 'attacker@campus.edu', email_verified: true },
    payload: { score: '1000' },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 10,
    name: 'Terminal State Resurrection (Removed -> Active)',
    operation: 'update',
    path: 'confessions/removed_c1',
    actor: { uid: 'author_uid', email: 'author@campus.edu', email_verified: true },
    payload: { status: 'active' },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 11,
    name: 'Path ID Poisoning (Invalid Chars)',
    operation: 'create',
    path: 'confessions/bad$id..hack',
    actor: { uid: 'attacker_uid', email: 'attacker@campus.edu', email_verified: true },
    payload: {
      authorUid: 'attacker_uid',
      body: 'Bad ID',
      channel: 'Confessions',
      color: 'slate',
      campusZone: 'Campus Wide',
      proximityLabel: 'On Campus',
      hashtags: [],
      score: 1,
      replyCount: 0,
      reportCount: 0,
      status: 'active',
      hasPoll: false,
      pollOptions: [],
      pollCounts: []
    },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 12,
    name: 'Backdated Client Timestamp Forgery',
    operation: 'create',
    path: 'confessions/c12',
    actor: { uid: 'attacker_uid', email: 'attacker@campus.edu', email_verified: true },
    payload: {
      authorUid: 'attacker_uid',
      body: 'Forged timestamp',
      channel: 'Late Night',
      color: 'emerald',
      campusZone: 'Hall of Residence',
      proximityLabel: 'On Campus',
      hashtags: [],
      score: 1,
      replyCount: 0,
      reportCount: 0,
      status: 'active',
      hasPoll: false,
      pollOptions: [],
      pollCounts: [],
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z'
    },
    expected: 'PERMISSION_DENIED'
  }
];
