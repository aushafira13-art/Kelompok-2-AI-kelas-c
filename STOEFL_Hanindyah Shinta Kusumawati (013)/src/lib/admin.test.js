import { describe, expect, it, vi, afterEach } from 'vitest';
import { isAdmin } from './admin';

describe('isAdmin', () => {
  const original = process.env.ADMIN_EMAILS;

  afterEach(() => {
    if (original === undefined) {
      delete process.env.ADMIN_EMAILS;
    } else {
      process.env.ADMIN_EMAILS = original;
    }
    vi.restoreAllMocks();
  });

  it('returns true for a matching email', () => {
    process.env.ADMIN_EMAILS = 'admin@example.com';
    expect(isAdmin({ email: 'admin@example.com' })).toBe(true);
  });

  it('matches case-insensitively and trims spaces', () => {
    process.env.ADMIN_EMAILS = 'Admin@Example.com, other@example.com';
    expect(isAdmin({ email: '  ADMIN@EXAMPLE.COM  ' })).toBe(true);
    expect(isAdmin({ email: 'other@example.com' })).toBe(true);
  });

  it('returns false for a non-matching email', () => {
    process.env.ADMIN_EMAILS = 'admin@example.com';
    expect(isAdmin({ email: 'user@example.com' })).toBe(false);
  });

  it('returns false and logs the missing variable name when the env is empty', () => {
    process.env.ADMIN_EMAILS = '';
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(isAdmin({ email: 'admin@example.com' })).toBe(false);
    expect(spy).toHaveBeenCalledWith('Env kurang: ADMIN_EMAILS');
  });

  it('returns false for a user without email', () => {
    process.env.ADMIN_EMAILS = 'admin@example.com';
    expect(isAdmin({})).toBe(false);
    expect(isAdmin(null)).toBe(false);
    expect(isAdmin(undefined)).toBe(false);
  });
});