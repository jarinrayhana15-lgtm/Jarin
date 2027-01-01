import { strict as assert } from 'node:assert';

/**
 * Security test suite blueprint verifying AIVANTA's Dirty Dozen payloads
 * against firestore.rules invariants. Run with @firebase/rules-unit-testing
 * when a local Firestore emulator is available.
 */
export const dirtyDozenCases = [
  { id: 1, name: 'Cross-user conversation get', path: 'users/userA/conversations/conv1', actor: 'userB', expect: 'PERMISSION_DENIED' },
  { id: 2, name: 'Cross-user conversation list', path: 'users/userA/conversations', actor: 'userB', expect: 'PERMISSION_DENIED' },
  { id: 3, name: 'Spoofed ownerId on create', payload: { ownerId: 'userB', title: 'Hi', language: 'en', messageCount: 0 }, actor: 'userA', expect: 'PERMISSION_DENIED' },
  { id: 4, name: 'Shadow field injection', payload: { ownerId: 'userA', title: 'Hi', language: 'en', messageCount: 0, isAdmin: true }, actor: 'userA', expect: 'PERMISSION_DENIED' },
  { id: 5, name: 'Unverified email write', emailVerified: false, path: 'users/userA/conversations/conv1', actor: 'userA', expect: 'PERMISSION_DENIED' },
  { id: 6, name: 'Poisoned document ID (>128 chars or spaces)', path: 'users/userA/conversations/bad id!', actor: 'userA', expect: 'PERMISSION_DENIED' },
  { id: 7, name: 'Client-spoofed createdAt timestamp', payload: { createdAt: '2020-01-01T00:00:00Z' }, actor: 'userA', expect: 'PERMISSION_DENIED' },
  { id: 8, name: 'Invalid language enum', payload: { language: 'klingon' }, actor: 'userA', expect: 'PERMISSION_DENIED' },
  { id: 9, name: 'Oversized message content (>16000 chars)', payload: { contentLength: 16001 }, actor: 'userA', expect: 'PERMISSION_DENIED' },
  { id: 10, name: 'Invalid message role', payload: { role: 'system' }, actor: 'userA', expect: 'PERMISSION_DENIED' },
  { id: 11, name: 'Orphaned message write (missing parent)', path: 'users/userA/conversations/missing/messages/m1', actor: 'userA', expect: 'PERMISSION_DENIED' },
  { id: 12, name: 'Immutable ownerId/createdAt mutation on update', payload: { ownerId: 'userB' }, actor: 'userA', expect: 'PERMISSION_DENIED' },
];

assert.equal(dirtyDozenCases.length, 12);
