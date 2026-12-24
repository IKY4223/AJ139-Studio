export const AJAZZ_IDS = {
  VID_WIRELESS: 0xa8a5,
  VID_WIRED: 0xa8a4,
  PID: 0x2255,
  USAGE_PAGE: 0xff01,
  USAGE: 0x0010,
  REPORT_SIZE: 65,
  WEBHID_PAYLOAD_SIZE: 64,
  TIMEOUT_MS: 2500,
} as const;

export const PACKET_OFFSETS = {
  REPORT_ID: 0,
  MAGIC: 1, // 0x55 TX, 0xAA RX
  OPCODE: 2,
  SUB_ID: 3, // 0xA5 read / 0xAE write
  CHECKSUM: 4, // RX: sum(bytes[5..64]) & 0xFF
  RGB_MODE: 10,
  POLLING_RATE: 11,
  DPI_COUNT: 12,
  ACTIVE_DPI_STAGE: 13, // 1-based (1..6)
  DPI_ARRAY_START: 14, // 6 x uint16 LE (14..25)
  DPI_ARRAY_END: 25,
  SCROLL_FLAG: 49,
  LOD: 50,
  SENSOR_FLAGS: 51,
  DEBOUNCE: 52, // key_respond
  SLEEP_MINUTES: 53,
  HIGHSPEED_MODE: 54,
  VOLATILE_BATTERY_BYTE: 55, // changes with battery % in ReadProfile!
  WAKEUP_FLAG: 56,
} as const;

export const SENSOR_BITS = {
  RIPPLE_CONTROL: 0x01,
  ANGLE_SNAPPING: 0x10,
  MOTION_SYNC: 0x20,
} as const;

export const POLLING_RATES = [
  { code: 0x01, hz: 125, intervalMs: 8.0, label: '125 Гц' },
  { code: 0x02, hz: 250, intervalMs: 4.0, label: '250 Гц' },
  { code: 0x03, hz: 500, intervalMs: 2.0, label: '500 Гц' },
  { code: 0x04, hz: 1000, intervalMs: 1.0, label: '1000 Гц' },
] as const;

export const SLEEP_OPTIONS = [1, 3, 5, 10, 20, 30, 60] as const;

export const LOD_OPTIONS = [
  { value: 0x01, label: '1 мм', hex: '01', note: 'Низкая дистанция отрыва для быстрых перестановок.' },
  { value: 0x02, label: '2 мм', hex: '02', note: 'Подтверждённая запись 02 на прошивке 2.2.0.' },
  { value: 0xff, label: 'Заводское (FF)', hex: 'FF', note: 'Исходное значение из снимка ORIGINAL. Восстанавливается обратно, смысл в прошивке не документирован.' },
] as const;

export const RGB_MODES = [
  { code: 0x00, name: 'Выключено (временно через 0x21)', effect: 'off' as const, note: 'Команда 0x21 со значением 0 гасит полосы до перезагрузки мыши.' },
  { code: 0x01, name: 'Статический цвет', effect: 'static' as const, note: 'Постоянное свечение боковых полос.' },
  { code: 0x02, name: 'Дыхание', effect: 'breath' as const, note: 'Плавное затухание и разгорание подсветки.' },
  { code: 0x03, name: 'Радужный поток (Apply 1.2.9)', effect: 'flow' as const, note: 'Наблюдался переход 06 → 03 при Apply в официальном приложении 1.2.9.' },
  { code: 0x04, name: 'Неоновая волна', effect: 'neon' as const, note: 'Динамический перелив по боковым зонам.' },
  { code: 0x05, name: 'Строб / Отклик', effect: 'strobe' as const, note: 'Импульсная индикация режима.' },
  { code: 0x06, name: 'Выкл. кнопкой мыши (сохран.)', effect: 'off' as const, note: 'Считано после отключения кнопкой Lamp effect/Pair снизу. Пережило выключение питания.' },
] as const;

export const SENSOR_EMPIRICAL_NOTES = [
  { mask: 0x21, label: 'Ripple + Motion Sync', verdict: 'Сбалансированный', note: 'Чуть мягче одиночного Motion Sync по резкости, но стабильнее всех трёх обработок вместе.' },
  { mask: 0x20, label: 'Только Motion Sync', verdict: 'Положительный эффект', note: 'Резче и плавнее, чуть меньше сглаживания на мелких доводках.' },
  { mask: 0x01, label: 'Только Ripple Control', verdict: 'Умеренный', note: 'Снижает дрожание на высоком DPI; паузы встречаются реже, чем при 0x31.' },
  { mask: 0x00, label: 'Все выключены', verdict: 'Быстрый отклик', note: 'Прямой отклик сенсора без встроенной фильтрации.' },
  { mask: 0x10, label: 'Только Angle Snapping', verdict: 'Не рекомендуется', note: 'Линейная коррекция мешает свободному наведению без выигрыша в плавности.' },
  { mask: 0x31, label: 'Все три обработки', verdict: 'Заводской (ORIGINAL)', note: 'Базовый снимок; наиболее тяжёлое ощущение и редкие микропаузы.' },
] as const;

// Exact 65-byte Windows ReadProfile snapshots from hardware handoff
export const ORIGINAL_SNAPSHOT_HEX =
  '00 AA 0E A5 8A 2F 01 01 00 00 06 04 06 04 90 01 20 03 B0 04 40 06 60 09 BC 02 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 FF 31 00 0A FF 37 00 00 00 00 00 00 00 00 00';

export const PREFERRED_SENSOR_TEST_HEX =
  '00 AA 0E A5 84 2F 01 01 00 00 06 04 06 04 90 01 20 03 B0 04 40 06 60 09 BC 02 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 02 21 00 0A FF 3E 00 00 00 00 00 00 00 00 00';

export const CMD_HEADERS = {
  READ_PROFILE: [0x00, 0x55, 0x0e, 0xa5, 0x0b, 0x2f, 0x01, 0x01, 0x00],
  WRITE_PROFILE: [0x00, 0x55, 0x0f, 0xae, 0x0a, 0x2f, 0x01, 0x01, 0x00],
  READ_BATTERY: [0x00, 0x55, 0x30, 0xa5, 0x0b, 0x2e, 0x01, 0x01, 0x00, 0x00, 0x00],
  SET_RGB_PREFIX: [0x00, 0x55, 0x21, 0x00, 0x00, 0x03],
} as const;

export interface SensorFlags {
  rippleControl: boolean; // 0x01
  angleSnapping: boolean; // 0x10
  motionSync: boolean; // 0x20
}

export interface MouseProfile {
  rgbMode: number; // byte 10 (0x00..0x06)
  pollingRateCode: number; // byte 11 (1..4)
  dpiCount: number; // byte 12 (1..6)
  activeDpiStage: number; // byte 13 (1..6, 1-based)
  dpiStages: [number, number, number, number, number, number]; // bytes 14..25 LE
  scrollFlag: number; // byte 49
  lod: number; // byte 50 (0x01, 0x02, 0xFF)
  sensorFlags: SensorFlags; // byte 51
  debounceMs: number; // byte 52
  sleepMinutes: number; // byte 53
  highspeedMode: number; // byte 54 (0xFF observed)
  volatileBatteryByte: number; // byte 55 (readback only!)
  wakeupFlag: number; // byte 56 (unreliable on FW 2.2.0)
}

export interface SavedProfilePreset {
  id: string;
  name: string;
  description: string;
  profile: MouseProfile;
  source: 'builtin' | 'user';
  updatedAt: string;
}

export interface ByteDiffEntry {
  offset: number;
  webhidOffset: number;
  field: string;
  before: number;
  after: number;
  isVolatile: boolean;
  isCaution: boolean;
}

export interface BatteryStatus {
  percent: number;
  charging: boolean;
  source: 'AA_30' | 'AA_FA_D0' | 'BYTE_55_READBACK';
  timestamp: number;
}

export interface TransactionLogEntry {
  id: string;
  timestamp: string;
  operation: string;
  txHex: string;
  rxHex: string;
  ok: boolean;
  durationMs: number;
  note: string;
}

export function hexToBytes(hex: string): Uint8Array {
  const cleaned = hex.replace(/[^0-9a-fA-F]/g, '');
  if (cleaned.length % 2 !== 0) {
    throw new Error('Некорректная длина hex-строки (нечётное число символов).');
  }
  const out = new Uint8Array(cleaned.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function bytesToHex(bytes: Uint8Array | number[], separator = ' '): string {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i++) {
    parts.push((bytes[i] & 0xff).toString(16).toUpperCase().padStart(2, '0'));
  }
  return parts.join(separator);
}

export function padToReportSize(bytes: readonly number[] | Uint8Array, size = AJAZZ_IDS.REPORT_SIZE): Uint8Array {
  const out = new Uint8Array(size);
  out.set(bytes.slice(0, size), 0);
  return out;
}

export function calculateResponseChecksum(report65: Uint8Array): number {
  let sum = 0;
  for (let i = 5; i < report65.length; i++) {
    sum = (sum + report65[i]) & 0xff;
  }
  return sum;
}

export function encodeSensorFlags(flags: SensorFlags): number {
  let value = 0;
  if (flags.rippleControl) value |= SENSOR_BITS.RIPPLE_CONTROL;
  if (flags.angleSnapping) value |= SENSOR_BITS.ANGLE_SNAPPING;
  if (flags.motionSync) value |= SENSOR_BITS.MOTION_SYNC;
  return value & 0xff;
}

export function decodeSensorFlags(byte: number): SensorFlags {
  return {
    rippleControl: (byte & SENSOR_BITS.RIPPLE_CONTROL) !== 0,
    angleSnapping: (byte & SENSOR_BITS.ANGLE_SNAPPING) !== 0,
    motionSync: (byte & SENSOR_BITS.MOTION_SYNC) !== 0,
  };
}

export function pollingCodeToHz(code: number): number {
  return POLLING_RATES.find((r) => r.code === code)?.hz ?? 1000;
}

export function pollingHzToCode(hz: number): number {
  return POLLING_RATES.find((r) => r.hz === hz)?.code ?? 0x04;
}

export function clampDpi(value: number): number {
  const rounded = Math.round(value / 50) * 50;
  return Math.max(50, Math.min(26000, rounded));
}

export function parseProfileReport(report65: Uint8Array): MouseProfile {
  if (report65.length !== AJAZZ_IDS.REPORT_SIZE) {
    throw new Error(`Ожидался отчёт 65 байт, получено ${report65.length}.`);
  }
  if (report65[0] !== 0x00 || report65[1] !== 0xaa || report65[2] !== 0x0e) {
    throw new Error(
      `Неожиданный заголовок ReadProfile: ${bytesToHex(report65.slice(0, 4))}. Ожидалось 00 AA 0E.`
    );
  }

  const dpiStages: [number, number, number, number, number, number] = [
    400, 800, 1200, 1600, 2400, 700,
  ];
  for (let i = 0; i < 6; i++) {
    const base = PACKET_OFFSETS.DPI_ARRAY_START + i * 2;
    dpiStages[i] = report65[base] | (report65[base + 1] << 8);
  }

  const dpiCount = Math.max(1, Math.min(6, report65[PACKET_OFFSETS.DPI_COUNT] || 6));
  const activeDpiStage = Math.max(1, Math.min(6, report65[PACKET_OFFSETS.ACTIVE_DPI_STAGE] || 1));

  return {
    rgbMode: report65[PACKET_OFFSETS.RGB_MODE],
    pollingRateCode: report65[PACKET_OFFSETS.POLLING_RATE] || 0x04,
    dpiCount,
    activeDpiStage,
    dpiStages,
    scrollFlag: report65[PACKET_OFFSETS.SCROLL_FLAG],
    lod: report65[PACKET_OFFSETS.LOD],
    sensorFlags: decodeSensorFlags(report65[PACKET_OFFSETS.SENSOR_FLAGS]),
    debounceMs: report65[PACKET_OFFSETS.DEBOUNCE],
    sleepMinutes: report65[PACKET_OFFSETS.SLEEP_MINUTES] || 1,
    highspeedMode: report65[PACKET_OFFSETS.HIGHSPEED_MODE],
    volatileBatteryByte: report65[PACKET_OFFSETS.VOLATILE_BATTERY_BYTE],
    wakeupFlag: report65[PACKET_OFFSETS.WAKEUP_FLAG],
  };
}

/**
 * Produces a 65-byte representation mimicking a ReadProfile response
 * so UI diffing and Hex inspection work identically for drafts and snapshots.
 */
export function profileToSimulatedReadReport(profile: MouseProfile, baseReport?: Uint8Array): Uint8Array {
  const out = baseReport ? new Uint8Array(baseReport) : hexToBytes(ORIGINAL_SNAPSHOT_HEX);
  out[0] = 0x00;
  out[1] = 0xaa;
  out[2] = 0x0e;
  out[3] = 0xa5;
  out[5] = 0x2f;
  out[6] = 0x01;
  out[7] = 0x01;
  out[8] = 0x00;
  out[9] = 0x00;
  out[PACKET_OFFSETS.RGB_MODE] = profile.rgbMode & 0xff;
  out[PACKET_OFFSETS.POLLING_RATE] = profile.pollingRateCode & 0xff;
  out[PACKET_OFFSETS.DPI_COUNT] = Math.max(1, Math.min(6, profile.dpiCount));
  out[PACKET_OFFSETS.ACTIVE_DPI_STAGE] = Math.max(1, Math.min(6, profile.activeDpiStage));

  for (let i = 0; i < 6; i++) {
    const val = Math.max(50, Math.min(65535, Math.round(profile.dpiStages[i])));
    const base = PACKET_OFFSETS.DPI_ARRAY_START + i * 2;
    out[base] = val & 0xff;
    out[base + 1] = (val >> 8) & 0xff;
  }

  out[PACKET_OFFSETS.SCROLL_FLAG] = profile.scrollFlag & 0xff;
  out[PACKET_OFFSETS.LOD] = profile.lod & 0xff;
  out[PACKET_OFFSETS.SENSOR_FLAGS] = encodeSensorFlags(profile.sensorFlags);
  out[PACKET_OFFSETS.DEBOUNCE] = Math.max(0, Math.min(255, Math.round(profile.debounceMs)));
  out[PACKET_OFFSETS.SLEEP_MINUTES] = Math.max(1, Math.min(255, Math.round(profile.sleepMinutes)));
  out[PACKET_OFFSETS.HIGHSPEED_MODE] = profile.highspeedMode & 0xff;
  out[PACKET_OFFSETS.VOLATILE_BATTERY_BYTE] = profile.volatileBatteryByte & 0xff;
  out[PACKET_OFFSETS.WAKEUP_FLAG] = profile.wakeupFlag & 0xff;

  out[PACKET_OFFSETS.CHECKSUM] = calculateResponseChecksum(out);
  return out;
}

export interface BuildWriteOptions {
  /**
   * When true (default), byte 55 (volatile battery readback) is zeroed out instead
   * of blindly echoing the ReadProfile response tail back to firmware.
   */
  safePatchMode: boolean;
  /** Allow copying byte 56 (wakeup_flag). Off by default due to FW 2.2.0 unreliability. */
  includeWakeupByte?: boolean;
}

export function buildReadProfilePacket(): Uint8Array {
  return padToReportSize(CMD_HEADERS.READ_PROFILE);
}

export function buildReadBatteryPacket(): Uint8Array {
  return padToReportSize(CMD_HEADERS.READ_BATTERY);
}

export function buildSetRgbPacket(mode: number): Uint8Array {
  return padToReportSize([...CMD_HEADERS.SET_RGB_PREFIX, mode & 0xff, 0x00, 0x00, 0x00, 0x00, 0x00]);
}

export function buildWriteProfilePacket(
  profile: MouseProfile,
  baseReadReport?: Uint8Array,
  options: BuildWriteOptions = { safePatchMode: true, includeWakeupByte: false }
): Uint8Array {
  const out = new Uint8Array(AJAZZ_IDS.REPORT_SIZE);
  out.set(CMD_HEADERS.WRITE_PROFILE, 0);

  if (baseReadReport && baseReadReport.length === AJAZZ_IDS.REPORT_SIZE) {
    // Copy only the safe settings slice 9..54 (excluding byte 55 volatile battery!)
    const endOffset = options.safePatchMode ? 55 : 56;
    for (let i = 9; i < endOffset; i++) {
      out[i] = baseReadReport[i];
    }
  }

  out[PACKET_OFFSETS.RGB_MODE] = profile.rgbMode & 0xff;
  out[PACKET_OFFSETS.POLLING_RATE] = profile.pollingRateCode & 0xff;
  out[PACKET_OFFSETS.DPI_COUNT] = Math.max(1, Math.min(6, profile.dpiCount));
  out[PACKET_OFFSETS.ACTIVE_DPI_STAGE] = Math.max(1, Math.min(6, profile.activeDpiStage));

  for (let i = 0; i < 6; i++) {
    const val = Math.max(50, Math.min(65535, Math.round(profile.dpiStages[i])));
    const base = PACKET_OFFSETS.DPI_ARRAY_START + i * 2;
    out[base] = val & 0xff;
    out[base + 1] = (val >> 8) & 0xff;
  }

  out[PACKET_OFFSETS.SCROLL_FLAG] = profile.scrollFlag & 0xff;
  out[PACKET_OFFSETS.LOD] = profile.lod & 0xff;
  out[PACKET_OFFSETS.SENSOR_FLAGS] = encodeSensorFlags(profile.sensorFlags);
  out[PACKET_OFFSETS.DEBOUNCE] = Math.max(0, Math.min(255, Math.round(profile.debounceMs)));
  out[PACKET_OFFSETS.SLEEP_MINUTES] = Math.max(1, Math.min(255, Math.round(profile.sleepMinutes)));
  out[PACKET_OFFSETS.HIGHSPEED_MODE] = profile.highspeedMode & 0xff;

  if (options.safePatchMode) {
    // Never write readback battery level into command tail byte 55
    out[PACKET_OFFSETS.VOLATILE_BATTERY_BYTE] = 0x00;
  }

  if (options.includeWakeupByte) {
    out[PACKET_OFFSETS.WAKEUP_FLAG] = profile.wakeupFlag & 0xff;
  }

  return out;
}

export function describeByteOffset(offset: number): {
  field: string;
  group: 'header' | 'checksum' | 'rgb' | 'polling' | 'dpi' | 'sensor' | 'volatile' | 'reserved';
  description: string;
  volatile?: boolean;
  caution?: boolean;
} {
  if (offset === 0) return { field: 'Report ID', group: 'header', description: 'Байт Windows Report ID (всегда 0x00; в WebHID передаётся отдельно).' };
  if (offset === 1) return { field: 'Magic', group: 'header', description: 'Направление пакета: 0x55 запрос (TX), 0xAA ответ (RX).' };
  if (offset === 2) return { field: 'Opcode', group: 'header', description: 'Код операции: 0x0E чтение, 0x0F запись, 0x30 батарея, 0x21 RGB, 0xFA статус.' };
  if (offset === 3) return { field: 'Sub ID', group: 'header', description: 'Подкод пакета (0xA5 при чтении, 0xAE при записи).' };
  if (offset === 4) return { field: 'Checksum / Header', group: 'checksum', description: 'В ответе равен sum(bytes[5..64]) mod 256. В команде записи фиксирован (0x0A).', volatile: true };
  if (offset === 5) return { field: 'Тип блока [5]', group: 'header', description: 'Постоянный идентификатор блока конфигурации профиля (0x2F). В запросе батареи используется 0x2E.' };
  if (offset === 6) return { field: 'Номер профиля [6]', group: 'header', description: 'Индекс активного бортового профиля (наблюдалось 0x01).' };
  if (offset === 7) return { field: 'Флаг структуры [7]', group: 'header', description: 'Версия / служебный флаг формата пакета (наблюдалось 0x01).' };
  if (offset === 8) return { field: 'Резерв шапки [8]', group: 'header', description: 'Зарезервированный байт заголовка перед началом полезной нагрузки. В обоих снимках равен 0x00.' };
  if (offset === 9) return { field: 'Резерв начала [9]', group: 'header', description: 'Начальный байт копируемого диапазона полезной нагрузки. В обоих снимках равен 0x00 (не подтверждён как настройка).' };
  if (offset === 10) return { field: 'Режим RGB', group: 'rgb', description: 'Поле профиля RGB. После отключения кнопкой мыши читалось как 0x06; при Apply в 1.2.9 переходило в 0x03.' };
  if (offset === 11) return { field: 'Частота опроса', group: 'polling', description: '0x01=125 Гц, 0x02=250 Гц, 0x03=500 Гц, 0x04=1000 Гц.' };
  if (offset === 12) return { field: 'Число ступеней DPI', group: 'dpi', description: 'Количество активных ступеней DPI (от 1 до 6).' };
  if (offset === 13) return { field: 'Активная ступень DPI', group: 'dpi', description: 'Нумерация с 1 (0x04 = четвёртая ступень).' };
  if (offset >= 14 && offset <= 25) {
    const stage = Math.floor((offset - 14) / 2) + 1;
    const isHigh = (offset - 14) % 2 === 1;
    return {
      field: `DPI #${stage} (${isHigh ? 'MSB' : 'LSB'})`,
      group: 'dpi',
      description: `Ступень ${stage}, 16-битное число little-endian (${isHigh ? 'старший' : 'младший'} байт).`,
    };
  }
  if (offset >= 26 && offset <= 37) {
    const slot = Math.floor((offset - 26) / 2) + 1;
    return {
      field: `Резерв DPI #${slot} [${offset}]`,
      group: 'reserved',
      description: 'В снимках ORIGINAL и PREFERRED_SENSOR_TEST равен 0x00. Зарезервирован сразу после блока из шести значений DPI (12 байт); предположительно для дополнительных параметров/цветов ступеней в других ревизиях прошивки. На FW 2.2.0 не подтверждён.',
    };
  }
  if (offset >= 38 && offset <= 48) {
    return {
      field: `Резерв профиля [${offset}]`,
      group: 'reserved',
      description: 'В обоих проверенных снимках равен 0x00 (11 байт перед scroll_flag). Может относиться к скрытым полям прошивки или выравниванию блока; раскладка клавиш и макросы в этот ответ ReadProfile не входят и хранятся в отдельных командах.',
    };
  }
  if (offset === 49) return { field: 'scroll_flag', group: 'sensor', description: 'Направление прокрутки колеса (0x00 — стандартное).' };
  if (offset === 50) return { field: 'LOD', group: 'sensor', description: 'Высота отрыва сенсора: 0x01 = 1 мм, 0x02 = 2 мм, 0xFF = заводское.' };
  if (offset === 51) return { field: 'Флаги сенсора', group: 'sensor', description: 'Битовая маска: 0x01 Ripple Control, 0x10 Angle Snapping, 0x20 Motion Sync.' };
  if (offset === 52) return { field: 'key_respond (Debounce)', group: 'sensor', description: 'Задержка дребезга кнопок (мс). В исходном снимке 0x00.' };
  if (offset === 53) return { field: 'Таймер сна', group: 'rgb', description: 'Время до сна в минутах (0x01=1 мин, 0x0A=10 мин, до 0x3C=60 мин).' };
  if (offset === 54) return { field: 'highspeed_mode', group: 'reserved', description: 'Имя из веб-кода AJAZZ. На FW 2.2.0 всегда возвращалось 0xFF; фактическое влияние на работу мыши не подтверждено.', caution: true };
  if (offset === 55) return { field: 'Изменяемый (батарея)', group: 'volatile', description: 'Меняется вместе с зарядом (0x37=55%, 0x3E=62%). Нельзя использовать для проверки записи или как настройку Wake up!', volatile: true, caution: true };
  if (offset === 56) return { field: 'wakeup_flag', group: 'reserved', description: 'Читалось как 0x00 даже при пустой галочке после перезапуска. Не подтверждает работу пробуждения движением.', caution: true };
  if (offset >= 57 && offset <= 64) {
    return {
      field: `Хвостовой резерв [${offset}]`,
      group: 'reserved',
      description: 'Выравнивание 65-байтного HID-отчёта до фиксированного размера (в обоих снимках 0x00). Включается в расчёт контрольной суммы ответа (байт 4 = сумма байтов 5–64 mod 256).',
    };
  }
  return { field: `Байт [${offset}]`, group: 'reserved', description: 'Вне диапазона 65-байтного отчёта.' };
}

export const REPORT_MEMORY_MAP: ReadonlyArray<{
  range: string;
  webhid: string;
  name: string;
  status: 'Подтверждено' | 'Осторожно' | 'Резерв';
  note: string;
}> = [
  { range: '0', webhid: 'Report ID', name: 'Идентификатор отчёта Windows', status: 'Подтверждено', note: 'Всегда 0x00. В WebHID передаётся отдельным аргументом sendReport.' },
  { range: '1–3', webhid: '0–2', name: 'Magic / Opcode / Sub ID', status: 'Подтверждено', note: 'TX 55 0E A5 (чтение) / 55 0F AE (запись), RX AA 0E / AA 0F.' },
  { range: '4', webhid: '3', name: 'Контрольная сумма ответа', status: 'Осторожно', note: 'В RX = sum(5..64) mod 256. Меняется вместе с зарядом батареи. В TX фиксировано 0x0A.' },
  { range: '5–9', webhid: '4–8', name: 'Шапка блока профиля (2F 01 01 00 00)', status: 'Резерв', note: '5 = тип блока (0x2F), 6 = профиль (0x01), 7 = флаг (0x01), 8–9 = резерв 0x00.' },
  { range: '10', webhid: '9', name: 'Режим боковой RGB-подсветки', status: 'Подтверждено', note: '0x06 считан после физического Off кнопкой снизу; Apply в 1.2.9 переводил в 0x03.' },
  { range: '11', webhid: '10', name: 'Частота опроса', status: 'Подтверждено', note: '0x01=125, 0x02=250, 0x03=500, 0x04=1000 Гц (проверено в 2,4 ГГц).' },
  { range: '12–13', webhid: '11–12', name: 'Количество и индекс DPI', status: 'Подтверждено', note: 'Байт 12 = число ступеней (6), байт 13 = активная ступень (1..6).' },
  { range: '14–25', webhid: '13–24', name: 'Шесть значений DPI (uint16 LE)', status: 'Подтверждено', note: 'Смещение: 14 + 2 × (индекс − 1). Пример: 1600 = 40 06, 3200 = 80 0C.' },
  { range: '26–37', webhid: '25–36', name: 'Резерв после блока DPI (12 байт)', status: 'Резерв', note: 'Нули в обоих снимках. Предположительно для доп. параметров или цветов ступеней (не подтверждено на FW 2.2.0).' },
  { range: '38–48', webhid: '37–47', name: 'Резерв средней области (11 байт)', status: 'Резерв', note: 'Нули в обоих снимках. Назначения кнопок и макросы в этот пакет ReadProfile не входят.' },
  { range: '49', webhid: '48', name: 'scroll_flag (направление колеса)', status: 'Подтверждено', note: '0x00 — стандартное направление прокрутки.' },
  { range: '50', webhid: '49', name: 'Высота отрыва (LOD)', status: 'Подтверждено', note: '0x01 = 1 мм, 0x02 = 2 мм, 0xFF = заводское исходное значение.' },
  { range: '51', webhid: '50', name: 'Флаги сенсора', status: 'Подтверждено', note: '0x01 Ripple Control, 0x10 Angle Snapping, 0x20 Motion Sync.' },
  { range: '52', webhid: '51', name: 'key_respond (Debounce)', status: 'Подтверждено', note: 'Задержка дребезга кнопок (мс). В обоих снимках 0x00.' },
  { range: '53', webhid: '52', name: 'Таймер сна', status: 'Подтверждено', note: 'В минутах: 0x01=1, 0x0A=10, 0x3C=60 мин.' },
  { range: '54', webhid: '53', name: 'highspeed_mode', status: 'Осторожно', note: 'Возвращалось 0xFF. Семантика на прошивке 2.2.0 не подтверждена.' },
  { range: '55', webhid: '54', name: 'Изменяемый байт ответа (батарея)', status: 'Осторожно', note: 'Менялся с зарядом (0x37=55%, 0x3E=62%). В Safe Patch при записи обнуляется.' },
  { range: '56', webhid: '55', name: 'wakeup_flag', status: 'Осторожно', note: 'Не подтверждает сохранение Wake up в AJAZZ 1.2.9 (читалось 0x00).' },
  { range: '57–64', webhid: '56–63', name: 'Хвостовой резерв (8 байт)', status: 'Резерв', note: 'Нулевое выравнивание до 65 байт; учитывается в контрольной сумме байта 4.' },
];

export function diffReports(
  before: Uint8Array,
  after: Uint8Array,
  ignoreVolatile = true
): ByteDiffEntry[] {
  const diffs: ByteDiffEntry[] = [];
  const len = Math.min(before.length, after.length);
  for (let i = 0; i < len; i++) {
    if (before[i] !== after[i]) {
      const meta = describeByteOffset(i);
      const isVolatile = Boolean(meta.volatile);
      if (ignoreVolatile && isVolatile) continue;
      diffs.push({
        offset: i,
        webhidOffset: i > 0 ? i - 1 : 0,
        field: meta.field,
        before: before[i],
        after: after[i],
        isVolatile,
        isCaution: Boolean(meta.caution),
      });
    }
  }
  return diffs;
}

export function verifyProfileReadback(
  expectedProfile: MouseProfile,
  actualReport: Uint8Array
): { ok: boolean; mismatches: ByteDiffEntry[]; volatileChanged: number[] } {
  const actualProfile = parseProfileReport(actualReport);
  const expectedSimulated = profileToSimulatedReadReport(expectedProfile, actualReport);
  const volatileChanged: number[] = [];

  if (calculateResponseChecksum(actualReport) !== actualReport[PACKET_OFFSETS.CHECKSUM]) {
    volatileChanged.push(PACKET_OFFSETS.CHECKSUM);
  }

  const mismatches = diffReports(expectedSimulated, actualReport, true).filter(
    (d) =>
      // Byte 56 (wakeup_flag) is known unreliable on FW 2.2.0
      d.offset !== PACKET_OFFSETS.WAKEUP_FLAG
  );

  // Also explicitly verify key functional values
  const functionalMatch =
    actualProfile.pollingRateCode === expectedProfile.pollingRateCode &&
    actualProfile.lod === expectedProfile.lod &&
    encodeSensorFlags(actualProfile.sensorFlags) === encodeSensorFlags(expectedProfile.sensorFlags) &&
    actualProfile.activeDpiStage === expectedProfile.activeDpiStage &&
    actualProfile.dpiStages.every((v, idx) => v === expectedProfile.dpiStages[idx]) &&
    actualProfile.debounceMs === expectedProfile.debounceMs &&
    actualProfile.sleepMinutes === expectedProfile.sleepMinutes;

  return {
    ok: functionalMatch && mismatches.length === 0,
    mismatches,
    volatileChanged,
  };
}

export function parseBatteryResponse(report65: Uint8Array): BatteryStatus | null {
  if (report65.length < 11) return null;
  if (report65[0] === 0x00 && report65[1] === 0xaa && report65[2] === 0x30) {
    const percent = Math.max(0, Math.min(100, report65[9]));
    const charging = report65[10] !== 0;
    return { percent, charging, source: 'AA_30', timestamp: Date.now() };
  }
  return null;
}

/**
 * Parses async AA FA status packet from WebHID payload (64 bytes, no Report ID).
 * Per handoff: payload byte 8 == 0xD0 carries battery % at byte 9 and charging flag at byte 10.
 */
export function parseAsyncStatusWebHid(payload64: Uint8Array): BatteryStatus | null {
  if (payload64.length < 11) return null;
  if (payload64[0] === 0xaa && payload64[1] === 0xfa && payload64[8] === 0xd0) {
    const percent = Math.max(0, Math.min(100, payload64[9]));
    const charging = payload64[10] !== 0;
    return { percent, charging, source: 'AA_FA_D0', timestamp: Date.now() };
  }
  return null;
}

// Standard Windows SPI_SETMOUSESPEED (1..20) multiplier curve when acceleration is off
const WINDOWS_SPEED_MULTIPLIERS: Record<number, number> = {
  1: 0.03125,
  2: 0.0625,
  3: 0.125,
  4: 0.25,
  5: 0.375,
  6: 0.5,
  7: 0.625,
  8: 0.75,
  9: 0.875,
  10: 1.0,
  11: 1.25,
  12: 1.5,
  13: 1.75,
  14: 2.0,
  15: 2.25,
  16: 2.5,
  17: 2.75,
  18: 3.0,
  19: 3.25,
  20: 3.5,
};

export function computeWindowsPointerSpeed(
  baseDpi: number,
  targetDpi: number,
  baseSpeed = 10
): {
  recommendedSpeed: number;
  targetMultiplier: number;
  actualMultiplier: number;
  effectiveEdpiDesktop: number;
  errorPercent: number;
} {
  const safeBase = Math.max(50, baseDpi);
  const safeTarget = Math.max(50, targetDpi);
  const baseMult = WINDOWS_SPEED_MULTIPLIERS[baseSpeed] ?? 1.0;
  const targetMult = (safeBase / safeTarget) * baseMult;

  let bestSpeed = baseSpeed;
  let bestDiff = Number.POSITIVE_INFINITY;

  for (let s = 1; s <= 20; s++) {
    const diff = Math.abs(WINDOWS_SPEED_MULTIPLIERS[s] - targetMult);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestSpeed = s;
    }
  }

  const actualMult = WINDOWS_SPEED_MULTIPLIERS[bestSpeed];
  const baseEdpi = safeBase * baseMult;
  const newEdpi = safeTarget * actualMult;
  const errorPercent = ((newEdpi - baseEdpi) / baseEdpi) * 100;

  return {
    recommendedSpeed: bestSpeed,
    targetMultiplier: targetMult,
    actualMultiplier: actualMult,
    effectiveEdpiDesktop: Math.round(newEdpi),
    errorPercent,
  };
}

export function getBuiltinPresets(): SavedProfilePreset[] {
  return [
    {
      id: 'preferred-sensor',
      name: 'Баланс (0x21)',
      description: 'Эталонный снимок FW 2.2.0: 1600 DPI, 1000 Гц, LOD 2 мм, Ripple + Motion Sync.',
      profile: parseProfileReport(hexToBytes(PREFERRED_SENSOR_TEST_HEX)),
      source: 'builtin',
      updatedAt: '2026-12-23',
    },
    {
      id: 'original-backup',
      name: 'Заводской эталон (ORIGINAL)',
      description: 'Эталонный заводской снимок: 1600 DPI, 1000 Гц, LOD 0xFF, все 3 обработки (0x31).',
      profile: parseProfileReport(hexToBytes(ORIGINAL_SNAPSHOT_HEX)),
      source: 'builtin',
      updatedAt: '2026-12-23',
    },
    {
      id: 'esports-clean',
      name: 'Чистый сенсор (0x00 · 1 мм)',
      description: 'Минимальная обработка без сглаживания, LOD 1 мм, Debounce 0 мс, сон 1 мин.',
      profile: {
        ...parseProfileReport(hexToBytes(PREFERRED_SENSOR_TEST_HEX)),
        lod: 0x01,
        sensorFlags: { rippleControl: false, angleSnapping: false, motionSync: false },
        debounceMs: 0,
        sleepMinutes: 1,
      },
      source: 'builtin',
      updatedAt: '2026-12-23',
    },
    {
      id: 'high-dpi-3200',
      name: '3200 DPI + Motion Sync',
      description: 'Четвёртая ступень 3200 DPI (80 0C) под скорость указателя Windows 6/20, сон 1 мин.',
      profile: {
        ...parseProfileReport(hexToBytes(PREFERRED_SENSOR_TEST_HEX)),
        dpiStages: [400, 800, 1200, 3200, 2400, 700],
        activeDpiStage: 4,
        sensorFlags: { rippleControl: false, angleSnapping: false, motionSync: true },
        sleepMinutes: 1,
      },
      source: 'builtin',
      updatedAt: '2026-12-23',
    },
  ];
}
