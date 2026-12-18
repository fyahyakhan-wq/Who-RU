# Who RU — Firestore Security Specification

## 1. Data Invariants
- Every document under `/users/{userId}` belongs strictly to the authenticated, email-verified user whose `request.auth.uid == userId`.
- `uid` is immutable after creation (`incoming().uid == existing().uid`).
- `createdAt` is immutable (`incoming().createdAt == existing().createdAt`) and must equal `request.time` on creation; `updatedAt` must equal `request.time` on both create and update.
- All numeric progress counters (`xp`, `matchesPlayed`, `wins`, `kills`, `tasksDone`) must be bounded integers (`>= 0`).
- All string fields enforce strict length limits and regex validation (`skinColor` hex, `hatId`/`visorId` slug).
- Collection listing (`allow list`) on `/users` is explicitly denied (`if false;`) to prevent player enumeration.
- No PII fields (`email`, `phone`, etc.) are stored in Firestore documents.

## 2. Adversarial Payloads (Red Team Verification)
1. **Unauthenticated read/write**: Rejected by `isSignedIn()` / `isVerifiedUser()`.
2. **Unverified email write (`email_verified: false`)**: Rejected by `isVerifiedUser()`.
3. **Cross-user access (`userId != auth.uid`)**: Rejected by `isOwner(userId)`.
4. **UID spoofing (`incoming().uid != auth.uid`)**: Rejected by `isValidUserProfile()`.
5. **Shadow / ghost field injection (`isAdmin: true`)**: Rejected by `hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.
6. **Immutable timestamp tampering (`createdAt != existing().createdAt`)**: Rejected by `incoming().createdAt == existing().createdAt`.
7. **Client-clock timestamp forgery (`updatedAt != request.time`)**: Rejected by `incoming().updatedAt == request.time`.
8. **Negative or float stat poisoning (`xp: -100` or `xp: 1.5`)**: Rejected by `is int && >= 0`.
9. **Oversized string DoS (`displayName` > 32 chars, `photoUrl` > 512 chars)**: Rejected by `.size()` checks.
10. **Invalid hex color XSS/malformed (`skinColor: "red"`)**: Rejected by `matches('^#[0-9a-fA-F]{6}$')`.
11. **Malformed document ID (`userId` > 128 chars or special chars)**: Rejected by `isValidId(userId)`.
12. **Blanket collection query (`getDocs(collection(db, 'users'))`)**: Rejected by `allow list: if false;`.
