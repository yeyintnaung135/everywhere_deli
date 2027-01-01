const COMMON_PASSWORDS = new Set([
  'password',
  'password123',
  '12345678',
  '123456789',
  'qwerty123',
  'admin123',
  'letmein1',
  'welcome1',
  'iloveyou',
  'abc12345',
]);

export type PasswordUserAttrs = {
  username: string;
  email?: string;
  firstName?: string;
  lastName?: string;
};

export function validatePassword(
  password: string,
  user: PasswordUserAttrs,
): string[] {
  const errors: string[] = [];

  if (password.length < 8) {
    errors.push(
      'This password is too short. It must contain at least 8 characters.',
    );
  }
  if (/^\d+$/.test(password)) {
    errors.push('This password is entirely numeric.');
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    errors.push('This password is too common.');
  }
  if (isTooSimilar(password, user)) {
    errors.push('The password is too similar to the username.');
  }

  return errors;
}

function isTooSimilar(password: string, user: PasswordUserAttrs): boolean {
  const candidates = [
    user.username,
    user.email?.split('@')[0] ?? '',
    user.firstName ?? '',
    user.lastName ?? '',
  ]
    .map((value) => value.trim().toLowerCase())
    .filter((value) => value.length >= 3);

  const lowered = password.toLowerCase();
  return candidates.some((candidate) => similarity(lowered, candidate) >= 0.7);
}

function similarity(left: string, right: string): number {
  if (!left.length && !right.length) {
    return 1;
  }
  const matches = longestCommonSubsequence(left, right);
  return (2 * matches) / (left.length + right.length);
}

function longestCommonSubsequence(left: string, right: string): number {
  const rows = left.length + 1;
  const cols = right.length + 1;
  const table = Array.from({ length: rows }, () => Array<number>(cols).fill(0));

  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      table[i][j] =
        left[i - 1] === right[j - 1]
          ? table[i - 1][j - 1] + 1
          : Math.max(table[i - 1][j], table[i][j - 1]);
    }
  }

  return table[left.length][right.length];
}
