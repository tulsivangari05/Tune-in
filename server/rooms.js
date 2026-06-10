import { v4 as uuidv4 } from 'uuid';
import { hashPassword, validatePassword } from './auth.js';
import { verifyRoomAccess } from './roomAuth.js';
import {
  loadAllRooms,
  loadRoomFromDisk,
  saveRoom as persistRoom,
  roomDataExists,
} from './persistence.js';

/** @type {Map<string, object>} */
const rooms = loadAllRooms();

function normalizeRoomId(roomId) {
  return String(roomId ?? '').trim().toUpperCase();
}

function saveRoom(room) {
  persistRoom(room);
}

function ensureRoomLoaded(roomId) {
  const id = normalizeRoomId(roomId);
  if (rooms.has(id)) return rooms.get(id);

  const loaded = loadRoomFromDisk(id);
  if (loaded) {
    rooms.set(id, loaded);
    return loaded;
  }
  return null;
}

function generateRoomId() {
  let id;
  do {
    id = Math.random().toString(36).slice(2, 8).toUpperCase();
  } while (rooms.has(id) || roomDataExists(id));
  return id;
}

export function createRoom(password) {
  const pwd = String(password ?? '').trim();
  if (pwd) {
    const passwordError = validatePassword(pwd);
    if (passwordError) throw new Error(passwordError);
  }

  const roomId = generateRoomId();
  const now = Date.now();
  const state = {
    roomId,
    playlist: [],
    currentIndex: 0,
    isPlaying: false,
    positionMs: 0,
    updatedAt: now,
    createdAt: now,
    users: new Set(),
    passwordHash: pwd ? hashPassword(pwd) : null,
  };
  rooms.set(roomId, state);
  saveRoom(state);
  return roomId;
}

export function getRoom(roomId) {
  return ensureRoomLoaded(roomId);
}

export function roomExists(roomId) {
  const id = normalizeRoomId(roomId);
  return rooms.has(id) || roomDataExists(id);
}

export function getRoomMeta(roomId) {
  const room = ensureRoomLoaded(roomId);
  if (!room) return null;
  return {
    roomId: room.roomId,
    hasPassword: Boolean(room.passwordHash),
    trackCount: room.playlist.length,
  };
}

export function joinRoom(roomId, password) {
  const room = ensureRoomLoaded(roomId);
  const access = verifyRoomAccess(room, password);
  if (!access.ok) return access;
  return { ok: true, room: access.room };
}

export function removeTrack(roomId, trackId) {
  const room = ensureRoomLoaded(roomId);
  if (!room) return null;

  const idx = room.playlist.findIndex((t) => t.id === trackId);
  if (idx === -1) return null;

  const [removed] = room.playlist.splice(idx, 1);
  const now = Date.now();

  if (room.playlist.length === 0) {
    room.currentIndex = 0;
    room.positionMs = 0;
    room.isPlaying = false;
  } else if (idx < room.currentIndex) {
    room.currentIndex -= 1;
  } else if (idx === room.currentIndex) {
    if (room.currentIndex >= room.playlist.length) {
      room.currentIndex = room.playlist.length - 1;
    }
    room.positionMs = 0;
  }

  room.updatedAt = now;
  saveRoom(room);
  return removed;
}

export function getTrackFilename(track) {
  return track?.url?.split('/').pop() ?? null;
}

export function addTrack(roomId, { title, filename, durationMs }) {
  const room = ensureRoomLoaded(roomId);
  if (!room) return null;

  const id = normalizeRoomId(roomId);
  const track = {
    id: uuidv4(),
    title,
    url: `/api/tracks/${id}/${filename}`,
    durationMs: durationMs ?? null,
  };
  room.playlist.push(track);
  room.updatedAt = Date.now();
  saveRoom(room);
  return track;
}

export function getPublicState(room) {
  return {
    roomId: room.roomId,
    playlist: room.playlist,
    currentIndex: room.currentIndex,
    isPlaying: room.isPlaying,
    positionMs: room.positionMs,
    updatedAt: room.updatedAt,
    userCount: room.users.size,
    hasPassword: Boolean(room.passwordHash),
  };
}

export function computeCurrentPosition(room) {
  if (!room.isPlaying) return room.positionMs;
  return room.positionMs + (Date.now() - room.updatedAt);
}

export function applyPlaybackAction(room, action) {
  const now = Date.now();

  switch (action.type) {
    case 'play':
      room.positionMs = computeCurrentPosition(room);
      room.isPlaying = true;
      room.updatedAt = now;
      break;

    case 'pause':
      room.positionMs = computeCurrentPosition(room);
      room.isPlaying = false;
      room.updatedAt = now;
      break;

    case 'seek':
      room.positionMs = Math.max(0, action.positionMs ?? 0);
      room.updatedAt = now;
      break;

    case 'next':
      if (room.playlist.length === 0) break;
      room.currentIndex = Math.min(room.currentIndex + 1, room.playlist.length - 1);
      room.positionMs = 0;
      room.isPlaying = true;
      room.updatedAt = now;
      break;

    case 'previous': {
      const pos = computeCurrentPosition(room);
      if (pos > 3000) {
        room.positionMs = 0;
      } else {
        room.currentIndex = Math.max(room.currentIndex - 1, 0);
        room.positionMs = 0;
      }
      room.updatedAt = now;
      break;
    }

    case 'jump':
      if (room.playlist.length === 0) break;
      room.currentIndex = Math.max(
        0,
        Math.min(action.index ?? 0, room.playlist.length - 1)
      );
      room.positionMs = 0;
      room.isPlaying = true;
      room.updatedAt = now;
      break;

    case 'track-ended':
      if (room.currentIndex < room.playlist.length - 1) {
        room.currentIndex += 1;
        room.positionMs = 0;
        room.isPlaying = true;
      } else {
        room.positionMs = 0;
        room.isPlaying = false;
      }
      room.updatedAt = now;
      break;

    default:
      return false;
  }

  saveRoom(room);
  return true;
}

export function addUser(roomId, socketId) {
  const room = ensureRoomLoaded(roomId);
  if (!room) return false;
  room.users.add(socketId);
  return true;
}

export function removeUser(roomId, socketId) {
  const room = ensureRoomLoaded(roomId);
  if (!room) return;
  room.users.delete(socketId);
}

export function getLoadedRoomCount() {
  return rooms.size;
}

export { verifyRoomAccess } from './roomAuth.js';
