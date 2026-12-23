/* Kumquat Cove: every sound is synthesised here. Nothing is loaded. */
'use strict';
const Sound = {
  ctx: null, sfx: true, music: true, eng: [],
  start() { // must run inside a tap on iPhone
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      const c = this.ctx = new AC(); this.out = c.createGain(); this.out.gain.value = .5; this.out.connect(c.destination);
      this.mus = c.createGain(); this.mus.gain.value = this.music ? .32 : 0; this.mus.connect(this.out);
      const n = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
      this.next = c.currentTime + .1; this.step = 0; c.resume();
    } catch (e) { this.ctx = null; }
  },
  tone(f, len = .15, type = 'triangle', vol = .3, to = f, when = 0, bus) {
    if (!this.ctx || (!bus && !this.sfx)) return; const c = this.ctx, t = (bus ? when : c.currentTime + when), o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g).connect(bus || this.out); o.start(t); o.stop(t + len + .02);
  },
  hiss(len = .3, freq = 900, vol = .3, bus, when) {
    if (!this.ctx || (!bus && !this.sfx)) return; const c = this.ctx, t = when || c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    s.connect(f).connect(g).connect(bus || this.out); s.start(t, Math.random() * .5); s.stop(t + len);
  },
  coin() { this.tone(988, .07, 'square', .07); this.tone(1319, .16, 'square', .07, 1319, .06); },
  fruit() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, .18, 'triangle', .3, f, i * .07)); },
  win() { [392, 523, 659, 784, 659, 1047].forEach((f, i) => this.tone(f, .24, 'triangle', .32, f, i * .1)); },
  bonk(v = 1) { this.tone(190, .16, 'sine', .4 * v, 70); this.hiss(.08, 500, .2 * v); },
  pop() { this.tone(320, .1, 'sine', .3, 760); },
  jump() { this.tone(260, .2, 'sine', .3, 620); },
  splash() { this.hiss(.7, 700, .5); this.tone(500, .4, 'sine', .15, 120); },
  spray() { this.hiss(.12, 2600, .07); },
  sad() { this.tone(330, .25, 'triangle', .3, 300); this.tone(247, .4, 'triangle', .3, 210, .22); },
  beep(hi) { this.tone(hi ? 1047 : 523, hi ? .4 : .16, 'square', .1); },
  goose() { this.tone(330, .13, 'sawtooth', .2, 250); this.tone(300, .2, 'sawtooth', .2, 210, .15); },
  horn(id) {
    if (id === 'scoops') [784, 659, 784, 880, 784, 659].forEach((f, i) => this.tone(f, .2, 'sine', .3, f, i * .13));
    else if (id === 'stomper') { this.tone(110, .6, 'sawtooth', .2); this.tone(138, .6, 'sawtooth', .2); }
    else if (id === 'comet') { this.tone(587, .3, 'square', .08); this.tone(740, .3, 'square', .08); }
    else { this.tone(392, .25, 'square', .1); this.tone(494, .25, 'square', .1); }
  },
  engine(i, speed, on, big) {
    if (!this.ctx) return; let e = this.eng[i];
    if (!e) { const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o2.type = 'triangle'; f.type = 'lowpass'; f.frequency.value = 320; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g).connect(this.out); o.start(); o2.start(); e = this.eng[i] = { o, o2, f, g }; }
    const t = this.ctx.currentTime, b = (big ? 38 : 56) + speed * (big ? 2.4 : 3.6); e.o.frequency.setTargetAtTime(b, t, .06); e.o2.frequency.setTargetAtTime(b * 1.5, t, .06); e.f.frequency.setTargetAtTime(240 + speed * 18, t, .08); e.g.gain.setTargetAtTime(on && this.sfx ? .09 + speed * .0016 : 0, t, .1);
  },
  quiet() { this.eng.forEach(e => e && e.g.gain.setTargetAtTime(0, this.ctx.currentTime, .05)); },
  setMusic(on) { this.music = on; if (this.ctx) this.mus.gain.setTargetAtTime(on ? .32 : 0, this.ctx.currentTime, .1); },
  tick() { // little island groove, written as it goes from a chord loop
    if (!this.ctx || this.ctx.state !== 'running') return; if (this.next < this.ctx.currentTime - .5) this.next = this.ctx.currentTime + .05;
    while (this.next < this.ctx.currentTime + .25) {
      const s = this.step++, t = this.next + (s % 2 ? .02 : 0), bar = Math.floor(s / 16) % 8, q = s % 16, root = [220, 174.6, 261.6, 196, 220, 146.8, 174.6, 196][bar], min = [1, 0, 0, 0, 1, 1, 0, 0][bar], third = min ? 1.189 : 1.26, M = this.mus;
      if (this.music) {
        if (q === 0 || q === 6 || q === 10) this.tone(root / 2, .26, 'triangle', .5, root / 2, t, M);
        if (q % 4 === 2) for (const m of [1, third, 1.498]) this.tone(root * m, .09, 'square', .055, root * m, t, M);
        if (q % 8 === 4) this.hiss(.1, 1800, .22, M, t); if (q % 2 === 0) this.hiss(.03, 6000, .1, M, t); if (q % 8 === 0) this.tone(120, .12, 'sine', .6, 45, t, M);
        const pent = [1, 1.122, third, 1.498, 1.682, 2], h = Math.sin(s * 12.9898 + bar * 3.1) * 43758.5453, rnd = h - Math.floor(h);
        if (Math.floor(s / 128) % 2 && (q % 3 === 0) && rnd < .75) { const f = root * 2 * pent[Math.floor(rnd * 8) % 6]; this.tone(f, .3, 'sine', .2, f, t, M); }
      }
      this.next += .134;
    }
  }
};
