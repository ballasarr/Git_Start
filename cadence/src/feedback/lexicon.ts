/**
 * Filler and hedge detection on a transcript. Pure module, tested in plain Node.
 *
 * Transcription keeps fillers only when asked to (VERBATIM_PROMPT); even then, "like" and
 * "you know" are often real words. Ambiguous phrases count only in their filler form, which
 * transcripts mark with commas: "it was, like, huge" counts; "I like the plan" does not.
 */

export interface Pattern {
  /** The label shown and spoken in feedback. */
  label: string;
  pattern: RegExp;
  /** Skip a match when the text just before it matches this (e.g. "feel" before "like,"). */
  notAfter?: RegExp;
}

const word = (w: string) => new RegExp(`\\b${w}\\b`, 'gi');

export const FILLERS: readonly Pattern[] = [
  { label: 'um', pattern: /\b(?:um+|uhm+|erm+)\b/gi },
  { label: 'uh', pattern: /\b(?:uh+|er+|ah+)\b/gi },
  { label: 'hmm', pattern: /\b(?:hmm+|mm+)\b/gi },
  // Filler "like" is set off by a comma; "I feel like, …" is a hedge, counted there instead.
  { label: 'like', pattern: /\blike,/gi, notAfter: /\b(?:feel|felt|looks?|seems?)\s+$/i },
  { label: 'you know', pattern: /\byou know(?=\s*[,.?!]|\s*$)/gi },
  { label: 'I mean', pattern: /\bI mean,/gi },
  { label: 'basically', pattern: word('basically') },
  { label: 'literally', pattern: word('literally') },
  // "So," opening a sentence. A plain "so" mid-sentence is a conjunction.
  { label: 'so', pattern: /(?:^|[.?!]\s+)so,/gi },
  { label: 'okay so', pattern: /(?:^|[.?!]\s+)(?:okay|ok|alright|right),?\s+so\b/gi },
];

export const HEDGES: readonly Pattern[] = [
  { label: 'just', pattern: /\bjust\b(?!\s+(?:in time|as|because|cause|now)\b)/gi },
  { label: 'kind of', pattern: word('kind of') },
  { label: 'sort of', pattern: word('sort of') },
  { label: 'I think', pattern: word('I think') },
  { label: 'I guess', pattern: word('I guess') },
  { label: 'I feel like', pattern: word('I feel like') },
  { label: 'I believe', pattern: word('I believe') },
  { label: "I'm not sure", pattern: /\bI(?:'m| am) not (?:sure|certain)\b/gi },
  { label: 'maybe', pattern: word('maybe') },
  { label: 'perhaps', pattern: word('perhaps') },
  { label: 'probably', pattern: word('probably') },
  { label: 'possibly', pattern: word('possibly') },
  { label: 'hopefully', pattern: word('hopefully') },
  { label: 'might', pattern: word('might') },
  { label: 'a little bit', pattern: word('a little bit') },
  { label: 'somewhat', pattern: word('somewhat') },
  { label: 'pretty much', pattern: word('pretty much') },
  { label: 'sorry', pattern: word('sorry') },
  { label: 'try to', pattern: word('(?:try|trying) to') },
];

export interface LexiconCount {
  total: number;
  /** Label → count, only labels that occurred, in lexicon order. */
  breakdown: Record<string, number>;
}

/** Curly quotes to straight, so "I’m" matches "I'm". */
export function normalizeTranscript(text: string): string {
  return text.replace(/[‘’ʼ]/g, "'").replace(/[“”]/g, '"');
}

export function countPatterns(text: string, patterns: readonly Pattern[]): LexiconCount {
  const normalized = normalizeTranscript(text);
  const breakdown: Record<string, number> = {};
  let total = 0;
  for (const { label, pattern, notAfter } of patterns) {
    let n = 0;
    for (const match of normalized.matchAll(pattern)) {
      if (notAfter && notAfter.test(normalized.slice(Math.max(0, match.index - 20), match.index))) continue;
      n += 1;
    }
    if (n > 0) {
      breakdown[label] = (breakdown[label] ?? 0) + n;
      total += n;
    }
  }
  return { total, breakdown };
}

export const countFillers = (text: string) => countPatterns(text, FILLERS);
export const countHedges = (text: string) => countPatterns(text, HEDGES);

/** The most frequent labels, most frequent first: "um (4), like (2)". */
export function topLabels(count: LexiconCount, n = 2): { label: string; count: number }[] {
  return Object.entries(count.breakdown)
    .map(([label, c]) => ({ label, count: c }))
    .sort((a, b) => b.count - a.count)
    .slice(0, n);
}
