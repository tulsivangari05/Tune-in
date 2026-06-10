const API = '/api';

async function parseError(res, fallback) {
  const data = await res.json().catch(() => ({}));
  throw new Error(data.error || fallback);
}

export async function createRoom(password) {
  const body = password ? { password } : {};
  const res = await fetch(`${API}/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) await parseError(res, 'Failed to create room');
  return res.json();
}

export async function getRoomMeta(roomId) {
  const id = String(roomId).trim().toUpperCase();
  const res = await fetch(`${API}/rooms/${id}`);
  if (!res.ok) await parseError(res, 'Room not found');
  return res.json();
}

export async function joinRoom(roomId, password) {
  const id = String(roomId).trim().toUpperCase();
  const res = await fetch(`${API}/rooms/${id}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) await parseError(res, res.status === 401 ? 'Wrong password' : 'Room not found');
  return res.json();
}

export async function uploadTracks(roomId, files, password) {
  const id = String(roomId).trim().toUpperCase();
  const form = new FormData();
  for (const file of files) {
    form.append('tracks', file);
  }
  const res = await fetch(`${API}/rooms/${id}/tracks`, {
    method: 'POST',
    headers: password ? { 'X-Room-Password': password } : {},
    body: form,
  });
  if (!res.ok) await parseError(res, 'Upload failed');
  return res.json();
}

export async function deleteTrack(roomId, trackId, password) {
  const id = String(roomId).trim().toUpperCase();
  const res = await fetch(`${API}/rooms/${id}/tracks/${trackId}`, {
    method: 'DELETE',
    headers: password ? { 'X-Room-Password': password } : {},
  });
  if (!res.ok) await parseError(res, 'Could not remove track');
  return res.json();
}

/** Always use same origin — Vite proxies /socket.io to the backend in dev. */
export function getSocketUrl() {
  return window.location.origin;
}
