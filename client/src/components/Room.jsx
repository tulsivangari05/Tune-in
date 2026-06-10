import { useState, useCallback, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { uploadTracks as uploadTracksApi, deleteTrack as deleteTrackApi } from '../api';
import { useSyncedPlayer } from '../hooks/useSyncedPlayer';
import { IconMusic, IconLink } from './Icons';
import { addSavedRoom } from '../utils/savedRooms';
import { storeRoomPassword } from '../utils/roomAuth';
import { copyToClipboard, copyFromInput } from '../utils/clipboard';
import Playlist from './Playlist';
import Player from './Player';

export default function Room() {
  const { roomId } = useParams();
  const linkInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copyError, setCopyError] = useState('');
  const [shareRevealed, setShareRevealed] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [authPassword, setAuthPassword] = useState(undefined);

  const {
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
  } = useSyncedPlayer(roomId, authPassword);

  const shareUrl = `${window.location.origin}/room/${roomId}`;

  useEffect(() => {
    if (state && roomMeta) {
      addSavedRoom(roomId, {
        hasPassword: roomMeta.hasPassword,
        trackCount: state.playlist?.length ?? 0,
      });
    }
  }, [roomId, state?.playlist?.length, roomMeta?.hasPassword]);

  const copyLink = useCallback(async () => {
    setCopyError('');
    let ok = await copyToClipboard(shareUrl);
    if (!ok && linkInputRef.current) {
      ok = copyFromInput(linkInputRef.current);
    }
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } else {
      setCopyError('Tap the link field to select, then copy manually');
      linkInputRef.current?.focus();
      linkInputRef.current?.select();
    }
  }, [shareUrl]);

  const copyCode = useCallback(async () => {
    setCopyError('');
    const ok = await copyToClipboard(roomId);
    if (ok) {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  }, [roomId]);

  const uploadTracks = useCallback(
    async (files) => {
      setUploading(true);
      try {
        await uploadTracksApi(roomId, files, password);
      } catch {
        // room-state will update via socket on success
      } finally {
        setUploading(false);
      }
    },
    [roomId, password]
  );

  const deleteTrack = useCallback(
    async (trackId) => {
      setDeletingId(trackId);
      try {
        await deleteTrackApi(roomId, trackId, password);
      } catch {
        // room-state will update via socket on success
      } finally {
        setDeletingId(null);
      }
    },
    [roomId, password]
  );

  function handlePasswordSubmit(e) {
    e.preventDefault();
    const pwd = passwordInput.trim();
    if (pwd.length < 4) return;
    storeRoomPassword(roomId, pwd);
    setAuthPassword(pwd);
  }

  if (needsPassword && !state) {
    return (
      <div className="room-page">
        <div className="room-top-bar">
          <Link to="/" className="btn btn-ghost">
            ← Home
          </Link>
        </div>
        <main className="app-main">
          <div className="card" style={{ maxWidth: 420 }}>
            <h2 className="card-title">Private room</h2>
            <p className="card-sub">Enter the password to tune in to room {roomId}</p>
            <form onSubmit={handlePasswordSubmit}>
              <div className="field">
                <label htmlFor="room-pwd">Room password</label>
                <input
                  id="room-pwd"
                  type="password"
                  placeholder="Password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  autoFocus
                />
              </div>
              <button className="btn btn-primary" type="submit">
                Enter room
              </button>
            </form>
            {error && <p className="error-msg">{error}</p>}
          </div>
        </main>
      </div>
    );
  }

  if (error && !state) {
    return (
      <div className="room-page">
        <div className="room-top-bar">
          <Link to="/" className="btn btn-ghost">
            ← Home
          </Link>
        </div>
        <main className="app-main">
          <div className="card" style={{ maxWidth: 420 }}>
            <h2 className="card-title">Cannot join room</h2>
            <p className="card-sub">{error}</p>
            <Link to="/" className="btn btn-primary" style={{ display: 'block', textAlign: 'center', marginTop: '0.5rem' }}>
              Back home
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const userCount = state?.userCount ?? 0;
  const playlist = state?.playlist ?? [];
  const currentIndex = state?.currentIndex ?? 0;
  const isLive = connected && userCount >= 2;

  const statusLabel = !connected
    ? 'Connecting…'
    : isLive
      ? 'In sync · 2/2'
      : `Waiting · ${userCount}/2`;

  return (
    <div className="room-page">
      <div className="room-top-bar">
        <Link to="/" className="btn btn-ghost">
          ← Home
        </Link>
        <span className={`status-pill ${isLive ? 'live' : connected ? 'waiting' : ''}`}>
          <span className="dot" />
          {statusLabel}
        </span>
      </div>

      <section className={`tune-in-hero ${shareRevealed ? 'tune-in-hero--expanded' : ''}`}>
        <h2 className="tune-in-title">Let&apos;s Tune-in</h2>

        {!shareRevealed ? (
          <button
            type="button"
            className="tune-in-cta"
            onClick={() => setShareRevealed(true)}
          >
            Touch to Tune-in with your partner
          </button>
        ) : (
          <div className="share-card">
            <div className="share-card-head">
              <span className="share-card-title">Invite your partner</span>
              <button
                type="button"
                className="share-collapse"
                onClick={() => {
                  setShareRevealed(false);
                  setCopyError('');
                }}
              >
                Hide
              </button>
            </div>

            <div className="share-field">
              <label>Room code</label>
              <div className="share-field-row">
                <span className="share-code-value">{roomId}</span>
                <button type="button" className="btn-copy" onClick={copyCode}>
                  {copiedCode ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            <div className="share-field">
              <label>Share link</label>
              <div className="share-field-row">
                <input
                  ref={linkInputRef}
                  readOnly
                  value={shareUrl}
                  className="share-link-input"
                  onClick={(e) => e.target.select()}
                />
                <button type="button" className="btn-copy btn-copy--primary" onClick={copyLink}>
                  <IconLink size={16} />
                  {copiedLink ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            {roomMeta?.hasPassword && (
              <p className="share-hint">Share the room password separately so only they can join</p>
            )}

            {copyError && <p className="share-copy-error">{copyError}</p>}

            <button
              type="button"
              className="tune-in-collapse-cta"
              onClick={() => {
                setShareRevealed(false);
                setCopyError('');
              }}
            >
              Either of you can control the playlist ♫⋆*☆
            </button>
          </div>
        )}
      </section>

      <div className="room-body">
        <div className="panel">
          <div className="panel-head">
            <h3>Playlist</h3>
            {playlist.length > 0 && (
              <span className="track-count">{playlist.length} tracks</span>
            )}
          </div>
          <Playlist
            playlist={playlist}
            currentIndex={currentIndex}
            onSelect={jumpTo}
            onUpload={uploadTracks}
            onDelete={deleteTrack}
            uploading={uploading}
            deletingId={deletingId}
          />
        </div>
        <div className="panel panel-player">
          <div className="panel-head">
            <h3>Now playing</h3>
          </div>
          <Player
            audioRef={audioRef}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            hasTracks={hasTracks}
            localPositionMs={localPositionMs}
            durationMs={durationMs}
            onPlay={play}
            onPause={pause}
            onNext={next}
            onPrevious={previous}
            onSeekStart={onSeekStart}
            onSeekChange={onSeekChange}
            onSeekEnd={onSeekEnd}
            onTrackEnded={onTrackEnded}
            onLoadedMetadata={onLoadedMetadata}
            playlistLength={playlist.length}
            currentIndex={currentIndex}
          />
        </div>
      </div>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
