import {
  AJAZZ_IDS,
  type BatteryStatus,
  buildReadBatteryPacket,
  buildReadProfilePacket,
  buildSetRgbPacket,
  buildWriteProfilePacket,
  bytesToHex,
  type MouseProfile,
  parseAsyncStatusWebHid,
  parseBatteryResponse,
  parseProfileReport,
  type TransactionLogEntry,
  verifyProfileReadback,
} from './protocol';

interface HidDeviceCollectionLike {
  usagePage?: number;
  usage?: number;
}

interface HidInputReportEventLike {
  reportId: number;
  data: DataView;
}

interface HidDeviceLike {
  opened: boolean;
  productName?: string;
  vendorId: number;
  productId: number;
  collections?: HidDeviceCollectionLike[];
  open(): Promise<void>;
  close(): Promise<void>;
  sendReport(reportId: number, data: BufferSource): Promise<void>;
  addEventListener(type: 'inputreport', listener: (ev: HidInputReportEventLike) => void): void;
  removeEventListener(type: 'inputreport', listener: (ev: HidInputReportEventLike) => void): void;
}

interface NavigatorHidLike {
  requestDevice(options: {
    filters: Array<{ vendorId: number; productId: number; usagePage: number; usage: number }>;
  }): Promise<HidDeviceLike[]>;
}

type PendingWaiter = {
  expectedOpcode: number;
  resolve: (report65: Uint8Array) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

export interface ConnectedDeviceInfo {
  productName: string;
  vendorId: number;
  productId: number;
  mode: 'wireless' | 'wired';
}

export class AjazzWebHidClient {
  private device: HidDeviceLike | null = null;
  private waiter: PendingWaiter | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private onAsyncBattery?: (status: BatteryStatus) => void;
  private onLog?: (entry: TransactionLogEntry) => void;
  private boundReportHandler = (ev: HidInputReportEventLike) => this.handleInputReport(ev);

  constructor(callbacks?: {
    onAsyncBattery?: (status: BatteryStatus) => void;
    onLog?: (entry: TransactionLogEntry) => void;
  }) {
    this.onAsyncBattery = callbacks?.onAsyncBattery;
    this.onLog = callbacks?.onLog;
  }

  static isSupported(): boolean {
    return typeof navigator !== 'undefined' && 'hid' in navigator;
  }

  isConnected(): boolean {
    return Boolean(this.device?.opened);
  }

  getDeviceInfo(): ConnectedDeviceInfo | null {
    if (!this.device) return null;
    return {
      productName: this.device.productName || 'AJAZZ AJ139 V2 MC',
      vendorId: this.device.vendorId,
      productId: this.device.productId,
      mode: this.device.vendorId === AJAZZ_IDS.VID_WIRELESS ? 'wireless' : 'wired',
    };
  }

  async connect(): Promise<ConnectedDeviceInfo> {
    if (!AjazzWebHidClient.isSupported()) {
      throw new Error('Браузер не поддерживает WebHID. Используйте Chrome/Edge или генератор PowerShell (.ps1).');
    }

    const hid = (navigator as Navigator & { hid: NavigatorHidLike }).hid;
    const devices = await hid.requestDevice({
      filters: [
        {
          vendorId: AJAZZ_IDS.VID_WIRELESS,
          productId: AJAZZ_IDS.PID,
          usagePage: AJAZZ_IDS.USAGE_PAGE,
          usage: AJAZZ_IDS.USAGE,
        },
        {
          vendorId: AJAZZ_IDS.VID_WIRED,
          productId: AJAZZ_IDS.PID,
          usagePage: AJAZZ_IDS.USAGE_PAGE,
          usage: AJAZZ_IDS.USAGE,
        },
      ],
    });

    if (!devices.length) {
      throw new Error('Устройство не выбрано.');
    }

    if (this.device?.opened) {
      await this.disconnect();
    }

    const device = devices[0];
    if (!device.opened) {
      await device.open();
    }
    device.addEventListener('inputreport', this.boundReportHandler);
    this.device = device;

    const info = this.getDeviceInfo()!;
    this.emitLog({
      operation: 'Подключение WebHID',
      txHex: `VID 0x${info.vendorId.toString(16).toUpperCase()} / PID 0x${info.productId.toString(16).toUpperCase()}`,
      rxHex: 'UsagePage 0xFF01 · Usage 0x0010',
      ok: true,
      durationMs: 0,
      note: info.mode === 'wireless' ? 'Открыт беспроводной приёмник 2,4 ГГц.' : 'Открыт проводной интерфейс USB.',
    });
    return info;
  }

  async disconnect(): Promise<void> {
    if (this.waiter) {
      clearTimeout(this.waiter.timer);
      this.waiter.reject(new Error('Устройство отключено.'));
      this.waiter = null;
    }
    if (this.device) {
      try {
        this.device.removeEventListener('inputreport', this.boundReportHandler);
        if (this.device.opened) {
          await this.device.close();
        }
      } finally {
        this.device = null;
      }
    }
  }

  private handleInputReport(ev: HidInputReportEventLike) {
    const view = new Uint8Array(ev.data.buffer, ev.data.byteOffset, ev.data.byteLength);

    // Check async AA FA status packet (WebHID payload, no Report ID byte)
    if (view[0] === 0xaa && view[1] === 0xfa) {
      const battery = parseAsyncStatusWebHid(view);
      if (battery && this.onAsyncBattery) {
        this.onAsyncBattery(battery);
      }
      return;
    }

    // Reconstruct 65-byte Windows report format: [reportId, ...64 payload bytes]
    const fullReport = new Uint8Array(AJAZZ_IDS.REPORT_SIZE);
    fullReport[0] = ev.reportId & 0xff;
    fullReport.set(view.slice(0, AJAZZ_IDS.WEBHID_PAYLOAD_SIZE), 1);

    if (
      this.waiter &&
      fullReport[0] === 0x00 &&
      fullReport[1] === 0xaa &&
      fullReport[2] === this.waiter.expectedOpcode
    ) {
      const active = this.waiter;
      this.waiter = null;
      clearTimeout(active.timer);
      active.resolve(fullReport);
    }
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const next = this.queue.then(task, task);
    this.queue = next.catch(() => {});
    return next;
  }

  private sendAndWait(operation: string, report65: Uint8Array, expectedOpcode: number): Promise<Uint8Array> {
    return this.enqueue(async () => {
      if (!this.device || !this.device.opened) {
        throw new Error('Мышь не подключена через WebHID.');
      }

      const start = performance.now();
      const reportId = report65[0];
      const payload64 = report65.slice(1, AJAZZ_IDS.REPORT_SIZE);

      const responsePromise = new Promise<Uint8Array>((resolve, reject) => {
        const timer = setTimeout(() => {
          if (this.waiter?.expectedOpcode === expectedOpcode) {
            this.waiter = null;
          }
          reject(new Error(`Таймаут ответа (${AJAZZ_IDS.TIMEOUT_MS} мс) на команду 0x${expectedOpcode.toString(16).toUpperCase()}.`));
        }, AJAZZ_IDS.TIMEOUT_MS);

        this.waiter = { expectedOpcode, resolve, reject, timer };
      });

      try {
        await this.device.sendReport(reportId, payload64);
        const rx = await responsePromise;
        this.emitLog({
          operation,
          txHex: bytesToHex(report65.slice(0, 16)) + ' …',
          rxHex: bytesToHex(rx.slice(0, 16)) + ' …',
          ok: true,
          durationMs: Math.round(performance.now() - start),
          note: `Получен валидный ответ 0xAA 0x${expectedOpcode.toString(16).toUpperCase().padStart(2, '0')}.`,
        });
        return rx;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Ошибка обмена HID';
        this.emitLog({
          operation,
          txHex: bytesToHex(report65.slice(0, 16)) + ' …',
          rxHex: '—',
          ok: false,
          durationMs: Math.round(performance.now() - start),
          note: msg,
        });
        throw err;
      }
    });
  }

  async readProfile(): Promise<{ profile: MouseProfile; raw: Uint8Array }> {
    const raw = await this.sendAndWait('ReadProfile (0x0E)', buildReadProfilePacket(), 0x0e);
    return { profile: parseProfileReport(raw), raw };
  }

  async readBattery(): Promise<BatteryStatus> {
    const raw = await this.sendAndWait('ReadBattery (0x30)', buildReadBatteryPacket(), 0x30);
    const parsed = parseBatteryResponse(raw);
    if (!parsed) {
      throw new Error('Не удалось разобрать ответ батареи 0x30.');
    }
    return parsed;
  }

  async setRgbMode(mode: number): Promise<Uint8Array> {
    return this.sendAndWait(
      `SetRgbMode (0x21 → 0x${(mode & 0xff).toString(16).toUpperCase().padStart(2, '0')})`,
      buildSetRgbPacket(mode),
      0x21
    );
  }

  async applyProfileSafe(
    target: MouseProfile,
    baseRaw: Uint8Array | undefined,
    safePatchMode = true
  ): Promise<{ verified: boolean; readbackRaw: Uint8Array; readbackProfile: MouseProfile; mismatchesCount: number }> {
    const packet = buildWriteProfilePacket(target, baseRaw, { safePatchMode, includeWakeupByte: false });
    await this.sendAndWait('WriteProfile (0x0F)', packet, 0x0f);

    // Double readback verification (per handoff procedure)
    await this.sendAndWait('Verify ReadProfile #1', buildReadProfilePacket(), 0x0e);
    const readbackRaw = await this.sendAndWait('Verify ReadProfile #2', buildReadProfilePacket(), 0x0e);
    const verification = verifyProfileReadback(target, readbackRaw);
    return {
      verified: verification.ok,
      readbackRaw,
      readbackProfile: parseProfileReport(readbackRaw),
      mismatchesCount: verification.mismatches.length,
    };
  }

  private emitLog(partial: Omit<TransactionLogEntry, 'id' | 'timestamp'>) {
    if (!this.onLog) return;
    this.onLog({
      ...partial,
      id: `${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
      timestamp: new Date().toLocaleTimeString('ru-RU', { hour12: false }),
    });
  }
}
