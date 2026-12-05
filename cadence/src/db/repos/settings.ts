import { settingsFromRows, validateSetting, type SettingKey, type Settings } from '@/settings/settings';
import type { Db } from '../types';

export async function loadSettings(db: Db): Promise<Settings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    'SELECT key, value FROM settings',
    [],
  );
  return settingsFromRows(rows);
}

export async function saveSetting<K extends SettingKey>(
  db: Db,
  key: K,
  value: Settings[K],
): Promise<void> {
  if (!validateSetting(key, value)) {
    throw new Error(`Invalid value for setting "${key}"`);
  }
  await db.runAsync(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    [key, JSON.stringify(value)],
  );
}
