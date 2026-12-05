#!/usr/bin/env node
// Generates the app's audio cues as small 16-bit mono WAV files in assets/sounds/.
// Deterministic: re-running produces byte-identical files. Run with `npm run sounds`.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SAMPLE_RATE = 22050;
const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'sounds');

/** A tone: frequency (Hz), duration (s), gain (0..1). freq 0 = silence. */
function tone(freq, seconds, gain = 0.5) {
  const n = Math.round(seconds * SAMPLE_RATE);
  const out = new Float32Array(n);
  const attack = Math.min(0.01 * SAMPLE_RATE, n / 4);
  const release = Math.min(0.06 * SAMPLE_RATE, n / 2);
  for (let i = 0; i < n; i++) {
    if (freq === 0) break;
    const env = Math.min(1, i / attack, (n - i) / release);
    // Fundamental plus a soft octave partial for a warmer, bell-like timbre.
    const t = i / SAMPLE_RATE;
    const s = Math.sin(2 * Math.PI * freq * t) * 0.85 + Math.sin(4 * Math.PI * freq * t) * 0.15;
    out[i] = s * env * gain;
  }
  return out;
}

function concat(...parts) {
  const total = parts.reduce((sum, p) => sum + p.length, 0);
  const out = new Float32Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

function toWav(samples) {
  const dataBytes = samples.length * 2;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * 2, 28); // byte rate
  buf.writeUInt16LE(2, 32); // block align
  buf.writeUInt16LE(16, 34); // bits per sample
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  return buf;
}

const gap = (s) => tone(0, s);

const SOUNDS = {
  // "Start speaking": rising perfect fifth.
  'cue-start': concat(tone(587.33, 0.13), gap(0.03), tone(880, 0.22)),
  // "Stop / answer received": falling fifth.
  'cue-stop': concat(tone(880, 0.13), gap(0.03), tone(587.33, 0.22)),
  // "Done / success": soft major arpeggio.
  'cue-done': concat(tone(523.25, 0.1, 0.4), tone(659.25, 0.1, 0.4), tone(783.99, 0.25, 0.4)),
  // "Something went wrong": two low pulses.
  'cue-error': concat(tone(311.13, 0.16), gap(0.08), tone(311.13, 0.22)),
  // Keep-alive bed: one second of digital silence, looped while a run is active so the
  // OS keeps the audio session (iOS) and media foreground service (Android) alive.
  'silence-1s': gap(1.0),
};

mkdirSync(OUT_DIR, { recursive: true });
for (const [name, samples] of Object.entries(SOUNDS)) {
  const file = join(OUT_DIR, `${name}.wav`);
  writeFileSync(file, toWav(samples));
  console.log(`wrote ${file} (${(samples.length / SAMPLE_RATE).toFixed(2)}s)`);
}
