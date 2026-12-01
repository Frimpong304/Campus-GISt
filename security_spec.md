# HushYard Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Identity Integrity**: Every user-authored document (`users`, `confessions`, `replies`, `votes`, `pollVotes`, `reports`, `replyVotes`) MUST bind its `uid`/`authorUid` field strictly to `request.auth.uid` on creation and freeze it immutably on update.
2. **Verified Authentication**: Every write requires an authenticated user with `request.auth.token.email_verified == true`.
3. **Zero PII Exposure**: `users/{userId}` stores zero PII (no email/phone/address) and is readable/writable strictly by `request.auth.uid == userId`. No `list` access is permitted on `/users`.
4. **Master Gate Relational Integrity**: Replies, confession votes, poll votes, and reports cannot exist without an existing parent confession. Replies can only be created when the parent confession's `status == 'active'`.
5. **OJ Anti-Spoofing**: On reply creation, `isOJ` MUST equal `(parentConfession.authorUid == request.auth.uid)` and `anonHandle == 'OJ'` is only permitted when `isOJ == true`.
6. **Terminal State Locking**: Once a confession reaches `status == 'removed'`, non-admin updates are permanently rejected.
7. **Temporal Integrity**: `createdAt` MUST equal `request.time` on create and remain immutable. `updatedAt` MUST equal `request.time` on create and every update.
8. **Bounded Payloads & Path ID Hardening**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), all strings enforce explicit `.size()` bounds matching `firebase-blueprint.json`, and all arrays enforce `.size() <= MAX` plus first-element type validation.
9. **Atomic Score & Interaction Sync**: Voting, poll voting, and reporting require atomic presence of the user's corresponding interaction sub-document via `existsAfter()` / `exists()` and strictly bounded deltas (`score` delta within `[-2, +2]`, `replyCount` and `reportCount` increment by `+1`).
10. **Secure List Queries**: Every `allow list` explicitly evaluates `resource.data` without calling `get()`/`exists()`.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Path | Malicious Payload / Action | Expected Result |
|---|---|---|---|---|
| 1 | **Identity Spoofing** | `/confessions/c1` (create) | `{ authorUid: "victim_uid", ...validFields }` signed in as `attacker_uid` | `PERMISSION_DENIED` |
| 2 | **Shadow Field Injection** | `/confessions/c1` (create) | `{ ...validConfession, isVerified: true, role: "admin" }` | `PERMISSION_DENIED` |
| 3 | **Email Spoofing (Unverified Admin)** | `/confessions/c1` (update) | Token `{ email: "paulfrimpong304@gmail.com", email_verified: false }` setting `status: "removed"` | `PERMISSION_DENIED` |
| 4 | **PII / Profile Snooping** | `/users/victim_uid` (get) | Signed in as `attacker_uid` reading another user's profile | `PERMISSION_DENIED` |
| 5 | **User Enumeration** | `/users` (list) | Any user listing `/users` collection | `PERMISSION_DENIED` |
| 6 | **OJ Handle Spoofing** | `/confessions/c1/replies/r1` (create) | Non-author setting `{ isOJ: true, anonHandle: "OJ" }` | `PERMISSION_DENIED` |
| 7 | **Orphaned Reply Write** | `/confessions/nonexistent/replies/r1` (create) | Creating a reply under a non-existent or removed confession | `PERMISSION_DENIED` |
| 8 | **Score Tampering / Ballot Stuffing** | `/confessions/c1` (update) | Updating `{ score: 99999, updatedAt: serverTimestamp() }` | `PERMISSION_DENIED` |
| 9 | **Value Poisoning on Allowed Key** | `/confessions/c1` (update) | Updating `{ score: "1000", updatedAt: serverTimestamp() }` (wrong type) | `PERMISSION_DENIED` |
| 10 | **Terminal State Resurrection** | `/confessions/removed_c1` (update) | Non-admin changing `status` from `'removed'` back to `'active'` | `PERMISSION_DENIED` |
| 11 | **Path ID Poisoning** | `/confessions/bad..id$hack` (create) | Invalid characters or >128 char document ID | `PERMISSION_DENIED` |
| 12 | **Backdated Timestamp Forgery** | `/confessions/c2` (create) | Providing `createdAt: Timestamp(2020-01-01)` instead of `request.time` | `PERMISSION_DENIED` |
