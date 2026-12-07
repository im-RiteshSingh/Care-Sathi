import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  MoreVertical,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'menu' | 'banner';
  onActionComplete?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
  onActionComplete,
}) => {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Automatically hide once running as an installed standalone app
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        onActionComplete?.();
        return;
      }
      // If user dismissed native dialog, let them re-try later without forcing modal
      return;
    }
    setShowGuide(true);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      // Clipboard blocked in restricted browser contexts
    }
  };

  const renderTrigger = () => {
    if (variant === 'menu') {
      return (
        <button
          type="button"
          onClick={handleClick}
          className="w-full text-left px-3 py-2 text-teal-900 bg-teal-50/70 hover:bg-teal-100/80 rounded-lg transition-colors flex items-center gap-2 font-semibold cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5 text-teal-800 shrink-0" />
          <span>{isInstallable ? 'Install App on Device' : 'Install on Mobile'}</span>
        </button>
      );
    }

    if (variant === 'banner') {
      return (
        <div className="mt-4 p-3.5 bg-white border border-teal-200 rounded-xl shadow-2xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-teal-800 text-white flex items-center justify-center shrink-0">
              <Smartphone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-neutral-900 truncate">
                Use CareSaathi like a mobile app
              </p>
              <p className="text-[11px] text-neutral-500 truncate">
                Add to your home screen for quick 1-tap access
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClick}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-teal-800 hover:bg-teal-900 text-white text-xs font-semibold shrink-0 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Install</span>
          </button>
        </div>
      );
    }

    // Header compact button
    return (
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 text-xs font-semibold transition-colors cursor-pointer shrink-0"
        title="Install CareSaathi App on your mobile or desktop"
        aria-label="Install CareSaathi App"
      >
        <Download className="w-3.5 h-3.5 text-teal-800 shrink-0" />
        <span className="hidden sm:inline">{isIOS ? 'Install on iOS' : 'Install App'}</span>
      </button>
    );
  };

  return (
    <>
      {renderTrigger()}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-neutral-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-teal-900 text-white px-5 py-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="CareSaathi icon"
                  className="w-10 h-10 rounded-xl border border-white/20 shrink-0"
                />
                <div>
                  <h3 id="pwa-install-guide-title" className="text-sm font-bold">
                    {isIOS ? 'Install CareSaathi on iPhone / iPad' : 'Install CareSaathi on Mobile'}
                  </h3>
                  <p className="text-[11px] text-teal-100 mt-0.5">
                    Full-screen home screen app · No Play Store needed
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 rounded-lg text-teal-100 hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Close install instructions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-neutral-700">
              {isInIframe && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] leading-relaxed">
                  <strong>Tip:</strong> Browsers block direct app installs inside embedded preview windows. Open your published CareSaathi link directly in <strong>Chrome</strong> (Android) or <strong>Safari</strong> (iPhone) to install.
                </div>
              )}

              {isIOS ? (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 flex items-start gap-3">
                    <span className="w-5 h-5 rounded-full bg-teal-800 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <p className="leading-relaxed">
                      Open this link in <strong>Safari</strong> and tap the{' '}
                      <span className="inline-flex items-center gap-1 font-semibold text-neutral-900">
                        <Share className="w-3.5 h-3.5 text-teal-800" />
                        Share
                      </span>{' '}
                      button at the bottom toolbar.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 flex items-start gap-3">
                    <span className="w-5 h-5 rounded-full bg-teal-800 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <p className="leading-relaxed">
                      Scroll down and tap <strong>Add to Home Screen</strong>.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 flex items-start gap-3">
                    <span className="w-5 h-5 rounded-full bg-teal-800 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                      3
                    </span>
                    <p className="leading-relaxed">
                      Tap <strong>Add</strong> in the top-right corner to place the CareSaathi icon on your phone.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1.5">
                    <p className="font-bold text-neutral-900">Android (Google Chrome)</p>
                    <ol className="list-decimal list-inside space-y-1 text-neutral-600 leading-relaxed">
                      <li>Open CareSaathi in <strong>Chrome</strong>.</li>
                      <li>
                        Tap the menu icon{' '}
                        <MoreVertical className="w-3.5 h-3.5 inline text-neutral-800" /> in the top-right corner.
                      </li>
                      <li>
                        Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>, then confirm.
                      </li>
                    </ol>
                  </div>

                  <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1.5">
                    <p className="font-bold text-neutral-900">iPhone / iPad (Safari)</p>
                    <ol className="list-decimal list-inside space-y-1 text-neutral-600 leading-relaxed">
                      <li>Open CareSaathi in <strong>Safari</strong>.</li>
                      <li>
                        Tap{' '}
                        <span className="inline-flex items-center gap-0.5 font-medium text-neutral-800">
                          <Share className="w-3 h-3 text-teal-800" />
                          Share
                        </span>{' '}
                        in the bottom bar.
                      </li>
                      <li>
                        Tap <strong>Add to Home Screen</strong> &rarr; <strong>Add</strong>.
                      </li>
                    </ol>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 pt-2 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-900 font-semibold transition-colors cursor-pointer"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-teal-800" />
                      <span>Copy App Link</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowGuide(false);
                    onActionComplete?.();
                  }}
                  className="px-4 py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-semibold transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
