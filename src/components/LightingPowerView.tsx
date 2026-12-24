import { useState } from 'react';
import { AlertTriangle, Battery, BatteryCharging, Lock, Unlock, Zap } from 'lucide-react';
import {
  type BatteryStatus,
  encodeSensorFlags,
  type MouseProfile,
  pollingCodeToHz,
  RGB_MODES,
  SLEEP_OPTIONS,
} from '../driver/protocol';
import { RGB_MODES_EN, useI18n } from '../i18n';
import { MouseSchematic } from './MouseSchematic';

interface LightingPowerViewProps {
  profile: MouseProfile;
  battery: BatteryStatus;
  connected: boolean;
  onChange: (next: MouseProfile) => void;
  onSendDirectRgb: (mode: number) => void;
  onRefreshBattery: () => void;
}

export function LightingPowerView({
  profile,
  battery,
  connected,
  onChange,
  onSendDirectRgb,
  onRefreshBattery,
}: LightingPowerViewProps) {
  const { locale, t } = useI18n();
  const [unlockCautionFields, setUnlockCautionFields] = useState(false);
  const modeHex = `0x${profile.rgbMode.toString(16).toUpperCase().padStart(2, '0')}`;
  const activeDpi = profile.dpiStages[profile.activeDpiStage - 1] ?? 1600;
  const pollingHz = pollingCodeToHz(profile.pollingRateCode);
  const sensorHex = `0x${encodeSensorFlags(profile.sensorFlags).toString(16).toUpperCase().padStart(2, '0')}`;
  const activeRgbMeta = RGB_MODES.find((m) => m.code === profile.rgbMode);
  const activeRgbText =
    activeRgbMeta && locale === 'en' && RGB_MODES_EN[activeRgbMeta.code]
      ? RGB_MODES_EN[activeRgbMeta.code]
      : activeRgbMeta
      ? { name: activeRgbMeta.name, note: activeRgbMeta.note }
      : null;

  return (
    <div className="space-y-3">
      {/* Row 1: Mouse preview (1/3) + RGB side strip selector (2/3) matching Lighting.dc.html */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-stretch">
        <section
          className="hw-panel rounded p-3.5 sm:p-4 flex flex-col justify-between"
          style={{ background: 'var(--stage-gradient)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {t('navLighting')}
            </h2>
            <span className="font-mono text-xs text-[var(--accent)] font-semibold">{modeHex}</span>
          </div>
          <MouseSchematic
            rgbMode={profile.rgbMode}
            activeDpi={activeDpi}
            activeStage={profile.activeDpiStage}
            pollingHz={pollingHz}
            sensorHex={sensorHex}
            lodLabel={profile.lod === 0x01 ? '1 mm' : profile.lod === 0x02 ? '2 mm' : 'FF'}
            variant="compact"
          />
        </section>

        <section className="lg:col-span-2 hw-panel rounded p-3.5 sm:p-4 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {locale === 'ru' ? 'Режим боковых полос' : 'Side strip mode'}
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">{t('lightSub')}</p>
            </div>

            <div className="flex flex-wrap gap-2">
              {RGB_MODES.map((mode) => {
                const active = profile.rgbMode === mode.code;
                const modeText =
                  locale === 'en' && RGB_MODES_EN[mode.code]
                    ? RGB_MODES_EN[mode.code]
                    : { name: mode.name, note: mode.note };
                return (
                  <button
                    key={mode.code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({ ...profile, rgbMode: mode.code })}
                    className={`px-3 min-h-[38px] rounded border text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] font-semibold'
                        : 'bg-[var(--surface-panel)] text-[var(--text-primary)] border-[var(--border-strong)] hover:border-[var(--accent)]'
                    }`}
                  >
                    <span className="font-mono opacity-80 mr-1.5">
                      0x{mode.code.toString(16).toUpperCase().padStart(2, '0')}
                    </span>
                    {modeText.name}
                  </button>
                );
              })}
            </div>

            {activeRgbText && (
              <p className="text-xs text-[var(--text-secondary)] bg-[var(--surface-subtle)] p-2.5 rounded">
                <strong className="text-[var(--text-primary)]">{activeRgbText.name}:</strong>{' '}
                {activeRgbText.note}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onSendDirectRgb(profile.rgbMode)}
                className="hw-btn-primary inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded text-xs font-semibold cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" />
                {connected ? t('lightSendCmd', { mode: modeHex }) : t('lightBuildCmd')}
              </button>
              <span className="text-xs text-[var(--text-muted)]">{t('lightingLiveActionNote')}</span>
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border-hairline)] grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <div>
              <div className="font-semibold text-[var(--text-primary)] mb-0.5">{t('lightHowOffTitle')}</div>
              {t('lightHowOffBody')}
            </div>
            <div>
              <div className="font-semibold text-[var(--text-primary)] mb-0.5">{t('lightWheelTitle')}</div>
              {t('lightWheelBody')}
            </div>
            <div>
              <div className="font-semibold text-[var(--text-primary)] mb-0.5">{t('lightDockTitle')}</div>
              {t('lightDockBody')}
            </div>
          </div>
        </section>
      </div>

      {/* Row 2: Sleep timer (2 cols) + Scroll (1 col) + Battery (1 col) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        <section className="md:col-span-2 hw-panel rounded p-3.5 sm:p-4 flex flex-col justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {t('sleepTimerUnitTitle')}
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">{t('sleepSub')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {SLEEP_OPTIONS.map((min) => {
              const active = profile.sleepMinutes === min;
              return (
                <button
                  key={min}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange({ ...profile, sleepMinutes: min })}
                  className={`flex-1 min-w-[48px] min-h-[38px] rounded border font-mono text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                      : 'bg-[var(--surface-panel)] text-[var(--text-primary)] border-[var(--border-strong)] hover:border-[var(--accent)]'
                  }`}
                >
                  {min}
                </button>
              );
            })}
          </div>
        </section>

        <section className="hw-panel rounded p-3.5 sm:p-4 flex flex-col justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">{t('scrollShort')}</h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">{t('scrollSub')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { val: 0x00, label: t('scrollStandard') },
              { val: 0x01, label: t('scrollInverted') },
            ].map((opt) => {
              const active = profile.scrollFlag === opt.val;
              return (
                <button
                  key={opt.val}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange({ ...profile, scrollFlag: opt.val })}
                  className={`flex-1 px-2.5 min-h-[38px] rounded border text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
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
        </section>

        <section className="hw-panel rounded p-3.5 sm:p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">{t('kpiBattery')}</h2>
            {battery.charging ? (
              <BatteryCharging className="w-4 h-4 text-[var(--ok-text)]" />
            ) : (
              <Battery className="w-4 h-4 text-[var(--ok-text)]" />
            )}
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-[28px] leading-none font-semibold font-mono tabular-nums text-[var(--text-primary)]">
              {battery.percent}%
            </p>
            <span className="text-xs text-[var(--text-secondary)]">
              {battery.charging ? t('batteryChargingText') : t('batteryDischargingText')}
            </span>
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
          <button
            type="button"
            onClick={onRefreshBattery}
            className="hw-btn-surface w-full min-h-[36px] rounded text-xs font-medium cursor-pointer"
          >
            {t('refreshBtn')}
          </button>
        </section>
      </div>

      {/* Row 3: Experimental settings locked by default */}
      <section className="hw-panel rounded p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[var(--warn-text)] shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">{t('cautionTitle')}</h2>
              <p className="text-xs text-[var(--text-muted)]">{t('cautionLockedNote')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setUnlockCautionFields((v) => !v)}
            className="hw-btn-surface inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded text-xs font-semibold cursor-pointer"
          >
            {unlockCautionFields ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            {unlockCautionFields ? t('cautionLock') : t('cautionUnlock')}
          </button>
        </div>

        {unlockCautionFields && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 mt-3 border-t border-[var(--border-hairline)]">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--text-primary)]">highspeed_mode ([54])</span>
                <span className="font-mono text-[var(--text-muted)]">
                  0x{profile.highspeedMode.toString(16).toUpperCase().padStart(2, '0')}
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">{t('highspeedNote')}</p>
              <select
                aria-label="highspeed_mode [54]"
                value={profile.highspeedMode}
                onChange={(e) => onChange({ ...profile, highspeedMode: Number(e.target.value) })}
                className="w-full px-3 h-9 rounded border border-[var(--border-strong)] bg-[var(--surface-recessed)] text-xs font-mono text-[var(--text-primary)]"
              >
                <option value={0xff}>{t('highspeedOptFF')}</option>
                <option value={0x00}>{t('highspeedOpt00')}</option>
                <option value={0x01}>{t('highspeedOpt01')}</option>
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--text-primary)]">wakeup_flag ([56])</span>
                <span className="font-mono text-[var(--text-muted)]">
                  0x{profile.wakeupFlag.toString(16).toUpperCase().padStart(2, '0')}
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">{t('wakeupNote')}</p>
              <select
                aria-label="wakeup_flag [56]"
                value={profile.wakeupFlag}
                onChange={(e) => onChange({ ...profile, wakeupFlag: Number(e.target.value) })}
                className="w-full px-3 h-9 rounded border border-[var(--border-strong)] bg-[var(--surface-recessed)] text-xs font-mono text-[var(--text-primary)]"
              >
                <option value={0x00}>{t('wakeupOpt00')}</option>
                <option value={0x01}>{t('wakeupOpt01')}</option>
              </select>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
