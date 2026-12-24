import { RGB_MODES } from '../driver/protocol';
import { useI18n } from '../i18n';

interface MouseSchematicProps {
  rgbMode: number;
  activeDpi: number;
  activeStage: number;
  dpiCount?: number;
  pollingHz: number;
  sensorHex: string;
  lodLabel: string;
  debounceMs?: number;
  variant?: 'stage' | 'compact';
  onSelectZone?: (tab: 'performance' | 'lighting' | 'protocol') => void;
}

import mouseDarkPhoto from '../assets/images/aj139_mouse_top_1798031791559.jpg';
import mouseLightPhoto from '../assets/images/aj139_mouse_light_1798031790404.jpg';

const MOUSE_DARK_PHOTO = mouseDarkPhoto;
const MOUSE_LIGHT_PHOTO = mouseLightPhoto;

export function MouseSchematic({
  rgbMode,
  activeDpi,
  activeStage,
  dpiCount = 6,
  pollingHz,
  sensorHex,
  lodLabel,
  debounceMs = 0,
  variant = 'stage',
  onSelectZone,
}: MouseSchematicProps) {
  const { t } = useI18n();
  const modeMeta = RGB_MODES.find((m) => m.code === rgbMode) ?? RGB_MODES[6];
  const isRgbOn = modeMeta.effect !== 'off';
  const rgbHex = `0x${rgbMode.toString(16).toUpperCase().padStart(2, '0')}`;
  const altText = t('mousePhotoAlt', { dpi: activeDpi, hz: pollingHz, rgb: rgbHex });

  const glowAnimClass =
    modeMeta.effect === 'breath'
      ? 'animate-rgb-breath'
      : modeMeta.effect === 'strobe'
      ? 'animate-rgb-strobe'
      : '';

  const glowStyle = isRgbOn
    ? modeMeta.effect === 'flow' || modeMeta.effect === 'neon'
      ? 'from-[#E5531F]/75 via-[#E6B422]/55 to-[#3D8BFD]/65'
      : 'from-[#E5531F]/80 via-[#E5531F]/55 to-[#F97316]/65'
    : '';

  if (variant === 'compact') {
    return (
      <div className="relative flex items-center justify-center w-full py-2">
        <div className="relative w-[196px] sm:w-[228px] aspect-[3/4] overflow-hidden">
          {isRgbOn && (
            <>
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute left-[22%] bottom-[14%] w-4 h-24 rounded-full bg-gradient-to-b ${glowStyle} blur-lg z-10 ${glowAnimClass}`}
              />
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute right-[22%] bottom-[14%] w-4 h-24 rounded-full bg-gradient-to-b ${glowStyle} blur-lg z-10 ${glowAnimClass}`}
              />
            </>
          )}
          <img
            src={MOUSE_LIGHT_PHOTO}
            alt={altText}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center block dark:hidden select-none pointer-events-none mouse-photo-mask-light mix-blend-multiply brightness-[1.03] contrast-[1.03]"
          />
          <img
            src={MOUSE_DARK_PHOTO}
            alt={altText}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center hidden dark:block select-none pointer-events-none mouse-photo-mask-dark brightness-[0.92] contrast-[1.12]"
          />
        </div>
      </div>
    );
  }

  const calloutClass =
    'text-left pb-1.5 border-b border-[var(--accent)] hover:border-[var(--text-primary)] transition-colors cursor-pointer group';

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center">
      {/* Center photorealistic product view on radial stage */}
      <div className="relative flex items-center justify-center w-full max-w-[560px] min-h-[320px] sm:min-h-[380px]">
        {/* Desktop positioned zone callouts matching Main.dc.html */}
        <button
          type="button"
          onClick={() => onSelectZone?.('lighting')}
          className={`hidden md:block absolute left-2 top-[15%] w-36 ${calloutClass}`}
        >
          <span className="block text-[13px] font-medium text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
            {t('zoneWheelBtnTitle')}
          </span>
          <span className="block text-xs text-[var(--text-muted)]">
            {t('zoneWheelBtnSub')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectZone?.('performance')}
          className={`hidden md:block absolute right-2 top-[34%] w-36 ${calloutClass}`}
        >
          <span className="block text-[13px] font-medium text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
            {t('zoneDpiBtnTitle')}
          </span>
          <span className="block text-xs text-[var(--text-muted)] font-mono tabular-nums">
            {t('zoneDpiBtnSub', { active: activeStage, count: dpiCount })}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectZone?.('performance')}
          className={`hidden md:block absolute left-2 top-[56%] w-36 ${calloutClass}`}
        >
          <span className="block text-[13px] font-medium text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
            {t('zoneClickTitle')}
          </span>
          <span className="block text-xs text-[var(--text-muted)] font-mono tabular-nums">
            {t('zoneClickSub', { ms: debounceMs })}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectZone?.('performance')}
          className={`hidden md:block absolute right-2 top-[76%] w-36 ${calloutClass}`}
        >
          <span className="block text-[13px] font-medium text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
            {t('zoneSensorBtnTitle')}
          </span>
          <span className="block text-xs text-[var(--text-muted)] font-mono tabular-nums">
            {t('zoneSensorBtnSub', { lod: lodLabel, mask: sensorHex })}
          </span>
        </button>

        {/* Mouse product studio image + live RGB aura */}
        <div className="relative w-[224px] sm:w-[264px] aspect-[3/4] overflow-hidden shrink-0">
          {isRgbOn && (
            <>
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute left-[22%] bottom-[14%] w-4 h-28 rounded-full bg-gradient-to-b ${glowStyle} blur-lg z-10 ${glowAnimClass}`}
              />
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute right-[22%] bottom-[14%] w-4 h-28 rounded-full bg-gradient-to-b ${glowStyle} blur-lg z-10 ${glowAnimClass}`}
              />
            </>
          )}

          <img
            src={MOUSE_LIGHT_PHOTO}
            alt={altText}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center block dark:hidden select-none pointer-events-none mouse-photo-mask-light mix-blend-multiply brightness-[1.03] contrast-[1.03]"
          />

          <img
            src={MOUSE_DARK_PHOTO}
            alt={altText}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center hidden dark:block select-none pointer-events-none mouse-photo-mask-dark brightness-[0.92] contrast-[1.12]"
          />

          {/* Interactive subtle hotspot click targets over mouse photo */}
          <button
            type="button"
            aria-label={t('hotspotDpiAria')}
            onClick={() => onSelectZone?.('performance')}
            className="absolute left-[41%] top-[33%] w-[18%] h-[11%] rounded-full cursor-pointer hover:bg-[var(--accent-tint)] transition-colors z-20"
            title={`DPI #${activeStage}: ${activeDpi}`}
          />
          <button
            type="button"
            aria-label={t('hotspotRgbAria')}
            onClick={() => onSelectZone?.('lighting')}
            className="absolute left-[22%] bottom-[16%] w-[56%] h-[22%] rounded-2xl cursor-pointer hover:bg-[var(--accent-tint)] transition-colors z-20"
            title={`RGB ${rgbHex}`}
          />
        </div>
      </div>

      {/* Mobile compact 2x2 callout links (< md) */}
      <div className="grid grid-cols-2 gap-3 w-full mt-3 md:hidden">
        <button type="button" onClick={() => onSelectZone?.('lighting')} className={calloutClass}>
          <span className="block text-xs font-medium text-[var(--text-primary)]">{t('zoneWheelBtnTitle')}</span>
          <span className="block text-[11px] text-[var(--text-muted)]">{t('zoneWheelBtnSub')}</span>
        </button>
        <button type="button" onClick={() => onSelectZone?.('performance')} className={calloutClass}>
          <span className="block text-xs font-medium text-[var(--text-primary)]">{t('zoneDpiBtnTitle')}</span>
          <span className="block text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
            {t('zoneDpiBtnSub', { active: activeStage, count: dpiCount })}
          </span>
        </button>
        <button type="button" onClick={() => onSelectZone?.('performance')} className={calloutClass}>
          <span className="block text-xs font-medium text-[var(--text-primary)]">{t('zoneClickTitle')}</span>
          <span className="block text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
            {t('zoneClickSub', { ms: debounceMs })}
          </span>
        </button>
        <button type="button" onClick={() => onSelectZone?.('performance')} className={calloutClass}>
          <span className="block text-xs font-medium text-[var(--text-primary)]">{t('zoneSensorBtnTitle')}</span>
          <span className="block text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
            {t('zoneSensorBtnSub', { lod: lodLabel, mask: sensorHex })}
          </span>
        </button>
      </div>
    </div>
  );
}
