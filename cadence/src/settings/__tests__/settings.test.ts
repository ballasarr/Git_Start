import { DEFAULT_SETTINGS, isSettingKey, settingsFromRows, validateSetting } from '../settings';

describe('settingsFromRows', () => {
  it('returns defaults when nothing is stored', () => {
    expect(settingsFromRows([])).toEqual(DEFAULT_SETTINGS);
  });

  it('applies valid stored values', () => {
    expect(
      settingsFromRows([
        { key: 'labSeconds', value: '30' },
        { key: 'sttModel', value: '"whisper-1"' },
        { key: 'sttModelResolved', value: 'null' },
      ]),
    ).toEqual({ ...DEFAULT_SETTINGS, labSeconds: 30, sttModel: 'whisper-1' });
  });

  it('ignores unknown keys, bad JSON and invalid values', () => {
    expect(
      settingsFromRows([
        { key: 'unknown', value: '1' },
        { key: 'labSeconds', value: '{oops' },
        { key: 'language', value: '"english"' },
        { key: 'sttModel', value: '""' },
      ]),
    ).toEqual(DEFAULT_SETTINGS);
  });
});

describe('validateSetting / isSettingKey', () => {
  it('validates per key', () => {
    expect(validateSetting('labSeconds', 60)).toBe(true);
    expect(validateSetting('labSeconds', 61)).toBe(false);
    expect(validateSetting('language', 'en')).toBe(true);
    expect(isSettingKey('labSeconds')).toBe(true);
    expect(isSettingKey('toString')).toBe(false);
  });
});
