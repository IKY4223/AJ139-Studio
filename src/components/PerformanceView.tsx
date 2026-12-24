import {
  clampDpi,
  computeWindowsPointerSpeed,
  decodeSensorFlags,
  encodeSensorFlags,
  LOD_OPTIONS,
  type MouseProfile,
  POLLING_RATES,
  pollingCodeToHz,
  SENSOR_EMPIRICAL_NOTES,
} from '../driver/protocol';
import { HwSwitch } from './HwSwitch';
import { SENSOR_NOTES_EN, useI18n } from '../i18n';

interface PerformanceViewProps {
  profile: MouseProfile;
  onChange: (next: MouseProfile) => void;
  baseDpiForCalc: number;
}

export function PerformanceView({
  profile,
  onChange,
  baseDpiForCalc,
}: PerformanceViewProps) {
  const { locale, t } = useI18n();
  const sensorMask = encodeSensorFlags(profile.sensorFlags);
  const sensorHex = `0x${sensorMask.toString(16).toUpperCase().padStart(2, '0')}`;
  const activeDpi = profile.dpiStages[profile.activeDpiStage - 1] ?? 1600;
  const pollingHz = pollingCodeToHz(profile.pollingRateCode);
  const winSpeedCalc = computeWindowsPointerSpeed(baseDpiForCalc, activeDpi, 10);

  const updateStageDpi = (index: number, value: number) => {
    const nextStages = [...profile.dpiStages] as [number, number, number, number, number, number];
    nextStages[index] = clampDpi(value);
    onChange({ ...profile, dpiStages: nextStages });
  };

  const applySensorMask = (mask: number) => {
    onChange({ ...profile, sensorFlags: decodeSensorFlags(mask) });
  };

  const formatLodLabel = (value: number) => {
    if (value === 0x01) return `1 ${t('lodUnitMm')}`;
    if (value === 0x02) return `2 ${t('lodUnitMm')}`;
    return t('lodFactory');
  };

  return (
    <div className="space-y-3">
      {/* DPI Stages Section matching Sensor.dc.html */}
      <section className="hw-panel rounded p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {locale === 'ru' ? 'Ступени DPI' : 'DPI stages'}
            </h2>
            <p className="text-xs text-[var(--text-muted)] font-mono tabular-nums mt-0.5">
              {t('perfDpiSub', { stage: profile.activeDpiStage, dpi: activeDpi })} · {pollingHz} {t('hzUnit')}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--text-secondary)]">{t('activeStagesTitle')}</span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5, 6].map((cnt) => {
                const active = profile.dpiCount === cnt;
                return (
                  <button
                    key={cnt}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onChange({
                        ...profile,
                        dpiCount: cnt,
                        activeDpiStage: Math.min(profile.activeDpiStage, cnt),
                      })
                    }
                    className={`min-w-[34px] min-h-[34px] px-2 rounded border font-mono text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                        : 'bg-[var(--surface-panel)] text-[var(--text-primary)] border-[var(--border-strong)] hover:border-[var(--accent)]'
                    }`}
                  >
                    {cnt}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-2.5">
          {profile.dpiStages.map((dpi, idx) => {
            const stageNum = idx + 1;
            const isEnabled = stageNum <= profile.dpiCount;
            const isActive = stageNum === profile.activeDpiStage;
            const lsb = (dpi & 0xff).toString(16).toUpperCase().padStart(2, '0');
            const msb = ((dpi >> 8) & 0xff).toString(16).toUpperCase().padStart(2, '0');
            const offsetStart = 14 + idx * 2;
            const sliderPct = Math.min(100, Math.max(0, ((Math.min(6400, dpi) - 100) / 6300) * 100));

            return (
              <div
                key={stageNum}
                className={`p-3 rounded border flex flex-col justify-between gap-2.5 transition-colors ${
                  isActive
                    ? 'bg-[var(--accent-tint)] border-[var(--accent-border)]'
                    : 'bg-[var(--surface-subtle)] border-[var(--border-hairline)]'
                } ${!isEnabled ? 'opacity-40' : ''}`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    {t('stageLabel', { n: stageNum })}
                  </span>
                  <span className="font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
                    [{offsetStart}..{offsetStart + 1}] {lsb} {msb}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[24px] leading-none font-semibold font-mono tabular-nums text-[var(--text-primary)]">
                    {dpi}
                  </span>
                  <input
                    type="number"
                    min={50}
                    max={26000}
                    step={50}
                    disabled={!isEnabled}
                    aria-label={t('perfDpiInputAria', { n: stageNum })}
                    value={dpi}
                    onChange={(e) => updateStageDpi(idx, Number(e.target.value) || 400)}
                    className="w-[74px] px-1.5 h-8 rounded border border-[var(--border-strong)] bg-[var(--surface-recessed)] text-right font-mono text-xs tabular-nums text-[var(--text-primary)]"
                  />
                </div>

                <input
                  type="range"
                  min={100}
                  max={6400}
                  step={50}
                  disabled={!isEnabled}
                  aria-label={t('perfDpiSliderAria', { n: stageNum })}
                  value={Math.min(6400, dpi)}
                  onChange={(e) => updateStageDpi(idx, Number(e.target.value))}
                  className="hw-slider w-full"
                  style={{
                    background: `linear-gradient(to right, var(--accent) ${sliderPct}%, var(--border-strong) ${sliderPct}%)`,
                  }}
                />

                <button
                  type="button"
                  aria-pressed={isActive}
                  disabled={!isEnabled}
                  onClick={() => onChange({ ...profile, activeDpiStage: stageNum })}
                  className={`w-full min-h-[34px] rounded border text-xs font-medium transition-colors cursor-pointer disabled:cursor-not-allowed ${
                    isActive
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] font-semibold'
                      : 'bg-[var(--surface-panel)] text-[var(--text-primary)] border-[var(--border-strong)] hover:border-[var(--accent)]'
                  }`}
                >
                  {isActive ? t('activeBtnLabel') : t('selectBtnLabel')}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Row 2: Polling Rate, LOD, Debounce */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <section className="hw-panel rounded p-3.5 sm:p-4 flex flex-col justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {locale === 'ru' ? 'Частота опроса' : 'Polling rate'}
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">{t('perfPollingSub')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {POLLING_RATES.map((rate) => {
              const active = profile.pollingRateCode === rate.code;
              return (
                <button
                  key={rate.code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange({ ...profile, pollingRateCode: rate.code })}
                  className={`flex-1 min-w-[68px] py-2 px-2.5 min-h-[38px] rounded border font-mono text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] font-semibold'
                      : 'bg-[var(--surface-panel)] text-[var(--text-primary)] border-[var(--border-strong)] hover:border-[var(--accent)]'
                  }`}
                >
                  {rate.hz}
                </button>
              );
            })}
          </div>
        </section>

        <section className="hw-panel rounded p-3.5 sm:p-4 flex flex-col justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {locale === 'ru' ? 'Высота отрыва' : 'Lift-off distance'}
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">{t('perfLodSub')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {LOD_OPTIONS.map((opt) => {
              const active = profile.lod === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange({ ...profile, lod: opt.value })}
                  className={`flex-1 min-w-[84px] py-2 px-2.5 min-h-[38px] rounded border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] font-semibold'
                      : 'bg-[var(--surface-panel)] text-[var(--text-primary)] border-[var(--border-strong)] hover:border-[var(--accent)]'
                  }`}
                >
                  {formatLodLabel(opt.value)}
                </button>
              );
            })}
          </div>
        </section>

        <section className="hw-panel rounded p-3.5 sm:p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {locale === 'ru' ? `Задержка клика: ${profile.debounceMs} мс` : `Click debounce: ${profile.debounceMs} ms`}
            </h2>
            <span className="font-mono text-xs text-[var(--text-muted)]">
              [52] 0x{profile.debounceMs.toString(16).toUpperCase().padStart(2, '0')}
            </span>
          </div>
          <p className="text-xs text-[var(--text-muted)]">{t('perfDebounceSub')}</p>
          <input
            type="range"
            min={0}
            max={20}
            step={1}
            aria-label={t('perfDebounceAria')}
            value={profile.debounceMs}
            onChange={(e) => onChange({ ...profile, debounceMs: Number(e.target.value) })}
            className="hw-slider w-full mt-1"
            style={{
              background: `linear-gradient(to right, var(--accent) ${(profile.debounceMs / 20) * 100}%, var(--border-strong) ${(profile.debounceMs / 20) * 100}%)`,
            }}
          />
          <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
            <span>0 {t('msUnit')}</span>
            <span>4 {t('msUnit')}</span>
            <span>10 {t('msUnit')}</span>
            <span>20 {t('msUnit')}</span>
          </div>
        </section>
      </div>

      {/* Row 3: Sensor Processing + Windows Speed Compensation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <section className="hw-panel rounded p-3.5 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {t('perfSensorProcTitle')}
              </h2>
              <p className="text-xs font-mono tabular-nums text-[var(--text-muted)] mt-0.5">
                {t('perfFlagsSub', {
                  hex: sensorHex,
                  bin: sensorMask.toString(2).padStart(8, '0'),
                })}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: '0x21', mask: 0x21 },
                { label: '0x20', mask: 0x20 },
                { label: '0x00', mask: 0x00 },
                { label: '0x31', mask: 0x31 },
              ].map((p) => {
                const active = sensorMask === p.mask;
                return (
                  <button
                    key={p.mask}
                    type="button"
                    aria-pressed={active}
                    onClick={() => applySensorMask(p.mask)}
                    className={`px-2.5 min-h-[32px] rounded border font-mono text-xs font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                        : 'bg-[var(--surface-panel)] text-[var(--text-primary)] border-[var(--border-strong)] hover:border-[var(--accent)]'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {[
              { key: 'rippleControl' as const, bit: '0x01', title: 'Ripple Control', desc: t('flagRippleDesc') },
              { key: 'angleSnapping' as const, bit: '0x10', title: 'Angle Snapping', desc: t('flagAngleDesc') },
              { key: 'motionSync' as const, bit: '0x20', title: 'Motion Sync', desc: t('flagMotionDesc') },
            ].map((item) => {
              const checked = profile.sensorFlags[item.key];
              return (
                <div
                  key={item.key}
                  className={`p-3 rounded border flex flex-col justify-between gap-2 transition-colors ${
                    checked
                      ? 'bg-[var(--accent-tint)] border-[var(--accent-border)]'
                      : 'bg-[var(--surface-subtle)] border-[var(--border-hairline)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-[var(--text-primary)]">{item.title}</div>
                      <div className="font-mono text-[10px] text-[var(--text-muted)]">{item.bit}</div>
                    </div>
                    <HwSwitch
                      checked={checked}
                      ariaLabel={item.title}
                      onChange={(val) =>
                        onChange({
                          ...profile,
                          sensorFlags: { ...profile.sensorFlags, [item.key]: val },
                        })
                      }
                    />
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] leading-snug">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="hw-panel rounded p-3.5 sm:p-4 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {locale === 'ru' ? 'Скорость указателя Windows' : 'Windows pointer speed'}
            </h2>
            <p className="text-base font-semibold font-mono tabular-nums text-[var(--accent)]">
              {t('perfWinSpeedRec', {
                speed: winSpeedCalc.recommendedSpeed,
                mult: winSpeedCalc.actualMultiplier,
                edpi: winSpeedCalc.effectiveEdpiDesktop,
              })}
            </p>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {t('perfWinSpeedBody', { base: baseDpiForCalc, target: activeDpi })}{' '}
              <span className="font-mono text-[var(--text-primary)]">{winSpeedCalc.recommendedSpeed}/20</span>{' '}
              {t('perfWinSpeedTail', {
                mult: winSpeedCalc.actualMultiplier,
                edpi: winSpeedCalc.effectiveEdpiDesktop,
              })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-hairline)]">
            {[800, 1600, 3200].map((quickDpi) => (
              <button
                key={quickDpi}
                type="button"
                aria-pressed={activeDpi === quickDpi}
                onClick={() => updateStageDpi(profile.activeDpiStage - 1, quickDpi)}
                className={`px-3 min-h-[34px] rounded border text-xs font-mono font-medium cursor-pointer transition-colors ${
                  activeDpi === quickDpi
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                    : 'bg-[var(--surface-panel)] text-[var(--text-primary)] border-[var(--border-strong)] hover:border-[var(--accent)]'
                }`}
              >
                {quickDpi} DPI
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Empirical comparison table */}
      <section className="hw-panel rounded p-3.5 sm:p-4 overflow-x-auto">
        <div className="text-xs font-medium text-[var(--text-muted)] mb-2">{t('empTableHint')}</div>
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
              <th className="py-1.5 pr-3 font-medium">{t('empColByte')}</th>
              <th className="py-1.5 pr-3 font-medium">{t('empColCombo')}</th>
              <th className="py-1.5 pr-3 font-medium">{t('empColVerdict')}</th>
              <th className="py-1.5 font-medium">{t('empColNote')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {SENSOR_EMPIRICAL_NOTES.map((row) => {
              const isSelected = sensorMask === row.mask;
              const rowText =
                locale === 'en' && SENSOR_NOTES_EN[row.mask]
                  ? SENSOR_NOTES_EN[row.mask]
                  : { label: row.label, verdict: row.verdict, note: row.note };
              return (
                <tr
                  key={row.mask}
                  tabIndex={0}
                  onClick={() => applySensorMask(row.mask)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      applySensorMask(row.mask);
                    }
                  }}
                  className={`cursor-pointer transition-colors ${
                    isSelected ? 'bg-[var(--accent-tint)] font-medium' : 'hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  <td className="py-2 pr-3 font-mono tabular-nums text-[var(--text-primary)]">
                    0x{row.mask.toString(16).toUpperCase().padStart(2, '0')}
                  </td>
                  <td className="py-2 pr-3 text-[var(--text-primary)] whitespace-nowrap">{rowText.label}</td>
                  <td className="py-2 pr-3 whitespace-nowrap text-[var(--text-secondary)]">{rowText.verdict}</td>
                  <td className="py-2 text-[var(--text-secondary)]">{rowText.note}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
