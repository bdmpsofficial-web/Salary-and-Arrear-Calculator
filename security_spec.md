# Security Specification — Session-Wise Teacher Salary & Arrear Tracker

## Data Invariants
1. Every document in `/users/{userId}` and its subcollections (`rateRules`, `months`, `receipts`) belongs exclusively to `userId == request.auth.uid`, and requires `request.auth.token.email_verified == true`.
2. Every document enforces `ownerId == request.auth.uid` on create and `ownerId == existing().ownerId` on update.
3. No user can list, read, create, update, or delete another teacher's profile, bank account, PRAN, monthly salary records, or receipts.
4. All IDs (`userId`, `ruleId`, `monthKey`, `receiptId`) must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` characters.
5. `createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on update.
6. All strings have explicit `.size() <= MAX` limits and all numeric values have finite range bounds.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/uid1`.
2. Unverified email user (`email_verified: false`) attempting to write `/users/uid1`.
3. Cross-tenant `get` on `/users/uid2/months/2023-04` by `uid1`.
4. Cross-tenant `list` on `/users/uid2/receipts` by `uid1`.
5. Identity spoofing: `uid1` creating `/users/uid1/rateRules/r1` with `ownerId: "uid2"`.
6. Ghost/shadow field injection: creating `/users/uid1` with extra `isAdmin: true` field.
7. Oversized string poisoning: `remarks` > 400 chars or `teacherName` > 100 chars.
8. Invalid path ID poisoning: `ruleId` longer than 128 chars or containing invalid characters.
9. Client timestamp forgery: `createdAt` set to a custom timestamp instead of `request.time`.
10. Immutable field mutation: updating `createdAt` or `monthKey` or `ownerId` on `/users/uid1/months/2023-04`.
11. Unbounded array injection: `receipt.monthKeys` with 100 items or non-string first element.
12. Invalid numeric/enum poisoning: `daPercent: -10` or `hraType: "invalid"`.
