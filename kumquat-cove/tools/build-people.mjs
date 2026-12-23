// Slims Rocketbox avatars (MIT, (c) 2020 Microsoft) to ~25 bones, one atlas, quantised arrays. Input: FBX2glTF output.
// node build-people.mjs <glbDir> <animDir> <out.json>
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptSimplifier } from 'meshoptimizer'; import fs from 'fs';
const [, , GLB, ANIM, OUT] = process.argv, io = new NodeIO().registerExtensions(ALL_EXTENSIONS); await MeshoptSimplifier.ready;
const CAST = { pip: ['Male_Adult_01', 1], moss: ['Male_Adult_12', 1], bao: ['Male_Adult_09', 1], dot: ['Female_Adult_17', 1], gus: ['Male_Adult_05', 1], rory: ['Female_Adult_12', 1], a: ['Female_Adult_01'], b: ['Female_Adult_06'], c: ['Female_Adult_09'], d: ['Male_Adult_03'], e: ['Male_Adult_04'], f: ['Male_Adult_14'], g: ['Female_Adult_05'], h: ['Male_Adult_02'], i: ['Female_Adult_03'] };
const DROP = /Eye|Lip|Jaw|Brow|Cheek|Nose|Mouth|Tongue|Finger|Nub|Footsteps|Masseter|Caninus|Lid|Forehead|Chin/i, b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64'), r4 = v => Math.round(v * 1e4) / 1e4;
// atlas is 1.5 x 1: body fills the left square, head and hair-alpha the two right quarters
const CELL = { body: [0, 0, 2 / 3, 1], head: [2 / 3, 0, 1 / 3, .5], opacity: [2 / 3, .5, 1 / 3, .5] }; const people = {};
for (const [id, [file, hero]] of Object.entries(CAST)) {
  const doc = await io.read(`${GLB}/${file}.glb`), root = doc.getRoot(), nodes = root.listNodes(), parent = new Map(); nodes.forEach(n => n.listChildren().forEach(c => parent.set(c, n)));
  const skin = root.listSkins()[0], joints = skin.listJoints(), ibm = skin.getInverseBindMatrices(), keep = [], ok = n => /^Bip01/.test(n.getName()) && !DROP.test(n.getName());
  (function walk(n) { if (ok(n)) keep.push(n); n.listChildren().forEach(walk); })(nodes.find(n => n.getName() === 'Bip01')); const kidx = n => { while (n && !keep.includes(n)) n = parent.get(n); return n ? keep.indexOf(n) : 0; };
  const bones = keep.map(n => { const j = joints.indexOf(n); return { n: n.getName().replace('Bip01 ', '').replace('Bip01', 'Root'), p: keep.indexOf(parent.get(n)), t: n.getTranslation().map(r4), q: n.getRotation().map(r4), m: j < 0 ? null : Array.from(ibm.getElement(j, [])).map(r4) }; });
  const P = [], N = [], U = [], J = [], W = []; let I = [], wrapU = 0;
  for (const prim of root.listMeshes().flatMap(m => m.listPrimitives())) {
    const kind = prim.getMaterial().getName().split('_').pop(), c = CELL[kind], g = s => prim.getAttribute(s), base = P.length / 3, n = g('POSITION').getCount(), e = [];
    if (!c) throw new Error(kind);
    for (let i = 0; i < n; i++) {
      P.push(...g('POSITION').getElement(i, e)); N.push(...g('NORMAL').getElement(i, e)); let [u, v] = g('TEXCOORD_0').getElement(i, []); if (u < -.001 || u > 1.001 || v < -.001 || v > 1.001) wrapU++; u = u - Math.floor(u - 1e-6); v = v - Math.floor(v - 1e-6); U.push(c[0] + u * c[2], c[1] + v * c[3]);
      const js = g('JOINTS_0').getElement(i, []), ws = g('WEIGHTS_0').getElement(i, []), acc = new Map(); js.forEach((j, k) => { if (ws[k] > 0) { const q = kidx(joints[j]); acc.set(q, (acc.get(q) || 0) + ws[k]); } }); const l = [...acc].sort((a, b) => b[1] - a[1]).slice(0, 4), t = l.reduce((a, b) => a + b[1], 0) || 1; for (let k = 0; k < 4; k++) { J.push(l[k] ? l[k][0] : 0); W.push(l[k] ? Math.round(l[k][1] / t * 255) : 0); }
    }
    let idx = Uint32Array.from(prim.getIndices().getArray()); if (!hero && kind !== 'opacity') { const pos = Float32Array.from(P.slice(base * 3)); idx = MeshoptSimplifier.simplify(idx, pos, 3, Math.floor(idx.length * .42 / 3) * 3, .02, ['LockBorder'])[0]; }
    for (const i of idx) I.push(i + base);
  }
  const map = new Map(), order = []; I = I.map(i => { if (!map.has(i)) { map.set(i, order.length); order.push(i); } return map.get(i); }); const pick = (a, n) => order.flatMap(i => a.slice(i * n, i * n + n));
  people[id] = { f: file, sex: file[0], n: order.length, bones, pos: b64(Int16Array.from(pick(P, 3).map(v => Math.round(v * 12000)))), nor: b64(Int8Array.from(pick(N, 3).map(v => Math.round(v * 127)))), uv: b64(Uint16Array.from(pick(U, 2).map(v => Math.round(Math.min(1, Math.max(0, v)) * 65535)))), jt: b64(Uint8Array.from(pick(J, 4))), wt: b64(Uint8Array.from(pick(W, 4))), idx: b64(Uint16Array.from(I)) };
  console.log(id, file, 'bones', bones.length, 'verts', order.length, 'tris', I.length / 3, 'uv out of range', wrapU, 'height', Math.max(...P.filter((_, i) => i % 3 === 1)).toFixed(2));
}
const FPS = 15, CLIPS = { walk: 'walk_neutral_01', run: 'run_neutral_01', idle: 'idle_neutral_01', sit: 'sit_chair_idle_neutral_01', wave: 'wave_01' }, anim = { M: {}, F: {} };
const slerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = d < 0 ? -1 : 1; const o = a.map((v, i) => v * (1 - t) + b[i] * s * t), l = Math.hypot(...o); return o.map(v => v / l); };
for (const sex of ['M', 'F']) for (const [name, f] of Object.entries(CLIPS)) {
  const doc = await io.read(`${ANIM}/${sex.toLowerCase()}_${f}.glb`), a = doc.getRoot().listAnimations()[0], tr = {}; let dur = 0;
  for (const ch of a.listChannels()) { const n = ch.getTargetNode().getName(), p = ch.getTargetPath(), s = ch.getSampler(); if (!/^Bip01/.test(n) || DROP.test(n) || (p !== 'rotation' && !(p === 'translation' && n === 'Bip01'))) continue; const T = s.getInput().getArray(), o = s.getOutput(); dur = Math.max(dur, T[T.length - 1]); tr[n.replace('Bip01 ', '').replace('Bip01', 'Root') + (p === 'translation' ? '.t' : '')] = { T, get: i => o.getElement(i, []), step: s.getInterpolation() }; }
  for (const n of doc.getRoot().listNodes()) { const q = n.getName(); if (/^Bip01/.test(q) && !DROP.test(q)) { const k = q.replace('Bip01 ', '').replace('Bip01', 'Root'); if (!tr[k]) tr[k] = { T: [0], get: () => n.getRotation() }; if (k === 'Root' && !tr['Root.t']) tr['Root.t'] = { T: [0], get: () => n.getTranslation() }; } }
  const at = (t, x) => { let i = 0; while (i < t.T.length - 1 && t.T[i + 1] <= x) i++; if (i >= t.T.length - 1) return t.get(t.T.length - 1); const u = (x - t.T[i]) / (t.T[i + 1] - t.T[i]), A = t.get(i), B = t.get(i + 1); return A.length === 4 ? slerp(A, B, u) : A.map((v, k) => v + (B[k] - v) * u); };
  if (name === 'idle') dur = Math.min(dur, 8); if (name === 'sit') dur = 0; const n = Math.max(1, Math.round(dur * FPS)), keys = Object.keys(tr).filter(k => k !== 'Root.t'), rot = {}; let pos = [], drift = [];
  for (const k of keys) { const v = []; for (let i = 0; i < n; i++) { const x = i / n * dur; let q = at(tr[k], x); if (name === 'idle' && x > dur - 1) q = slerp(q, at(tr[k], 0), x - dur + 1); v.push(...q.map(w => Math.round(w * 32767))); } rot[k] = b64(Int16Array.from(v)); }
  for (let i = 0; i < n; i++) { const q = at(tr['Root.t'], i / n * dur); pos.push(...q.map(r4)); } drift = [at(tr['Root.t'], 0), at(tr['Root.t'], dur)].map(v => v.map(w => +w.toFixed(2)));
  anim[sex][name] = { n, dur: r4(dur), rot, pos }; console.log(sex, name, 'frames', n, 'dur', dur.toFixed(2), 'root', JSON.stringify(drift));
}
fs.writeFileSync(OUT, JSON.stringify({ people, anim })); console.log('KB', fs.statSync(OUT).size / 1024 | 0);
