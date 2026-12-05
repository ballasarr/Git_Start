import * as SecureStore from 'expo-secure-store';

const API_KEY = 'openai_api_key';

/**
 * AFTER_FIRST_UNLOCK (not the default WHEN_UNLOCKED): the key must be readable while the phone
 * is locked in a pocket, which is exactly when the walk session calls the API.
 */
const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
};

let cached: string | null | undefined;

export async function getApiKey(): Promise<string | null> {
  if (cached !== undefined) return cached;
  cached = (await SecureStore.getItemAsync(API_KEY, OPTIONS)) ?? null;
  return cached;
}

export async function setApiKey(value: string): Promise<void> {
  const trimmed = value.trim();
  await SecureStore.setItemAsync(API_KEY, trimmed, OPTIONS);
  cached = trimmed;
}

export async function clearApiKey(): Promise<void> {
  await SecureStore.deleteItemAsync(API_KEY, OPTIONS);
  cached = null;
}
