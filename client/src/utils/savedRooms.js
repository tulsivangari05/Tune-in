const KEY = 'tunein-saved-rooms';

const MAX = 12;



export function getSavedRooms() {

  try {

    const raw = localStorage.getItem(KEY);

    const list = raw ? JSON.parse(raw) : [];

    return list.filter((r) => r.hasPassword);

  } catch {

    return [];

  }

}



/** Only encrypted (password-protected) rooms are saved. */

export function addSavedRoom(roomId, { hasPassword = false, trackCount = 0 } = {}) {

  if (!hasPassword) return;



  const id = String(roomId).trim().toUpperCase();

  if (!id) return;



  const list = getSavedRooms().filter((r) => r.roomId !== id);

  list.unshift({

    roomId: id,

    hasPassword: true,

    trackCount,

    savedAt: Date.now(),

  });

  localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));

}



export function removeSavedRoom(roomId) {

  const id = String(roomId).trim().toUpperCase();

  const list = getSavedRooms().filter((r) => r.roomId !== id);

  localStorage.setItem(KEY, JSON.stringify(list));

}



export function formatSavedDate(ts) {

  return new Date(ts).toLocaleDateString(undefined, {

    month: 'short',

    day: 'numeric',

  });

}


