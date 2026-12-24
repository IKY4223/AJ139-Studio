export interface BenchmarkStats {
  sampleCount: number;
  durationSec: number;
  avgHz: number;
  medianMs: number;
  p95Ms: number;
  p99Ms: number;
  maxMs: number;
  minMs: number;
  jitterMs: number;
  longPauseCount: number; // > 4.0 ms
}

export interface SavedBenchmarkRun {
  id: string;
  label: string;
  sensorHex: string;
  dpi: number;
  pollingHz: number;
  source: 'pointerrawupdate' | 'pointermove' | 'demo';
  note: string;
  timestamp: string;
  stats: BenchmarkStats;
}

function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  const idx = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  const weight = idx - lo;
  return sorted[lo] * (1 - weight) + sorted[hi] * weight;
}

export function calculateBenchmarkStats(
  intervalsMs: number[],
  longPauseThresholdMs = 4.0
): BenchmarkStats {
  const valid = intervalsMs.filter((n) => Number.isFinite(n) && n > 0 && n < 250);
  if (!valid.length) {
    return {
      sampleCount: 0,
      durationSec: 0,
      avgHz: 0,
      medianMs: 0,
      p95Ms: 0,
      p99Ms: 0,
      maxMs: 0,
      minMs: 0,
      jitterMs: 0,
      longPauseCount: 0,
    };
  }

  const sorted = [...valid].sort((a, b) => a - b);
  const totalMs = valid.reduce((acc, v) => acc + v, 0);
  const mean = totalMs / valid.length;
  const variance = valid.reduce((acc, v) => acc + (v - mean) ** 2, 0) / valid.length;
  const longPauseCount = valid.filter((v) => v > longPauseThresholdMs).length;

  return {
    sampleCount: valid.length,
    durationSec: totalMs / 1000,
    avgHz: totalMs > 0 ? Math.round((valid.length / totalMs) * 1000) : 0,
    medianMs: percentile(sorted, 50),
    p95Ms: percentile(sorted, 95),
    p99Ms: percentile(sorted, 99),
    maxMs: sorted[sorted.length - 1],
    minMs: sorted[0],
    jitterMs: Math.sqrt(variance),
    longPauseCount,
  };
}

/**
 * Generates deterministic synthetic intervals for offline preview / chart testing.
 * Clearly labeled as demo in UI.
 */
export function generateDemoSweepIntervals(targetHz: number, sensorHex: string): number[] {
  const base = 1000 / Math.max(125, targetHz);
  const isHeavy = sensorHex.toUpperCase() === '0X31';
  const isClean = sensorHex.toUpperCase() === '0X00';
  const spread = isHeavy ? 0.65 : isClean ? 0.14 : 0.24;

  const out: number[] = [];
  for (let i = 0; i < 160; i++) {
    const wave = Math.sin(i * 0.43) * 0.6 + Math.cos(i * 1.17) * 0.4;
    let val = base + wave * spread * base;
    if (isHeavy && i % 29 === 0) val += base * 3.8;
    if (!isHeavy && i % 57 === 0) val += base * 1.6;
    out.push(Number(Math.max(0.25, val).toFixed(3)));
  }
  return out;
}

export function exportBenchmarksToCsv(runs: SavedBenchmarkRun[]): string {
  const header = [
    'timestamp',
    'label',
    'sensor_hex',
    'dpi',
    'target_hz',
    'source',
    'samples',
    'avg_hz',
    'median_ms',
    'p95_ms',
    'p99_ms',
    'max_ms',
    'jitter_ms',
    'long_pauses',
    'note',
  ].join(',');

  const escape = (v: string | number) => {
    const s = String(v).replace(/"/g, '""');
    return /[",\n]/.test(s) ? `"${s}"` : s;
  };

  const rows = runs.map((r) =>
    [
      r.timestamp,
      r.label,
      r.sensorHex,
      r.dpi,
      r.pollingHz,
      r.source,
      r.stats.sampleCount,
      r.stats.avgHz,
      r.stats.medianMs.toFixed(2),
      r.stats.p95Ms.toFixed(2),
      r.stats.p99Ms.toFixed(2),
      r.stats.maxMs.toFixed(2),
      r.stats.jitterMs.toFixed(2),
      r.stats.longPauseCount,
      r.note,
    ]
      .map(escape)
      .join(',')
  );

  return [header, ...rows].join('\n');
}
