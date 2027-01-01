import {
  hashDjangoPbkdf2,
  hashPassword,
  isDjangoPasswordHash,
  isNestPasswordHash,
  needsRehash,
  verifyPassword,
} from './password.js';

describe('password hashing', () => {
  it('verifies Django pbkdf2_sha256 hashes and marks them for rehash', async () => {
    const encoded = await hashDjangoPbkdf2('StrongPass123!', 12_000);
    expect(isDjangoPasswordHash(encoded)).toBe(true);
    expect(needsRehash(encoded)).toBe(true);
    await expect(verifyPassword('StrongPass123!', encoded)).resolves.toBe(true);
    await expect(verifyPassword('wrong-password', encoded)).resolves.toBe(false);
  });

  it('hashes new passwords with argon2 and verifies them', async () => {
    const encoded = await hashPassword('StrongPass123!');
    expect(isNestPasswordHash(encoded)).toBe(true);
    expect(encoded.length).toBeLessThanOrEqual(128);
    expect(needsRehash(encoded)).toBe(false);
    await expect(verifyPassword('StrongPass123!', encoded)).resolves.toBe(true);
    await expect(verifyPassword('wrong-password', encoded)).resolves.toBe(false);
  });

  it('rejects unusable Django passwords', async () => {
    await expect(verifyPassword('anything', '!unusable')).resolves.toBe(false);
  });
});
