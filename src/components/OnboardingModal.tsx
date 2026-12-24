import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert, Terminal, Usb, X } from 'lucide-react';
import { AjazzWebHidClient } from '../driver/webhid';
import { useI18n } from '../i18n';

interface OnboardingModalProps {
  open: boolean;
  onClose: (dontShowAgain: boolean) => void;
  onOpenNativeDriver: () => void;
}

export function OnboardingModal({ open, onClose, onOpenNativeDriver }: OnboardingModalProps) {
  const { t } = useI18n();
  const [dontShowAgain, setDontShowAgain] = useState(true);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose(dontShowAgain);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, dontShowAgain, onClose]);

  if (!open) return null;

  const isSecure = typeof window !== 'undefined' ? window.isSecureContext : true;
  const hasWebHid = AjazzWebHidClient.isSupported();
  const statusKind = !isSecure ? 'insecure' : hasWebHid ? 'ok' : 'unsupported';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
      onClick={() => onClose(dontShowAgain)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto hw-panel rounded-md p-5 sm:p-6 space-y-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="text-[11px] font-mono text-[var(--accent)] font-medium">
              {t('onboardingBadge')}
            </div>
            <h2 id="onboarding-title" className="text-lg font-semibold text-[var(--text-primary)] tracking-tight">
              {t('onboardingTitle')}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {t('onboardingSubtitle')}
            </p>
          </div>
          <button
            type="button"
            aria-label={t('close')}
            onClick={() => onClose(dontShowAgain)}
            className="inline-flex items-center justify-center w-9 h-9 -mr-1 -mt-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Automatic WebHID compatibility check */}
        <div
          className={`rounded-md p-3.5 flex items-start gap-3 text-xs leading-relaxed ${
            statusKind === 'ok'
              ? 'bg-[var(--ok-bg)] text-[var(--ok-text)]'
              : 'bg-[var(--warn-bg)] text-[var(--warn-text)]'
          }`}
        >
          {statusKind === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <div>
            <div className="font-semibold text-[var(--text-primary)]">{t('webhidCheckTitle')}</div>
            <p className="mt-0.5">
              {statusKind === 'ok'
                ? t('webhidSupported')
                : statusKind === 'insecure'
                ? t('webhidInsecure')
                : t('webhidUnsupported')}
            </p>
          </div>
        </div>

        {/* 3-step quick start guide */}
        <div className="divide-y divide-[var(--border-hairline)]">
          <div className="py-3 first:pt-0 flex items-start gap-3">
            <Usb className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-semibold text-[var(--text-primary)]">{t('step1Title')}</div>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed">{t('step1Body')}</p>
            </div>
          </div>
          <div className="py-3 flex items-start gap-3">
            <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-semibold text-[var(--text-primary)]">{t('step2Title')}</div>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed">{t('step2Body')}</p>
            </div>
          </div>
          <div className="py-3 last:pb-0 flex items-start gap-3">
            <Terminal className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-semibold text-[var(--text-primary)]">{t('step3Title')}</div>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed">{t('step3Body')}</p>
            </div>
          </div>
        </div>

        {/* Unofficial community disclaimer */}
        <div className="rounded-md bg-[var(--surface-subtle)] p-3.5 flex items-start gap-3 text-xs leading-relaxed">
          <ShieldAlert className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-[var(--text-primary)]">{t('disclaimerTitle')}</div>
            <p className="text-[var(--text-secondary)] mt-0.5">{t('disclaimerBody')}</p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="w-4 h-4 accent-[var(--accent)] rounded"
            />
            <span>{t('dontShowAgain')}</span>
          </label>

          <div className="flex flex-wrap items-center gap-2">
            {statusKind !== 'ok' && (
              <button
                type="button"
                onClick={() => {
                  onClose(dontShowAgain);
                  onOpenNativeDriver();
                }}
                className="hw-btn-surface px-3 min-h-[40px] rounded-md text-xs font-semibold cursor-pointer"
              >
                {t('openPs1Btn')}
              </button>
            )}
            <button
              type="button"
              onClick={() => onClose(dontShowAgain)}
              className="hw-btn-primary px-4 min-h-[40px] rounded-md text-xs font-semibold cursor-pointer"
            >
              {t('startUsingBtn')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
