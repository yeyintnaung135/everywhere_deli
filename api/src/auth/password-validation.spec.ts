import { validatePassword } from './password-validation.js';

describe('validatePassword', () => {
  it('accepts the demo and test passwords used by the current app', () => {
    expect(
      validatePassword('StrongPass123!', { username: 'new_staff' }),
    ).toEqual([]);
    expect(
      validatePassword('DeliDemo123!', { username: 'staff' }),
    ).toEqual([]);
  });

  it('rejects short, numeric, and common passwords', () => {
    expect(validatePassword('short', { username: 'staff' }).length).toBeGreaterThan(
      0,
    );
    expect(validatePassword('12345678', { username: 'staff' })).toContain(
      'This password is entirely numeric.',
    );
    expect(validatePassword('password', { username: 'staff' })).toContain(
      'This password is too common.',
    );
  });
});
