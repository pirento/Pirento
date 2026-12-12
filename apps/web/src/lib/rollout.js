// Whether a gradual rollout (ROLLOUTS in @pirento/shared, set in admin → System) is open to whoever is signed in.
// The settings are read once per page load; until they arrive a feature stays hidden.
import {useEffect, useState} from 'react';
import {rolledOut} from '@pirento/shared';
import {api} from './api/client';
import {useSession} from './api/session';
import {isStaffRole} from '../features/admin/adminNav';

let settings = null; // one request for every component that asks

export function useRollout(id) {
  const {user} = useSession();
  const [list, setList] = useState(null);
  useEffect(() => {
    settings ??= api('/catalog/settings').then(
      (d) => d.rollouts ?? [],
      () => [], // the catalog not answering keeps everything as it was: open
    );
    settings.then(setList);
  }, []);
  return list ? rolledOut(list, id, {userId: user?._id, staff: isStaffRole(user?.role)}) : false;
}
