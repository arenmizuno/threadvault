'use client';

import { useEffect } from 'react';

/** Registers the service worker so ThreadVault works offline once installed. */
export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const register = () =>
      navigator.serviceWorker.register('/sw.js').catch(() => {
        /* offline support is best-effort; ignore registration failures */
      });
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
  }, []);

  return null;
}
