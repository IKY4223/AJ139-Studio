import { useRef, useState } from 'react';
import { ArchiveRestore, Check, Copy, Download, FileUp, Save, Trash2, Upload } from 'lucide-react';
import {
  buildWriteProfilePacket,
  bytesToHex,
  describeByteOffset,
  diffReports,
  hexToBytes,
  type MouseProfile,
  ORIGINAL_SNAPSHOT_HEX,
  PREFERRED_SENSOR_TEST_HEX,
  profileToSimulatedReadReport,
  REPORT_MEMORY_MAP,
  type TransactionLogEntry,
} from '../driver/protocol';
import type { ProfileBackup } from '../driver/backup';
import { HwSwitch } from './HwSwitch';
import { describeByteOffsetEn, MEMORY_MAP_EN, useI18n } from '../i18n';

interface ProtocolLabViewProps {
  profile: MouseProfile;
  baseReport: Uint8Array;
  safePatchMode: boolean;
  backups: ProfileBackup[];
  onToggleSafePatch: (val: boolean) => void;
  onLoadHexDump: (report65: Uint8Array, label: string) => void;
  onCreateBackup: (label?: string, autoDownload?: boolean) => void;
  onRestoreBackup: (backup: ProfileBackup) => void;
  onDownloadBackup: (backup: ProfileBackup, format: 'json' | 'hex') => void;
  onDeleteBackup: (id: string) => void;
  onImportBackupJson: (jsonText: string) => { ok: boolean; error?: string };
  logs: TransactionLogEntry[];
}

export function ProtocolLabView({
  profile,
  baseReport,
  safePatchMode,
  backups,
  onToggleSafePatch,
  onLoadHexDump,
  onCreateBackup,
  onRestoreBackup,
  onDownloadBackup,
  onDeleteBackup,
  onImportBackupJson,
  logs,
}: ProtocolLabViewProps) {
  const { locale, t } = useI18n();
  const timeLocale = locale === 'ru' ? 'ru-RU' : 'en-US';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupLabel, setBackupLabel] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [selectedOffset, setSelectedOffset] = useState<number>(52);
  const [ignoreVolatile, setIgnoreVolatile] = useState(true);
  const [viewMode, setViewMode] = useState<'read_sim' | 'write_tx'>('read_sim');
  const [hexInput, setHexInput] = useState('');
  const [hexError, setHexError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const simulatedRead = profileToSimulatedReadReport(profile, baseReport);
  const writeTx = buildWriteProfilePacket(profile, baseReport, { safePatchMode, includeWakeupByte: false });
  const activeBytes = viewMode === 'read_sim' ? simulatedRead : writeTx;
  const diffs = diffReports(baseReport, simulatedRead, ignoreVolatile);
  const changedSet = new Set(diffs.map((d) => d.offset));

  const rawSelectedMeta = describeByteOffset(selectedOffset);
  const selectedMeta =
    locale === 'en' ? { ...rawSelectedMeta, ...describeByteOffsetEn(selectedOffset) } : rawSelectedMeta;
  const selectedValue = activeBytes[selectedOffset] ?? 0;

  const getByteFieldName = (offset: number) =>
    locale === 'en' ? describeByteOffsetEn(offset).field : describeByteOffset(offset).field;

  const translateStatus = (status: string) => {
    if (locale !== 'en') return status;
    if (status === 'Подтверждено') return t('unknownStatusVerified');
    if (status === 'Осторожно') return t('unknownStatusCaution');
    return t('unknownStatusReserved');
  };

  const copyHex = (key: string, data: Uint8Array) => {
    navigator.clipboard?.writeText(bytesToHex(data));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleImportHex = () => {
    setHexError(null);
    try {
      const bytes = hexToBytes(hexInput);
      if (bytes.length !== 65) {
        setHexError(t('protoHexLenErr', { len: bytes.length }));
        return;
      }
      if (bytes[0] !== 0x00 || bytes[1] !== 0xaa || bytes[2] !== 0x0e) {
        setHexError(t('protoHexHdrErr'));
        return;
      }
      onLoadHexDump(bytes, locale === 'ru' ? 'Импортированный HEX' : 'Imported HEX');
      setHexInput('');
    } catch (err) {
      setHexError(err instanceof Error ? err.message : t('protoHexParseErr'));
    }
  };

  const byteColorClass = (offset: number) => {
    if (changedSet.has(offset) && viewMode === 'read_sim') {
      return 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]';
    }
    const meta = describeByteOffset(offset);
    if (meta.group === 'volatile') {
      return 'bg-[var(--warn-bg)] text-[var(--warn-text)] border-[var(--warn-border)]';
    }
    if (meta.group === 'sensor') {
      return 'bg-[#27405f]/25 dark:bg-[#27405f] text-[var(--text-primary)] border-[#3D8BFD]/40';
    }
    if (meta.group === 'dpi') {
      return 'bg-[#6b3322]/20 dark:bg-[#6b3322] text-[var(--text-primary)] border-[var(--accent-border)]';
    }
    if (meta.group === 'header' || meta.group === 'checksum') {
      return 'bg-[var(--surface-subtle)] text-[var(--text-secondary)] border-[var(--border-hairline)]';
    }
    return 'bg-[var(--surface-recessed)] text-[var(--text-muted)] border-[var(--border-strong)] border-dashed';
  };

  return (
    <div className="space-y-3">
      {/* Row 1: 65-byte matrix (2/3) + Selected Byte Inspector (1/3) matching Memory.dc.html */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-stretch">
        <section className="lg:col-span-2 hw-panel rounded p-3.5 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {locale === 'ru' ? 'Байты отчёта' : 'Report bytes (65 B)'}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">{t('protoSub')}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                aria-pressed={viewMode === 'read_sim'}
                onClick={() => setViewMode('read_sim')}
                className={`px-2.5 min-h-[34px] rounded border text-xs font-medium cursor-pointer transition-colors ${
                  viewMode === 'read_sim'
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] font-semibold'
                    : 'bg-[var(--surface-panel)] text-[var(--text-primary)] border-[var(--border-strong)] hover:border-[var(--accent)]'
                }`}
              >
                {t('protoReadTab')}
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'write_tx'}
                onClick={() => setViewMode('write_tx')}
                className={`px-2.5 min-h-[34px] rounded border text-xs font-medium cursor-pointer transition-colors ${
                  viewMode === 'write_tx'
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] font-semibold'
                    : 'bg-[var(--surface-panel)] text-[var(--text-primary)] border-[var(--border-strong)] hover:border-[var(--accent)]'
                }`}
              >
                {t('protoWriteTab')}
              </button>
              <button
                type="button"
                onClick={() => copyHex('active', activeBytes)}
                className="hw-btn-surface inline-flex items-center gap-1.5 px-2.5 min-h-[34px] rounded text-xs font-medium cursor-pointer"
              >
                {copiedKey === 'active' ? <Check className="w-3.5 h-3.5 text-[var(--ok-text)]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === 'active' ? t('copied') : t('protoCopyHex')}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 sm:grid-cols-13 gap-1">
            {Array.from(activeBytes).map((byte, idx) => {
              const isSelected = idx === selectedOffset;
              const hexStr = `0x${byte.toString(16).toUpperCase().padStart(2, '0')}`;
              return (
                <button
                  key={idx}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={t('byteLabel', { idx, hex: hexStr })}
                  onClick={() => setSelectedOffset(idx)}
                  title={`[${idx}] ${getByteFieldName(idx)}`}
                  className={`h-10 rounded border font-mono text-xs tabular-nums flex flex-col items-center justify-center transition-colors cursor-pointer hover:border-[var(--accent)] ${byteColorClass(
                    idx
                  )} ${isSelected ? 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--surface-panel)]' : ''}`}
                >
                  <span className="text-[9px] leading-none opacity-75">{idx}</span>
                  <span className="font-semibold leading-tight">
                    {byte.toString(16).toUpperCase().padStart(2, '0')}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[#6b3322]/40 dark:bg-[#6b3322] border border-[var(--accent-border)]" />
              {t('protoLegendDpi')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[#27405f]/40 dark:bg-[#27405f] border border-[#3D8BFD]/40" />
              {t('protoLegendSensor')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[var(--warn-bg)] border border-[var(--warn-border)]" />
              {t('protoLegendVolatile')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm border border-dashed border-[var(--text-muted)]" />
              {t('protoLegendReserved')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[var(--accent)]" />
              {t('protoLegendDiff')}
            </span>
          </div>
        </section>

        <section className="hw-panel rounded p-3.5 sm:p-4 flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {locale === 'ru' ? `Байт ${selectedOffset}` : `Byte ${selectedOffset}`}
              </h2>
              <span className="text-xs font-mono text-[var(--text-muted)]">
                Win [{selectedOffset}] · WebHID [{selectedOffset > 0 ? selectedOffset - 1 : 'ID'}]
              </span>
            </div>

            <div className="text-sm font-medium text-[var(--text-primary)]">{selectedMeta.field}</div>

            <p className="text-[26px] leading-none font-semibold font-mono tabular-nums text-[var(--text-primary)]">
              0x{selectedValue.toString(16).toUpperCase().padStart(2, '0')}
            </p>

            <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-[var(--text-muted)]">
              <span>DEC: <strong className="text-[var(--text-primary)]">{selectedValue}</strong></span>
              <span>BIN: <strong className="text-[var(--text-primary)]">{selectedValue.toString(2).padStart(8, '0')}</strong></span>
            </div>

            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {selectedMeta.description}
            </p>
          </div>

          <div className="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between gap-3">
            <span className="text-xs text-[var(--text-secondary)]">
              <strong className="text-[var(--text-primary)]">{t('protoSafePatchLabel')}</strong>{' '}
              {t('protoSafePatchDesc')}
            </span>
            <HwSwitch
              checked={safePatchMode}
              ariaLabel="Safe Patch Mode"
              onChange={onToggleSafePatch}
            />
          </div>
        </section>
      </div>

      {/* Row 2: Diff table (1/2) + Backups manager (1/2) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-stretch">
        <section className="hw-panel rounded p-3.5 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {locale === 'ru' ? `Было → стало (${diffs.length})` : `Before → after (${diffs.length})`}
            </h2>
            <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
              <span>{t('protoIgnoreVolatile')}</span>
              <HwSwitch
                checked={ignoreVolatile}
                ariaLabel={t('protoIgnoreVolatile')}
                onChange={setIgnoreVolatile}
              />
            </div>
          </div>

          {diffs.length === 0 ? (
            <p className="py-4 text-center text-xs text-[var(--text-muted)]">{t('protoNoDiffs')}</p>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                  <th className="py-1.5 pr-3 font-medium">{t('protoColByte')}</th>
                  <th className="py-1.5 pr-3 font-medium">{t('protoColField')}</th>
                  <th className="py-1.5 pr-3 font-medium text-right">{t('protoColBefore')}</th>
                  <th className="py-1.5 font-medium text-right">{t('protoColAfter')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {diffs.map((d) => (
                  <tr
                    key={d.offset}
                    tabIndex={0}
                    onClick={() => setSelectedOffset(d.offset)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedOffset(d.offset);
                      }
                    }}
                    className="cursor-pointer hover:bg-[var(--surface-subtle)] transition-colors"
                  >
                    <td className="py-1.5 pr-3 font-mono tabular-nums text-[var(--text-muted)]">[{d.offset}]</td>
                    <td className="py-1.5 pr-3 text-[var(--text-primary)]">{getByteFieldName(d.offset)}</td>
                    <td className="py-1.5 pr-3 font-mono tabular-nums text-right text-[var(--text-muted)]">
                      0x{d.before.toString(16).toUpperCase().padStart(2, '0')}
                    </td>
                    <td className="py-1.5 font-mono tabular-nums text-right font-semibold text-[var(--accent)]">
                      0x{d.after.toString(16).toUpperCase().padStart(2, '0')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="hw-panel rounded p-3.5 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {t('protoBackupsTitle', { count: backups.length })}
            </h2>
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={backupLabel}
                onChange={(e) => setBackupLabel(e.target.value)}
                placeholder={t('protoBackupPlaceholder')}
                aria-label={t('protoBackupAria')}
                className="w-36 px-2 h-8 rounded border border-[var(--border-strong)] bg-[var(--surface-recessed)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              <button
                type="button"
                onClick={() => {
                  onCreateBackup(backupLabel || undefined, false);
                  setBackupLabel('');
                }}
                className="hw-btn-primary inline-flex items-center gap-1 px-2.5 min-h-[32px] rounded text-xs font-semibold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {t('protoSaveBackup')}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={async (e) => {
                  setImportError(null);
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const text = await file.text();
                  const res = onImportBackupJson(text);
                  if (!res.ok) setImportError(res.error ?? t('protoImportErr'));
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="hw-btn-surface inline-flex items-center gap-1 px-2.5 min-h-[32px] rounded text-xs font-medium cursor-pointer"
              >
                <FileUp className="w-3.5 h-3.5" />
                {t('protoImportJson')}
              </button>
            </div>
          </div>

          {importError && <p className="text-xs text-[var(--err-text)]">{importError}</p>}

          {backups.length === 0 ? (
            <p className="py-4 text-center text-xs text-[var(--text-muted)]">{t('protoNoBackups')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {backups.map((b) => (
                    <tr key={b.id} className="hover:bg-[var(--surface-subtle)] transition-colors">
                      <td className="py-2 pr-2 font-medium text-[var(--text-primary)]">
                        {b.label}
                        <span className="ml-1.5 text-[10px] font-mono text-[var(--text-muted)]">
                          {b.checksumHex}
                        </span>
                      </td>
                      <td className="py-2 pr-2 font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                        {b.summary.dpi} · {b.summary.pollingHz}Hz
                      </td>
                      <td className="py-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onRestoreBackup(b)}
                            className="hw-btn-surface inline-flex items-center gap-1 px-2 min-h-[28px] rounded text-[11px] font-medium cursor-pointer"
                            title={t('protoRestoreTitle')}
                          >
                            <ArchiveRestore className="w-3 h-3" />
                            {t('protoRestoreBtn')}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDownloadBackup(b, 'json')}
                            className="hw-btn-surface inline-flex items-center gap-1 px-2 min-h-[28px] rounded text-[11px] font-medium cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            JSON
                          </button>
                          <button
                            type="button"
                            onClick={() => onDownloadBackup(b, 'hex')}
                            className="hw-btn-surface px-2 min-h-[28px] rounded text-[11px] font-medium cursor-pointer"
                          >
                            HEX
                          </button>
                          <button
                            type="button"
                            aria-label={t('protoDeleteBackupAria', { label: b.label })}
                            onClick={() => onDeleteBackup(b.id)}
                            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--err-text)] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Row 3: Operation log + Dump import */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
        <section className="lg:col-span-7 hw-panel rounded p-3.5 sm:p-4">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] pb-2 border-b border-[var(--border-hairline)]">
            {t('protoLogTitle', { count: logs.length })}
          </h2>
          {logs.length === 0 ? (
            <p className="py-4 text-center text-xs text-[var(--text-muted)]">{t('protoLogEmpty')}</p>
          ) : (
            <div className="overflow-x-auto pt-2 max-h-[220px]">
              <table className="w-full text-left text-xs border-collapse font-mono">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)] font-sans">
                    <th className="py-1.5 pr-3 font-medium">{t('protoColTime')}</th>
                    <th className="py-1.5 pr-3 font-medium">{t('protoColOp')}</th>
                    <th className="py-1.5 pr-3 font-medium">TX</th>
                    <th className="py-1.5 pr-3 font-medium">RX</th>
                    <th className="py-1.5 font-medium">{t('protoColResult')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {logs.map((entry) => (
                    <tr key={entry.id}>
                      <td className="py-1.5 pr-3 tabular-nums text-[var(--text-muted)] whitespace-nowrap">{entry.timestamp}</td>
                      <td className="py-1.5 pr-3 font-sans text-[var(--text-primary)] whitespace-nowrap">{entry.operation}</td>
                      <td className="py-1.5 pr-3 text-[var(--text-secondary)] whitespace-nowrap">{entry.txHex}</td>
                      <td className="py-1.5 pr-3 text-[var(--text-secondary)] whitespace-nowrap">{entry.rxHex}</td>
                      <td className={`py-1.5 font-sans whitespace-nowrap ${entry.ok ? 'text-[var(--ok-text)]' : 'text-[var(--err-text)]'}`}>
                        {entry.ok ? `OK (${entry.durationMs} ${t('msUnit')})` : entry.note}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="lg:col-span-5 hw-panel rounded p-3.5 sm:p-4 flex flex-col gap-2.5">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">{t('protoLoadDumpTitle')}</h2>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onLoadHexDump(hexToBytes(ORIGINAL_SNAPSHOT_HEX), 'ORIGINAL')}
              className="hw-btn-surface px-2.5 min-h-[32px] rounded text-xs font-medium cursor-pointer"
            >
              {t('protoLoadOriginal')}
            </button>
            <button
              type="button"
              onClick={() => onLoadHexDump(hexToBytes(PREFERRED_SENSOR_TEST_HEX), 'PREFERRED_SENSOR_TEST')}
              className="hw-btn-surface px-2.5 min-h-[32px] rounded text-xs font-medium cursor-pointer"
            >
              PREFERRED_SENSOR_TEST
            </button>
          </div>
          <textarea
            value={hexInput}
            onChange={(e) => setHexInput(e.target.value)}
            rows={3}
            placeholder={t('protoHexPlaceholder')}
            className="w-full p-2 rounded border border-[var(--border-strong)] bg-[var(--surface-recessed)] font-mono text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
          {hexError && <p className="text-xs text-[var(--err-text)]">{hexError}</p>}
          <button
            type="button"
            onClick={handleImportHex}
            className="hw-btn-primary inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 rounded text-xs font-semibold cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            {t('protoParseHexBtn')}
          </button>
        </section>
      </div>

      {/* Full 65-Byte Memory Reference Table */}
      <section className="hw-panel rounded p-3.5 sm:p-4">
        <div className="pb-2 border-b border-[var(--border-hairline)]">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">{t('protoMapTitle')}</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">{t('protoMapSub')}</p>
        </div>
        <div className="overflow-x-auto pt-2">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                <th className="py-1.5 pr-3 font-medium whitespace-nowrap">Win [idx]</th>
                <th className="py-1.5 pr-3 font-medium whitespace-nowrap">WebHID</th>
                <th className="py-1.5 pr-3 font-medium whitespace-nowrap">{t('protoColField')}</th>
                <th className="py-1.5 pr-3 font-medium whitespace-nowrap">{t('protoColStatus')}</th>
                <th className="py-1.5 font-medium">{t('protoColDesc')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {REPORT_MEMORY_MAP.map((row) => {
                const rowText =
                  locale === 'en' && MEMORY_MAP_EN[row.range]
                    ? MEMORY_MAP_EN[row.range]
                    : { name: row.name, note: row.note };
                return (
                  <tr
                    key={row.range}
                    tabIndex={0}
                    onClick={() => {
                      const firstIdx = parseInt(row.range.split('–')[0], 10);
                      if (Number.isFinite(firstIdx)) setSelectedOffset(firstIdx);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        const firstIdx = parseInt(row.range.split('–')[0], 10);
                        if (Number.isFinite(firstIdx)) setSelectedOffset(firstIdx);
                      }
                    }}
                    className="cursor-pointer hover:bg-[var(--surface-subtle)] transition-colors"
                  >
                    <td className="py-1.5 pr-3 font-mono tabular-nums font-medium text-[var(--text-primary)] whitespace-nowrap">
                      [{row.range}]
                    </td>
                    <td className="py-1.5 pr-3 font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                      {row.webhid}
                    </td>
                    <td className="py-1.5 pr-3 font-medium text-[var(--text-primary)] whitespace-nowrap">
                      {rowText.name}
                    </td>
                    <td
                      className={`py-1.5 pr-3 whitespace-nowrap font-medium ${
                        row.status === 'Подтверждено'
                          ? 'text-[var(--ok-text)]'
                          : row.status === 'Осторожно'
                          ? 'text-[var(--warn-text)]'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {translateStatus(row.status)}
                    </td>
                    <td className="py-1.5 text-[var(--text-secondary)]">{rowText.note}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
