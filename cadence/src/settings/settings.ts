/**
 * Typed app settings with defaults. Stored as JSON values in the `settings` table.
 * Pure module (no React Native imports) so it can be unit tested.
 */

/** 'auto' = try the STT candidates in order and remember the first one the API accepts. */
export type SttModelSetting = 'auto' | string;

export interface Settings {
  /** Transcription model id, or 'auto'. */
  sttModel: SttModelSetting;
  /** The model 'auto' last resolved to; tried first next time. */
  sttModelResolved: string | null;
  /** ISO-639-1 language hint for transcription. */
  language: string;
  /** Length of the Phase 1 locked-screen mic check, in seconds. */
  labSeconds: 30 | 60 | 90;
  // Phase 2+ settings (session length, silence threshold, voice) are added with their features.
}

export const DEFAULT_SETTINGS: Settings = {
  sttModel: 'auto',
  sttModelResolved: null,
  language: 'en',
  labSeconds: 60,
};

export type SettingKey = keyof Settings;

const VALIDATORS: { [K in SettingKey]: (v: unknown) => v is Settings[K] } = {
  sttModel: (v): v is string => typeof v === 'string' && v.trim().length > 0,
  sttModelResolved: (v): v is string | null => v === null || (typeof v === 'string' && v.length > 0),
  language: (v): v is string => typeof v === 'string' && /^[a-z]{2}$/.test(v),
  labSeconds: (v): v is 30 | 60 | 90 => v === 30 || v === 60 || v === 90,
};

export function isSettingKey(key: string): key is SettingKey {
  return Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS, key);
}

/**
 * Builds a Settings object from stored key/JSON-value rows. Unknown keys, unparsable JSON and
 * invalid values fall back to defaults so a bad row can never brick the app.
 */
export function settingsFromRows(rows: { key: string; value: string }[]): Settings {
  const result: Settings = { ...DEFAULT_SETTINGS };
  for (const { key, value } of rows) {
    if (!isSettingKey(key)) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(value);
    } catch {
      continue;
    }
    if (VALIDATORS[key](parsed)) {
      (result as unknown as Record<string, unknown>)[key] = parsed;
    }
  }
  return result;
}

export function validateSetting<K extends SettingKey>(key: K, value: unknown): value is Settings[K] {
  return VALIDATORS[key](value);
}
