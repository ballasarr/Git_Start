import { File, Paths } from 'expo-file-system';
import { relativeToBase, rebaseOnto } from '@/lib/paths';

/**
 * Recordings are stored as paths relative to the app's document directory: iOS changes the
 * absolute container path across app updates, which would orphan absolute URIs saved in SQLite.
 */
export function toStoredAudioPath(uri: string): string {
  return relativeToBase(uri, Paths.document.uri);
}

/** Resolves a stored path (relative, or a legacy absolute URI) to a playable file:// URI. */
export function resolveAudioUri(stored: string): string {
  const resolved = rebaseOnto(stored, Paths.document.uri);
  if (resolved.primary === resolved.fallback) return resolved.primary;
  return new File(resolved.primary).exists ? resolved.primary : resolved.fallback;
}

export function deleteAudioFile(stored: string | null): void {
  if (!stored) return;
  try {
    const file = new File(resolveAudioUri(stored));
    if (file.exists) file.delete();
  } catch {
    // Best effort: a missing file is fine.
  }
}

export function audioFileExists(stored: string): boolean {
  try {
    return new File(resolveAudioUri(stored)).exists;
  } catch {
    return false;
  }
}
