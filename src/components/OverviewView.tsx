import { ArchiveRestore, Battery, BatteryCharging, Download, RotateCcw, Save } from 'lucide-react';
import {
  type BatteryStatus,
  encodeSensorFlags,
  LOD_OPTIONS,
  type MouseProfile,
  POLLING_RATES,
  pollingCodeToHz,
  type SavedProfilePreset,
} from '../driver/protocol';
import type { ProfileBackup } from '../driver/backup';
import { PRESET_TEXT_EN, useI18n } from '../i18n';
import { MouseSchematic } from './MouseSchematic';

interface OverviewViewProps {
  profile: MouseProfile;
  battery: BatteryStatus;
  presets: SavedProfilePreset[];
  activePresetId: string | null;
  backups: ProfileBackup[];
  hasBaseBackup: boolean;
  onChange: (next: MouseProfile) => void;
  onSelectPreset: (preset: SavedProfilePreset) => void;
  onNavigate: (tab: 'performance' | 'lighting' | 'benchmark' | 'protocol' | 'native') => void;
  onResetToOriginal: () => void;
  onRefreshBattery: () => void;
  onCreateBackup: (label?: string, autoDownload?: boolean) => void;
  onRestoreBackup: (backup: ProfileBackup) => void;
}

const STAGE_TOP_COLORS = [
  '#E5531F',
  '#3D8BFD',
  '#35B866',
  '#E6B422',
  '#A066D3',
  '#9398A2',
];

export function OverviewView({
  profile,
  battery,
  presets,
  activePresetId,
  backups,
  hasBaseBackup,
  onChange,
  onSelectPreset,
  onNavigate,
  onResetToOriginal,
  onRefreshBattery,
  onCreateBackup,
  onRestoreBackup,
}: OverviewViewProps) {
  const { locale, t } = useI18n();
  const timeLocale = locale === 'ru' ? 'ru-RU' : 'en-US';
  const latestBackup = backups[0] ?? null;

  const activeDpi = profile.dpiStages[profile.activeDpiStage - 1] ?? 1600;
  const pollingHz = pollingCodeToHz(profile.pollingRateCode);
  const sensorMask = encodeSensorFlags(profile.sensorFlags);
  const sensorHex = `0x${sensorMask.toString(16).toUpperCase().padStart(2, '0')}`;
  const lodLabel =
    profile.lod === 0x01
      ? `1 ${t('lodUnitMm')}`
      : profile.lod === 0x02
      ? `2 ${t('lodUnitMm')}`
      : 'FF';

  return (
    <div className="flex flex-col gap-3 flex-1">
      {/* Main 3-column workbench row matching Main.dc.html */}
      <div className="flex flex-col lg:flex-row gap-3 flex-1 items-stretch">
        {/* Left column: Presets & Backups */}
        <aside className="order-2 lg:order-1 w-full lg:w-[240px] shrink-0 hw-panel rounded p-3.5 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {t('profilesHeading')}
              </h2>
              <button
                type="button"
                onClick={onResetToOriginal}
                className="inline-flex items-center gap-1 text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                title="ORIGINAL"
              >
                <RotateCcw className="w-3 h-3" />
                ORIGINAL
              </button>
            </div>

            <div className="space-y-1.5">
              {presets.map((preset) => {
                const isActive = preset.id === activePresetId;
                const presetText =
                  locale === 'en' && PRESET_TEXT_EN[preset.id]
                    ? PRESET_TEXT_EN[preset.id]
                    : { name: preset.name, description: preset.description };
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onSelectPreset(preset)}
                    title={presetText.description}
                    className={`w-full text-left px-2.5 min-h-[36px] rounded border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap truncate ${
                      isActive
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] font-semibold'
                        : 'bg-[var(--surface-panel)] text-[var(--text-primary)] border-[var(--border-strong)] hover:border-[var(--accent)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    {presetText.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {locale === 'ru' ? 'Резервные копии' : 'Backups'}
              </h2>
              <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                {backups.length}
              </span>
            </div>

            <p
              className={`text-xs leading-snug ${
                hasBaseBackup ? 'text-[var(--ok-text)]' : 'text-[var(--text-muted)]'
              }`}
            >
              {latestBackup
                ? `${latestBackup.label} · ${new Date(latestBackup.createdAt).toLocaleTimeString(timeLocale, { hour12: false })}`
                : t('overviewBackupEmpty')}
            </p>

            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => onCreateBackup(undefined, false)}
                className="hw-btn-surface w-full inline-flex items-center justify-start gap-2 px-2.5 min-h-[36px] rounded text-xs font-medium cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 shrink-0" />
                {t('makeBackup')}
              </button>
              <button
                type="button"
                onClick={() => onCreateBackup(undefined, true)}
                className="hw-btn-surface w-full inline-flex items-center justify-start gap-2 px-2.5 min-h-[36px] rounded text-xs font-medium cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                {locale === 'ru' ? 'Скачать .json' : 'Download .json'}
              </button>
              {latestBackup && (
                <button
                  type="button"
                  onClick={() => onRestoreBackup(latestBackup)}
                  className="hw-btn-surface w-full inline-flex items-center justify-start gap-2 px-2.5 min-h-[36px] rounded text-xs font-medium cursor-pointer"
                >
                  <ArchiveRestore className="w-3.5 h-3.5 shrink-0" />
                  {t('rollback')}
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* Center radial stage with real mouse photo + callouts */}
        <section
          className="order-1 lg:order-2 flex-1 rounded border border-[var(--border-hairline)] p-4 flex flex-col justify-between min-h-[380px]"
          style={{ background: 'var(--stage-gradient)' }}
        >
          <div className="flex items-center justify-between gap-2 text-xs font-mono text-[var(--text-muted)]">
            <span>AJAZZ AJ139 V2 MC · FW 2.2.0</span>
            <button
              type="button"
              onClick={() => onNavigate('protocol')}
              className="text-[var(--accent)] hover:underline cursor-pointer whitespace-nowrap"
            >
              {t('openByteMap')}
            </button>
          </div>

          <MouseSchematic
            rgbMode={profile.rgbMode}
            activeDpi={activeDpi}
            activeStage={profile.activeDpiStage}
            dpiCount={profile.dpiCount}
            pollingHz={pollingHz}
            sensorHex={sensorHex}
            lodLabel={lodLabel}
            debounceMs={profile.debounceMs}
            onSelectZone={onNavigate}
          />
        </section>

        {/* Right column: Instant numeric readout + quick switches */}
        <aside className="order-3 w-full lg:w-[250px] shrink-0 hw-panel rounded p-3.5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-1">DPI</h2>
              <p className="text-[28px] leading-none font-semibold font-mono tabular-nums text-[var(--text-primary)]">
                {activeDpi}
              </p>
            </div>

            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-1.5">
                {locale === 'ru' ? 'Частота опроса, Гц' : 'Polling rate, Hz'}
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {POLLING_RATES.map((rate) => {
                  const active = profile.pollingRateCode === rate.code;
                  return (
                    <button
                      key={rate.code}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onChange({ ...profile, pollingRateCode: rate.code })}
                      className={`px-2.5 min-h-[36px] rounded border font-mono text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                          : 'bg-[var(--surface-panel)] text-[var(--text-primary)] border-[var(--border-strong)] hover:border-[var(--accent)]'
                      }`}
                    >
                      {rate.hz}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-1.5">
                {locale === 'ru' ? 'Высота отрыва' : 'Lift-off distance'}
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {LOD_OPTIONS.map((opt) => {
                  const active = profile.lod === opt.value;
                  const shortLabel =
                    opt.value === 0x01
                      ? `1 ${t('lodUnitMm')}`
                      : opt.value === 0x02
                      ? `2 ${t('lodUnitMm')}`
                      : 'FF';
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onChange({ ...profile, lod: opt.value })}
                      className={`px-2.5 min-h-[36px] rounded border text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                          : 'bg-[var(--surface-panel)] text-[var(--text-primary)] border-[var(--border-strong)] hover:border-[var(--accent)]'
                      }`}
                    >
                      {shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {t('kpiBattery')}
              </h2>
              <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1">
                {battery.charging ? <BatteryCharging className="w-3.5 h-3.5" /> : <Battery className="w-3.5 h-3.5" />}
                {battery.charging ? t('chargingCap') : t('onBatteryCap')}
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <p className="text-[26px] leading-none font-semibold font-mono tabular-nums text-[var(--text-primary)]">
                {battery.percent}%
              </p>
              <button
                type="button"
                onClick={onRefreshBattery}
                className="text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer whitespace-nowrap"
              >
                {t('query0x30')}
              </button>
            </div>

            <div className="h-2 w-full rounded bg-[var(--surface-recessed)] overflow-hidden">
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${Math.max(2, Math.min(100, battery.percent))}%`,
                  backgroundColor:
                    battery.percent <= 20
                      ? 'var(--err)'
                      : battery.percent <= 40
                      ? 'var(--warn)'
                      : 'var(--ok)',
                }}
              />
            </div>
          </div>
        </aside>
      </div>

      {/* Bottom 6 colored DPI stage buttons matching Main.dc.html */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {profile.dpiStages.map((dpi, idx) => {
          const stageNum = idx + 1;
          const enabled = stageNum <= profile.dpiCount;
          const active = stageNum === profile.activeDpiStage;
          return (
            <button
              key={stageNum}
              type="button"
              disabled={!enabled}
              aria-pressed={active}
              onClick={() => onChange({ ...profile, activeDpiStage: stageNum })}
              style={{ borderTop: `4px solid ${STAGE_TOP_COLORS[idx]}` }}
              className={`p-2.5 rounded border border-[var(--border-strong)] text-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                active
                  ? 'bg-[var(--surface-subtle)] ring-1 ring-[var(--accent-border)]'
                  : 'bg-[var(--surface-panel)] hover:bg-[var(--surface-subtle)]'
              }`}
            >
              <span className="block text-xs text-[var(--text-secondary)]">
                {t('stageLabel', { n: stageNum })}
              </span>
              <span className="block text-2xl font-semibold font-mono tabular-nums text-[var(--text-primary)] mt-0.5">
                {dpi}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
