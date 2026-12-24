import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildReadBatteryPacket,
  buildReadProfilePacket,
  buildSetRgbPacket,
  buildWriteProfilePacket,
  bytesToHex,
  calculateResponseChecksum,
  computeWindowsPointerSpeed,
  decodeSensorFlags,
  diffReports,
  encodeSensorFlags,
  hexToBytes,
  ORIGINAL_SNAPSHOT_HEX,
  PACKET_OFFSETS,
  parseAsyncStatusWebHid,
  parseBatteryResponse,
  parseProfileReport,
  PREFERRED_SENSOR_TEST_HEX,
  profileToSimulatedReadReport,
  verifyProfileReadback,
} from './protocol';
import { calculateBenchmarkStats, generateDemoSweepIntervals } from './benchmark';
import { generatePowerShellDriver } from './generators';

test('ORIGINAL and PREFERRED_SENSOR_TEST checksums match handoff dumps', () => {
  const original = hexToBytes(ORIGINAL_SNAPSHOT_HEX);
  assert.equal(original.length, 65);
  assert.equal(calculateResponseChecksum(original), 0x8a);
  assert.equal(original[PACKET_OFFSETS.CHECKSUM], 0x8a);

  const preferred = hexToBytes(PREFERRED_SENSOR_TEST_HEX);
  assert.equal(preferred.length, 65);
  assert.equal(calculateResponseChecksum(preferred), 0x84);
  assert.equal(preferred[PACKET_OFFSETS.CHECKSUM], 0x84);
});

test('parseProfileReport extracts exact hardware fields from ORIGINAL', () => {
  const profile = parseProfileReport(hexToBytes(ORIGINAL_SNAPSHOT_HEX));
  assert.equal(profile.rgbMode, 0x06);
  assert.equal(profile.pollingRateCode, 0x04);
  assert.equal(profile.dpiCount, 6);
  assert.equal(profile.activeDpiStage, 4);
  assert.deepEqual(profile.dpiStages, [400, 800, 1200, 1600, 2400, 700]);
  assert.equal(profile.scrollFlag, 0x00);
  assert.equal(profile.lod, 0xff);
  assert.equal(encodeSensorFlags(profile.sensorFlags), 0x31);
  assert.deepEqual(decodeSensorFlags(0x21), {
    rippleControl: true,
    angleSnapping: false,
    motionSync: true,
  });
  assert.equal(profile.debounceMs, 0);
  assert.equal(profile.sleepMinutes, 10);
  assert.equal(profile.highspeedMode, 0xff);
  assert.equal(profile.volatileBatteryByte, 0x37);
  assert.equal(profile.wakeupFlag, 0x00);
});

test('buildWriteProfilePacket uses fixed header and SafePatch clears volatile byte 55', () => {
  const base = hexToBytes(PREFERRED_SENSOR_TEST_HEX);
  const profile = parseProfileReport(base);
  profile.dpiStages[3] = 3200; // 0x0C80 -> LE 80 0C

  const safeTx = buildWriteProfilePacket(profile, base, { safePatchMode: true });
  assert.equal(safeTx.length, 65);
  assert.equal(bytesToHex(safeTx.slice(0, 9)), '00 55 0F AE 0A 2F 01 01 00');
  assert.equal(safeTx[20], 0x80);
  assert.equal(safeTx[21], 0x0c);
  assert.equal(safeTx[50], 0x02);
  assert.equal(safeTx[51], 0x21);
  assert.equal(safeTx[PACKET_OFFSETS.VOLATILE_BATTERY_BYTE], 0x00);
});

test('diffReports and verifyProfileReadback ignore volatile bytes 4 and 55', () => {
  const original = hexToBytes(ORIGINAL_SNAPSHOT_HEX);
  const preferred = hexToBytes(PREFERRED_SENSOR_TEST_HEX);

  const diffsIgnoringVolatile = diffReports(original, preferred, true);
  assert.deepEqual(
    diffsIgnoringVolatile.map((d) => d.offset),
    [50, 51]
  );

  const preferredProfile = parseProfileReport(preferred);
  // Simulate firmware replying with a changed battery byte (0x45 instead of 0x3E)
  const simulatedReadback = profileToSimulatedReadReport({
    ...preferredProfile,
    volatileBatteryByte: 0x45,
  });
  const check = verifyProfileReadback(preferredProfile, simulatedReadback);
  assert.equal(check.ok, true);
  assert.equal(check.mismatches.length, 0);
});

test('battery and async AA FA D0 parsers match observed packets', () => {
  const rx = new Uint8Array(65);
  rx.set([0x00, 0xaa, 0x30, 0xa5, 0x0b, 0x0a, 0x01, 0x01, 0x00, 0x3e, 0x00], 0);
  const bat = parseBatteryResponse(rx);
  assert.equal(bat?.percent, 62);
  assert.equal(bat?.charging, false);

  const webhidPayload = new Uint8Array(64);
  webhidPayload[0] = 0xaa;
  webhidPayload[1] = 0xfa;
  webhidPayload[8] = 0xd0;
  webhidPayload[9] = 0x50; // 80%
  webhidPayload[10] = 0x01; // charging
  const asyncBat = parseAsyncStatusWebHid(webhidPayload);
  assert.equal(asyncBat?.percent, 80);
  assert.equal(asyncBat?.charging, true);
});

test('command packet builders match exact prefixes', () => {
  assert.equal(bytesToHex(buildReadProfilePacket().slice(0, 9)), '00 55 0E A5 0B 2F 01 01 00');
  assert.equal(bytesToHex(buildReadBatteryPacket().slice(0, 11)), '00 55 30 A5 0B 2E 01 01 00 00 00');
  assert.equal(bytesToHex(buildSetRgbPacket(0).slice(0, 12)), '00 55 21 00 00 03 00 00 00 00 00 00');
});

test('Windows pointer speed calculator recommends 6 for 1600 -> 3200 DPI', () => {
  const calc = computeWindowsPointerSpeed(1600, 3200, 10);
  assert.equal(calc.recommendedSpeed, 6);
  assert.equal(calc.actualMultiplier, 0.5);
  assert.equal(calc.effectiveEdpiDesktop, 1600);
});

test('benchmark stats and PowerShell generator produce expected values', () => {
  const demo = generateDemoSweepIntervals(1000, '0x21');
  const stats = calculateBenchmarkStats(demo);
  assert.equal(stats.sampleCount, 160);
  assert.ok(stats.medianMs > 0.7 && stats.medianMs < 1.3);
  assert.ok(stats.p95Ms >= stats.medianMs);

  const profile = parseProfileReport(hexToBytes(PREFERRED_SENSOR_TEST_HEX));
  profile.dpiStages[3] = 3200;
  const ps1 = generatePowerShellDriver(profile, {
    safePatchMode: true,
    setWindowsPointerSpeed: true,
    windowsPointerSpeed: 6,
    connectionMode: 'wireless',
  });
  assert.ok(ps1.includes('0x80, 0x0C'));
  assert.ok(ps1.includes('0xA8A5'));
  assert.ok(ps1.includes('SPI_SETMOUSESPEED'));
  assert.ok(ps1.includes('if ($SafePatch) { $tx[55] = 0x00 }'));
});

test('every byte offset 0..64 has an explicit description', async () => {
  const { describeByteOffset, REPORT_MEMORY_MAP } = await import('./protocol');
  for (let i = 0; i < 65; i++) {
    const info = describeByteOffset(i);
    assert.ok(info.field.length > 0, `offset ${i} missing field`);
    assert.ok(info.description.length > 20, `offset ${i} description too short`);
  }
  assert.ok(REPORT_MEMORY_MAP.length >= 15);
});
