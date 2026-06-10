import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import {
  createRoom,
  getRoom,
  roomExists,
  getRoomMeta,
  joinRoom,
  addTrack,
  removeTrack,
  getTrackFilename,
  getPublicState,
  applyPlaybackAction,
  addUser,
  removeUser,
  getLoadedRoomCount,
  verifyRoomAccess,
} from './rooms.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const CLIENT_DIST = path.join(__dirname, '../client/dist');
const PORT = process.env.PORT || 3001;
const isProd = process.env.NODE_ENV === 'production';

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const app = express();
const httpServer = createServer(app);

function isDevOrigin(origin) {
  if (!origin) return true;
  return (
    /^https?:\/\/localhost(:\d+)?$/.test(origin) ||
    /^https?:\/\/127\.0\.0\.1(:\d+)?$/.test(origin) ||
    /^https?:\/\/192\.168\.\d+\.\d+(:\d+)?$/.test(origin) ||
    /^https?:\/\/10\.\d+\.\d+\.\d+(:\d+)?$/.test(origin)
  );
}

const corsOptions = isProd
  ? { origin: true, credentials: true }
  : {
      origin(origin, callback) {
        if (isDevOrigin(origin)) callback(null, true);
        else callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    };

const io = new Server(httpServer, {
  cors: corsOptions,
});

app.use(cors(corsOptions));
app.use(express.json());

function roomUploadDir(roomId) {
  const id = String(roomId).trim().toUpperCase();
  const dir = path.join(UPLOADS_DIR, id);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function createUploader(roomId) {
  return multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, roomUploadDir(roomId)),
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname) || '.mp3';
        const base = path
          .basename(file.originalname, ext)
          .replace(/[^a-zA-Z0-9-_]/g, '_')
          .slice(0, 60);
        cb(null, `${Date.now()}-${base}${ext}`);
      },
    }),
    limits: { fileSize: 25 * 1024 * 1024, files: 50 },
    fileFilter: (_req, file, cb) => {
      const ok =
        file.mimetype === 'audio/mpeg' ||
        file.mimetype === 'audio/mp3' ||
        file.originalname.toLowerCase().endsWith('.mp3');
      cb(ok ? null : new Error('Only MP3 files are allowed'), ok);
    },
  });
}

// --- REST API ---

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/rooms', (req, res) => {
  try {
    const { password } = req.body ?? {};
    const roomId = createRoom(password);
    res.json({ roomId });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/rooms/:roomId', (req, res) => {
  const meta = getRoomMeta(req.params.roomId);
  if (!meta) return res.status(404).json({ error: 'Room not found' });
  res.json(meta);
});

app.post('/api/rooms/:roomId/join', (req, res) => {
  const roomId = String(req.params.roomId).trim().toUpperCase();
  const { password } = req.body ?? {};
  const result = joinRoom(roomId, password);

  if (!result.ok) {
    if (result.reason === 'not_found') {
      return res.status(404).json({ error: 'Room not found' });
    }
    return res.status(401).json({ error: 'Wrong password' });
  }

  res.json(getPublicState(result.room));
});

app.post('/api/rooms/:roomId/tracks', (req, res) => {
  const roomId = String(req.params.roomId).trim().toUpperCase();
  const password = req.headers['x-room-password'] ?? req.body?.password;

  const room = getRoom(roomId);
  const access = verifyRoomAccess(room, password);
  if (!access.ok) {
    const status = access.reason === 'not_found' ? 404 : 401;
    return res.status(status).json({ error: access.reason === 'not_found' ? 'Room not found' : 'Wrong password' });
  }

  const upload = createUploader(roomId);
  upload.array('tracks', 50)(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message });
    }

    const room = getRoom(roomId);
    const added = (req.files ?? []).map((file) => {
      const title = path.basename(file.originalname, path.extname(file.originalname));
      return addTrack(roomId, {
        title,
        filename: file.filename,
      });
    });

    io.to(roomId).emit('room-state', getPublicState(room));
    res.json({ tracks: added });
  });
});

app.delete('/api/rooms/:roomId/tracks/:trackId', (req, res) => {
  const roomId = String(req.params.roomId).trim().toUpperCase();
  const { trackId } = req.params;
  const password = req.headers['x-room-password'] ?? req.body?.password;

  const room = getRoom(roomId);
  const access = verifyRoomAccess(room, password);
  if (!access.ok) {
    const status = access.reason === 'not_found' ? 404 : 401;
    return res.status(status).json({
      error: access.reason === 'not_found' ? 'Room not found' : 'Wrong password',
    });
  }

  const removed = removeTrack(roomId, trackId);
  if (!removed) {
    return res.status(404).json({ error: 'Track not found' });
  }

  const filename = getTrackFilename(removed);
  if (filename) {
    const filePath = path.join(UPLOADS_DIR, roomId, filename);
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch {
        // playlist updated even if file cleanup fails
      }
    }
  }

  const updatedRoom = getRoom(roomId);
  io.to(roomId).emit('room-state', getPublicState(updatedRoom));
  res.json({ ok: true });
});

app.get('/api/tracks/:roomId/:filename', (req, res) => {
  const roomId = String(req.params.roomId).trim().toUpperCase();
  const { filename } = req.params;
  if (!roomExists(roomId)) {
    return res.status(404).json({ error: 'Room not found' });
  }

  const filePath = path.join(UPLOADS_DIR, roomId, filename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Track not found' });
  }

  res.setHeader('Content-Type', 'audio/mpeg');
  res.setHeader('Accept-Ranges', 'bytes');
  res.sendFile(filePath);
});

// --- WebSocket ---

io.on('connection', (socket) => {
  let joinedRoomId = null;

  socket.on('join-room', ({ roomId, userName, password }) => {
    const id = String(roomId ?? '').trim().toUpperCase();
    const room = getRoom(id);
    const access = verifyRoomAccess(room, password);

    if (!access.ok) {
      const message =
        access.reason === 'not_found' ? 'Room not found' : 'Wrong password';
      socket.emit('room-error', { message });
      return;
    }

    const verifiedRoom = access.room;
    if (verifiedRoom.users.size >= 2) {
      socket.emit('room-error', { message: 'Room is full (max 2 listeners)' });
      return;
    }

    joinedRoomId = id;
    addUser(id, socket.id);
    socket.join(id);

    socket.emit('room-state', getPublicState(verifiedRoom));
    socket.to(id).emit('user-joined', { userName: userName || 'Guest' });
    io.to(id).emit('room-state', getPublicState(getRoom(id)));
  });

  socket.on('playback-action', (action) => {
    if (!joinedRoomId) return;
    const room = getRoom(joinedRoomId);
    if (!room) return;

    if (applyPlaybackAction(room, action)) {
      io.to(joinedRoomId).emit('room-state', getPublicState(room));
    }
  });

  socket.on('disconnect', () => {
    if (joinedRoomId) {
      removeUser(joinedRoomId, socket.id);
      const room = getRoom(joinedRoomId);
      if (room) {
        socket.to(joinedRoomId).emit('user-left', {});
        io.to(joinedRoomId).emit('room-state', getPublicState(room));
      }
    }
  });
});

// --- Production: serve React app from same origin ---

if (isProd && fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      return next();
    }
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
}

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT} (${isProd ? 'production' : 'development'})`);
  console.log(`Loaded ${getLoadedRoomCount()} saved room(s)`);
});
