import { useState } from 'react';
import { Check, Copy, Download, ExternalLink, Info } from 'lucide-react';
import {
  createJsonBackupPayload,
  generatePowerShellDriver,
  generateRawInputBenchPs1,
} from '../driver/generators';
import {
  computeWindowsPointerSpeed,
  type MouseProfile,
  profileToSimulatedReadReport,
} from '../driver/protocol';
import { HwSwitch } from './HwSwitch';
import { useI18n } from '../i18n';

interface NativeDriverViewProps {
  profile: MouseProfile;
  baseReport: Uint8Array;
  safePatchMode: boolean;
  baseDpiForCalc: number;
}

export function NativeDriverView({
  profile,
  baseReport,
  safePatchMode,
  baseDpiForCalc,
}: NativeDriverViewProps) {
  const { t } = useI18n();
  const activeDpi = profile.dpiStages[profile.activeDpiStage - 1] ?? 1600;
  const recommendedWinSpeed = computeWindowsPointerSpeed(baseDpiForCalc, activeDpi, 10).recommendedSpeed;

  const [artifact, setArtifact] = useState<'driver' | 'bench' | 'json'>('driver');
  const [connectionMode, setConnectionMode] = useState<'auto' | 'wireless' | 'wired'>('auto');
  const [applyWinSpeed, setApplyWinSpeed] = useState(activeDpi !== baseDpiForCalc);
  const [winSpeed, setWinSpeed] = useState(recommendedWinSpeed);
  const [copied, setCopied] = useState(false);

  const driverCode = generatePowerShellDriver(profile, {
    safePatchMode,
    setWindowsPointerSpeed: applyWinSpeed,
    windowsPointerSpeed: winSpeed,
    connectionMode,
  });
  const benchCode = generateRawInputBenchPs1();
  const jsonCode = createJsonBackupPayload(profile, profileToSimulatedReadReport(profile, baseReport));

  const currentCode = artifact === 'driver' ? driverCode : artifact === 'bench' ? benchCode : jsonCode;
  const currentFilename =
    artifact === 'driver'
      ? 'aj139-driver.ps1'
      : artifact === 'bench'
      ? 'aj139-raw-bench.ps1'
      : 'aj139-profile.json';

  const handleCopy = () => {
    navigator.clipboard?.writeText(currentCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleDownload = () => {
    const blob = new Blob([currentCode], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = currentFilename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3">
      {/* Artifact switcher buttons matching Driver.dc.html */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'driver' as const, label: 'aj139-driver.ps1' },
            { id: 'bench' as const, label: 'aj139-raw-bench.ps1' },
            { id: 'json' as const, label: 'aj139-profile.json' },
          ].map((tab) => {
            const active = artifact === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setArtifact(tab.id)}
                className={`px-3 min-h-[36px] rounded border font-mono text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] font-semibold'
                    : 'bg-[var(--surface-panel)] text-[var(--text-primary)] border-[var(--border-strong)] hover:border-[var(--accent)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <span className="text-xs text-[var(--text-muted)]">{t('nativeSub')}</span>
      </div>

      {/* Middle split: Code (2/3) + Parameters (1/3) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-stretch">
        <section className="lg:col-span-2 hw-panel rounded p-3.5 sm:p-4 flex flex-col gap-2.5">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">{t('driverCodeTitle')}</h2>
          <pre className="p-3 rounded bg-[var(--surface-recessed)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-xs leading-relaxed font-mono overflow-auto h-[320px]">
            {currentCode}
          </pre>
          {artifact === 'driver' && (
            <div className="p-2.5 rounded bg-[var(--surface-recessed)] text-[11px] font-mono text-[var(--text-secondary)] overflow-x-auto space-y-0.5">
              <div>.\aj139-driver.ps1 -Action Read</div>
              <div>.\aj139-driver.ps1 -Action Apply</div>
              <div>.\aj139-driver.ps1 -Action Battery</div>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="hw-btn-surface inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded text-xs font-medium cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[var(--ok-text)]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? t('copied') : t('copy')}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="hw-btn-primary inline-flex items-center gap-1.5 px-3.5 min-h-[36px] rounded text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {t('nativeDownload', { file: currentFilename })}
            </button>
          </div>
        </section>

        <section className="hw-panel rounded p-3.5 sm:p-4 space-y-4">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">{t('driverParamsTitle')}</h2>

          {artifact === 'driver' ? (
            <div className="space-y-4">
              <div>
                <p className="text-xs text-[var(--text-secondary)] mb-1.5">{t('driverConnectionHeading')}</p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'wireless' as const, label: t('driverConn24') },
                    { id: 'wired' as const, label: t('driverConnUsb') },
                    { id: 'auto' as const, label: t('driverConnAuto') },
                  ].map((opt) => {
                    const active = connectionMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setConnectionMode(opt.id)}
                        className={`flex-1 px-2.5 min-h-[36px] rounded border text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] font-semibold'
                            : 'bg-[var(--surface-panel)] text-[var(--text-primary)] border-[var(--border-strong)] hover:border-[var(--accent)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-[var(--border-hairline)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[var(--text-secondary)]">{t('driverWinSpeedShort')}</span>
                  <HwSwitch
                    checked={applyWinSpeed}
                    ariaLabel={t('nativeWinSpeedAria')}
                    onChange={setApplyWinSpeed}
                  />
                </div>
                <input
                  type="number"
                  min={1}
                  max={20}
                  disabled={!applyWinSpeed}
                  aria-label={t('nativeWinSpeedAria')}
                  value={winSpeed}
                  onChange={(e) => setWinSpeed(Math.max(1, Math.min(20, Number(e.target.value) || 10)))}
                  className="w-full px-3 h-9 rounded border border-[var(--border-strong)] bg-[var(--surface-recessed)] font-mono text-xs text-[var(--text-primary)] disabled:opacity-45"
                />
              </div>
            </div>
          ) : (
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              {artifact === 'bench' ? t('benchSavedSub') : t('protoBackupsSub')}
            </p>
          )}
        </section>
      </div>

      {/* Bottom FAQ */}
      <section className="hw-panel rounded p-3.5 sm:p-4">
        <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-2">{t('driverFaqTitle')}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-[var(--text-secondary)] leading-relaxed">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
              <Info className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
              {t('nativePermTitle')}
            </div>
            <p>{t('nativePermBody')}</p>
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
              <ExternalLink className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
              {t('nativeOfficialTitle')}
            </div>
            <p>
              {t('nativeOfficialBody')}{' '}
              <a
                href="https://139v2mc.yjx2012.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--accent)] underline font-mono"
              >
                139v2mc.yjx2012.com
              </a>
              .
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
