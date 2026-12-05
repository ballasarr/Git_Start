/** Pure path helpers for stored recording locations (see src/audio/files.ts). */

const withSlash = (base: string) => (base.endsWith('/') ? base : `${base}/`);
const isAbsoluteUri = (p: string) => /^[a-z][a-z0-9+.-]*:\/\//i.test(p) || p.startsWith('/');

/** Path of `uri` relative to `base` if it lives under it; otherwise `uri` unchanged. */
export function relativeToBase(uri: string, base: string): string {
  const b = withSlash(base);
  if (uri.startsWith(b)) return uri.slice(b.length);
  // iOS sometimes reports /private/var/... for the same /var/... directory.
  const alt = b.replace('file:///private/var/', 'file:///var/');
  const u = uri.replace('file:///private/var/', 'file:///var/');
  if (u.startsWith(alt)) return u.slice(alt.length);
  return uri;
}

/**
 * Where a stored path should be now. Relative paths resolve under `base`. For a legacy absolute
 * URI, `primary` is the URI itself and `fallback` re-roots its last two segments (folder/file)
 * under `base`, recovering files after the app container moved.
 */
export function rebaseOnto(stored: string, base: string): { primary: string; fallback: string } {
  const b = withSlash(base);
  if (!isAbsoluteUri(stored)) {
    const full = b + stored;
    return { primary: full, fallback: full };
  }
  const tail = stored.split('/').filter(Boolean).slice(-2).join('/');
  return { primary: stored, fallback: b + tail };
}
