import { getRecordingPermissionsAsync, requestNotificationPermissionsAsync, requestRecordingPermissionsAsync } from 'expo-audio';
import { Platform } from 'react-native';

/** Must be called while the app is in the foreground (OS permission prompts need the UI). */
export async function ensureMicPermission(): Promise<boolean> {
  const current = await getRecordingPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const result = await requestRecordingPermissionsAsync();
  return result.granted;
}

/**
 * Android 13+: lets the background-recording notification show. Recording works without it, but
 * the user should be able to see (and stop) a mic that is live while the phone is locked.
 */
export async function ensureNotificationPermission(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await requestNotificationPermissionsAsync();
  } catch {
    // Non-fatal: recording proceeds without a visible notification.
  }
}
