import { useRef, useState } from 'react';
import { IconUpload, IconMusic, IconTrash } from './Icons';

export default function Playlist({
  playlist,
  currentIndex,
  onSelect,
  onUpload,
  onDelete,
  uploading,
  deletingId,
}) {
  const fileRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);

  function handleFiles(files) {
    if (!files?.length) return;
    const mp3s = Array.from(files).filter((f) =>
      f.name.toLowerCase().endsWith('.mp3')
    );
    if (mp3s.length) onUpload(mp3s);
  }

  function onDrop(e) {
    e.preventDefault();
    setDragOver(false);
    handleFiles(e.dataTransfer.files);
  }

  return (
    <>
      <div
        className={`upload-zone ${dragOver ? 'drag-over' : ''}`}
        onClick={() => fileRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
      >
        <input
          ref={fileRef}
          type="file"
          accept=".mp3,audio/mpeg"
          multiple
          onChange={(e) => handleFiles(e.target.files)}
        />
        <div className="upload-icon">
          <IconUpload />
        </div>
        <p>{uploading ? 'Uploading your tracks…' : 'Drop MP3s here or click to browse'}</p>
        <p className="hint">Up to 25 MB per file</p>
      </div>

      <div className="playlist-scroll">
        {playlist.length === 0 ? (
          <div className="playlist-empty">
            <IconMusic size={36} />
            <span>No tracks yet</span>
            <span>Upload some MP3s to start listening</span>
          </div>
        ) : (
          <ul className="playlist">
            {playlist.map((track, i) => (
              <li
                key={track.id}
                className={`playlist-item ${i === currentIndex ? 'active' : ''}`}
                onClick={() => onSelect(i)}
              >
                <span className="index">
                  {i === currentIndex ? <IconMusic size={12} /> : i + 1}
                </span>
                <span className="title">{track.title}</span>
                <button
                  type="button"
                  className="playlist-remove"
                  aria-label={`Remove ${track.title}`}
                  title="Remove track"
                  disabled={deletingId === track.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(track.id);
                  }}
                >
                  <IconTrash size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
