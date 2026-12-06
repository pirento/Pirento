// Which client's books a professional is working on in this tab. Every call under /api/black/ then carries
// x-black-client, and the service acts on that client's books. Kept per tab in sessionStorage (an id, not a secret).
import {useSyncExternalStore} from 'react';
import {setScopedHeader} from '../../../lib/api/client';

const KEY = 'pirento.black.client';
const listeners = new Set();
let current = null;
try {
  current = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
} catch {
  current = null;
}
setScopedHeader('/api/black/', 'x-black-client', current?.id);

/** Works on a client ({id, name}), or on one's own books with null. */
export function workOn(client) {
  current = client ? {id: client._id ?? client.id, name: client.name} : null;
  setScopedHeader('/api/black/', 'x-black-client', current?.id);
  try {
    if (current) sessionStorage.setItem(KEY, JSON.stringify(current));
    else sessionStorage.removeItem(KEY);
  } catch {
    /* storage blocked: the choice lasts until reload */
  }
  listeners.forEach((f) => f());
}

export const useWorkingOn = () =>
  useSyncExternalStore(
    (f) => (listeners.add(f), () => listeners.delete(f)),
    () => current,
  );
