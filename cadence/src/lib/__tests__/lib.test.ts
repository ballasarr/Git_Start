import { looksLikeOpenAIKey, maskApiKey } from '../apiKey';
import { rebaseOnto, relativeToBase } from '../paths';
import { countWords, formatClock, localDay } from '../time';

describe('time', () => {
  it('localDay uses device-local calendar fields', () => {
    expect(localDay(new Date(2026, 0, 3, 23, 59))).toBe('2026-01-03');
    expect(localDay(new Date(2026, 11, 31, 0, 0))).toBe('2026-12-31');
  });

  it('formatClock renders m:ss and clamps negatives', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(65_999)).toBe('1:05');
    expect(formatClock(600_000)).toBe('10:00');
    expect(formatClock(-5)).toBe('0:00');
  });

  it('countWords ignores punctuation-only tokens and extra whitespace', () => {
    expect(countWords('')).toBe(0);
    expect(countWords('  Revenue was up — 12% — year over year.  ')).toBe(7);
    expect(countWords("Um, I think we're on track")).toBe(6);
  });
});

describe('paths', () => {
  const base = 'file:///var/mobile/Containers/Data/Application/AAA/Documents/';

  it('stores paths relative to the documents directory', () => {
    expect(relativeToBase(`${base}ExpoAudio/lab-1.m4a`, base)).toBe('ExpoAudio/lab-1.m4a');
    expect(relativeToBase(`${base}ExpoAudio/lab-1.m4a`, base.slice(0, -1))).toBe('ExpoAudio/lab-1.m4a');
  });

  it('treats /private/var and /var as the same iOS directory', () => {
    const priv = 'file:///private/var/mobile/Containers/Data/Application/AAA/Documents/ExpoAudio/x.m4a';
    expect(relativeToBase(priv, base)).toBe('ExpoAudio/x.m4a');
  });

  it('leaves files outside the base untouched', () => {
    expect(relativeToBase('file:///tmp/x.m4a', base)).toBe('file:///tmp/x.m4a');
  });

  it('resolves relative paths under the current base, and re-roots legacy absolute URIs', () => {
    const newBase = 'file:///var/mobile/Containers/Data/Application/BBB/Documents/';
    expect(rebaseOnto('ExpoAudio/x.m4a', newBase)).toEqual({
      primary: `${newBase}ExpoAudio/x.m4a`,
      fallback: `${newBase}ExpoAudio/x.m4a`,
    });
    expect(rebaseOnto(`${base}ExpoAudio/x.m4a`, newBase)).toEqual({
      primary: `${base}ExpoAudio/x.m4a`,
      fallback: `${newBase}ExpoAudio/x.m4a`,
    });
  });
});

describe('apiKey', () => {
  it('masks keys', () => {
    expect(maskApiKey('sk-proj-abcdefghijklmnopqrstuvwxyz1234')).toBe('sk-proj…1234');
    expect(maskApiKey('sk-abcdefghijklmnopqrstuvwxyz9876')).toBe('sk-…9876');
    expect(maskApiKey('short')).toBe('•••••');
  });

  it('sanity-checks key shape', () => {
    expect(looksLikeOpenAIKey(' sk-proj-abcdefghijklmnopqrstuvwxyz_12-34 ')).toBe(true);
    expect(looksLikeOpenAIKey('sk-short')).toBe(false);
    expect(looksLikeOpenAIKey('pk-abcdefghijklmnopqrstuvwxyz')).toBe(false);
  });
});
