export function storeRoomPassword(roomId, password) {
  const id = String(roomId).trim().toUpperCase();
  sessionStorage.setItem(`room-pwd-${id}`, password);
}

export function getRoomPassword(roomId) {
  const id = String(roomId).trim().toUpperCase();
  return sessionStorage.getItem(`room-pwd-${id}`) ?? '';
}

export function clearRoomPassword(roomId) {
  const id = String(roomId).trim().toUpperCase();
  sessionStorage.removeItem(`room-pwd-${id}`);
}

export function hasRoomPassword(roomId) {
  return Boolean(getRoomPassword(roomId));
}
