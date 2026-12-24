import {
  AJAZZ_IDS,
  bytesToHex,
  calculateResponseChecksum,
  encodeSensorFlags,
  hexToBytes,
  type MouseProfile,
  PACKET_OFFSETS,
  parseProfileReport,
  pollingCodeToHz,
} from './protocol';

export interface ProfileBackup {
  id: string;
  label: string;
  createdAt: string;
  source: 'manual' | 'auto-connect' | 'import';
  rawReport65Hex: string;
  checksumHex: string;
  summary: {
    dpi: number;
    pollingHz: number;
    sensorHex: string;
    lodHex: string;
    debounceMs: number;
    sleepMinutes: number;
  };
  profile: MouseProfile;
}

const VOLATILE_BYTES = new Set<number>([
  PACKET_OFFSETS.CHECKSUM,
  PACKET_OFFSETS.VOLATILE_BATTERY_BYTE,
]);

export function normalizeHexKey(report65: Uint8Array): string {
  const parts: string[] = [];
  for (let i = 0; i < report65.length; i++) {
    const val = VOLATILE_BYTES.has(i) ? 0 : report65[i];
    parts.push((val & 0xff).toString(16).toUpperCase().padStart(2, '0'));
  }
  return parts.join('');
}

export function createBackupRecord(
  rawReport: Uint8Array,
  label: string,
  source: ProfileBackup['source'] = 'manual',
  now: Date = new Date()
): ProfileBackup {
  const profile = parseProfileReport(rawReport);
  const checksum = calculateResponseChecksum(rawReport);
  const activeDpi = profile.dpiStages[profile.activeDpiStage - 1] ?? 1600;
  const sensorHex = `0x${encodeSensorFlags(profile.sensorFlags).toString(16).toUpperCase().padStart(2, '0')}`;
  const lodHex = `0x${profile.lod.toString(16).toUpperCase().padStart(2, '0')}`;
  const cleanLabel = label.trim() || `Снимок ${now.toLocaleTimeString('ru-RU', { hour12: false })}`;

  return {
    id: `bak-${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
    label: cleanLabel,
    createdAt: now.toISOString(),
    source,
    rawReport65Hex: bytesToHex(rawReport),
    checksumHex: `0x${checksum.toString(16).toUpperCase().padStart(2, '0')}`,
    summary: {
      dpi: activeDpi,
      pollingHz: pollingCodeToHz(profile.pollingRateCode),
      sensorHex,
      lodHex,
      debounceMs: profile.debounceMs,
      sleepMinutes: profile.sleepMinutes,
    },
    profile,
  };
}

export function hasMatchingBackup(backups: readonly ProfileBackup[], rawReport: Uint8Array): boolean {
  if (backups.length === 0 || rawReport.length !== AJAZZ_IDS.REPORT_SIZE) return false;
  const targetKey = normalizeHexKey(rawReport);
  return backups.some((b) => {
    try {
      const bytes = hexToBytes(b.rawReport65Hex);
      return bytes.length === AJAZZ_IDS.REPORT_SIZE && normalizeHexKey(bytes) === targetKey;
    } catch {
      return false;
    }
  });
}

export function serializeBackupJson(backup: ProfileBackup): string {
  return JSON.stringify(
    {
      format: 'aj139-v2-mc-backup',
      version: 1,
      device: 'AJAZZ AJ139 V2 MC',
      firmwareNote: '2.2.0',
      label: backup.label,
      exportedAt: backup.createdAt,
      checksumHex: backup.checksumHex,
      profile: backup.profile,
      rawReport65Hex: backup.rawReport65Hex,
    },
    null,
    2
  );
}

export function buildBackupFilename(backup: ProfileBackup, ext: 'json' | 'hex'): string {
  const safeDate = backup.createdAt.slice(0, 19).replace(/[:T]/g, '-');
  return `aj139-backup-${safeDate}.${ext}`;
}

export function parseBackupJson(jsonText: string, fallbackLabel = 'Импортированный бэкап'): ProfileBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Файл не является корректным JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Некорректная структура резервной копии.');
  }

  const record = parsed as Record<string, unknown>;
  const rawHex = typeof record.rawReport65Hex === 'string' ? record.rawReport65Hex : '';
  if (!rawHex) {
    throw new Error('В JSON отсутствует поле rawReport65Hex.');
  }

  const bytes = hexToBytes(rawHex);
  if (bytes.length !== AJAZZ_IDS.REPORT_SIZE) {
    throw new Error(`В резервной копии должно быть 65 байт (получено ${bytes.length}).`);
  }

  const label = typeof record.label === 'string' && record.label.trim() ? record.label.trim() : fallbackLabel;
  const dateRaw = typeof record.exportedAt === 'string' ? new Date(record.exportedAt) : new Date();
  const validDate = Number.isNaN(dateRaw.getTime()) ? new Date() : dateRaw;

  return createBackupRecord(bytes, label, 'import', validDate);
}
