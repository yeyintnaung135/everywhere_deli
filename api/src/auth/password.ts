import { pbkdf2, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import * as argon2 from 'argon2';

const pbkdf2Async = promisify(pbkdf2);
const DJANGO_PBKDF2_PREFIX = 'pbkdf2_sha256$';
const ARGON2_PREFIX = '$argon2';

export function isDjangoPasswordHash(encoded: string): boolean {
  return encoded.startsWith(DJANGO_PBKDF2_PREFIX);
}

export function isNestPasswordHash(encoded: string): boolean {
  return encoded.startsWith(ARGON2_PREFIX);
}

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, { type: argon2.argon2id });
}

export async function verifyPassword(
  password: string,
  encoded: string,
): Promise<boolean> {
  if (!encoded || encoded.startsWith('!')) {
    return false;
  }
  if (isNestPasswordHash(encoded)) {
    try {
      return await argon2.verify(encoded, password);
    } catch {
      return false;
    }
  }
  if (isDjangoPasswordHash(encoded)) {
    return verifyDjangoPbkdf2(password, encoded);
  }
  return false;
}

export function needsRehash(encoded: string): boolean {
  return !isNestPasswordHash(encoded);
}

export async function hashDjangoPbkdf2(
  password: string,
  iterations = 1_500_000,
  salt = randomBytes(12).toString('base64url').slice(0, 22),
): Promise<string> {
  const derived = await pbkdf2Async(password, salt, iterations, 32, 'sha256');
  return `${DJANGO_PBKDF2_PREFIX}${iterations}$${salt}$${derived.toString('base64')}`;
}

async function verifyDjangoPbkdf2(
  password: string,
  encoded: string,
): Promise<boolean> {
  const parts = encoded.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') {
    return false;
  }

  const iterations = Number.parseInt(parts[1] ?? '', 10);
  const salt = parts[2] ?? '';
  const expected = Buffer.from(parts[3] ?? '', 'base64');
  if (!Number.isFinite(iterations) || iterations < 1 || !salt || expected.length === 0) {
    return false;
  }

  const derived = await pbkdf2Async(
    password,
    salt,
    iterations,
    expected.length,
    'sha256',
  );
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}
