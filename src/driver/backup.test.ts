import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBackupFilename,
  createBackupRecord,
  hasMatchingBackup,
  parseBackupJson,
  serializeBackupJson,
} from './backup';
import { hexToBytes, ORIGINAL_SNAPSHOT_HEX, PREFERRED_SENSOR_TEST_HEX } from './protocol';

test('createBackupRecord captures 65-byte snapshot, checksum, and summary', () => {
  const raw = hexToBytes(ORIGINAL_SNAPSHOT_HEX);
  const fixedDate = new Date('2026-12-23T12:30:45.000Z');
  const backup = createBackupRecord(raw, 'Перед настройкой', 'manual', fixedDate);

  assert.equal(backup.label, 'Перед настройкой');
  assert.equal(backup.source, 'manual');
  assert.equal(backup.checksumHex, '0x8A');
  assert.equal(backup.summary.dpi, 1600);
  assert.equal(backup.summary.pollingHz, 1000);
  assert.equal(backup.summary.sensorHex, '0x31');
  assert.equal(backup.summary.lodHex, '0xFF');
  assert.equal(backup.createdAt, '2026-12-23T12:30:45.000Z');
  assert.equal(buildBackupFilename(backup, 'json'), 'aj139-backup-2026-12-23-12-30-45.json');
  assert.equal(buildBackupFilename(backup, 'hex'), 'aj139-backup-2026-12-23-12-30-45.hex');
});

test('hasMatchingBackup ignores volatile battery byte 55 and checksum byte 4', () => {
  const base = hexToBytes(PREFERRED_SENSOR_TEST_HEX);
  const backup = createBackupRecord(base, 'Базовый', 'auto-connect');

  const batteryChanged = new Uint8Array(base);
  batteryChanged[55] = 0x2a; // battery dropped
  batteryChanged[4] = 0x00; // checksum changed

  const sensorChanged = new Uint8Array(base);
  sensorChanged[51] = 0x00;

  assert.equal(hasMatchingBackup([backup], base), true);
  assert.equal(hasMatchingBackup([backup], batteryChanged), true);
  assert.equal(hasMatchingBackup([backup], sensorChanged), false);
  assert.equal(hasMatchingBackup([], base), false);
});

test('serializeBackupJson and parseBackupJson round-trip safely', () => {
  const raw = hexToBytes(PREFERRED_SENSOR_TEST_HEX);
  const backup = createBackupRecord(raw, 'Тест 0x21', 'manual', new Date('2026-12-23T14:00:00.000Z'));
  const json = serializeBackupJson(backup);
  const restored = parseBackupJson(json);

  assert.equal(restored.label, 'Тест 0x21');
  assert.equal(restored.source, 'import');
  assert.equal(restored.rawReport65Hex, backup.rawReport65Hex);
  assert.equal(restored.summary.sensorHex, '0x21');
  assert.equal(restored.summary.lodHex, '0x02');
});

test('parseBackupJson rejects invalid JSON, wrong length, and wrong header', () => {
  assert.throws(() => parseBackupJson('{broken'), /JSON/);
  assert.throws(() => parseBackupJson('{}'), /rawReport65Hex/);
  assert.throws(() => parseBackupJson(JSON.stringify({ rawReport65Hex: '00 AA 0E' })), /65 байт/);

  const badHeader = hexToBytes(ORIGINAL_SNAPSHOT_HEX);
  badHeader[2] = 0x30;
  const badHex = Array.from(badHeader)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join(' ');
  assert.throws(() => parseBackupJson(JSON.stringify({ rawReport65Hex: badHex })), /00 AA 0E/);
});
