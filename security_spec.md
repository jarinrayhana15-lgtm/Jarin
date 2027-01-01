# AIVANTA Security Specification

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every conversation under `/users/{userId}/conversations/{conversationId}` and every message under `/users/{userId}/conversations/{conversationId}/messages/{messageId}` must have `ownerId == userId == request.auth.uid`.
2. **Email Verification Gate**: Write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Master Gate Sync**: Messages can only be created or read if the parent conversation document exists and is owned by `request.auth.uid`.
4. **No PII Storage**: User emails, phone numbers, or addresses are never stored in Firestore documents.
5. **Immutable Identity & Timestamps**: `ownerId` and `createdAt` cannot change on update. All `createdAt` / `updatedAt` timestamps must equal `request.time`.
6. **Strict Bounds & Keys**: Only allowlisted keys are permitted (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update). All strings enforce explicit min/max lengths, and document IDs match `^[a-zA-Z0-9_\-]+$` (`size <= 128`).
7. **Default Deny**: Every unspecified path (including `/test/connection`) is denied by the catch-all rule.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-User Read**: User B attempts `get` on `/users/userA/conversations/conv1`.
2. **Cross-User List**: User B attempts `list` on `/users/userA/conversations`.
3. **Spoofed Owner on Create**: User A creates conversation with `ownerId: "userB"`.
4. **Shadow Field Injection (Conversation)**: User A creates conversation with extra field `isAdmin: true`.
5. **Unverified Email Write**: User A with `email_verified: false` creates a conversation.
6. **Poisoned Document ID**: User A creates conversation with ID containing spaces or > 128 characters.
7. **Client-Spoofed Timestamp**: User A creates conversation with `createdAt` set to a past timestamp instead of `request.time`.
8. **Invalid Language Enum**: User A creates conversation with `language: "klingon"`.
9. **Oversized Message Content**: User A creates message with `content` > 16,000 characters.
10. **Invalid Message Role**: User A creates message with `role: "system"`.
11. **Orphaned Message Write**: User A creates message under a non-existent `conversationId`.
12. **Immutable Field Mutation**: User A updates conversation attempting to change `ownerId` or `createdAt` (or shadow field `titleExtra`).
