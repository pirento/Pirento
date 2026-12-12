// The numbers beside admin sidebar sections: how much waits in each queue the person may open, kept live.
import {useEffect, useState} from 'react';
import {api} from '../../lib/api/client';
import {LIVE_MS} from './StaffQueue';
import {ACCESS_OF} from './adminNav';

const COUNTED = [
  {id: 'orders', path: '/orders/staff/queue?count=1'},
  {id: 'tickets', path: '/support/staff/queue?count=1'},
  {id: 'enquiries', path: '/support/staff/enquiries?count=1'},
  {id: 'grievances', path: '/support/staff/grievances?count=1'},
  {id: 'disputes', path: '/orders/staff/disputes?count=1'},
  {id: 'bharat-id', path: '/identity/staff/queue?count=1'},
];

/** {sectionId: count} for the sections this role works; empty for everyone else. */
export function useCounts(role) {
  const [counts, setCounts] = useState({});
  useEffect(() => {
    const mine = COUNTED.filter((c) => ACCESS_OF(c.id).includes(role));
    if (!mine.length) return undefined;
    const load = () => {
      if (document.visibilityState !== 'visible') return;
      Promise.all(
        mine.map((c) =>
          api(c.path).then(
            (d) => [c.id, d.count],
            () => [c.id, null],
          ),
        ),
      ).then((pairs) => setCounts(Object.fromEntries(pairs)));
    };
    load();
    const id = setInterval(load, LIVE_MS);
    return () => clearInterval(id);
  }, [role]);
  return counts;
}
