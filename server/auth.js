import crypto from 'crypto';

export function hashPassword(password) {
  return crypto.createHash('sha256').update(String(password)).digest('hex');
}

export function verifyPassword(password, hash) {
  if (!hash) return true;
  return hashPassword(password) === hash;
}

export function validatePassword(password) {
  const p = String(password ?? '').trim();
  if (p.length < 4) return 'Password must be at least 4 characters';
  if (p.length > 64) return 'Password is too long';
  return null;
}
