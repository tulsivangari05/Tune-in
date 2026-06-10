import { formatTime } from '../hooks/useSyncedPlayer';
import { IconPlay, IconPause, IconSkipBack, IconSkipForward, IconMusic } from './Icons';

export default function Player({
  audioRef,
  currentTrack,
  isPlaying,
  hasTracks,
  localPositionMs,
  durationMs,
  onPlay,
  onPause,
  onNext,
  onPrevious,
  onSeekStart,
  onSeekChange,
  onSeekEnd,
  onTrackEnded,
  onLoadedMetadata,
  playlistLength,
  currentIndex,
}) {
  const displayDuration = durationMs || 0;

  return (
    <div className="player">
      <audio
        ref={audioRef}
        preload="metadata"
        onLoadedMetadata={onLoadedMetadata}
        onEnded={onTrackEnded}
      />

      <div className={`album-art ${isPlaying ? 'playing' : ''} ${!hasTracks ? 'empty' : ''}`}>
        <div className="album-art-inner">
          <IconMusic size={hasTracks ? 32 : 28} />
        </div>
      </div>

      <div className="now-playing">
        {currentTrack ? (
          <>
            <p className="track-title">{currentTrack.title}</p>
            <p className="track-sub">
              Track {currentIndex + 1} of {playlistLength}
            </p>
          </>
        ) : (
          <>
            <p className="track-title">Nothing playing</p>
            <p className="track-sub">Upload tracks to get started</p>
          </>
        )}
      </div>

      <div className="player-controls-block">
        <div className="progress-wrap">
          <input
            type="range"
            className="progress-bar"
            min={0}
            max={displayDuration || 1}
            value={Math.min(localPositionMs, displayDuration || 0)}
            disabled={!hasTracks}
            onMouseDown={onSeekStart}
            onTouchStart={onSeekStart}
            onChange={(e) => onSeekChange(Number(e.target.value))}
            onMouseUp={(e) => onSeekEnd(Number(e.target.value))}
            onTouchEnd={(e) => onSeekEnd(Number(e.target.value))}
          />
          <div className="time-row">
            <span>{formatTime(localPositionMs)}</span>
            <span>{formatTime(displayDuration)}</span>
          </div>
        </div>

        <div className="controls">
          <button
            className="control-btn"
            onClick={onPrevious}
            disabled={!hasTracks}
            aria-label="Previous"
          >
            <IconSkipBack />
          </button>
          <button
            className="control-btn play"
            onClick={isPlaying ? onPause : onPlay}
            disabled={!hasTracks}
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <IconPause size={28} /> : <IconPlay size={28} />}
          </button>
          <button
            className="control-btn"
            onClick={onNext}
            disabled={!hasTracks || currentIndex >= playlistLength - 1}
            aria-label="Next"
          >
            <IconSkipForward />
          </button>
        </div>
      </div>
    </div>
  );
}
