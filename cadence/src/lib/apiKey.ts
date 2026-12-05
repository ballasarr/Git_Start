/** Shows enough of a key to recognise it without exposing it: "sk-proj…a1B2". */
export function maskApiKey(key: string): string {
  const k = key.trim();
  if (k.length <= 10) return '•'.repeat(k.length);
  const prefix = k.startsWith('sk-proj-') ? 'sk-proj' : k.slice(0, 3);
  return `${prefix}…${k.slice(-4)}`;
}

/** Light sanity check before saving; the API is the real judge. */
export function looksLikeOpenAIKey(key: string): boolean {
  return /^sk-[A-Za-z0-9_-]{20,}$/.test(key.trim());
}
