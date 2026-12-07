// Runs on every page change: keeps a partner code, resets the scroll and fades the new page in.
import {useEffect} from 'react';
import {useLocation} from 'react-router-dom';
import gsap from 'gsap';
import {lenis, reducedMotion, scrollToTop} from '../lib/motion';
import {api} from '../lib/api/client';
import {useSession} from '../lib/api/session';

/** What happens on every page change: remember a partner code, scroll, fade the page in. */
export function RouteEffects() {
  const {pathname, hash, search} = useLocation();
  const {user} = useSession();

  // A Pirento One link (?ref=P1A2B3C) is remembered; checkout sends it with the order.
  useEffect(() => {
    const ref = new URLSearchParams(search).get('ref');
    if (!ref || !/^P[0-9A-F]{6}$/i.test(ref)) return;
    try {
      localStorage.setItem('pirento.ref', ref.toUpperCase());
    } catch {
      /* storage blocked: the referral is simply not recorded */
    }
  }, [search]);

  // A friend's invite link (?invite=INV…) fills the code at checkout; the server decides whether it applies.
  useEffect(() => {
    const invite = new URLSearchParams(search).get('invite');
    if (!invite || !/^INV[A-Z0-9]{6}$/i.test(invite)) return;
    try {
      localStorage.setItem('pirento.invite', invite.toUpperCase());
    } catch {
      /* storage blocked: the friend types the code instead */
    }
  }, [search]);

  // Signed in as a customer with a saved code: link them to that member once per browser session. The server keeps
  // the first member for a year and ignores the person's own code.
  useEffect(() => {
    if (user?.role !== 'customer') return;
    try {
      const code = localStorage.getItem('pirento.ref');
      if (!code || sessionStorage.getItem('pirento.ref.claimed') === code) return;
      sessionStorage.setItem('pirento.ref.claimed', code);
      api('/orders/one/claim', {method: 'POST', body: {code}}).catch(() => {});
    } catch {
      /* storage blocked: the order still carries the code at checkout */
    }
  }, [user, search]);

  useEffect(() => {
    const target = hash && document.querySelector(hash);
    if (target) {
      if (lenis) lenis.scrollTo(target);
      else target.scrollIntoView({behavior: 'smooth'});
      return;
    }
    scrollToTop();
    if (!reducedMotion()) {
      gsap.fromTo('#main', {opacity: 0, y: 24}, {opacity: 1, y: 0, duration: 0.7, ease: 'power3.out'});
    }
  }, [pathname, hash]);

  return null;
}
