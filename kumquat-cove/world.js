/* Kumquat Cove: the island. Terrain, roads, buildings, colliders. Units are roughly metres.
   Colours are used exactly as written (no colour management), lit by simple Lambert lights. */
'use strict';
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrapA = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- geometry builder: many coloured shapes -> one mesh ---------- */
const BASE = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(.5, .5, 1, 14),
  cyl6: new THREE.CylinderGeometry(.5, .5, 1, 6),
  cone: new THREE.ConeGeometry(.5, 1, 14),
  cone4: new THREE.ConeGeometry(.7071, 1, 4).rotateY(Math.PI / 4),
  ball: new THREE.SphereGeometry(.5, 14, 10),
  blob: new THREE.IcosahedronGeometry(.5, 1),
  dome: new THREE.SphereGeometry(.5, 14, 7, 0, TAU, 0, Math.PI / 2),
  torus: new THREE.TorusGeometry(.5, .17, 8, 18),
  plane: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  quad: new THREE.PlaneGeometry(1, 1)
};
{ // gable roof prism, 1x1x1, ridge along x
  const g = new THREE.BufferGeometry(), a = [-.5, 0, .5], b = [.5, 0, .5], c = [.5, 0, -.5], d = [-.5, 0, -.5], e = [-.5, 1, 0], f = [.5, 1, 0];
  g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, f, a, f, e, c, d, e, c, e, f, b, c, f, d, a, e].flat(), 3));
  g.computeVertexNormals(); BASE.gable = g;
  // ramp wedge: rises along +z from 0 to 1
  const w = new THREE.BufferGeometry(), p = [-.5, 0, 0], q = [.5, 0, 0], r = [.5, 0, 1], s = [-.5, 0, 1], t = [.5, 1, 1], u = [-.5, 1, 1];
  w.setAttribute('position', new THREE.Float32BufferAttribute([p, u, t, p, t, q, r, t, u, r, u, s, q, t, r, p, s, u].flat(), 3));
  w.computeVertexNormals(); BASE.wedge = w;
}
/* side profile [z,y] points, extruded across the width with a soft bevel */
function profile(pts, width, bevel = .1) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(-Math.PI / 2); return g;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _n = new THREE.Matrix3();
class Build {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    if (typeof geo === 'string') geo = BASE[geo];
    _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz));
    _n.getNormalMatrix(_m); _c.set(color);
    const P = geo.attributes.position, N = geo.attributes.normal, I = geo.index, k = I ? I.count : P.count;
    for (let i = 0; i < k; i++) {
      const j = I ? I.getX(i) : i;
      _v.fromBufferAttribute(P, j).applyMatrix4(_m); this.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, j).applyMatrix3(_n).normalize(); this.n.push(_v.x, _v.y, _v.z);
      this.c.push(_c.r, _c.g, _c.b);
    }
    return this;
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
  mesh(mat = MAT, cast = true, recv = true) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = cast; m.receiveShadow = recv; return m; }
}
const MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
const GLOW = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xffc860, emissiveIntensity: 0 });

/* ---------- town plan ---------- */
const SP = 60, NODES = 7, ROAD = 12;
const PLAN = ['HHSFFK', 'HGSDMM', 'SPDDMM', 'LLDPSH', 'LLSSTT', 'FHHHTT'];
const nodeX = i => (i - 3) * SP;
const blockC = i => (i - 2.5) * SP;
const superB = t => t === 'M' || t === 'L' || t === 'T';
const blockAt = (r, c) => PLAN[r] && PLAN[r][c];
function edgeOpen(i, j, di, dj) { // road between node (i,j) and its neighbour; i=column j=row
  const i2 = i + di, j2 = j + dj;
  if (i2 < 0 || j2 < 0 || i2 >= NODES || j2 >= NODES) return false;
  const a = Math.min(i, i2), b = Math.min(j, j2);
  const A = di ? blockAt(b - 1, a) : blockAt(b, a - 1), B = blockAt(b, a);
  return !(A && A === B && superB(A));
}
const EDGES = [];
for (let j = 0; j < NODES; j++) for (let i = 0; i < NODES; i++) {
  if (edgeOpen(i, j, 1, 0)) EDGES.push([i, j, 1, 0]);
  if (edgeOpen(i, j, 0, 1)) EDGES.push([i, j, 0, 1]);
}
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const nodeDirs = (i, j) => DIRS.filter(d => edgeOpen(i, j, d[0], d[1]));

/* ---------- ground shape ---------- */
const HILL = { x: 120, z: -60, r: 50, h: 17 }, LAKE = { x: -120, z: 60, r: 38 };
const ISLE = 226;
function shoreDist(x, z) { const r = 70, qx = Math.abs(x) - (ISLE - r), qz = Math.abs(z) - (ISLE - r); return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r + Math.sin(x * .05) * 2.5 + Math.cos(z * .043) * 2.5; }
function terrainY(x, z) {
  let y = 0;
  const hd = Math.hypot(x - HILL.x, z - HILL.z);
  if (hd < HILL.r) y += HILL.h * (.5 + .5 * Math.cos(Math.PI * clamp((hd - 8) / (HILL.r - 8), 0, 1)));
  const ld = Math.hypot(x - LAKE.x, z - LAKE.z);
  if (ld < 48) y -= 4 * smooth(46, 30, ld) - 4.7 * smooth(15, 7, ld);
  if (Math.abs(x) > 150 || Math.abs(z) > 150) y -= 4.5 * smooth(-4, 14, shoreDist(x, z));
  return y;
}
const WATER_Y = -1.1;
const RAMPS = [ // foot x,z, heading, width, length, height
  { x: 110, z: 92, a: 0, w: 8, l: 12, h: 4 }, { x: 110, z: 146, a: Math.PI, w: 8, l: 12, h: 4 },
  { x: 134, z: 118, a: Math.PI / 2, w: 9, l: 9, h: 3 }, { x: 88, z: 120, a: -Math.PI / 2, w: 9, l: 9, h: 3 },
  { x: 146, z: 142, a: Math.PI, w: 7, l: 16, h: 6.5 },
  { x: -120, z: 212, a: Math.PI / 2, w: 8, l: 12, h: 4 }, { x: 206, z: -40, a: 0, w: 8, l: 12, h: 4 },
  { x: -206, z: 20, a: Math.PI, w: 8, l: 12, h: 4 }, { x: 60, z: -212, a: -Math.PI / 2, w: 8, l: 12, h: 4 }
];
for (const r of RAMPS) { r.s = Math.sin(r.a); r.c = Math.cos(r.a); }
function groundAt(x, z) {
  let y = terrainY(x, z);
  for (const r of RAMPS) {
    const dx = x - r.x, dz = z - r.z; if (Math.abs(dx) > 20 || Math.abs(dz) > 20) continue;
    const u = dx * r.s + dz * r.c, v = dx * r.c - dz * r.s;
    if (u > 0 && u < r.l && Math.abs(v) < r.w / 2) y = Math.max(y, terrainY(r.x, r.z) + r.h * u / r.l);
  }
  return y;
}
const isWater = (x, z) => terrainY(x, z) < WATER_Y - .25;

/* ---------- colliders in a coarse grid ---------- */
const CELL = 20, grid = new Map();
const COLL = [];
function addBox(x0, x1, z0, z1, h) {
  const b = { x0, x1, z0, z1, h }; COLL.push(b);
  for (let i = Math.floor((x0 - 3) / CELL); i <= Math.floor((x1 + 3) / CELL); i++) for (let j = Math.floor((z0 - 3) / CELL); j <= Math.floor((z1 + 3) / CELL); j++) {
    const k = i * 1000 + j; grid.has(k) ? grid.get(k).push(b) : grid.set(k, [b]);
  }
}
const nearBoxes = (x, z) => grid.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)) || [];
const insideBuilding = (x, y, z, pad = 0) => nearBoxes(x, z).some(b => x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad && y < b.h);

/* ---------- build it ---------- */
const PASTEL = ['#ff8f6b', '#ffc65c', '#f7e3b5', '#7fd1c4', '#f49ab0', '#9bc4f2', '#fff3dc', '#e8745b', '#b6d97a'];
const LANDMARKS = []; // map labels
const TREES = [];
function buildWorld(scene) {
  const R = rng(77), pick = a => a[Math.floor(R() * a.length)];
  // terrain
  const seg = 128, size = 560, g = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2), P = g.attributes.position, col = new Float32Array(P.count * 3);
  const cGrass = new THREE.Color('#8fce5a'), cGrass2 = new THREE.Color('#7cbf4e'), cSand = new THREE.Color('#ffe2a3'), cWet = new THREE.Color('#d9b777'), cDirt = new THREE.Color('#e0a768'), c = new THREE.Color();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), y = terrainY(x, z), ld = Math.hypot(x - LAKE.x, z - LAKE.z), sd = shoreDist(x, z);
    P.setY(i, y - .02);
    c.copy(cGrass).lerp(cGrass2, .5 + .5 * Math.sin(x * .11) * Math.cos(z * .13));
    if (Math.abs(x) > 187 || Math.abs(z) > 187) c.copy(cSand);
    if (x > 64 && x < 176 && z > 64 && z < 176) c.copy(cDirt).lerp(cSand, .3 * Math.abs(Math.sin(x * .2 + z * .1)));
    if (ld < 46) c.lerp(cSand, smooth(46, 40, ld)); if (ld < 11) c.copy(cGrass);
    if (y < -.5) c.lerp(cWet, smooth(-.5, -1.4, y));
    if (sd > 20) c.copy(cWet);
    c.toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const land = new THREE.Mesh(g, MAT); land.receiveShadow = true; scene.add(land);

  // roads
  const rd = new Build(), tar = '#5b6170', line = '#fff6d8';
  for (let j = 0; j < NODES; j++) for (let i = 0; i < NODES; i++) if (nodeDirs(i, j).length) {
    const x = nodeX(i), z = nodeX(j);
    rd.add('plane', tar, x, .03, z, ROAD, 1, ROAD);
    if (nodeDirs(i, j).length > 2) for (const [dx, dz] of nodeDirs(i, j)) for (let k = -2; k <= 2; k++)
      rd.add('plane', line, x + dx * 7.6 + dz * k * 2.2, .055, z + dz * 7.6 + dx * k * 2.2, dx ? 2.4 : 1.1, 1, dz ? 2.4 : 1.1);
  }
  for (const [i, j, dx, dz] of EDGES) {
    const x = nodeX(i) + dx * 30, z = nodeX(j) + dz * 30;
    rd.add('plane', tar, x, .03, z, dx ? 48 : ROAD, 1, dz ? 48 : ROAD);
    for (let k = -3; k <= 3; k++) rd.add('plane', '#ffc65c', x + dx * k * 5, .05, z + dz * k * 5, dx ? 2.6 : .35, 1, dz ? 2.6 : .35);
  }
  scene.add(rd.mesh(MAT, false));

  const tree = (b, x, z, s = 1, kind = 0) => {
    const y = terrainY(x, z); TREES.push([x, z]);
    if (kind === 1) { // palm
      const lean = (R() - .5) * .3; b.add('cyl6', '#c98f58', x, y + 2.6 * s, z, .55 * s, 5.4 * s, .55 * s, 0, 0, lean);
      const tx = x - Math.sin(lean) * 2.7 * s, ty = y + 5.3 * s;
      for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; b.add('blob', k % 2 ? '#3fae68' : '#59c274', tx + Math.sin(a) * 1.5 * s, ty - .25 * s, z + Math.cos(a) * 1.5 * s, .8 * s, .28 * s, 3.3 * s, .32, a, 0); }
      b.add('ball', '#a86a3d', tx, ty - .3, z, .7 * s, .7 * s, .7 * s);
    } else {
      b.add('cyl6', '#a8703f', x, y + 1.1 * s, z, .6 * s, 2.4 * s, .6 * s);
      const f = kind === 2 ? '#4fa653' : pick(['#5fb857', '#6fc65c', '#4faa5f']);
      b.add('blob', f, x, y + 3.3 * s, z, 3.6 * s, 3.2 * s, 3.6 * s, R(), R() * 6); b.add('blob', f, x + .9 * s, y + 4.4 * s, z + .4 * s, 2.3 * s, 2.1 * s, 2.3 * s, R(), R() * 6);
      if (kind === 2) for (let k = 0; k < 9; k++) { const a = k * 2.4, h = 2.4 + (k % 3) * .8; b.add('ball', '#ff8a1f', x + Math.sin(a) * 1.65 * s, y + h * s, z + Math.cos(a) * 1.65 * s, .5, .5, .5); }
    }
    addBox(x - .45, x + .45, z - .45, z + .45, y + 4);
  };
  const windows = (w, x, z, sx, sz, y0, y1, step, colr) => {
    for (let y = y0; y < y1; y += step) for (let f = 0; f < 4; f++) {
      const len = f % 2 ? sz : sx, n = Math.max(1, Math.floor(len / 3.2));
      for (let k = 0; k < n; k++) {
        const o = (k + .5) / n * len - len / 2, ry = f * Math.PI / 2;
        const px = f === 0 ? o : f === 2 ? -o : f === 1 ? sx / 2 + .03 : -sx / 2 - .03, pz = f === 0 ? sz / 2 + .03 : f === 2 ? -sz / 2 - .03 : f === 1 ? -o : o;
        w.add('quad', R() < .3 ? '#bfe9ff' : colr, x + px, y, z + pz, 1.7, step * .55, 1, 0, ry, 0);
      }
    }
  };
  const lamp = (b, w, x, z) => { b.add('cyl6', '#38597a', x, 2.6, z, .22, 5.2, .22); w.add('ball', '#fff2c9', x, 5.4, z, .9, .9, .9); };

  for (let r = 0; r < 6; r++) for (let q = 0; q < 6; q++) {
    const t = PLAN[r][q], cx = blockC(q), cz = blockC(r), b = new Build(), w = new Build();
    if (!superB(t)) {
      b.add('box', '#ead9c0', cx, .02, cz, 48, .16, 48);
      b.add('box', { D: '#f3e4c8', S: '#f0d9b4', H: '#9ad566', P: '#8ed35c', F: '#a6d861', K: '#ffe2a3', G: '#8a93a6' }[t], cx, .05, cz, 42, .16, 42);
      for (const [a, d] of [[-22.4, -12], [22.4, 12], [12, -22.4], [-12, 22.4]]) lamp(b, w, cx + a, cz + d);
    }
    if (t === 'D') {
      const spots = r === 2 && q === 2 ? [[0, 0, 24, 24, 46]] : [[-11, -11, 17, 17], [11, -11, 17, 17], [-11, 11, 17, 17], [11, 11, 17, 17]];
      for (const [dx, dz, sx, sz, hh] of spots) {
        const h = hh || 13 + Math.floor(R() * 7) * 3.4, x = cx + dx, z = cz + dz, k = pick(PASTEL), two = h > 22;
        const h1 = two ? h * .62 : h;
        b.add('box', k, x, h1 / 2, z, sx, h1, sz).add('box', '#fff6e4', x, h1 + .3, z, sx + .8, .7, sz + .8).add('box', '#fff6e4', x, 3.9, z, sx + .5, .5, sz + .5);
        windows(w, x, z, sx, sz, 6, h1 - 1.2, 3.4, '#5c8fb5'); windows(w, x, z, sx, sz, 1.9, 2.2, 3, '#bfe9ff');
        if (two) { b.add('box', k, x, (h + h1) / 2, z, sx * .68, h - h1, sz * .68).add('box', '#fff6e4', x, h + .3, z, sx * .68 + .7, .6, sz * .68 + .7); windows(w, x, z, sx * .68, sz * .68, h1 + 2.4, h - 1, 3.4, '#5c8fb5'); }
        if (hh) { // Kumquat Tower
          b.add('ball', '#ff8a1f', x, h + 7, z, 14, 13, 14).add('cyl6', '#7a5a2e', x, h + 14, z, .8, 2.4, .8).add('blob', '#4faa5f', x + 2, h + 14.4, z, 4.6, .8, 2.2, 0, 0, .3);
          LANDMARKS.push(['Tower', x, z]);
        } else if (R() < .5) b.add('cyl', '#c98f58', x, h + 2.4, z, 4, 3.2, 4).add('cone', '#e8745b', x, h + 4.8, z, 4.8, 1.8, 4.8);
        addBox(x - sx / 2, x + sx / 2, z - sz / 2, z + sz / 2, h);
      }
    }
    if (t === 'S') {
      const signs = ['donut', 'cone', 'pizza', 'burger', 'fish', 'star'];
      [-1, 1].forEach((side, si) => { for (let k = 0; k < 3; k++) {
        const x = cx + (k - 1) * 13.6, z = cz + side * 12, h = 6 + R() * 2.5, kc = PASTEL[(r * 5 + q * 3 + k * 2 + si) % PASTEL.length], f = side, zf = z + f * 6.6;
        b.add('box', kc, x, h / 2, z, 13, h, 13).add('box', '#fff6e4', x, h + .25, z, 13.5, .6, 13.5);
        w.add('quad', '#bfe9ff', x - 2, 2, zf - f * .07, 6.4, 2.6, 1, 0, f > 0 ? 0 : Math.PI, 0); b.add('box', '#7a4a3a', x + 4, 1.6, zf - f * .1, 2, 3.2, .2);
        for (let s = 0; s < 8; s++) b.add('box', s % 2 ? '#ffffff' : ['#e8505b', '#2f9e94', '#ff8a1f'][(k + si) % 3], x - 5.25 + s * 1.5, 4, zf + f * .9, 1.5, .18, 2.2, f * .35, 0, 0);
        const sg = signs[(r * 7 + q * 5 + k + si * 3) % 6], y = h + 2.6, zz = z + f * 3;
        if (sg === 'donut') b.add('torus', '#d99a5b', x, y, zz, 4, 4, 4).add('torus', '#ff8fb8', x, y, zz + f * .35, 3.9, 3.9, 3.2);
        if (sg === 'cone') b.add('cone', '#e0a768', x, y - .4, zz, 2.4, 3.6, 2.4, Math.PI).add('ball', '#ff9db8', x, y + 1.7, zz, 2.7, 2.5, 2.7).add('ball', '#fff3dc', x, y + 3.1, zz, 2, 2, 2);
        if (sg === 'pizza') { b.add('cyl', '#e0a050', x, y, zz, 4.6, .5, 4.6, Math.PI / 2).add('cyl', '#ffd45e', x, y, zz + f * .1, 3.9, .5, 3.9, Math.PI / 2); for (let e = 0; e < 5; e++) b.add('cyl', '#e8505b', x + Math.sin(e * 1.26) * 1.2, y + Math.cos(e * 1.26) * 1.2, zz + f * .3, .8, .3, .8, Math.PI / 2); }
        if (sg === 'burger') b.add('dome', '#e59a48', x, y + .2, zz, 4.4, 3.4, 4.4).add('cyl', '#7bc855', x, y, zz, 4.7, .4, 4.7).add('cyl', '#8a4b32', x, y - .5, zz, 4.4, .7, 4.4).add('cyl', '#e59a48', x, y - 1.2, zz, 4.3, .8, 4.3);
        if (sg === 'fish') b.add('ball', '#4fb8d8', x, y, zz, 4.4, 2.6, 1.6).add('cone4', '#ff8a1f', x - 2.8, y, zz, 2, 2, .8, 0, 0, -Math.PI / 2).add('ball', '#222b3a', x + 1.3, y + .4, zz + f * .7, .5, .5, .3);
        if (sg === 'star') b.add('cone4', '#ffc65c', x, y + 1, zz, 2, 2.4, .8).add('cone4', '#ffc65c', x, y - .8, zz, 2, 2.4, .8, 0, 0, Math.PI).add('cone4', '#ffc65c', x + 1.5, y, zz, 1.8, 2.2, .8, 0, 0, -Math.PI / 2).add('cone4', '#ffc65c', x - 1.5, y, zz, 1.8, 2.2, .8, 0, 0, Math.PI / 2);
        b.add('cyl6', '#7c8598', x, h + .5, zz, .25, 1.2, .25);
        addBox(x - 6.5, x + 6.5, z - 6.5, z + 6.5, h);
      } });
      for (const dx of [-17, 0, 17]) tree(b, cx + dx, cz, .8);
    }
    if (t === 'H') for (const [dx, dz] of [[-10.5, -10.5], [10.5, -10.5], [-10.5, 10.5], [10.5, 10.5]]) {
      const x = cx + dx, z = cz + dz, k = pick(PASTEL), f = Math.sign(dz), h = 4.6;
      b.add('box', k, x, h / 2, z, 10, h, 8.4).add('gable', pick(['#d9583f', '#3a7d8c', '#8a5a9e', '#c9703a']), x, h, z, 11.6, 3.8, 10).add('box', '#fff6e4', x + 3, h + 2.4, z - f * 1.5, 1.2, 3, 1.2);
      b.add('box', '#7a4a3a', x, 1.5, z + f * 4.25, 1.8, 3, .2).add('box', '#ead9c0', x, .15, z + f * 7.4, 2, .1, 6.4);
      for (const o of [-3, 3]) w.add('quad', '#bfe9ff', x + o, 2.4, z + f * 4.24, 2, 1.9, 1, 0, f > 0 ? 0 : Math.PI, 0);
      addBox(x - 5, x + 5, z - 4.2, z + 4.2, h + 3); tree(b, x + 7.5 * Math.sign(dx), z + f * 6, .75, R() < .3 ? 1 : 0);
    }
    if (t === 'P') {
      b.add('plane', '#f3dfb6', cx, .15, cz, 42, 1, 4).add('plane', '#f3dfb6', cx, .152, cz, 4, 1, 42).add('cyl', '#f3dfb6', cx, .1, cz, 17, .14, 17);
      b.add('cyl', '#fff6e4', cx, .7, cz, 9, 1.3, 9).add('cyl', '#58c6e0', cx, 1.32, cz, 7.8, .15, 7.8).add('cyl', '#fff6e4', cx, 2.2, cz, 1.2, 3, 1.2).add('cyl', '#fff6e4', cx, 3.6, cz, 4, .5, 4).add('ball', '#8fe0f0', cx, 4.6, cz, 1.8, 2.4, 1.8);
      addBox(cx - 4, cx + 4, cz - 4, cz + 4, 2);
      for (let k = 0; k < 11; k++) { const a = k / 11 * TAU + .3; tree(b, cx + Math.sin(a) * 16.5 + Math.sin(k * 7) * 1.5, cz + Math.cos(a) * 16.5, .85 + R() * .35); }
      for (let k = 0; k < 26; k++) b.add('ball', pick(['#ff8fb8', '#ffd45e', '#ffffff', '#ff8a5c']), cx + (R() - .5) * 38, .4, cz + (R() - .5) * 38, .5, .5, .5);
      LANDMARKS.push(['Park', cx, cz]);
    }
    if (t === 'F') {
      for (let a = 0; a < 4; a++) for (let d = 0; d < 4; d++) if (!(a > 1 && d > 1 && r === 0 && q === 3) ) tree(b, cx - 15 + a * 10, cz - 15 + d * 10, .8, 2);
      if (r === 0 && q === 3) { const x = cx + 10, z = cz + 10; b.add('box', '#d9483b', x, 4, z, 13, 8, 13).add('gable', '#7a3b32', x, 8, z, 14.5, 5, 14.5).add('box', '#fff6e4', x, 2.6, z + 6.6, 5, 5.2, .2); addBox(x - 6.5, x + 6.5, z - 6.5, z + 6.5, 10); LANDMARKS.push(['Orchard', cx, cz]); }
    }
    if (t === 'K') {
      for (let k = 0; k < 6; k++) b.add('cyl', k % 2 ? '#ffffff' : '#e8505b', cx, 2.5 + k * 4, cz, 9 - k * .85, 4, 9 - k * .85);
      b.add('cyl', '#38597a', cx, 24.8, cz, 7, .8, 7).add('cone', '#e8505b', cx, 29.6, cz, 5.6, 3, 5.6); w.add('cyl', '#fff2c9', cx, 26.6, cz, 3.6, 3, 3.6);
      addBox(cx - 4, cx + 4, cz - 4, cz + 4, 26); LANDMARKS.push(['Lighthouse', cx, cz]);
      for (const [a, d] of [[-14, -14], [14, -13], [-13, 14], [15, 14]]) tree(b, cx + a, cz + d, 1, 1);
    }
    if (t === 'G') {
      b.add('box', '#ff8a1f', cx, 4, cz - 14, 34, 8, 12).add('box', '#fff6e4', cx, 8.2, cz - 14, 35, .8, 13).add('box', '#fff6e4', cx, 10.4, cz - 9, 18, 3.4, .8).add('ball', '#ff8a1f', cx - 6, 10.5, cz - 8.4, 2.4, 2.4, 1).add('ball', '#ff8a1f', cx, 10.5, cz - 8.4, 2.4, 2.4, 1).add('ball', '#ff8a1f', cx + 6, 10.5, cz - 8.4, 2.4, 2.4, 1);
      for (const o of [-11, 0, 11]) b.add('box', '#5b6170', cx + o, 2.8, cz - 7.95, 8, 5.4, .2).add('box', '#fff6e4', cx + o, 5.7, cz - 7.9, 8.8, .5, .3);
      for (let k = -3; k <= 3; k++) b.add('plane', '#fff6d8', cx + k * 6, .16, cz + 12, .3, 1, 9);
      addBox(cx - 17, cx + 17, cz - 20, cz - 8, 9); LANDMARKS.push(['Garage', cx, cz]);
    }
    if (b.p.length) { const m = b.mesh(); scene.add(m); } if (w.p.length) scene.add(w.mesh(GLOW, false, false));
  }

  // hill, lake, stunt yard, beach
  const x1 = new Build();
  for (let k = 0; k < 30; k++) { const a = k / 30 * TAU + R() * .15, d = 40 + R() * 11; if (k % 5) tree(x1, HILL.x + Math.sin(a) * d, HILL.z + Math.cos(a) * d, .9 + R() * .5); }
  x1.add('cyl6', '#a8703f', HILL.x, HILL.h + 3, HILL.z, .5, 6, .5).add('box', '#ff8a1f', HILL.x + 1.8, HILL.h + 5, HILL.z, 3.4, 2, .15); LANDMARKS.push(['Hill', HILL.x, HILL.z]);
  for (let k = 0; k < 20; k++) { const a = k / 20 * TAU; if (k % 5 !== 2) tree(x1, LAKE.x + Math.sin(a) * 50, LAKE.z + Math.cos(a) * 50, .9 + R() * .4); }
  tree(x1, LAKE.x + 2, LAKE.z - 1, 1.2, 1); LANDMARKS.push(['Lake', LAKE.x, LAKE.z]); scene.add(x1.mesh());
  const x2 = new Build();
  for (const p of RAMPS) { const y = terrainY(p.x, p.z); x2.add('wedge', '#ff8a5c', p.x, y, p.z, p.w, p.h, p.l, 0, p.a);
    const tilt = Math.atan2(p.h, p.l); for (let k = 0; k < 3; k++) { const u = p.l * (.25 + k * .25), uy = p.h * u / p.l; for (const s of [-1, 1]) x2.add('box', '#fff6e4', p.x + p.s * u + p.c * s * p.w * .17, y + uy + .03, p.z + p.c * u - p.s * s * p.w * .17, p.w * .42, .05, .55, -tilt, p.a + s * .5); } }
  for (const [x, z] of [[72, 72], [168, 72], [72, 168], [168, 168], [120, 70], [120, 170]]) { for (let k = 0; k < 3; k++) x2.add('torus', k % 2 ? '#ffffff' : '#e8505b', x, .5 + k * .8, z, 2.4, 2.4, 3, Math.PI / 2); addBox(x - 1.4, x + 1.4, z - 1.4, z + 1.4, 2.6); }
  x2.add('cyl6', '#38597a', 63.5, 6, 112, .8, 12, .8).add('cyl6', '#38597a', 63.5, 6, 128, .8, 12, .8).add('box', '#ffc65c', 63.5, 11, 120, .6, 3.6, 17); for (let k = 0; k < 6; k++) x2.add('box', '#38597a', 63.5, 11 + (k % 2 ? .9 : -.9), 113 + k * 2.8, .8, 1.8, 2.8);
  LANDMARKS.push(['Stunt Yard', 120, 120]); addBox(63, 64, 111.5, 112.5, 10); addBox(63, 64, 127.5, 128.5, 10); scene.add(x2.mesh());
  const x3 = new Build();
  for (let k = 0; k < 46; k++) { const s = k % 4, o = (R() - .5) * 370, d = 196 + R() * 14, x = s === 0 ? o : s === 1 ? d : s === 2 ? o : -d, z = s === 0 ? -d : s === 1 ? o : s === 2 ? d : o; if (shoreDist(x, z) < -7 && !RAMPS.some(p => Math.hypot(p.x - x, p.z - z) < 24) && Math.hypot(x, z - 208) > 26) tree(x3, x, z, 1 + R() * .4, 1); }
  for (let k = 0; k < 22; k++) { const o = -170 + k * 16 + R() * 6, z = k % 2 ? 214 : -214; if (Math.abs(o) < 24 && z > 0 || shoreDist(o, z) > -5 || RAMPS.some(p => Math.hypot(p.x - o, p.z - z) < 22)) continue; const kc = pick(['#e8505b', '#2f9e94', '#ffc65c', '#f49ab0']); x3.add('cyl6', '#ffffff', o, 1.6, z, .15, 3.2, .15).add('cone', kc, o, 3.4, z, 5, 1.4, 5).add('box', '#fff6e4', o + 2.4, .2, z, 1.4, .2, 3.4).add('box', kc, o + 2.4, .32, z - 1.1, 1.4, .1, 1); }
  // pier
  x3.add('box', '#c98f58', -30, .1, 232, 7, .5, 50); for (let k = 0; k < 6; k++) for (const s of [-3, 3]) x3.add('cyl6', '#8a5a35', -30 + s, -.8, 212 + k * 9, .6, 4, .6);
  scene.add(x3.mesh());
  // ferris wheel
  const wheel = new THREE.Group(), fw = new Build(), fs = new Build(), cabins = [];
  fs.add('cyl6', '#fff6e4', -5, 9, 207, .8, 20, .8, 0, 0, -.5).add('cyl6', '#fff6e4', 5, 9, 207, .8, 20, .8, 0, 0, .5).add('cyl6', '#fff6e4', -5, 9, 211, .8, 20, .8, 0, 0, -.5).add('cyl6', '#fff6e4', 5, 9, 211, .8, 20, .8, 0, 0, .5).add('box', '#e8505b', 0, .5, 209, 22, 1, 9);
  addBox(-11, 11, 204.5, 213.5, 18);
  const ring = new THREE.TorusGeometry(15, .35, 6, 40); fw.add(ring, '#e8505b', 0, 0, -1.3).add(ring, '#e8505b', 0, 0, 1.3).add('cyl', '#ffc65c', 0, 0, 0, 3, 4, 3, Math.PI / 2);
  for (let k = 0; k < 6; k++) for (const s of [-1.3, 1.3]) fw.add('box', '#fff6e4', 0, 0, s, .3, 30, .3, 0, 0, k / 6 * Math.PI);
  wheel.add(fw.mesh()); wheel.position.set(0, 18, 209);
  for (let k = 0; k < 12; k++) { const cb = new Build(); cb.add('box', PASTEL[k % 9], 0, -1.6, 0, 2.6, 1.6, 2.2).add('cone', '#fff6e4', 0, .3, 0, 3.4, 1.1, 3.4).add('cyl6', '#fff6e4', 0, -.6, 0, .15, 1.6, .15); const m = cb.mesh(); m.userData.a = k / 12 * TAU; scene.add(m); cabins.push(m); }
  scene.add(fs.mesh(), wheel); LANDMARKS.push(['Big Wheel', 0, 209]);

  // water
  const wm = new THREE.MeshLambertMaterial({ color: 0x35b8c9, transparent: true, opacity: .88 });
  const sea = new THREE.Mesh(new THREE.CircleGeometry(900, 48).rotateX(-Math.PI / 2), wm); sea.position.y = WATER_Y; scene.add(sea);
  // clouds and far islands
  const cl = new Build(); for (let k = 0; k < 16; k++) { const a = k / 16 * TAU + R(), d = 260 + R() * 240, y = 80 + R() * 50, s = 14 + R() * 16; for (let e = 0; e < 4; e++) cl.add('blob', '#ffffff', Math.sin(a) * d + (e - 1.5) * s * .7, y + (e % 2) * s * .22, Math.cos(a) * d, s * 1.2, s * .6, s); }
  const cloudMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: .35, fog: false });
  const clouds = cl.mesh(cloudMat, false, false); scene.add(clouds);
  const far = new Build(); for (const [a, d, s] of [[.6, 620, 90], [2.2, 560, 60], [3.9, 640, 110], [5.1, 540, 50]]) far.add('blob', '#7fc7b2', Math.sin(a) * d, -4, Math.cos(a) * d, s * 2.4, s * .8, s * 1.6).add('blob', '#93d3ba', Math.sin(a + .1) * d, -4, Math.cos(a + .1) * d, s * 1.2, s * 1.1, s);
  scene.add(far.mesh(MAT, false, false));
  return { wheel, cabins, clouds, cloudMat, sea, spin(t) { wheel.rotation.z = t * .12; for (const m of cabins) { const a = m.userData.a + t * .12; m.position.set(Math.cos(a) * 15, 18 + Math.sin(a) * 15, 209); } } };
}

/* ---------- flat map picture, 1px per metre ---------- */
function drawMap() {
  const S = 500, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), im = g.createImageData(S, S), d = im.data;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = i - 250, z = j - 250, y = terrainY(x, z), k = (j * S + i) * 4; let c = [152, 212, 104];
    if (y < WATER_Y) c = [64, 190, 208]; else if (Math.max(Math.abs(x), Math.abs(z)) > 187 || y < -.2) c = [255, 226, 163]; else if (x > 64 && x < 176 && z > 64 && z < 176) c = [232, 184, 124]; else if (y > 1) { const f = 1 - y / 60; c = [120 * f, 190 * f, 90 * f]; }
    d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255;
  }
  g.putImageData(im, 0, 0); g.translate(250, 250);
  g.strokeStyle = '#fffaf0'; g.lineWidth = 11; g.lineCap = 'square'; g.beginPath();
  for (const [i, j, dx, dz] of EDGES) { g.moveTo(nodeX(i), nodeX(j)); g.lineTo(nodeX(i + dx), nodeX(j + dz)); } g.stroke();
  g.fillStyle = '#e2a37c'; for (const b of COLL) if (b.x1 - b.x0 > 2) g.fillRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0);
  g.fillStyle = '#ff7f50'; for (const r of RAMPS) { g.save(); g.translate(r.x, r.z); g.rotate(-r.a); g.fillRect(-r.w / 2, 0, r.w, r.l); g.restore(); }
  return cv;
}
