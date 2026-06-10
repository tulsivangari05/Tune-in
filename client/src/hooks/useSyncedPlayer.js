import { useRef, useEffect, useCallback, useState } from 'react';
import { io } from 'socket.io-client';
import { getSocketUrl, getRoomMeta, joinRoom } from '../api';
import { getRoomPassword } from '../utils/roomAuth';

function expectedPositionMs(state) {
  if (!state) return 0;
  if (!state.isPlaying) return state.positionMs;
  return state.positionMs + (Date.now() - state.updatedAt);
}

export function formatTime(ms) {
  if (!ms || ms < 0) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

export function useSyncedPlayer(rawRoomId, passwordOverride) {
  const roomId = String(rawRoomId ?? '').trim().toUpperCase();
  const audioRef = useRef(null);
  const socketRef = useRef(null);
  const stateRef = useRef(null);
  const isApplyingRef = useRef(false);
  const seekDraggingRef = useRef(false);
  const currentTrackIdRef = useRef(null);

  const [state, setState] = useState(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState(null);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [roomMeta, setRoomMeta] = useState(null);
  const [localPositionMs, setLocalPositionMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [toast, setToast] = useState(null);

  const password = passwordOverride ?? getRoomPassword(roomId);

  const applyState = useCallback(async (newState) => {
    const audio = audioRef.current;
    if (!audio || !newState) return;

    stateRef.current = newState;
    setState(newState);

    const track = newState.playlist[newState.currentIndex];
    if (!track) {
      audio.pause();
      audio.removeAttribute('src');
      return;
    }

    const needsLoad = track.id !== currentTrackIdRef.current;
    isApplyingRef.current = true;

    if (needsLoad) {
      currentTrackIdRef.current = track.id;
      audio.src = track.url;
      audio.load();
      setDurationMs(0);
      await new Promise((resolve) => {
        const onReady = () => {
          audio.removeEventListener('loadedmetadata', onReady);
          resolve();
        };
        if (audio.readyState >= 1) resolve();
        else audio.addEventListener('loadedmetadata', onReady);
      });
    }

    const expectedMs = expectedPositionMs(newState);
    const drift = Math.abs(audio.currentTime * 1000 - expectedMs);
    if (drift > 300) audio.currentTime = expectedMs / 1000;

    setLocalPositionMs(expectedMs);

    try {
      if (newState.isPlaying) await audio.play();
      else audio.pause();
    } catch {
      // Autoplay blocked
    }

    setTimeout(() => {
      isApplyingRef.current = false;
    }, 100);
  }, []);

  useEffect(() => {
    if (!roomId) {
      setError('Invalid room code');
      return;
    }

    let cancelled = false;
    const userName = sessionStorage.getItem('userName') || 'Guest';

    async function connect() {
      setError(null);
      setNeedsPassword(false);

      let meta;
      try {
        meta = await getRoomMeta(roomId);
        if (!cancelled) setRoomMeta(meta);
      } catch {
        if (!cancelled) setError('Room not found');
        return;
      }

      if (meta.hasPassword && !password) {
        if (!cancelled) setNeedsPassword(true);
        return;
      }

      try {
        await joinRoom(roomId, password);
      } catch (err) {
        if (!cancelled) {
          setError(err.message === 'Wrong password' ? 'Wrong password' : 'Room not found');
          if (meta.hasPassword) setNeedsPassword(true);
        }
        return;
      }

      if (cancelled) return;

      const socket = io(getSocketUrl(), {
        path: '/socket.io',
        transports: ['websocket', 'polling'],
      });
      socketRef.current = socket;

      socket.on('connect', () => {
        if (cancelled) return;
        setConnected(true);
        setError(null);
        socket.emit('join-room', { roomId, userName, password });
      });

      socket.on('disconnect', () => setConnected(false));

      socket.on('room-state', (roomState) => {
        setError(null);
        applyState(roomState);
      });

      socket.on('user-joined', ({ userName: name }) => {
        setToast(`${name} joined the room`);
        setTimeout(() => setToast(null), 3000);
      });

      socket.on('user-left', () => {
        setToast('Your partner left');
        setTimeout(() => setToast(null), 3000);
      });

      socket.on('room-error', ({ message }) => {
        setError(message);
        if (message === 'Wrong password') setNeedsPassword(true);
      });
    }

    connect();

    return () => {
      cancelled = true;
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, [roomId, password, applyState]);

  useEffect(() => {
    const interval = setInterval(() => {
      const audio = audioRef.current;
      const s = stateRef.current;
      if (!audio || !s || seekDraggingRef.current) return;

      if (s.isPlaying && !isApplyingRef.current) {
        setLocalPositionMs(audio.currentTime * 1000);
      }

      if (s.isPlaying && !isApplyingRef.current) {
        const expected = expectedPositionMs(s);
        const drift = Math.abs(audio.currentTime * 1000 - expected);
        if (drift > 500) audio.currentTime = expected / 1000;
      }
    }, 250);

    return () => clearInterval(interval);
  }, []);

  const emitAction = useCallback((action) => {
    socketRef.current?.emit('playback-action', action);
  }, []);

  const play = useCallback(() => emitAction({ type: 'play' }), [emitAction]);
  const pause = useCallback(() => emitAction({ type: 'pause' }), [emitAction]);
  const next = useCallback(() => emitAction({ type: 'next' }), [emitAction]);
  const previous = useCallback(() => emitAction({ type: 'previous' }), [emitAction]);
  const jumpTo = useCallback(
    (index) => emitAction({ type: 'jump', index }),
    [emitAction]
  );

  const seek = useCallback(
    (positionMs) => emitAction({ type: 'seek', positionMs }),
    [emitAction]
  );

  const onSeekStart = useCallback(() => {
    seekDraggingRef.current = true;
  }, []);

  const onSeekChange = useCallback((positionMs) => {
    setLocalPositionMs(positionMs);
  }, []);

  const onSeekEnd = useCallback(
    (positionMs) => {
      seekDraggingRef.current = false;
      seek(positionMs);
    },
    [seek]
  );

  const onTrackEnded = useCallback(() => {
    emitAction({ type: 'track-ended' });
  }, [emitAction]);

  const onLoadedMetadata = useCallback(() => {
    const audio = audioRef.current;
    if (audio && !isNaN(audio.duration)) {
      setDurationMs(audio.duration * 1000);
    }
  }, []);

  const currentTrack = state?.playlist?.[state.currentIndex] ?? null;
  const isPlaying = state?.isPlaying ?? false;
  const hasTracks = (state?.playlist?.length ?? 0) > 0;

  return {
    audioRef,
    state,
    roomMeta,
    connected,
    error,
    needsPassword,
    toast,
    currentTrack,
    isPlaying,
    hasTracks,
    localPositionMs,
    durationMs,
    password,
    play,
    pause,
    next,
    previous,
    jumpTo,
    onSeekStart,
    onSeekChange,
    onSeekEnd,
    onTrackEnded,
    onLoadedMetadata,
  };
}
