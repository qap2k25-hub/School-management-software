'use client';

import { useEffect } from 'react';

// Registers /sw.js site-wide on first load so the site is installable
// everywhere (Chrome ⋮ → "Install app"), not only after a student enables
// push notifications. register() is idempotent — the chat page's push
// code registering the same URL returns the same registration.
export default function PwaRegister() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        /* offline or unsupported — installability is optional */
      });
    }
  }, []);
  return null;
}
