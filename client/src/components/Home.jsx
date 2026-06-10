import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { createRoom, getRoomMeta } from '../api';
import { IconMusic, IconUsers, IconLock, IconBookmark } from './Icons';
import {
  getSavedRooms,
  addSavedRoom,
  removeSavedRoom,
  formatSavedDate,
} from '../utils/savedRooms';
import { storeRoomPassword } from '../utils/roomAuth';

export default function Home() {
  const navigate = useNavigate();
  const savedMenuRef = useRef(null);
  const [joinCode, setJoinCode] = useState('');
  const [joinPassword, setJoinPassword] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [encryptRoom, setEncryptRoom] = useState(false);
  const [userName, setUserName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [savedRooms, setSavedRooms] = useState(getSavedRooms);
  const [savedJoinPasswords, setSavedJoinPasswords] = useState({});
  const [showSaved, setShowSaved] = useState(false);

  useEffect(() => {
    setSavedRooms(getSavedRooms());
  }, []);

  useEffect(() => {
    if (!showSaved) return;

    function onPointerDown(e) {
      if (savedMenuRef.current && !savedMenuRef.current.contains(e.target)) {
        setShowSaved(false);
      }
    }

    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [showSaved]);

  function toggleEncrypt() {
    setEncryptRoom((on) => {
      if (on) setCreatePassword('');
      return !on;
    });
    setError('');
  }

  async function handleCreateRoom() {
    const pwd = encryptRoom ? createPassword.trim() : '';
    if (encryptRoom && pwd.length < 4) {
      setError('Room password must be at least 4 characters');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const { roomId } = await createRoom(encryptRoom ? pwd : undefined);
      sessionStorage.setItem('userName', userName.trim() || 'Guest');
      if (encryptRoom && pwd) {
        storeRoomPassword(roomId, pwd);
        addSavedRoom(roomId, { hasPassword: true, trackCount: 0 });
        setSavedRooms(getSavedRooms());
      }
      navigate(`/room/${roomId}`);
    } catch (err) {
      setError(err.message || 'Could not create room. Is the server running?');
    } finally {
      setLoading(false);
    }
  }

  async function joinRoom(e) {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (!code) return;

    setLoading(true);
    setError('');
    try {
      const meta = await getRoomMeta(code);
      const pwd = joinPassword.trim();
      if (meta.hasPassword && pwd.length < 4) {
        setError('This room requires a password');
        setLoading(false);
        return;
      }

      sessionStorage.setItem('userName', userName.trim() || 'Guest');
      if (pwd) storeRoomPassword(code, pwd);
      if (meta.hasPassword) {
        addSavedRoom(code, { hasPassword: true, trackCount: meta.trackCount });
        setSavedRooms(getSavedRooms());
      }
      navigate(`/room/${code}`);
    } catch {
      setError('Room not found');
    } finally {
      setLoading(false);
    }
  }

  function openSavedRoom(room) {
    sessionStorage.setItem('userName', userName.trim() || 'Guest');
    const pwd = savedJoinPasswords[room.roomId]?.trim() ?? '';
    if (pwd.length >= 4) {
      storeRoomPassword(room.roomId, pwd);
    }
    setShowSaved(false);
    navigate(`/room/${room.roomId}`);
  }

  function handleRemoveSaved(e, roomId) {
    e.stopPropagation();
    removeSavedRoom(roomId);
    setSavedRooms(getSavedRooms());
  }

  return (
    <>
      <header className="app-header">
        <div className="app-header-brand">
          <div className="logo">
            <IconMusic size={18} />
          </div>
          <h1>Tune-in</h1>
        </div>

        <div className="app-header-actions" ref={savedMenuRef}>
          <button
            type="button"
            className={`saved-rooms-trigger ${showSaved ? 'saved-rooms-trigger--open' : ''}`}
            onClick={() => setShowSaved((v) => !v)}
            aria-expanded={showSaved}
            aria-haspopup="true"
            aria-label={`Saved rooms${savedRooms.length ? ` (${savedRooms.length})` : ''}`}
            title="Saved rooms"
          >
            <IconBookmark size={18} />
            {savedRooms.length > 0 && (
              <span className="saved-rooms-badge">{savedRooms.length}</span>
            )}
          </button>

          {showSaved && (
            <div className="saved-rooms-panel">
              <div className="saved-rooms-panel-head">
                <h3>Your saved rooms</h3>
                <p>Encrypted rooms you created or joined</p>
              </div>

              {savedRooms.length === 0 ? (
                <div className="saved-rooms-empty">
                  <IconLock size={28} locked />
                  <p>No saved rooms yet</p>
                  <span>Create an encrypted room to save it here</span>
                </div>
              ) : (
                <ul className="saved-rooms-list">
                  {savedRooms.map((room) => (
                    <li key={room.roomId} className="saved-room-item">
                      <button
                        type="button"
                        className="saved-room-main"
                        onClick={() => openSavedRoom(room)}
                      >
                        <span className="saved-room-code">{room.roomId}</span>
                        <span className="saved-room-meta">
                          <span className="saved-room-lock">Encrypted · </span>
                          {formatSavedDate(room.savedAt)}
                          {room.trackCount > 0 && ` · ${room.trackCount} tracks`}
                        </span>
                      </button>
                      <input
                        type="password"
                        className="saved-room-pwd"
                        placeholder="Password"
                        value={savedJoinPasswords[room.roomId] ?? ''}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          setSavedJoinPasswords((prev) => ({
                            ...prev,
                            [room.roomId]: e.target.value,
                          }))
                        }
                      />
                      <button
                        type="button"
                        className="saved-room-remove"
                        onClick={(e) => handleRemoveSaved(e, room.roomId)}
                        aria-label="Remove"
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </header>

      <main className="app-main">
        <div className="home-layout">
          <section className="home-hero">
            <h2>Sync a song.<br />Sync your moment.</h2>
            <p>
              Create a room, upload your playlist, and share the link — encrypt
              your room to keep the moment private.
            </p>
            <div className="home-features">
              <span className="feature-chip">
                <IconMusic size={14} />
                MP3 playlists
              </span>
              <span className="feature-chip">
                <IconUsers size={14} />
                2 listeners
              </span>
              <span className="feature-chip">Optional encryption</span>
            </div>
          </section>

          <div className="card">
            <h2 className="card-title">Get started</h2>
            <p className="card-sub">Create a new room or join with a code</p>

            <div className="field">
              <label htmlFor="name">Your name</label>
              <input
                id="name"
                type="text"
                placeholder="Guest"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                maxLength={30}
              />
            </div>

            <button
              type="button"
              className={`encrypt-toggle ${encryptRoom ? 'encrypt-toggle--on' : ''}`}
              onClick={toggleEncrypt}
              aria-pressed={encryptRoom}
            >
              <span className="encrypt-toggle-icon">
                <IconLock size={18} locked={encryptRoom} />
              </span>
              Encrypt your room
            </button>

            {encryptRoom && (
              <div className="field field--nested">
                <label htmlFor="create-pwd">Room password</label>
                <input
                  id="create-pwd"
                  type="password"
                  placeholder="At least 4 characters"
                  value={createPassword}
                  onChange={(e) => setCreatePassword(e.target.value)}
                  maxLength={64}
                  autoFocus
                />
              </div>
            )}

            <button
              className="btn btn-primary"
              onClick={handleCreateRoom}
              disabled={loading}
            >
              {loading ? 'Creating…' : 'Create room'}
            </button>

            <div className="divider">or join</div>

            <form onSubmit={joinRoom}>
              <div className="field">
                <label htmlFor="code">Room code</label>
                <input
                  id="code"
                  type="text"
                  placeholder="ABC123"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  maxLength={8}
                />
              </div>
              <div className="field">
                <label htmlFor="join-pwd">Room password</label>
                <input
                  id="join-pwd"
                  type="password"
                  placeholder="If the room is encrypted"
                  value={joinPassword}
                  onChange={(e) => setJoinPassword(e.target.value)}
                  maxLength={64}
                />
              </div>
              <button
                className="btn btn-secondary btn-full"
                type="submit"
                disabled={!joinCode.trim() || loading}
              >
                Join room
              </button>
            </form>

            {error && <p className="error-msg">{error}</p>}
          </div>
        </div>
      </main>
    </>
  );
}
