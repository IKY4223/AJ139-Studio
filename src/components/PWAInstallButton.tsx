import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useI18n } from '../i18n';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { t } = useI18n();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (!showIOSGuide) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowIOSGuide(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showIOSGuide]);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        aria-label={t('installAppAria')}
        title={t('installAppAria')}
        className="hw-btn-surface inline-flex items-center gap-1.5 px-2.5 h-9 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
        <span className="hidden sm:inline">{t('installApp')}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="hw-btn-surface hidden sm:inline-flex items-center gap-1.5 px-2.5 h-9 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span>{t('installOnIos')}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="ios-install-title"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-md hw-panel p-5 space-y-4 shadow-xl"
            >
              <div className="flex items-start justify-between gap-3">
                <h2 id="ios-install-title" className="text-base font-semibold text-[var(--text-primary)]">
                  {t('iosInstallTitle')}
                </h2>
                <button
                  type="button"
                  aria-label={t('close')}
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2 text-xs text-[var(--text-secondary)] leading-relaxed list-decimal list-inside">
                <li>{t('iosInstallStep1')}</li>
                <li>{t('iosInstallStep2')}</li>
              </ol>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                {t('iosInstallNote')}
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="hw-btn-primary w-full min-h-[40px] rounded-md text-xs font-semibold cursor-pointer"
              >
                {t('close')}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
