import { verifyPassword } from './auth.js';

export function verifyRoomAccess(room, password) {
  if (!room) return { ok: false, reason: 'not_found' };
  if (!room.passwordHash) return { ok: true, room };
  if (!password || !verifyPassword(password, room.passwordHash)) {
    return { ok: false, reason: 'wrong_password' };
  }
  return { ok: true, room };
}
