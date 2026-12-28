import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  storeName?: string;
  variant?: 'header' | 'footer';
  lang?: 'en' | 'hi';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  storeName = 'ZIVOKAM',
  variant = 'header',
  lang = 'en',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Automatically hide install prompts once running inside the installed standalone app
  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  if (variant === 'header' && !isInstallable && !isIOS) {
    return null;
  }

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={handleInstallClick}
          className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">
            {lang === 'hi' ? 'ऐप इंस्टॉल करें' : 'Install App'}
          </span>
          <span className="sm:hidden">App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleInstallClick}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-300 text-[11px] font-bold transition"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>
            {lang === 'hi'
              ? `${storeName} मोबाइल ऐप इंस्टॉल करें`
              : `Install ${storeName} Mobile App`}
          </span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-[95] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl border border-slate-200 space-y-3 text-xs text-slate-700">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <Smartphone className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  {isIOS
                    ? `Install ${storeName} on iPhone / iPad`
                    : `Install ${storeName} App on Phone`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                <li>
                  Open this store in <strong>Safari</strong> browser.
                </li>
                <li>
                  Tap the <strong>Share</strong> icon in the bottom/top toolbar.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
              </ol>
            ) : (
              <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                <li>
                  Open your live store link in <strong>Google Chrome</strong> (not inside preview iframe).
                </li>
                <li>
                  Tap the <strong>⋮ Menu</strong> (top-right) and choose{' '}
                  <strong>Install app</strong> / <strong>Add to Home screen</strong>.
                </li>
                <li>
                  Every Admin change (products, prices, offers, orders) syncs live inside the app automatically!
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-[90] flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-lg border border-amber-300">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Cached store data active</span>
    </div>
  );
};
