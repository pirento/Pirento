// Signs a staffer out after a stretch with no key, click or touch, so an admin left open on a desk does not stay open.
import {useEffect, useRef} from 'react';

export const STAFF_IDLE_MINUTES = 30;

export function useIdleSignOut(on, signOut, minutes = STAFF_IDLE_MINUTES) {
  const latest = useRef(signOut);
  useEffect(() => {
    latest.current = signOut;
  });
  useEffect(() => {
    if (!on) return undefined;
    let timer;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => latest.current(), minutes * 60_000);
    };
    const events = ['pointerdown', 'keydown', 'scroll', 'visibilitychange'];
    events.forEach((e) => window.addEventListener(e, reset, {passive: true}));
    reset();
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [on, minutes]);
}
