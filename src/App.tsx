import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Binary,
  CheckCircle2,
  Gauge,
  LayoutGrid,
  Menu,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  Terminal,
  Usb,
  X,
  Zap,
} from 'lucide-react';
import {
  type BatteryStatus,
  buildReadBatteryPacket,
  buildSetRgbPacket,
  buildWriteProfilePacket,
  bytesToHex,
  diffReports,
  getBuiltinPresets,
  hexToBytes,
  type MouseProfile,
  ORIGINAL_SNAPSHOT_HEX,
  parseProfileReport,
  PREFERRED_SENSOR_TEST_HEX,
  profileToSimulatedReadReport,
  type SavedProfilePreset,
  type TransactionLogEntry,
} from './driver/protocol';
import { AjazzWebHidClient, type ConnectedDeviceInfo } from './driver/webhid';
import { calculateBenchmarkStats, generateDemoSweepIntervals, type SavedBenchmarkRun } from './driver/benchmark';
import {
  buildBackupFilename,
  createBackupRecord,
  hasMatchingBackup,
  parseBackupJson,
  type ProfileBackup,
  serializeBackupJson,
} from './driver/backup';
import { PRESET_TEXT_EN, type TranslationKey, useI18n } from './i18n';
import { OverviewView } from './components/OverviewView';
import { PerformanceView } from './components/PerformanceView';
import { LightingPowerView } from './components/LightingPowerView';
import { BenchmarkView } from './components/BenchmarkView';
import { ProtocolLabView } from './components/ProtocolLabView';
import { NativeDriverView } from './components/NativeDriverView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OnboardingModal } from './components/OnboardingModal';

type TabId = 'overview' | 'performance' | 'lighting' | 'benchmark' | 'protocol' | 'native';

const NAV_ITEMS: Array<{ id: TabId; labelKey: TranslationKey; icon: typeof LayoutGrid }> = [
  { id: 'overview', labelKey: 'navOverview', icon: LayoutGrid },
  { id: 'performance', labelKey: 'navPerformance', icon: Gauge },
  { id: 'lighting', labelKey: 'navLighting', icon: Zap },
  { id: 'benchmark', labelKey: 'navBenchmark', icon: Activity },
  { id: 'protocol', labelKey: 'navProtocol', icon: Binary },
  { id: 'native', labelKey: 'navNative', icon: Terminal },
];

const LS_RUNS_KEY = 'aj139-studio-benchmarks-v1';
const LS_THEME_KEY = 'aj139-studio-theme-v1';
const LS_BACKUPS_KEY = 'aj139-studio-backups-v1';
const LS_ONBOARDING_KEY = 'aj139-studio-onboarding-v1';

function loadInitialBackups(): ProfileBackup[] {
  try {
    const raw = localStorage.getItem(LS_BACKUPS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (b): b is ProfileBackup =>
            Boolean(b) &&
            typeof b === 'object' &&
            typeof b.id === 'string' &&
            typeof b.label === 'string' &&
            typeof b.createdAt === 'string' &&
            typeof b.rawReport65Hex === 'string' &&
            Boolean(b.summary) &&
            typeof b.summary.dpi === 'number'
        );
      }
    }
  } catch {
    // ignore storage parse failure
  }
  return [];
}

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function loadInitialRuns(): SavedBenchmarkRun[] {
  try {
    const raw = localStorage.getItem(LS_RUNS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const valid = parsed.filter(
          (r): r is SavedBenchmarkRun =>
            Boolean(r) &&
            typeof r === 'object' &&
            typeof r.id === 'string' &&
            typeof r.label === 'string' &&
            Boolean(r.stats) &&
            typeof r.stats.medianMs === 'number'
        );
        if (valid.length > 0) return valid;
      }
    }
  } catch {
    // ignore storage parse failure
  }
  return [
    {
      id: 'seed-0x21',
      label: 'Balanced (0x21 · demo)',
      sensorHex: '0x21',
      dpi: 1600,
      pollingHz: 1000,
      source: 'demo',
      note: 'FW 2.2.0 reference demo sweep: Ripple + Motion Sync',
      timestamp: '—',
      stats: calculateBenchmarkStats(generateDemoSweepIntervals(1000, '0x21')),
    },
    {
      id: 'seed-0x31',
      label: 'Factory (0x31 · demo)',
      sensorHex: '0x31',
      dpi: 1600,
      pollingHz: 1000,
      source: 'demo',
      note: 'FW 2.2.0 reference demo sweep: all three flags enabled',
      timestamp: '—',
      stats: calculateBenchmarkStats(generateDemoSweepIntervals(1000, '0x31')),
    },
  ];
}

export default function App() {
  const { locale, toggleLocale, t } = useI18n();
  const timeLocale = locale === 'ru' ? 'ru-RU' : 'en-US';
  const builtinPresets = useMemo(() => getBuiltinPresets(), []);
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [onboardingOpen, setOnboardingOpen] = useState<boolean>(() => {
    try {
      const autostart =
        typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('autostart') === '1';
      if (autostart) return false;
      return !localStorage.getItem(LS_ONBOARDING_KEY);
    } catch {
      return true;
    }
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem(LS_THEME_KEY);
      if (stored) return stored === 'dark';
    } catch {
      // ignore
    }
    return true;
  });

  const [baseReport, setBaseReport] = useState<Uint8Array>(() => hexToBytes(PREFERRED_SENSOR_TEST_HEX));
  const [profile, setProfile] = useState<MouseProfile>(() =>
    parseProfileReport(hexToBytes(PREFERRED_SENSOR_TEST_HEX))
  );
  const [activePresetId, setActivePresetId] = useState<string | null>('preferred-sensor');
  const [safePatchMode, setSafePatchMode] = useState(true);
  const [confirmWithoutBackup, setConfirmWithoutBackup] = useState(false);

  const [battery, setBattery] = useState<BatteryStatus>({
    percent: 62,
    charging: false,
    source: 'AA_30',
    timestamp: Date.now(),
  });

  const [deviceInfo, setDeviceInfo] = useState<ConnectedDeviceInfo | null>(null);
  const [logs, setLogs] = useState<TransactionLogEntry[]>([]);
  const [savedRuns, setSavedRuns] = useState<SavedBenchmarkRun[]>(loadInitialRuns);
  const [backups, setBackups] = useState<ProfileBackup[]>(loadInitialBackups);
  const [toast, setToast] = useState<{ kind: 'ok' | 'info' | 'err'; text: string } | null>(null);

  const clientRef = useRef<AjazzWebHidClient | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const handleCloseOnboarding = (dontShowAgain: boolean) => {
    setOnboardingOpen(false);
    if (dontShowAgain) {
      try {
        localStorage.setItem(LS_ONBOARDING_KEY, '1');
      } catch {
        // ignore
      }
    }
  };

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(LS_THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_RUNS_KEY, JSON.stringify(savedRuns));
    } catch {
      // ignore
    }
  }, [savedRuns]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_BACKUPS_KEY, JSON.stringify(backups));
    } catch {
      // ignore
    }
  }, [backups]);

  const showToast = (kind: 'ok' | 'info' | 'err', text: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ kind, text });
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const appendLog = (entry: TransactionLogEntry) => {
    setLogs((prev) => [entry, ...prev].slice(0, 60));
  };

  useEffect(() => {
    clientRef.current = new AjazzWebHidClient({
      onAsyncBattery: (status) => {
        setBattery(status);
        appendLog({
          id: `${Date.now()}-async`,
          timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
          operation: 'Async status (AA FA / D0)',
          txHex: '—',
          rxHex: `Battery ${status.percent}% · charging=${status.charging ? 1 : 0}`,
          ok: true,
          durationMs: 0,
          note: 'Background battery notification.',
        });
      },
      onLog: appendLog,
    });
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      clientRef.current?.disconnect().catch(() => {});
    };
  }, []);

  const simulatedRead = useMemo(
    () => profileToSimulatedReadReport(profile, baseReport),
    [profile, baseReport]
  );
  const pendingDiffs = useMemo(
    () => diffReports(baseReport, simulatedRead, true),
    [baseReport, simulatedRead]
  );

  const hasBaseBackup = useMemo(
    () => hasMatchingBackup(backups, baseReport),
    [backups, baseReport]
  );

  const activeNavMeta = NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0];

  const handleDownloadBackup = (backup: ProfileBackup, format: 'json' | 'hex') => {
    if (format === 'json') {
      downloadTextFile(
        buildBackupFilename(backup, 'json'),
        serializeBackupJson(backup),
        'application/json;charset=utf-8;'
      );
    } else {
      downloadTextFile(
        buildBackupFilename(backup, 'hex'),
        backup.rawReport65Hex,
        'text/plain;charset=utf-8;'
      );
    }
    showToast('info', t('toastBackupDownloaded', { fmt: format }));
  };

  const handleCreateBackup = (label?: string, autoDownload = false) => {
    try {
      const record = createBackupRecord(
        baseReport,
        label ?? (deviceInfo ? t('labelBeforeSetupWebhid') : t('labelBeforeSetup')),
        'manual'
      );
      setBackups((prev) => [record, ...prev].slice(0, 20));
      if (autoDownload) {
        downloadTextFile(
          buildBackupFilename(record, 'json'),
          serializeBackupJson(record),
          'application/json;charset=utf-8;'
        );
      }
      setConfirmWithoutBackup(false);
      showToast(
        'ok',
        autoDownload
          ? t('toastBackupSavedAndDownloaded', { label: record.label, crc: record.checksumHex })
          : t('toastBackupSaved', { label: record.label, crc: record.checksumHex })
      );
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : t('toastBackupCreateErr'));
    }
  };

  const handleRestoreBackup = (backup: ProfileBackup) => {
    try {
      const raw = hexToBytes(backup.rawReport65Hex);
      const parsed = parseProfileReport(raw);
      setBaseReport(raw);
      setProfile(parsed);
      setActivePresetId(null);
      setConfirmWithoutBackup(false);
      showToast('ok', t('toastBackupRestored', { label: backup.label, crc: backup.checksumHex }));
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : t('toastBackupRestoreErr'));
    }
  };

  const handleDeleteBackup = (id: string) => {
    setBackups((prev) => prev.filter((b) => b.id !== id));
    showToast('info', t('toastBackupDeleted'));
  };

  const handleImportBackupJson = (jsonText: string): { ok: boolean; error?: string } => {
    try {
      const imported = parseBackupJson(jsonText);
      setBackups((prev) => [imported, ...prev].slice(0, 20));
      const raw = hexToBytes(imported.rawReport65Hex);
      setBaseReport(raw);
      setProfile(imported.profile);
      setActivePresetId(null);
      setConfirmWithoutBackup(false);
      showToast('ok', t('toastBackupImported', { label: imported.label, crc: imported.checksumHex }));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : t('toastBackupImportErr') };
    }
  };

  const handleToggleConnection = async () => {
    const client = clientRef.current;
    if (!client) return;

    if (deviceInfo) {
      await client.disconnect();
      setDeviceInfo(null);
      showToast('info', t('toastDisconnected'));
      return;
    }

    try {
      const info = await client.connect();
      setDeviceInfo(info);
      const readRes = await client.readProfile();
      setBaseReport(readRes.raw);
      setProfile(readRes.profile);
      setActivePresetId(null);
      setConfirmWithoutBackup(false);
      try {
        const autoRecord = createBackupRecord(readRes.raw, t('labelAutoConnect'), 'auto-connect');
        setBackups((prev) =>
          hasMatchingBackup(prev, readRes.raw) ? prev : [autoRecord, ...prev].slice(0, 20)
        );
      } catch {
        // ignore backup error during handshake
      }
      try {
        const bat = await client.readBattery();
        setBattery(bat);
      } catch {
        // battery optional on first handshake
      }
      showToast('ok', t('toastConnected', { name: info.productName }));
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : t('toastConnectErr'));
    }
  };

  const handleReadFromMouse = async () => {
    const client = clientRef.current;
    if (deviceInfo && client?.isConnected()) {
      try {
        const readRes = await client.readProfile();
        setBaseReport(readRes.raw);
        setProfile(readRes.profile);
        setActivePresetId(null);
        setConfirmWithoutBackup(false);
        const crc = `0x${readRes.raw[4].toString(16).toUpperCase().padStart(2, '0')}`;
        showToast('ok', t('toastReadOk', { crc }));
      } catch (err) {
        showToast('err', err instanceof Error ? err.message : t('toastConnectErr'));
      }
      return;
    }
    showToast('info', t('toastReadOffline'));
  };

  const handleDiscardChanges = () => {
    setProfile(parseProfileReport(baseReport));
    setActivePresetId(null);
    setConfirmWithoutBackup(false);
    showToast('info', t('toastDiscarded'));
  };

  const executeApplyProfile = async () => {
    const client = clientRef.current;
    if (deviceInfo && client?.isConnected()) {
      try {
        const res = await client.applyProfileSafe(profile, baseReport, safePatchMode);
        setBaseReport(res.readbackRaw);
        if (res.verified) {
          showToast('ok', t('toastApplyOk'));
        } else {
          showToast('err', t('toastApplyMismatch', { count: res.mismatchesCount }));
        }
      } catch (err) {
        showToast('err', err instanceof Error ? err.message : t('toastApplyErr'));
      }
      return;
    }

    const tx = buildWriteProfilePacket(profile, baseReport, { safePatchMode, includeWakeupByte: false });
    appendLog({
      id: `${Date.now()}-dryrun`,
      timestamp: new Date().toLocaleTimeString(timeLocale, { hour12: false }),
      operation: locale === 'ru' ? 'Проверка пакета WriteProfile (офлайн)' : 'WriteProfile dry-run (offline)',
      txHex: bytesToHex(tx.slice(0, 14)) + ' …',
      rxHex: `byte[55]=0x${tx[55].toString(16).toUpperCase().padStart(2, '0')} · diffs=${pendingDiffs.length}`,
      ok: true,
      durationMs: 0,
      note:
        locale === 'ru'
          ? 'Пакет сформирован. Подключите WebHID или скачайте aj139-driver.ps1.'
          : 'Packet ready. Connect WebHID or download aj139-driver.ps1.',
    });
    setBaseReport(profileToSimulatedReadReport(profile, baseReport));
    showToast('info', t('toastApplyOffline'));
  };

  const handleApplyClick = () => {
    if (!hasBaseBackup && !confirmWithoutBackup && pendingDiffs.length > 0) {
      setConfirmWithoutBackup(true);
      return;
    }
    setConfirmWithoutBackup(false);
    void executeApplyProfile();
  };

  const handleRefreshBattery = async () => {
    const client = clientRef.current;
    if (deviceInfo && client?.isConnected()) {
      try {
        const bat = await client.readBattery();
        setBattery(bat);
        showToast(
          'ok',
          t('toastBatteryOk', {
            pct: bat.percent,
            state: bat.charging ? t('stateCharging') : t('stateDischarging'),
          })
        );
      } catch (err) {
        showToast('err', err instanceof Error ? err.message : t('toastBatteryErr'));
      }
      return;
    }

    const tx = buildReadBatteryPacket();
    appendLog({
      id: `${Date.now()}-bat-demo`,
      timestamp: new Date().toLocaleTimeString(timeLocale, { hour12: false }),
      operation: locale === 'ru' ? 'Демо-запрос ReadBattery (0x30)' : 'Demo ReadBattery query (0x30)',
      txHex: bytesToHex(tx.slice(0, 11)),
      rxHex: '00 AA 30 A5 0B 0A 01 01 00 3E 00',
      ok: true,
      durationMs: 1,
      note: locale === 'ru' ? 'Эталонный ответ: 0x3E = 62%.' : 'Reference reply: 0x3E = 62%.',
    });
    setBattery({ percent: 62, charging: false, source: 'AA_30', timestamp: Date.now() });
    showToast('info', t('toastBatteryDemo'));
  };

  const handleSendDirectRgb = async (mode: number) => {
    const modeHex = `0x${mode.toString(16).toUpperCase().padStart(2, '0')}`;
    const client = clientRef.current;
    if (deviceInfo && client?.isConnected()) {
      try {
        await client.setRgbMode(mode);
        showToast('ok', t('toastRgbOk', { mode: modeHex }));
      } catch (err) {
        showToast('err', err instanceof Error ? err.message : t('toastRgbErr'));
      }
      return;
    }

    const tx = buildSetRgbPacket(mode);
    appendLog({
      id: `${Date.now()}-rgb-demo`,
      timestamp: new Date().toLocaleTimeString(timeLocale, { hour12: false }),
      operation: `SetRgbMode (0x21 → ${modeHex})`,
      txHex: bytesToHex(tx.slice(0, 12)),
      rxHex: '00 AA 21 00 00 03 00 00 00 00',
      ok: true,
      durationMs: 1,
      note:
        locale === 'ru'
          ? 'Команда 0x21 с режимом 0 гасит боковые полосы только до выключения мыши.'
          : 'Command 0x21 mode 0 turns strips off only until power cycle.',
    });
    showToast('info', t('toastRgbDemo', { mode: modeHex }));
  };

  const handleSelectPreset = (preset: SavedProfilePreset) => {
    setProfile({
      ...preset.profile,
      sensorFlags: { ...preset.profile.sensorFlags },
      dpiStages: [...preset.profile.dpiStages] as [number, number, number, number, number, number],
    });
    setActivePresetId(preset.id);
    const displayName = locale === 'en' ? (PRESET_TEXT_EN[preset.id]?.name ?? preset.name) : preset.name;
    showToast('info', t('toastPresetLoaded', { name: displayName }));
  };

  const handleLoadHexDump = (report65: Uint8Array, label: string) => {
    setBaseReport(report65);
    setProfile(parseProfileReport(report65));
    setActivePresetId(null);
    setConfirmWithoutBackup(false);
    showToast('ok', t('toastDumpLoaded', { label }));
  };

  const handleResetToOriginal = () => {
    const orig = hexToBytes(ORIGINAL_SNAPSHOT_HEX);
    setProfile(parseProfileReport(orig));
    setActivePresetId('original-backup');
    showToast('info', t('toastResetOriginal'));
  };

  return (
    <div className="min-h-screen flex bg-[var(--surface-canvas)] text-[var(--text-primary)]">
      {/* Desktop Left Sidebar matching mockup */}
      <aside className="hidden lg:flex lg:sticky lg:top-0 lg:h-screen overflow-y-auto w-[196px] shrink-0 bg-[var(--surface-sidebar)] border-r border-[var(--border-hairline)] flex-col py-4">
        <div className="px-4 pb-5">
          <div className="text-[17px] font-semibold tracking-tight text-[var(--text-primary)]">
            {t('sidebarBrand')}
          </div>
          <div className="text-xs text-[var(--text-muted)] mt-0.5">
            {t('sidebarSubtitle')}
          </div>
        </div>

        <nav className="flex-1 flex flex-col" aria-label={t('openNav')}>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setActiveTab(item.id)}
                className={`w-full text-left px-4 py-3 flex items-center gap-2.5 text-[13.5px] border-l-[3px] cursor-pointer ${
                  active
                    ? 'bg-[var(--surface-panel)] text-[var(--text-primary)] font-semibold border-[var(--accent)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[var(--accent)]' : ''}`} />
                <span className="truncate">{t(item.labelKey)}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-3 pt-4 border-t border-[var(--border-hairline)] space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={toggleLocale}
              aria-label={t('switchLangAria')}
              className="hw-btn-surface px-2.5 min-h-[34px] rounded text-xs font-mono font-semibold cursor-pointer"
            >
              {locale.toUpperCase()}
            </button>
            <button
              type="button"
              aria-label={darkMode ? t('switchToLight') : t('switchToDark')}
              onClick={() => setDarkMode((v) => !v)}
              className="hw-btn-surface inline-flex items-center gap-1.5 px-2.5 min-h-[34px] rounded text-xs font-medium cursor-pointer"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{t('themeBtn')}</span>
            </button>
            <PWAInstallButton />
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
            <button
              type="button"
              onClick={() => setOnboardingOpen(true)}
              className="hover:text-[var(--accent)] underline underline-offset-2 cursor-pointer"
            >
              {t('footerGuideLink')}
            </button>
            <span className="font-mono">v1.0</span>
          </div>
        </div>
      </aside>

      {/* Mobile navigation drawer (< lg) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/55"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-68 max-w-[84vw] h-full bg-[var(--surface-sidebar)] border-r border-[var(--border-hairline)] flex flex-col">
            <div className="h-12 px-4 flex items-center justify-between border-b border-[var(--border-hairline)]">
              <span className="font-semibold text-sm">{t('sidebarBrand')}</span>
              <button
                type="button"
                aria-label={t('closeMenu')}
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center justify-center w-9 h-9 rounded hover:bg-[var(--surface-subtle)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="py-2 flex-1" aria-label={t('openNav')}>
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-4 min-h-[44px] text-sm border-l-[3px] cursor-pointer ${
                      active
                        ? 'bg-[var(--surface-panel)] text-[var(--text-primary)] font-semibold border-[var(--accent)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border-transparent'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[var(--accent)]' : ''}`} />
                    <span>{t(item.labelKey)}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3.5 border-t border-[var(--border-hairline)] space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleLocale}
                  aria-label={t('switchLangAria')}
                  className="hw-btn-surface px-2.5 min-h-[34px] rounded text-xs font-mono font-semibold cursor-pointer"
                >
                  {locale.toUpperCase()}
                </button>
                <button
                  type="button"
                  aria-label={darkMode ? t('switchToLight') : t('switchToDark')}
                  onClick={() => setDarkMode((v) => !v)}
                  className="hw-btn-surface inline-flex items-center gap-1.5 px-2.5 min-h-[34px] rounded text-xs font-medium cursor-pointer"
                >
                  {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  <span>{t('themeBtn')}</span>
                </button>
                <PWAInstallButton />
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setOnboardingOpen(true);
                }}
                className="block text-[var(--accent)] hover:underline cursor-pointer"
              >
                {t('footerGuideLink')}
              </button>
              <div className="font-mono text-[var(--text-muted)]">{t('localNoApiBadge')}</div>
            </div>
          </aside>
        </div>
      )}

      {/* Right Workspace Column: Top Header + Main + Pending Footer Bar */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="px-3 sm:px-4 py-2.5 border-b border-[var(--border-hairline)] flex items-center gap-2 sm:gap-3 bg-[var(--surface-canvas)]">
          <button
            type="button"
            aria-label={t('openNav')}
            onClick={() => setMobileMenuOpen(true)}
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 -ml-1 rounded text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>

          <h1 className="mr-auto text-base sm:text-lg font-semibold tracking-tight text-[var(--text-primary)] truncate">
            {t(activeNavMeta.labelKey)}
          </h1>

          <button
            type="button"
            aria-label={t('readFromMouse')}
            title={t('readFromMouse')}
            onClick={handleReadFromMouse}
            className="hw-btn-surface inline-flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[36px] rounded text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">{t('readFromMouse')}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleConnection}
            className={`inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              deviceInfo
                ? 'bg-[var(--ok-bg)] text-[var(--ok-text)] border border-[var(--ok-border)]'
                : 'hw-btn-primary'
            }`}
          >
            <Usb className="w-3.5 h-3.5 shrink-0" />
            <span>{deviceInfo ? t('disconnect') : t('connectSimple')}</span>
          </button>
        </header>

        {/* Inline Toast Banner */}
        {toast && (
          <div className="px-3 sm:px-4 pt-3">
            <div
              role="status"
              aria-live="polite"
              className={`flex items-center justify-between gap-3 px-3.5 py-2 rounded border text-xs font-medium ${
                toast.kind === 'ok'
                  ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
                  : toast.kind === 'err'
                  ? 'bg-[var(--err-bg)] border-[var(--err-border)] text-[var(--err-text)]'
                  : 'bg-[var(--accent-tint)] border-[var(--accent-border)] text-[var(--text-primary)]'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {toast.kind === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                {toast.text}
              </span>
              <button
                type="button"
                aria-label={t('dismissToast')}
                onClick={() => setToast(null)}
                className="p-1 opacity-75 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Main View */}
        <main className="flex-1 px-3 sm:px-4 py-3 flex flex-col min-h-0">
          {activeTab === 'overview' && (
            <OverviewView
              profile={profile}
              battery={battery}
              presets={builtinPresets}
              activePresetId={activePresetId}
              backups={backups}
              hasBaseBackup={hasBaseBackup}
              onChange={(next) => {
                setProfile(next);
                setActivePresetId(null);
              }}
              onSelectPreset={handleSelectPreset}
              onNavigate={setActiveTab}
              onResetToOriginal={handleResetToOriginal}
              onRefreshBattery={handleRefreshBattery}
              onCreateBackup={handleCreateBackup}
              onRestoreBackup={handleRestoreBackup}
            />
          )}

          {activeTab === 'performance' && (
            <PerformanceView
              profile={profile}
              onChange={(next) => {
                setProfile(next);
                setActivePresetId(null);
              }}
              baseDpiForCalc={1600}
            />
          )}

          {activeTab === 'lighting' && (
            <LightingPowerView
              profile={profile}
              battery={battery}
              connected={Boolean(deviceInfo)}
              onChange={(next) => {
                setProfile(next);
                setActivePresetId(null);
              }}
              onSendDirectRgb={handleSendDirectRgb}
              onRefreshBattery={handleRefreshBattery}
            />
          )}

          {activeTab === 'benchmark' && (
            <BenchmarkView
              profile={profile}
              savedRuns={savedRuns}
              onSaveRun={(run) => {
                setSavedRuns((prev) => [run, ...prev]);
                showToast('ok', t('toastRunSaved', { label: run.label }));
              }}
              onDeleteRun={(id) => setSavedRuns((prev) => prev.filter((r) => r.id !== id))}
            />
          )}

          {activeTab === 'protocol' && (
            <ProtocolLabView
              profile={profile}
              baseReport={baseReport}
              safePatchMode={safePatchMode}
              backups={backups}
              onToggleSafePatch={setSafePatchMode}
              onLoadHexDump={handleLoadHexDump}
              onCreateBackup={handleCreateBackup}
              onRestoreBackup={handleRestoreBackup}
              onDownloadBackup={handleDownloadBackup}
              onDeleteBackup={handleDeleteBackup}
              onImportBackupJson={handleImportBackupJson}
              logs={logs}
            />
          )}

          {activeTab === 'native' && (
            <NativeDriverView
              profile={profile}
              baseReport={baseReport}
              safePatchMode={safePatchMode}
              baseDpiForCalc={1600}
            />
          )}
        </main>

        {/* Soft non-blocking backup prompt before writing without a backup */}
        {confirmWithoutBackup && !hasBaseBackup && (
          <div className="px-3 sm:px-4 pb-2">
            <div
              role="alert"
              className="rounded border border-[var(--warn-border)] bg-[var(--warn-bg)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--warn-text)]"
            >
              <span className="inline-flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                {t('backupPromptText')}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCreateBackup(undefined, true)}
                  className="hw-btn-primary px-3 min-h-[32px] rounded text-xs font-semibold cursor-pointer"
                >
                  {t('saveAndDownloadJson')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmWithoutBackup(false);
                    void executeApplyProfile();
                  }}
                  className="hw-btn-surface px-3 min-h-[32px] rounded text-xs font-medium cursor-pointer"
                >
                  {t('continueWithoutBackup')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Bottom Action Bar matching mockup footer */}
        <footer
          className={`px-3 sm:px-4 py-2 bg-[var(--surface-panel)] border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 ${
            pendingDiffs.length > 0 ? 'sticky bottom-0 z-30' : ''
          }`}
        >
          <div className="text-xs flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            {pendingDiffs.length > 0 ? (
              <span className="font-medium text-[var(--accent)] font-mono tabular-nums">
                {t('pendingChanges', { count: pendingDiffs.length })}
              </span>
            ) : (
              <span className="text-[var(--text-muted)]">
                {t('matchesBase')} ·{' '}
                <span className="font-mono">
                  {deviceInfo
                    ? `${t('footerConnected')} 0x${deviceInfo.vendorId.toString(16).toUpperCase()}:0x${deviceInfo.productId.toString(16).toUpperCase()}`
                    : 'VID 0xA8A5 / 0xA8A4 · PID 0x2255'}
                </span>
              </span>
            )}
            <button
              type="button"
              onClick={() => setOnboardingOpen(true)}
              className="hidden sm:inline text-[var(--text-muted)] hover:text-[var(--accent)] underline underline-offset-2 cursor-pointer"
            >
              {t('footerDisclaimerLink')}
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {pendingDiffs.length > 0 && (
              <button
                type="button"
                onClick={handleDiscardChanges}
                className="hw-btn-surface px-3 min-h-[36px] rounded text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                {t('discardChanges')}
              </button>
            )}
            <button
              type="button"
              onClick={handleApplyClick}
              className="hw-btn-primary inline-flex items-center gap-1.5 px-3.5 min-h-[36px] rounded text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              {deviceInfo ? t('applyAndVerify') : t('checkWritePacket')}
            </button>
          </div>
        </footer>
      </div>

      <OnboardingModal
        open={onboardingOpen}
        onClose={handleCloseOnboarding}
        onOpenNativeDriver={() => setActiveTab('native')}
      />
      <OfflineIndicator />
    </div>
  );
}
