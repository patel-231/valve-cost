# Security Specification — ValveCost Register

## 1. Data Invariants
1. Every document lives under `/users/{userId}/...` and carries `ownerId == userId == request.auth.uid`.
2. Users can only read, list, create, update, or delete records strictly inside their own `{userId}` path, and writes require `request.auth.token.email_verified == true`.
3. `createdAt` and `ownerId` are immutable after document creation; `createdAt` must equal `request.time` on create, and `updatedAt` must equal `request.time` on create/update.
4. Every string field has explicit `.size()` bounds; every array field is strictly bounded (max 10–30 elements).
5. `costingRecords` with `status == 'finalized'` are terminally locked: no subsequent updates or deletes are permitted so historical costing reports remain permanently intact.
6. `monthlyExpenses` document IDs match `^\d{4}-\d{2}$` (duplicate monthly overhead records are prevented at the schema level).
7. Every document ID passes `isValidId()` regex validation on single-doc operations.
8. PII (`email`, `displayName`) resides strictly in `/users/{userId}` readable only by the matching owner.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Cross-tenant read**: User B attempts `get /users/USER_A/rawMaterials/mat1`.
2. **Cross-tenant list**: User B attempts `list /users/USER_A/valves`.
3. **Spoofed ownerId**: User A creates `/users/USER_A/rawMaterials/mat2` with `ownerId: "USER_B"`.
4. **Shadow field injection**: User A creates `rawMaterials/mat3` with extra ghost field `isAdmin: true`.
5. **Unverified email write**: User with `email_verified: false` creates a `rawMaterial`.
6. **Client timestamp forgery**: User A creates `rawMaterials/mat4` with `createdAt: 2020-01-01`.
7. **ID poisoning**: User A writes `/users/USER_A/components/bad..id!!` or a 200-char ID.
8. **Mutating immutable ownerId**: User A updates `rawMaterials/mat1` changing `ownerId`.
9. **Mutating finalized costing report**: User A updates `costingRecords/c1` where `existing().status == 'finalized'`.
10. **Deleting finalized costing report**: User A deletes `costingRecords/c1` where `existing().status == 'finalized'`.
11. **Unbounded array / negative weight**: User A creates a `component` with 15 material items or negative `inputWeightGrams`.
12. **Invalid month key**: User A creates `monthlyExpenses/not-a-month`.
