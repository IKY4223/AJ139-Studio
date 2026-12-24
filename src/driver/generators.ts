import {
  bytesToHex,
  encodeSensorFlags,
  type MouseProfile,
  pollingCodeToHz,
} from './protocol';

export interface GeneratorOptions {
  safePatchMode: boolean;
  setWindowsPointerSpeed: boolean;
  windowsPointerSpeed: number;
  connectionMode: 'auto' | 'wireless' | 'wired';
}

export function generatePowerShellDriver(profile: MouseProfile, options: GeneratorOptions): string {
  const sensorHex = `0x${encodeSensorFlags(profile.sensorFlags).toString(16).toUpperCase().padStart(2, '0')}`;
  const lodHex = `0x${profile.lod.toString(16).toUpperCase().padStart(2, '0')}`;
  const rgbHex = `0x${profile.rgbMode.toString(16).toUpperCase().padStart(2, '0')}`;
  const pollingHz = pollingCodeToHz(profile.pollingRateCode);
  const dpiBytesArray = profile.dpiStages
    .map((val) => {
      const clamped = Math.max(50, Math.min(65535, Math.round(val)));
      return `0x${(clamped & 0xff).toString(16).toUpperCase().padStart(2, '0')}, 0x${((clamped >> 8) & 0xff).toString(16).toUpperCase().padStart(2, '0')}`;
    })
    .join(', ');

  const vidFilter =
    options.connectionMode === 'wireless'
      ? '0xA8A5'
      : options.connectionMode === 'wired'
      ? '0xA8A4'
      : '0xA8A5, 0xA8A4';

  const winSpeedBlock = options.setWindowsPointerSpeed
    ? `
# Компенсация скорости указателя Windows (SPI_SETMOUSESPEED = 0x0071)
if ($ApplyWindowsSpeed) {
  $ok = [AjazzNativeHid]::SystemParametersInfoW(0x0071, 0, [UIntPtr]${options.windowsPointerSpeed}, 0x03)
  if ($ok) {
    Write-Host "[OK] Скорость указателя Windows установлена на ${options.windowsPointerSpeed}/20." -ForegroundColor Green
  } else {
    Write-Warning "Не удалось изменить скорость указателя Windows."
  }
}`
    : `# При необходимости передайте -WindowsSpeed <1..20> для компенсации скорости указателя.`;

  return `<#
.SYNOPSIS
  Нативный драйвер/помощник AJAZZ AJ139 V2 MC (сгенерировано в AJ139 V2 MC Studio).
.DESCRIPTION
  Работает напрямую через HID (Usage Page 0xFF01, Usage 0x0010, отчёт 65 байт).
  Динамически ищет VID ${vidFilter} / PID 0x2255 без жёсткой привязки к пути экземпляра Windows.
  Использует безопасную схему записи (исключает слепое копирование байта 55 — заряда батареи).
  Перед применением закройте официальное приложение AJAZZ 1.2.9, чтобы оно не перезаписало профиль.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\\aj139-driver.ps1 -Action Read
  powershell -ExecutionPolicy Bypass -File .\\aj139-driver.ps1 -Action Apply -BackupPath .\\backup-aj139.hex
  powershell -ExecutionPolicy Bypass -File .\\aj139-driver.ps1 -Action Battery
  powershell -ExecutionPolicy Bypass -File .\\aj139-driver.ps1 -Action Rgb -RgbMode 0
#>

param(
  [ValidateSet("Read", "Apply", "Battery", "Rgb")]
  [string]$Action = "Read",
  [string]$BackupPath = ".\\aj139-backup-$(Get-Date -Format 'yyyyMMdd-HHmmss').hex",
  [int]$RgbMode = ${profile.rgbMode},
  [switch]$ApplyWindowsSpeed = $${options.setWindowsPointerSpeed ? 'true' : 'false'},
  [switch]$SafePatch = $${options.safePatchMode ? 'true' : 'false'}
)

$ErrorActionPreference = "Stop"

$csharp = @"
using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Win32.SafeHandles;

public static class AjazzNativeHid {
  public const uint GENERIC_READ = 0x80000000;
  public const uint GENERIC_WRITE = 0x40000000;
  public const uint FILE_SHARE_READ = 0x00000001;
  public const uint FILE_SHARE_WRITE = 0x00000002;
  public const uint OPEN_EXISTING = 3;
  public const uint FILE_FLAG_OVERLAPPED = 0x40000000;

  [StructLayout(LayoutKind.Sequential)]
  public struct HIDD_ATTRIBUTES {
    public int Size;
    public ushort VendorID;
    public ushort ProductID;
    public ushort VersionNumber;
  }

  [StructLayout(LayoutKind.Sequential)]
  public struct HIDP_CAPS {
    public ushort Usage;
    public ushort UsagePage;
    public ushort InputReportByteLength;
    public ushort OutputReportByteLength;
    public ushort FeatureReportByteLength;
    [MarshalAs(UnmanagedType.ByValArray, SizeConst = 17)]
    public ushort[] Reserved;
    public ushort NumberLinkCollectionNodes;
    public ushort NumberInputButtonCaps;
    public ushort NumberInputValueCaps;
    public ushort NumberInputDataIndices;
    public ushort NumberOutputButtonCaps;
    public ushort NumberOutputValueCaps;
    public ushort NumberOutputDataIndices;
    public ushort NumberFeatureButtonCaps;
    public ushort NumberFeatureValueCaps;
    public ushort NumberFeatureDataIndices;
  }

  [StructLayout(LayoutKind.Sequential)]
  public struct SP_DEVICE_INTERFACE_DATA {
    public int cbSize;
    public Guid InterfaceClassGuid;
    public int Flags;
    public IntPtr Reserved;
  }

  [DllImport("hid.dll")]
  public static extern void HidD_GetHidGuid(out Guid hidGuid);

  [DllImport("hid.dll", SetLastError = true)]
  public static extern bool HidD_GetAttributes(SafeFileHandle handle, ref HIDD_ATTRIBUTES attributes);

  [DllImport("hid.dll", SetLastError = true)]
  public static extern bool HidD_GetPreparsedData(SafeFileHandle handle, out IntPtr preparsedData);

  [DllImport("hid.dll", SetLastError = true)]
  public static extern bool HidD_FreePreparsedData(IntPtr preparsedData);

  [DllImport("hid.dll")]
  public static extern int HidP_GetCaps(IntPtr preparsedData, out HIDP_CAPS capabilities);

  [DllImport("setupapi.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  public static extern IntPtr SetupDiGetClassDevs(ref Guid classGuid, string enumerator, IntPtr hwndParent, int flags);

  [DllImport("setupapi.dll", SetLastError = true)]
  public static extern bool SetupDiEnumDeviceInterfaces(IntPtr deviceInfoSet, IntPtr deviceInfoData, ref Guid interfaceClassGuid, int memberIndex, ref SP_DEVICE_INTERFACE_DATA deviceInterfaceData);

  [DllImport("setupapi.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  public static extern bool SetupDiGetDeviceInterfaceDetail(IntPtr deviceInfoSet, ref SP_DEVICE_INTERFACE_DATA deviceInterfaceData, IntPtr deviceInterfaceDetailData, int detailSize, out int requiredSize, IntPtr deviceInfoData);

  [DllImport("setupapi.dll", SetLastError = true)]
  public static extern bool SetupDiDestroyDeviceInfoList(IntPtr deviceInfoSet);

  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  public static extern SafeFileHandle CreateFileW(string lpFileName, uint dwDesiredAccess, uint dwShareMode, IntPtr lpSecurityAttributes, uint dwCreationDisposition, uint dwFlagsAndAttributes, IntPtr hTemplateFile);

  [DllImport("user32.dll", SetLastError = true)]
  public static extern bool SystemParametersInfoW(uint uiAction, uint uiParam, UIntPtr pvParam, uint fWinIni);

  public static string FindAjazzInterface(ushort[] allowedVids, ushort targetPid) {
    Guid hidGuid;
    HidD_GetHidGuid(out hidGuid);
    IntPtr infoSet = SetupDiGetClassDevs(ref hidGuid, null, IntPtr.Zero, 0x02 | 0x10); // PRESENT | DEVICEINTERFACE
    if (infoSet == IntPtr.Zero || infoSet == new IntPtr(-1)) return null;

    try {
      int index = 0;
      var data = new SP_DEVICE_INTERFACE_DATA();
      data.cbSize = Marshal.SizeOf(data);

      while (SetupDiEnumDeviceInterfaces(infoSet, IntPtr.Zero, ref hidGuid, index++, ref data)) {
        int required = 0;
        SetupDiGetDeviceInterfaceDetail(infoSet, ref data, IntPtr.Zero, 0, out required, IntPtr.Zero);
        if (required <= 0) continue;

        IntPtr detailPtr = Marshal.AllocHGlobal(required);
        try {
          Marshal.WriteInt32(detailPtr, IntPtr.Size == 8 ? 8 : 6);
          if (!SetupDiGetDeviceInterfaceDetail(infoSet, ref data, detailPtr, required, out required, IntPtr.Zero)) continue;
          string path = Marshal.PtrToStringUni(IntPtr.Add(detailPtr, 4));
          if (string.IsNullOrEmpty(path)) continue;

          using (var handle = CreateFileW(path, GENERIC_READ | GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE, IntPtr.Zero, OPEN_EXISTING, FILE_FLAG_OVERLAPPED, IntPtr.Zero)) {
            if (handle.IsInvalid) continue;
            var attrs = new HIDD_ATTRIBUTES();
            attrs.Size = Marshal.SizeOf(attrs);
            if (!HidD_GetAttributes(handle, ref attrs)) continue;
            if (attrs.ProductID != targetPid) continue;
            if (Array.IndexOf(allowedVids, attrs.VendorID) < 0) continue;

            IntPtr ppd;
            if (!HidD_GetPreparsedData(handle, out ppd)) continue;
            try {
              HIDP_CAPS caps;
              HidP_GetCaps(ppd, out caps);
              if (caps.UsagePage == 0xFF01 && caps.Usage == 0x0010 && caps.InputReportByteLength == 65 && caps.OutputReportByteLength == 65) {
                return path;
              }
            } finally {
              HidD_FreePreparsedData(ppd);
            }
          }
        } finally {
          Marshal.FreeHGlobal(detailPtr);
        }
      }
      return null;
    } finally {
      SetupDiDestroyDeviceInfoList(infoSet);
    }
  }

  public static byte[] Exchange(string path, byte[] tx, byte expectedOpcode, int timeoutMs = 2500) {
    using (var handle = CreateFileW(path, GENERIC_READ | GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE, IntPtr.Zero, OPEN_EXISTING, FILE_FLAG_OVERLAPPED, IntPtr.Zero)) {
      if (handle.IsInvalid) throw new IOException("Не удалось открыть HID-интерфейс (код " + Marshal.GetLastWin32Error() + ").");
      using (var stream = new FileStream(handle, FileAccess.ReadWrite, 65, true)) {
        byte[] packet = new byte[65];
        Array.Copy(tx, packet, Math.Min(tx.Length, 65));
        stream.Write(packet, 0, 65);
        stream.Flush();

        var deadline = Environment.TickCount + timeoutMs;
        byte[] rx = new byte[65];
        while (Environment.TickCount < deadline) {
          int remaining = Math.Max(50, deadline - Environment.TickCount);
          var cts = new CancellationTokenSource(remaining);
          Task<int> readTask = stream.ReadAsync(rx, 0, 65, cts.Token);
          readTask.Wait();
          int n = readTask.Result;
          if (n == 65 && rx[0] == 0x00 && rx[1] == 0xAA) {
            if (rx[2] == 0xFA) continue; // пропускаем асинхронный статус
            if (rx[2] == expectedOpcode) return (byte[])rx.Clone();
          }
        }
        throw new TimeoutException("Таймаут ожидания ответа 0xAA 0x" + expectedOpcode.ToString("X2"));
      }
    }
  }
}
"@

Add-Type -TypeDefinition $csharp -Language CSharp

function Format-Hex([byte[]]$data) {
  return ($data | ForEach-Object { $_.ToString("X2") }) -join " "
}

[uint16[]]$allowedVids = @(${vidFilter})
$devPath = [AjazzNativeHid]::FindAjazzInterface($allowedVids, 0x2255)
if (-not $devPath) {
  throw "AJAZZ AJ139 V2 MC (UsagePage 0xFF01 / Usage 0x0010 / 65B) не найден. Проверьте подключение и закройте официальное приложение."
}
Write-Host "[OK] Найдено устройство AJ139 V2 MC." -ForegroundColor Cyan

if ($Action -eq "Battery") {
  $cmd = [byte[]](0x00, 0x55, 0x30, 0xA5, 0x0B, 0x2E, 0x01, 0x01, 0x00, 0x00, 0x00)
  $rx = [AjazzNativeHid]::Exchange($devPath, $cmd, 0x30)
  Write-Host ("Заряд: {0}% | Зарядка: {1}" -f $rx[9], ($rx[10] -ne 0)) -ForegroundColor Green
  exit 0
}

if ($Action -eq "Rgb") {
  $cmd = [byte[]](0x00, 0x55, 0x21, 0x00, 0x00, 0x03, ([byte]($RgbMode -band 0xFF)), 0x00, 0x00, 0x00, 0x00, 0x00)
  $rx = [AjazzNativeHid]::Exchange($devPath, $cmd, 0x21)
  Write-Host ("Команда RGB 0x21 -> 0x{0:X2} отправлена. Внимание: режим 0x00 временный до перезагрузки мыши." -f $RgbMode) -ForegroundColor Yellow
  Write-Host ("RX: " + (Format-Hex $rx[0..15]))
  exit 0
}

$readCmd = [byte[]](0x00, 0x55, 0x0E, 0xA5, 0x0B, 0x2F, 0x01, 0x01, 0x00)
$current = [AjazzNativeHid]::Exchange($devPath, $readCmd, 0x0E)
Write-Host ("Текущий профиль (байты 10..56):")
Write-Host ("  RGB={0:X2} | Polling={1:X2} | Count={2} | Active={3} | LOD={4:X2} | Sensor={5:X2} | Debounce={6}ms | Sleep={7}min | Byte55(bat)={8:X2} | Byte56(wake)={9:X2}" -f $current[10], $current[11], $current[12], $current[13], $current[50], $current[51], $current[52], $current[53], $current[55], $current[56])

if ($Action -eq "Read") {
  Write-Host ("HEX: " + (Format-Hex $current))
  exit 0
}

# Backup snapshot before write
(Format-Hex $current) | Set-Content -Path $BackupPath -Encoding ascii
Write-Host ("[OK] Резервный снимок сохранён: {0}" -f $BackupPath) -ForegroundColor Cyan

# Prepare WriteProfile packet (65 bytes)
$tx = New-Object byte[] 65
$hdr = [byte[]](0x00, 0x55, 0x0F, 0xAE, 0x0A, 0x2F, 0x01, 0x01, 0x00)
[Array]::Copy($hdr, 0, $tx, 0, $hdr.Length)

# Copy safe slice 9..54 (skip volatile battery byte 55 when SafePatch is enabled)
$copyEnd = if ($SafePatch) { 55 } else { 56 }
for ($i = 9; $i -lt $copyEnd; $i++) { $tx[$i] = $current[$i] }

# Target configuration from AJ139 V2 MC Studio
$tx[10] = ${rgbHex}   # RGB mode
$tx[11] = 0x${(profile.pollingRateCode & 0xff).toString(16).toUpperCase().padStart(2, '0')}   # Polling rate (${pollingHz} Hz)
$tx[12] = 0x${(Math.max(1, Math.min(6, profile.dpiCount)) & 0xff).toString(16).toUpperCase().padStart(2, '0')}   # DPI stages count
$tx[13] = 0x${(Math.max(1, Math.min(6, profile.activeDpiStage)) & 0xff).toString(16).toUpperCase().padStart(2, '0')}   # Active DPI stage (1-based)
[byte[]]$dpiBytes = @(${dpiBytesArray})
[Array]::Copy($dpiBytes, 0, $tx, 14, 12)
$tx[49] = 0x${(profile.scrollFlag & 0xff).toString(16).toUpperCase().padStart(2, '0')}   # scroll_flag
$tx[50] = ${lodHex}   # LOD
$tx[51] = ${sensorHex}   # Sensor flags (Ripple 0x01 | Angle 0x10 | MotionSync 0x20)
$tx[52] = ${Math.max(0, Math.min(255, Math.round(profile.debounceMs)))}     # Debounce (key_respond)
$tx[53] = ${Math.max(1, Math.min(255, Math.round(profile.sleepMinutes)))}     # Sleep timer (min)
$tx[54] = 0x${(profile.highspeedMode & 0xff).toString(16).toUpperCase().padStart(2, '0')}   # highspeed_mode
if ($SafePatch) { $tx[55] = 0x00 }

[void][AjazzNativeHid]::Exchange($devPath, $tx, 0x0F)
Start-Sleep -Milliseconds 120
$verify1 = [AjazzNativeHid]::Exchange($devPath, $readCmd, 0x0E)
$verify2 = [AjazzNativeHid]::Exchange($devPath, $readCmd, 0x0E)

$ok = (
  $verify2[11] -eq $tx[11] -and
  $verify2[13] -eq $tx[13] -and
  $verify2[50] -eq $tx[50] -and
  $verify2[51] -eq $tx[51] -and
  $verify2[52] -eq $tx[52] -and
  $verify2[53] -eq $tx[53]
)

if ($ok) {
  Write-Host "[OK] Запись подтверждена двойным перечитыванием (байты 4 и 55 исключены из строгой сверки)." -ForegroundColor Green
} else {
  Write-Warning ("Несовпадение при сверке: Sensor={0:X2} (ждали {1:X2}), LOD={2:X2} (ждали {3:X2})" -f $verify2[51], $tx[51], $verify2[50], $tx[50])
}
${winSpeedBlock}
`;
}

export function generateRawInputBenchPs1(): string {
  return `<#
.SYNOPSIS
  Нативный бенчмарк частоты опроса и пауз Windows Raw Input (WM_INPUT + Stopwatch).
  Не записывает координаты и нажатия — только временные интервалы ненулевого движения.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\\aj139-raw-bench.ps1 -DurationSec 10 -TargetVid 0xA8A5
#>

param(
  [int]$DurationSec = 10,
  [ValidateSet("0xA8A5", "0xA8A4")]
  [string]$TargetVid = "0xA8A5",
  [string]$Label = "sensor-0x21"
)

$ErrorActionPreference = "Stop"

$code = @"
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Windows.Forms;

public class AjazzRawBenchForm : Form {
  const int WM_INPUT = 0x00FF;
  const int RID_INPUT = 0x10000003;
  const int RIDI_DEVICENAME = 0x20000007;
  const int RIDEV_INPUTSINK = 0x00000100;

  [StructLayout(LayoutKind.Sequential)]
  struct RAWINPUTDEVICE {
    public ushort usUsagePage;
    public ushort usUsage;
    public uint dwFlags;
    public IntPtr hwndTarget;
  }

  [StructLayout(LayoutKind.Sequential)]
  struct RAWINPUTHEADER {
    public uint dwType;
    public uint dwSize;
    public IntPtr hDevice;
    public IntPtr wParam;
  }

  [StructLayout(LayoutKind.Explicit)]
  struct RAWMOUSE {
    [FieldOffset(0)] public ushort usFlags;
    [FieldOffset(4)] public uint ulButtons;
    [FieldOffset(12)] public int lLastX;
    [FieldOffset(16)] public int lLastY;
    [FieldOffset(20)] public uint ulExtraInformation;
  }

  [DllImport("user32.dll", SetLastError = true)]
  static extern bool RegisterRawInputDevices(RAWINPUTDEVICE[] pRawInputDevices, uint uiNumDevices, uint cbSize);

  [DllImport("user32.dll")]
  static extern uint GetRawInputData(IntPtr hRawInput, uint uiCommand, IntPtr pData, ref uint pcbSize, uint cbSizeHeader);

  [DllImport("user32.dll", CharSet = CharSet.Unicode)]
  static extern uint GetRawInputDeviceInfo(IntPtr hDevice, uint uiCommand, IntPtr pData, ref uint pcbSize);

  public List<double> IntervalsMs = new List<double>();
  public int QueueLateCount = 0;
  private string _vidPidPattern;
  private long _lastTick = 0;
  private Stopwatch _sw = Stopwatch.StartNew();
  private Dictionary<IntPtr, bool> _deviceMatchCache = new Dictionary<IntPtr, bool>();

  public AjazzRawBenchForm(string vidHex, string pidHex, int durationSec) {
    _vidPidPattern = ("VID_" + vidHex.Replace("0x", "") + "&PID_" + pidHex.Replace("0x", "")).ToUpperInvariant();
    this.Text = "AJ139 Raw Input Bench";
    this.Width = 1;
    this.Height = 1;
    this.ShowInTaskbar = false;
    this.Opacity = 0;

    var timer = new Timer { Interval = Math.Max(1000, durationSec * 1000) };
    timer.Tick += (s, e) => { timer.Stop(); this.Close(); };
    timer.Start();
  }

  protected override void OnHandleCreated(EventArgs e) {
    base.OnHandleCreated(e);
    var rid = new RAWINPUTDEVICE[1];
    rid[0].usUsagePage = 0x01;
    rid[0].usUsage = 0x02;
    rid[0].dwFlags = RIDEV_INPUTSINK;
    rid[0].hwndTarget = this.Handle;
    RegisterRawInputDevices(rid, 1, (uint)Marshal.SizeOf(typeof(RAWINPUTDEVICE)));
  }

  private bool IsTargetDevice(IntPtr hDevice) {
    bool cached;
    if (_deviceMatchCache.TryGetValue(hDevice, out cached)) return cached;
    uint size = 0;
    GetRawInputDeviceInfo(hDevice, RIDI_DEVICENAME, IntPtr.Zero, ref size);
    if (size == 0) return false;
    IntPtr buf = Marshal.AllocHGlobal((int)size * 2);
    try {
      GetRawInputDeviceInfo(hDevice, RIDI_DEVICENAME, buf, ref size);
      string name = (Marshal.PtrToStringUni(buf) ?? "").ToUpperInvariant();
      bool match = name.Contains(_vidPidPattern);
      _deviceMatchCache[hDevice] = match;
      return match;
    } finally {
      Marshal.FreeHGlobal(buf);
    }
  }

  protected override void WndProc(ref Message m) {
    if (m.Msg == WM_INPUT) {
      uint size = 0;
      uint hdrSize = (uint)Marshal.SizeOf(typeof(RAWINPUTHEADER));
      GetRawInputData(m.LParam, RID_INPUT, IntPtr.Zero, ref size, hdrSize);
      if (size > hdrSize) {
        IntPtr buf = Marshal.AllocHGlobal((int)size);
        try {
          if (GetRawInputData(m.LParam, RID_INPUT, buf, ref size, hdrSize) == size) {
            var hdr = Marshal.PtrToStructure<RAWINPUTHEADER>(buf);
            if (hdr.dwType == 0 && IsTargetDevice(hdr.hDevice)) {
              var mouse = Marshal.PtrToStructure<RAWMOUSE>(IntPtr.Add(buf, (int)hdrSize));
              if (mouse.lLastX != 0 || mouse.lLastY != 0) {
                long now = Stopwatch.GetTimestamp();
                if (_lastTick != 0) {
                  double dtMs = (now - _lastTick) * 1000.0 / Stopwatch.Frequency;
                  if (dtMs > 0 && dtMs < 250) {
                    IntervalsMs.Add(dtMs);
                    if (dtMs > 4.0) QueueLateCount++;
                  }
                }
                _lastTick = now;
              }
            }
          }
        } finally {
          Marshal.FreeHGlobal(buf);
        }
      }
    }
    base.WndProc(ref m);
  }
}
"@

Add-Type -TypeDefinition $code -ReferencedAssemblies "System.Windows.Forms"
Write-Host ("Замер Raw Input ($DurationSec сек, VID=$TargetVid, PID=0x2255, метка=$Label)...") -ForegroundColor Cyan
Write-Host "Двигайте мышь плавно и непрерывно кругами без остановок."

$form = New-Object AjazzRawBenchForm($TargetVid, "0x2255", $DurationSec)
[System.Windows.Forms.Application]::Run($form)

$samples = $form.IntervalsMs | Sort-Object
if ($samples.Count -eq 0) {
  Write-Warning "Движения с выбранного VID/PID не зафиксировано."
  exit 1
}

function Get-Pct($arr, $p) {
  $idx = [Math]::Min($arr.Count - 1, [Math]::Max(0, [int][Math]::Floor(($p / 100.0) * ($arr.Count - 1))))
  return [double]$arr[$idx]
}

$totalMs = ($samples | Measure-Object -Sum).Sum
$avgHz = [Math]::Round(($samples.Count / $totalMs) * 1000.0)
$med = Get-Pct $samples 50
$p95 = Get-Pct $samples 95
$p99 = Get-Pct $samples 99
$max = $samples[-1]

Write-Host ""
Write-Host ("Метка: {0} | Выборок: {1} | Средняя частота: {2} Гц" -f $Label, $samples.Count, $avgHz) -ForegroundColor Green
Write-Host ("Медиана: {0:F2} мс | p95: {1:F2} мс | p99: {2:F2} мс | Max: {3:F2} мс | Паузы >4мс: {4}" -f $med, $p95, $p99, $max, $form.QueueLateCount)
`;
}

export function createJsonBackupPayload(profile: MouseProfile, rawReport: Uint8Array): string {
  return JSON.stringify(
    {
      device: 'AJAZZ AJ139 V2 MC',
      firmwareNote: '2.2.0',
      exportedAt: new Date().toISOString(),
      profile,
      rawReport65Hex: bytesToHex(rawReport),
    },
    null,
    2
  );
}
