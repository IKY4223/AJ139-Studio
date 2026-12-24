import { useEffect, useRef, useState } from 'react';
import { Download, Play, RotateCcw, Save, Square, Trash2 } from 'lucide-react';
import {
  calculateBenchmarkStats,
  exportBenchmarksToCsv,
  generateDemoSweepIntervals,
  type SavedBenchmarkRun,
} from '../driver/benchmark';
import { encodeSensorFlags, type MouseProfile, pollingCodeToHz } from '../driver/protocol';
import { useI18n } from '../i18n';

interface BenchmarkViewProps {
  profile: MouseProfile;
  savedRuns: SavedBenchmarkRun[];
  onSaveRun: (run: SavedBenchmarkRun) => void;
  onDeleteRun: (id: string) => void;
}

export function BenchmarkView({
  profile,
  savedRuns,
  onSaveRun,
  onDeleteRun,
}: BenchmarkViewProps) {
  const { locale, t } = useI18n();
  const timeLocale = locale === 'ru' ? 'ru-RU' : 'en-US';
  const [running, setRunning] = useState(false);
  const [intervals, setIntervals] = useState<number[]>(() =>
    generateDemoSweepIntervals(
      pollingCodeToHz(profile.pollingRateCode),
      `0x${encodeSensorFlags(profile.sensorFlags).toString(16).toUpperCase().padStart(2, '0')}`
    )
  );
  const [source, setSource] = useState<'pointerrawupdate' | 'pointermove' | 'demo'>('demo');
  const [runLabel, setRunLabel] = useState('');
  const [runNote, setRunNote] = useState('');
  const [clickGaps, setClickGaps] = useState<number[]>([]);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const lastMoveTsRef = useRef<number | null>(null);
  const lastClickTsRef = useRef<number | null>(null);
  const arenaRef = useRef<HTMLDivElement | null>(null);

  const sensorHex = `0x${encodeSensorFlags(profile.sensorFlags).toString(16).toUpperCase().padStart(2, '0')}`;
  const pollingHz = pollingCodeToHz(profile.pollingRateCode);
  const activeDpi = profile.dpiStages[profile.activeDpiStage - 1] ?? 1600;
  const stats = calculateBenchmarkStats(intervals);

  useEffect(() => {
    if (!running || !arenaRef.current) return;
    const el = arenaRef.current;
    const supportsRaw = 'onpointerrawupdate' in window;
    const eventName = supportsRaw ? 'pointerrawupdate' : 'pointermove';
    setSource(supportsRaw ? 'pointerrawupdate' : 'pointermove');

    const handleMove = (ev: Event) => {
      const pe = ev as PointerEvent;
      if (Math.abs(pe.movementX) === 0 && Math.abs(pe.movementY) === 0) return;
      const now = performance.now();
      if (lastMoveTsRef.current !== null) {
        const dt = now - lastMoveTsRef.current;
        if (dt > 0.1 && dt < 250) {
          setIntervals((prev) => {
            const next = [...prev, Number(dt.toFixed(3))];
            return next.length > 260 ? next.slice(next.length - 260) : next;
          });
        }
      }
      lastMoveTsRef.current = now;
    };

    el.addEventListener(eventName, handleMove);
    return () => {
      el.removeEventListener(eventName, handleMove);
    };
  }, [running]);

  const startLiveTest = () => {
    lastMoveTsRef.current = null;
    setIntervals([]);
    setRunning(true);
  };

  const stopLiveTest = () => {
    setRunning(false);
    lastMoveTsRef.current = null;
  };

  const runDemoSweep = () => {
    setRunning(false);
    setSource('demo');
    setIntervals(generateDemoSweepIntervals(pollingHz, sensorHex));
  };

  const handleArenaClick = () => {
    const now = performance.now();
    if (lastClickTsRef.current !== null) {
      const gap = Math.round(now - lastClickTsRef.current);
      if (gap < 2000) {
        setClickGaps((prev) => [gap, ...prev].slice(0, 8));
      }
    }
    lastClickTsRef.current = now;
  };

  const handleSaveRun = () => {
    if (!stats.sampleCount) return;
    const run: SavedBenchmarkRun = {
      id: `${Date.now()}`,
      label:
        runLabel.trim() ||
        `${sensorHex} · ${pollingHz} ${t('hzUnit')} (${source === 'demo' ? 'demo' : 'live'})`,
      sensorHex,
      dpi: activeDpi,
      pollingHz,
      source,
      note:
        runNote.trim() ||
        (source === 'demo'
          ? locale === 'ru'
            ? 'Демо-профиль для проверки графика'
            : 'Demo profile sweep'
          : locale === 'ru'
          ? 'Замер в браузере'
          : 'Browser measurement'),
      timestamp: new Date().toLocaleTimeString(timeLocale, { hour12: false }),
      stats,
    };
    onSaveRun(run);
    setRunLabel('');
    setRunNote('');
  };

  const handleExportCsv = () => {
    const csv = exportBenchmarksToCsv(savedRuns);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aj139-benchmarks-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderRunText = (run: SavedBenchmarkRun) => {
    if (run.id === 'seed-0x21') {
      return { label: t('seedBalancedLabel'), note: t('seedBalancedNote') };
    }
    if (run.id === 'seed-0x31') {
      return { label: t('seedOriginalLabel'), note: t('seedOriginalNote') };
    }
    return { label: run.label, note: run.note };
  };

  const W = 960;
  const H = 160;
  const padL = 40;
  const padR = 14;
  const padT = 16;
  const padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxY = Math.max(4, Math.ceil(Math.max(...intervals, 2.5)));

  const points = intervals.map((val, idx) => {
    const x = padL + (intervals.length > 1 ? (idx / (intervals.length - 1)) * plotW : 0);
    const y = padT + plotH - (Math.min(maxY, val) / maxY) * plotH;
    return { x, y, val };
  });
  const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const targetY = padT + plotH - ((1000 / pollingHz) / maxY) * plotH;

  return (
    <div className="space-y-3">
      {/* Top toolbar matching Latency.dc.html */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {!running ? (
            <button
              type="button"
              onClick={startLiveTest}
              className="hw-btn-primary inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded text-xs font-semibold cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              {t('benchStart')}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopLiveTest}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded bg-[var(--err)] text-white text-xs font-semibold cursor-pointer hover:opacity-90"
            >
              <Square className="w-3.5 h-3.5" />
              {t('benchStop')}
            </button>
          )}
          <button
            type="button"
            onClick={runDemoSweep}
            className="hw-btn-surface inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded text-xs font-medium cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t('benchDemoBtn', { hex: sensorHex })}
          </button>
        </div>

        <p className="text-xs text-[var(--text-muted)]">
          {t('benchSourcePrefix')}{' '}
          <span className="font-mono text-[var(--text-secondary)]">
            {source === 'demo' ? t('benchDemoSource') : source}
          </span>{' '}
          · {t('benchPrivacyNote')}
        </p>
      </div>

      {/* 5 KPI cards matching Latency.dc.html */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <section className="hw-panel rounded p-3.5">
          <h2 className="text-xs font-semibold text-[var(--text-secondary)] mb-1">{t('benchAvgHz')}</h2>
          <p className="text-[26px] leading-none font-semibold font-mono tabular-nums text-[var(--text-primary)]">
            {stats.avgHz} <span className="text-xs font-normal text-[var(--text-muted)]">{t('hzUnit')}</span>
          </p>
        </section>

        <section className="hw-panel rounded p-3.5">
          <h2 className="text-xs font-semibold text-[var(--text-secondary)] mb-1">{t('benchMedian')}</h2>
          <p className="text-[26px] leading-none font-semibold font-mono tabular-nums text-[var(--text-primary)]">
            {stats.medianMs.toFixed(2)} <span className="text-xs font-normal text-[var(--text-muted)]">{t('msUnit')}</span>
          </p>
        </section>

        <section className="hw-panel rounded p-3.5">
          <h2 className="text-xs font-semibold text-[var(--text-secondary)] mb-1">p95 / p99</h2>
          <p className="text-[26px] leading-none font-semibold font-mono tabular-nums text-[var(--text-primary)]">
            {stats.p95Ms.toFixed(1)} <span className="text-base font-normal text-[var(--text-muted)]">/ {stats.p99Ms.toFixed(1)}</span>
          </p>
        </section>

        <section className="hw-panel rounded p-3.5">
          <h2 className="text-xs font-semibold text-[var(--text-secondary)] mb-1">{t('benchMaxPause')}</h2>
          <p className="text-[26px] leading-none font-semibold font-mono tabular-nums text-[var(--text-primary)]">
            {stats.maxMs.toFixed(1)} <span className="text-xs font-normal text-[var(--text-muted)]">{t('msUnit')}</span>
          </p>
        </section>

        <section className="hw-panel rounded p-3.5 col-span-2 sm:col-span-1">
          <h2 className="text-xs font-semibold text-[var(--text-secondary)] mb-1">{t('benchLongPauses')}</h2>
          <p className="text-[26px] leading-none font-semibold font-mono tabular-nums text-[var(--text-primary)]">
            {stats.longPauseCount}{' '}
            <span className="text-xs font-normal text-[var(--text-muted)]">
              {t('benchOf')} {stats.sampleCount}
            </span>
          </p>
        </section>
      </div>

      {/* Interval SVG chart */}
      <section className="hw-panel rounded p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">{t('benchChartTitle')}</h2>
          <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
            {hoverIdx !== null && points[hoverIdx]
              ? t('benchPointInfo', { idx: hoverIdx + 1, val: points[hoverIdx].val.toFixed(2) })
              : `${t('benchAxisLabel', { target: (1000 / pollingHz).toFixed(1) })} · ${t('benchJitterInfo', { val: stats.jitterMs.toFixed(2) })}`}
          </span>
        </div>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={t('benchChartAria', { val: stats.medianMs.toFixed(2) })}
          className="w-full h-40 rounded bg-[var(--surface-recessed)]"
          onMouseLeave={() => setHoverIdx(null)}
          onMouseMove={(e) => {
            if (!points.length) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const xSvg = ((e.clientX - rect.left) / rect.width) * W;
            const rel = Math.max(0, Math.min(1, (xSvg - padL) / plotW));
            setHoverIdx(Math.round(rel * (points.length - 1)));
          }}
        >
          {[0, maxY * 0.5, maxY].map((tick) => {
            const y = padT + plotH - (tick / maxY) * plotH;
            return (
              <g key={tick}>
                <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--text-muted)" strokeOpacity="0.18" />
                <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="10" fill="var(--text-muted)" fontFamily="IBM Plex Mono, monospace">
                  {tick.toFixed(1)}
                </text>
              </g>
            );
          })}
          <line
            x1={padL}
            y1={targetY}
            x2={W - padR}
            y2={targetY}
            stroke="var(--accent)"
            strokeWidth="1.2"
            strokeDasharray="6 4"
          />
          {polyline && (
            <polyline
              fill="none"
              stroke="var(--text-primary)"
              strokeWidth="1.8"
              strokeLinejoin="round"
              points={polyline}
            />
          )}
          {hoverIdx !== null && points[hoverIdx] && (
            <g>
              <line
                x1={points[hoverIdx].x}
                y1={padT}
                x2={points[hoverIdx].x}
                y2={padT + plotH}
                stroke="var(--text-muted)"
                strokeDasharray="2 2"
              />
              <circle cx={points[hoverIdx].x} cy={points[hoverIdx].y} r="4" fill="var(--accent)" />
            </g>
          )}
        </svg>
      </section>

      {/* Arena + Save Run matching Latency.dc.html */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-stretch">
        <section className="lg:col-span-2 hw-panel rounded p-3.5 sm:p-4 flex flex-col justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-2">{t('benchZoneTitle')}</h2>
          <div
            ref={arenaRef}
            onClick={handleArenaClick}
            className={`h-36 rounded border border-dashed flex flex-col items-center justify-center cursor-crosshair select-none transition-colors px-4 text-center ${
              running
                ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--text-primary)]'
                : 'border-[var(--border-strong)] bg-[var(--surface-recessed)] text-[var(--text-secondary)]'
            }`}
          >
            <div className="text-xs font-medium">
              {running ? t('benchArenaRunning') : t('benchArenaIdle')}
            </div>
            {clickGaps.length > 0 && (
              <div className="mt-2 text-[11px] font-mono tabular-nums">
                {t('benchClickGaps', { gaps: clickGaps.join(' · ') })}
                {clickGaps.some((g) => g < 55) ? t('benchDoubleClickWarn') : ''}
              </div>
            )}
          </div>
        </section>

        <section className="hw-panel rounded p-3.5 sm:p-4 flex flex-col justify-between gap-2.5">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">{t('benchSavePanelTitle')}</h2>
          <div className="space-y-2">
            <input
              type="text"
              value={runLabel}
              onChange={(e) => setRunLabel(e.target.value)}
              placeholder={t('benchLabelPlaceholder', { hex: sensorHex })}
              aria-label={t('benchColLabel')}
              className="w-full px-2.5 h-9 rounded border border-[var(--border-strong)] bg-[var(--surface-recessed)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
            <input
              type="text"
              value={runNote}
              onChange={(e) => setRunNote(e.target.value)}
              placeholder={t('benchNotePlaceholder')}
              aria-label={t('benchColNote')}
              className="w-full px-2.5 h-9 rounded border border-[var(--border-strong)] bg-[var(--surface-recessed)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={stats.sampleCount === 0}
              onClick={handleSaveRun}
              className="hw-btn-primary flex-1 inline-flex items-center justify-center gap-1.5 px-3 min-h-[36px] rounded text-xs font-semibold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {t('benchShortSave')}
            </button>
            {savedRuns.length > 0 && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="hw-btn-surface inline-flex items-center justify-center gap-1.5 px-3 min-h-[36px] rounded text-xs font-medium cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {t('benchExportCsv')}
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Saved Runs table */}
      <section className="hw-panel rounded p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-hairline)]">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {t('benchSavedTitle', { count: savedRuns.length })}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">{t('benchSavedSub')}</p>
          </div>
        </div>

        {savedRuns.length === 0 ? (
          <p className="py-5 text-center text-xs text-[var(--text-muted)]">{t('benchEmpty')}</p>
        ) : (
          <div className="overflow-x-auto pt-2">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                  <th className="py-1.5 pr-3 font-medium">{t('benchColLabel')}</th>
                  <th className="py-1.5 pr-3 font-medium">{t('benchColSensor')}</th>
                  <th className="py-1.5 pr-3 font-medium text-right">{t('benchColHz')}</th>
                  <th className="py-1.5 pr-3 font-medium text-right">{t('benchColMedian')}</th>
                  <th className="py-1.5 pr-3 font-medium text-right">p95 / p99</th>
                  <th className="py-1.5 pr-3 font-medium text-right">{t('benchColLong')}</th>
                  <th className="py-1.5 pr-3 font-medium">{t('benchColNote')}</th>
                  <th className="py-1.5 text-right font-medium"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {savedRuns.map((r) => {
                  const text = renderRunText(r);
                  return (
                    <tr key={r.id} className="hover:bg-[var(--surface-subtle)] transition-colors">
                      <td className="py-2 pr-3 font-medium text-[var(--text-primary)] whitespace-nowrap">
                        {text.label}
                      </td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-[var(--text-secondary)]">
                        {r.sensorHex}
                      </td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-right text-[var(--text-primary)]">
                        {r.stats.avgHz}
                      </td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-right text-[var(--text-primary)]">
                        {r.stats.medianMs.toFixed(2)} {t('msUnit')}
                      </td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-right text-[var(--text-secondary)]">
                        {r.stats.p95Ms.toFixed(2)} / {r.stats.p99Ms.toFixed(2)}
                      </td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-right text-[var(--text-secondary)]">
                        {r.stats.longPauseCount}
                      </td>
                      <td className="py-2 pr-3 text-[var(--text-secondary)] max-w-[220px] truncate">
                        {text.note}
                      </td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          aria-label={t('benchDeleteAria', { label: text.label })}
                          onClick={() => onDeleteRun(r.id)}
                          className="p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--err-text)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
