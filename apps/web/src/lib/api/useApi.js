// Tiny data hook for GET requests: {data, error, loading, reload}. `every` (ms) refreshes it quietly while the
// tab is in view, so a staff queue stays live without a reload.
import {useCallback, useEffect, useState} from 'react';
import {api} from './client';

export function useApi(path, {every} = {}) {
  const [state, setState] = useState({data: null, error: null, loading: Boolean(path)});
  const load = useCallback(() => {
    if (!path) return;
    setState((s) => ({...s, loading: true}));
    api(path).then(
      (data) => setState({data, error: null, loading: false}),
      (error) => setState({data: null, error, loading: false}),
    );
  }, [path]);
  useEffect(load, [load]);
  useEffect(() => {
    if (!path || !every) return undefined;
    const id = setInterval(() => {
      // A failed quiet refresh keeps what is on screen; the next one tries again.
      if (document.visibilityState === 'visible')
        api(path).then(
          (data) => setState({data, error: null, loading: false}),
          () => {},
        );
    }, every);
    return () => clearInterval(id);
  }, [path, every]);
  return {...state, reload: load};
}
