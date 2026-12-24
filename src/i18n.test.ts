import test from 'node:test';
import assert from 'node:assert/strict';
import {
  describeByteOffsetEn,
  formatTemplate,
  MEMORY_MAP_EN,
  PRESET_TEXT_EN,
  RGB_MODES_EN,
  SENSOR_NOTES_EN,
  TRANSLATIONS,
} from './i18n';
import {
  getBuiltinPresets,
  REPORT_MEMORY_MAP,
  RGB_MODES,
  SENSOR_EMPIRICAL_NOTES,
} from './driver/protocol';

test('RU and EN translation tables have identical keys and non-empty strings', () => {
  const ruKeys = Object.keys(TRANSLATIONS.ru).sort();
  const enKeys = Object.keys(TRANSLATIONS.en).sort();
  assert.deepEqual(enKeys, ruKeys);
  for (const key of ruKeys as Array<keyof typeof TRANSLATIONS.ru>) {
    assert.ok(TRANSLATIONS.ru[key].length > 0, `Empty RU key: ${key}`);
    assert.ok(TRANSLATIONS.en[key].length > 0, `Empty EN key: ${key}`);
  }
});

test('EN protocol metadata covers all RGB modes, presets, sensor notes, and bytes 0..64', () => {
  for (const mode of RGB_MODES) {
    assert.ok(RGB_MODES_EN[mode.code], `Missing EN RGB mode ${mode.code}`);
  }
  for (const preset of getBuiltinPresets()) {
    assert.ok(PRESET_TEXT_EN[preset.id], `Missing EN preset ${preset.id}`);
  }
  for (const note of SENSOR_EMPIRICAL_NOTES) {
    assert.ok(SENSOR_NOTES_EN[note.mask], `Missing EN sensor note ${note.mask}`);
  }
  for (const row of REPORT_MEMORY_MAP) {
    assert.ok(MEMORY_MAP_EN[row.range], `Missing EN memory map row ${row.range}`);
  }
  for (let i = 0; i < 65; i++) {
    const info = describeByteOffsetEn(i);
    assert.ok(info.field.length > 0, `EN byte ${i} missing field`);
    assert.ok(info.description.length > 15, `EN byte ${i} description too short`);
  }
});

test('formatTemplate substitutes placeholders cleanly', () => {
  assert.equal(formatTemplate('Changed bytes: {count}', { count: 4 }), 'Changed bytes: 4');
});
