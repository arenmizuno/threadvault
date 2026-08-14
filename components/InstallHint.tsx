'use client';

import { useEffect, useState } from 'react';
import { Share, X, Download } from 'lucide-react';

/**
 * Small dismissible banner nudging iPhone users to install ThreadVault to the
 * home screen (iOS Safari has no automatic install prompt). Hidden once the app
 * is already running standalone or the user dismisses it.
 */
export default function InstallHint() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      // iOS Safari exposes this non-standard flag when launched from home screen
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    const dismissed = localStorage.getItem('tv-install-dismissed') === '1';
    if (isIOS && !standalone && !dismissed) setShow(true);
  }, []);

  if (!show) return null;

  return (
    <div className="w-full max-w-lg bg-panel border border-line rounded-lg p-4 flex items-start gap-3">
      <Download size={18} className="text-olive mt-0.5 shrink-0" strokeWidth={1.75} />
      <div className="flex-1 text-left">
        <p className="text-sm font-medium text-ink">Install ThreadVault</p>
        <p className="text-xs text-ash mt-0.5 flex items-center gap-1 flex-wrap">
          Tap <Share size={13} className="inline text-olive" /> then
          <span className="font-medium text-ink">“Add to Home Screen”</span>
          for a full-screen app with camera access.
        </p>
      </div>
      <button
        onClick={() => { localStorage.setItem('tv-install-dismissed', '1'); setShow(false); }}
        className="p-1 text-ash hover:text-ink"
        aria-label="Dismiss"
      >
        <X size={16} />
      </button>
    </div>
  );
}
