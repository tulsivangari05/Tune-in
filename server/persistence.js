import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data', 'rooms');
const UPLOADS_DIR = path.join(__dirname, 'uploads');

function roomFilePath(roomId) {
  return path.join(DATA_DIR, `${roomId}.json`);
}

export function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function roomDataExists(roomId) {
  return fs.existsSync(roomFilePath(roomId));
}

function trackFileExists(roomId, track) {
  const filename = track.url?.split('/').pop();
  if (!filename) return false;
  return fs.existsSync(path.join(UPLOADS_DIR, roomId, filename));
}

function titleFromFilename(filename) {
  const base = path.basename(filename, path.extname(filename));
  const withoutTimestamp = base.replace(/^\d+-/, '');
  return withoutTimestamp.replace(/_/g, ' ') || base;
}

/** Rebuild playlist from MP3 files on disk when metadata is missing. */
export function rebuildPlaylistFromUploads(roomId) {
  const dir = path.join(UPLOADS_DIR, roomId);
  if (!fs.existsSync(dir)) return [];

  return fs
    .readdirSync(dir)
    .filter((f) => f.toLowerCase().endsWith('.mp3'))
    .sort()
    .map((filename) => ({
      id: `${roomId}-${filename}`,
      title: titleFromFilename(filename),
      url: `/api/tracks/${roomId}/${filename}`,
      durationMs: null,
    }));
}

export function loadRoomFromDisk(roomId) {
  const filePath = roomFilePath(roomId);
  if (!fs.existsSync(filePath)) return null;

  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const playlist = (raw.playlist ?? []).filter((track) =>
      trackFileExists(roomId, track)
    );

    return {
      roomId,
      playlist,
      currentIndex: Math.min(raw.currentIndex ?? 0, Math.max(playlist.length - 1, 0)),
      isPlaying: false,
      positionMs: raw.positionMs ?? 0,
      updatedAt: Date.now(),
      users: new Set(),
      createdAt: raw.createdAt ?? Date.now(),
      passwordHash: raw.passwordHash ?? null,
    };
  } catch {
    return null;
  }
}

export function loadAllRooms() {
  ensureDataDir();
  const loaded = new Map();

  for (const file of fs.readdirSync(DATA_DIR)) {
    if (!file.endsWith('.json')) continue;
    const roomId = path.basename(file, '.json').toUpperCase();
    const room = loadRoomFromDisk(roomId);
    if (room) loaded.set(roomId, room);
  }

  if (fs.existsSync(UPLOADS_DIR)) {
    for (const folder of fs.readdirSync(UPLOADS_DIR)) {
      const roomId = folder.toUpperCase();
      if (loaded.has(roomId)) continue;

      const playlist = rebuildPlaylistFromUploads(roomId);
      if (playlist.length === 0) continue;

      loaded.set(roomId, {
        roomId,
        playlist,
        currentIndex: 0,
        isPlaying: false,
        positionMs: 0,
        updatedAt: Date.now(),
        users: new Set(),
        createdAt: Date.now(),
        passwordHash: null,
      });
      saveRoom(loaded.get(roomId));
    }
  }

  return loaded;
}

export function saveRoom(room) {
  if (!room?.roomId) return;
  ensureDataDir();

  const data = {
    roomId: room.roomId,
    playlist: room.playlist,
    currentIndex: room.currentIndex,
    isPlaying: false,
    positionMs: room.positionMs,
    updatedAt: room.updatedAt,
    createdAt: room.createdAt ?? room.updatedAt,
    passwordHash: room.passwordHash ?? null,
  };

  fs.writeFileSync(roomFilePath(room.roomId), JSON.stringify(data, null, 2));
}

export function deleteRoomData(roomId) {
  const filePath = roomFilePath(roomId);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
}
