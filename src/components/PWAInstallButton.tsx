import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium bg-[#131720] hover:bg-[#1B212E] text-[#CBD5E1] hover:text-white border border-[#262E3F] hover:border-blue-500/60 rounded-lg transition-colors whitespace-nowrap shrink-0"
        title="Install DUBBLE CAST STUDIO as a standalone app"
      >
        <Download className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
        <span className="hidden md:inline">Install App</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-app-title"
        >
          <div className="w-full max-w-sm bg-[#131720] border border-[#262E3F] rounded-xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-blue-400" aria-hidden="true" />
                <h3 id="install-app-title" className="font-display text-sm font-semibold text-white">
                  Install DUBBLE CAST STUDIO
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 text-[#94A3B8] hover:text-white rounded hover:bg-[#1B212E]"
                aria-label="Close install instructions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2 text-xs text-[#CBD5E1] leading-relaxed list-decimal list-inside">
                <li>
                  Tap the <strong className="text-white">Share</strong> button in Safari&apos;s toolbar.
                </li>
                <li>
                  Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong className="text-white">Add</strong> to launch DUBBLE CAST STUDIO as a full-screen app.
                </li>
              </ol>
            ) : (
              <ol className="space-y-2 text-xs text-[#CBD5E1] leading-relaxed list-decimal list-inside">
                <li>
                  Open this page directly in <strong className="text-white">Chrome</strong>, <strong className="text-white">Edge</strong>, or <strong className="text-white">Safari</strong>.
                </li>
                <li>
                  Click the <strong className="text-white">Install app</strong> icon in the address bar or browser menu (<strong className="text-white">Add to Home Screen</strong> on Android).
                </li>
                <li>
                  Launch from your desktop dock or home screen in standalone app mode without browser bars.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
