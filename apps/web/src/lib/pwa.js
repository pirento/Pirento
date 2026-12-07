// The installable app: registers the service worker (built site only), keeps the browser's install prompt for a
// button, and subscribes this browser to push for bell notices.
import {useEffect, useState} from 'react';
import {api} from './api/client';

let installEvent = null;
const listeners = new Set();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // shown from our own button instead of the browser's banner
    installEvent = e;
    listeners.forEach((f) => f());
  });
  window.addEventListener('appinstalled', () => {
    installEvent = null;
    listeners.forEach((f) => f());
  });
}

export function registerWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

/** Whether the browser offers installing Pirento now, and the function that asks. */
export function useInstall() {
  const [, redraw] = useState(0);
  useEffect(() => {
    const f = () => redraw((n) => n + 1);
    listeners.add(f);
    return () => {
      listeners.delete(f);
    };
  }, []);
  const install = async () => {
    if (!installEvent) return;
    installEvent.prompt();
    await installEvent.userChoice.catch(() => null);
    installEvent = null;
    listeners.forEach((f) => f());
  };
  return {canInstall: Boolean(installEvent), install};
}

const keyBytes = (b64u) => Uint8Array.from(atob(b64u.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** This browser's push state: 'unsupported', 'off' (server has no keys), 'denied', 'on' or 'available'. */
export async function pushState() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return 'unsupported';
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return 'unsupported';
  const {key} = await api('/auth/push/key');
  if (!key) return 'off';
  if (Notification.permission === 'denied') return 'denied';
  return (await reg.pushManager.getSubscription()) ? 'on' : 'available';
}

export async function pushOn() {
  const reg = await navigator.serviceWorker.getRegistration();
  const {key} = await api('/auth/push/key');
  const sub = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: keyBytes(key)});
  await api('/auth/me/push', {method: 'POST', body: {endpoint: sub.endpoint}});
}

export async function pushOff() {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await api('/auth/me/push', {method: 'DELETE', body: {endpoint: sub.endpoint}}).catch(() => {});
  await sub.unsubscribe();
}
