/* Kumquat Cove: the island. Terrain, roads, buildings, trees, colliders. Units are metres. */
'use strict';
THREE.ColorManagement.legacyMode = false;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrapA = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- materials ---------- */
const TX = {}; // name -> THREE.Texture, filled by boot.js
const NIGHT = { value: .1 };
// one material for everything untextured: roughness, metalness and glow live on the vertices
// glow 0..1 lights up at night, above 1 is always lit
function solidMat(opt) {
  const m = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 1, metalness: 1 }, opt));
  m.onBeforeCompile = s => {
    s.uniforms.uNight = NIGHT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rme;varying vec3 vRme;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRme=rme;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRme;uniform float uNight;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vRme.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vRme.y;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor.rgb*(vRme.z>1.?(vRme.z-1.)*3.:vRme.z*uNight*3.);');
  };
  return m;
}
const MAT = solidMat({}), MATS = { solid: { m: MAT, w: 1, h: 1 } };
// name: [tile width, tile height, roughness, normal strength]
const MDEF = { brick: [2.6, 2.6, .92, 1], brickw: [2.6, 2.6, .85, .8], plaster: [3, 3, .9, .7], concrete: [4, 4, .9, 0], lime: [4, 4, .85, 0], roof: [2.6, 2.6, .8, 1], roofred: [2.6, 2.6, .85, 1], planks: [2, 2, .75, .9], paving: [3, 3, .88, .8, 1.1], cobble: [3, 3, .9, 1], asphalt: [7, 7, .93, .8, 1.15], grass: [5, 5, 1, .8, 1.9], f18: [19.8, 19.8], f20: [19.8, 19.8], f06: [23, 26.4], f25: [36, 39.6] };
const FLOOR = { f18: [3.3, .5], f20: [3.3, .5], f06: [3.3, 0], f25: [3.3, .5] }; // storey height, texture phase
function initMaterials() {
  for (const [n, [w, h, r, k, br]] of Object.entries(MDEF)) {
    const fac = n[0] === 'f' && n.length === 3, m = new THREE.MeshStandardMaterial({ vertexColors: true, map: TX[n], normalMap: TX[n + '_n'] || null, roughness: fac ? 1 : r, metalness: fac ? 1 : 0 });
    if (fac) { m.roughnessMap = m.metalnessMap = TX[n + '_r']; m.emissiveMap = TX[n + '_e']; m.emissive.set('#ffffff'); m.emissiveIntensity = 0; m.color.setScalar({ f18: 1.5, f20: 1.7, f06: 1.35, f25: 2.6 }[n]); } else if (k) m.normalScale.set(k, k); if (br) m.color.setScalar(br); MATS[n] = { m, w, h };
  }
  MATS.sign = { m: new THREE.MeshStandardMaterial({ map: signAtlas(), roughness: .5, metalness: 0, emissive: '#ffffff', emissiveIntensity: 0, vertexColors: true }), w: 1, h: 1 }; MATS.sign.m.emissiveMap = MATS.sign.m.map;
}
function setNight(n) { NIGHT.value = .06 + n * .94; for (const f of ['f18', 'f20', 'f06', 'f25']) MATS[f].m.emissiveIntensity = n * 1.15; MATS.sign.m.emissiveIntensity = n * .7; }
const SIGNS = [["Marlow's Pizza", '#8f1f1b', '#fff3da'], ['Cove Bakery', '#f1e4cc', '#5a3420'], ['Harbour Books', '#17324a', '#f0e3c0'], ['Daybreak Coffee', '#2b2a28', '#f2c27a'], ['Finch Hardware', '#c98a1e', '#22201c'], ['Tidewater Fish', '#1f5f73', '#f2f7f5'], ['Juniper Florist', '#2f4f36', '#f5ead6'], ['Sprocket Cycles', '#e8e6e1', '#b3311f'], ['Orchard Grocer', '#3f6b2d', '#fff4d6'], ['Pearl Cinema', '#5b1a35', '#ffd98a'], ['Lantern Toys', '#f3b62c', '#38276b'], ['Blue Door Records', '#1d3f8f', '#ffffff'], ['Home Garage', '#d9660f', '#ffffff'], ['Stunt Yard', '#1e2126', '#ffc233'], ['Ice Cream', '#ffffff', '#d23b6a'], ['Fire & Rescue', '#b3140f', '#ffffff']];
function signAtlas() { const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; SIGNS.forEach(([t, b, f], i) => { const x = i % 2 * 512, y = (i >> 1) * 128; g.fillStyle = b; g.fillRect(x, y, 512, 128); g.strokeStyle = f; g.globalAlpha = .55; g.lineWidth = 3; g.strokeRect(x + 9, y + 9, 494, 110); g.globalAlpha = 1; g.fillStyle = f; let s = 68; do g.font = `${i % 3 === 1 ? 'italic 700' : '700'} ${s -= 2}px ${i % 3 ? 'Georgia, serif' : '"Helvetica Neue", Arial, sans-serif'}`; while (g.measureText(t).width > 450); g.fillText(t, x + 256, y + 66); }); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; }
const signUV = i => [(i % 2) / 2 + .004, 1 - ((i >> 1) + 1) / 8 + .004, (i % 2 + 1) / 2 - .004, 1 - (i >> 1) / 8 - .004];

/* ---------- geometry builder: many shapes -> one mesh per material ---------- */
const BASE = {
  box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(.5, .5, 1, 20), cyl6: new THREE.CylinderGeometry(.5, .5, 1, 8),
  cone: new THREE.ConeGeometry(.5, 1, 20), cone4: new THREE.ConeGeometry(.7071, 1, 4).rotateY(Math.PI / 4), ball: new THREE.SphereGeometry(.5, 20, 14), blob: new THREE.IcosahedronGeometry(.5, 1), lo: new THREE.IcosahedronGeometry(.5, 1),
  dome: new THREE.SphereGeometry(.5, 20, 9, 0, TAU, 0, Math.PI / 2), torus: new THREE.TorusGeometry(.5, .17, 10, 24), ring: new THREE.TorusGeometry(.5, .035, 8, 32), plane: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), quad: new THREE.PlaneGeometry(1, 1)
};
{ // gable prism, 1x1x1, ridge along x; and a ramp wedge rising along +z
  const g = new THREE.BufferGeometry(), a = [-.5, 0, .5], b = [.5, 0, .5], c = [.5, 0, -.5], d = [-.5, 0, -.5], e = [-.5, 1, 0], f = [.5, 1, 0];
  g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, f, a, f, e, c, d, e, c, e, f, b, c, f, d, a, e].flat(), 3)); g.computeVertexNormals(); BASE.gable = g;
  const w = new THREE.BufferGeometry(), p = [-.5, 0, 0], q = [.5, 0, 0], r = [.5, 0, 1], s = [-.5, 0, 1], t = [.5, 1, 1], u = [-.5, 1, 1];
  w.setAttribute('position', new THREE.Float32BufferAttribute([p, u, t, p, t, q, r, t, u, r, u, s, q, t, r, p, s, u].flat(), 3)); w.computeVertexNormals(); BASE.wedge = w;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _n = new THREE.Matrix3();
class Build {
  constructor() { this.b = {}; this.cur = 'solid'; this.f = [.7, 0, 0]; }
  mat(n) { this.cur = n; return this; }
  fin(r, m = 0, e = 0) { this.cur = 'solid'; this.f = [r, m, e]; return this; }
  get a() { return this.b[this.cur] || (this.b[this.cur] = { p: [], n: [], c: [], u: [], r: [] }); }
  add(geo, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    if (typeof geo === 'string') geo = BASE[geo]; const o = this.a, T = MATS[this.cur], solid = this.cur === 'solid';
    _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz)); _n.getNormalMatrix(_m); _c.set(color || '#ffffff');
    const P = geo.attributes.position, N = geo.attributes.normal, I = geo.index, k = I ? I.count : P.count;
    for (let i = 0; i < k; i++) {
      const j = I ? I.getX(i) : i; _v.fromBufferAttribute(P, j).applyMatrix4(_m); const px = _v.x, py = _v.y, pz = _v.z; o.p.push(px, py, pz);
      _v.fromBufferAttribute(N, j).applyMatrix3(_n).normalize(); o.n.push(_v.x, _v.y, _v.z); o.c.push(_c.r, _c.g, _c.b);
      if (solid) o.r.push(...this.f); else { const ax = Math.abs(_v.x), ay = Math.abs(_v.y), az = Math.abs(_v.z), hz = Math.hypot(ax, az); ay > .97 ? o.u.push(px / T.w, pz / T.h) : ay > .25 ? o.u.push((ax > az ? pz : px) / T.w, py / hz / T.h) : o.u.push((ax > az ? -Math.sign(_v.x) * pz : Math.sign(_v.z) * px) / T.w, py / T.h); }
    }
    return this;
  }
  quad(color, x, y, z, w, h, ry, uv) { // upright rectangle with explicit texture corners [u0,v0,u1,v1]; centre bottom at x,y,z
    const o = this.a, c = Math.cos(ry), s = Math.sin(ry); _c.set(color || '#ffffff'); const P = [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]];
    for (const [a, b] of P) { o.p.push(x + c * a * w / 2, y + b * h, z - s * a * w / 2); o.n.push(s, 0, c); o.c.push(_c.r, _c.g, _c.b); this.cur === 'solid' ? o.r.push(...this.f) : o.u.push(a < 0 ? uv[0] : uv[2], b ? uv[3] : uv[1]); } return this;
  }
  facade(name, tint, x, y, z, sx, sz, h) { // four walls whose windows land on whole storeys and bays
    this.mat(name); const T = MATS[name], [fh, ph] = FLOOR[name], n = T.h / fh, bays = { f18: 6, f20: 6, f06: 14, f25: 12 }[name], bw = T.w / bays, fl = Math.round(h / fh);
    for (let f = 0; f < 4; f++) { const w = f % 2 ? sz : sx, d = (f % 2 ? sx : sz) / 2, a = f * Math.PI / 2, bn = Math.max(1, Math.round(w / bw)), u0 = (f * 3 + (name === 'f20' ? .1 : name === 'f06' ? 0 : .5)) / bays, v0 = ph / n; this.quad(tint, x + Math.sin(a) * d, y, z + Math.cos(a) * d, w, h, a, [u0, v0, u0 + bn / bays, v0 + fl / n]); } return this;
  }
  one(name = 'solid') { const o = this.b[name], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3)); name === 'solid' ? g.setAttribute('rme', new THREE.Float32BufferAttribute(o.r, 3)) : g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); return g; }
  geo() { return this.one(); }
  mesh(mat, cast = true, recv = true) { const l = Object.keys(this.b).map(n => { const m = new THREE.Mesh(this.one(n), mat || MATS[n].m); m.castShadow = cast; m.receiveShadow = recv; return m; }); if (l.length === 1) return l[0]; const g = new THREE.Group(); if (l.length) g.add(...l); return g; }
}
function profile(pts, width, bevel = .1) { // side profile [z,y] extruded across the width with a soft edge
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 6 }); g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(-Math.PI / 2); return g;
}

/* ---------- town plan ---------- */
const SP = 60, NODES = 7, ROAD = 12;
const PLAN = ['HHSFFK', 'HGSDMM', 'SPDDMM', 'LLDPSH', 'LLSSTT', 'FHHHTT'];
const nodeX = i => (i - 3) * SP;
const blockC = i => (i - 2.5) * SP;
const superB = t => t === 'M' || t === 'L' || t === 'T';
const blockAt = (r, c) => PLAN[r] && PLAN[r][c];
function edgeOpen(i, j, di, dj) {
  const i2 = i + di, j2 = j + dj; if (i2 < 0 || j2 < 0 || i2 >= NODES || j2 >= NODES) return false;
  const a = Math.min(i, i2), b = Math.min(j, j2), A = di ? blockAt(b - 1, a) : blockAt(b, a - 1), B = blockAt(b, a); return !(A && A === B && superB(A));
}
const EDGES = [];
for (let j = 0; j < NODES; j++) for (let i = 0; i < NODES; i++) { if (edgeOpen(i, j, 1, 0)) EDGES.push([i, j, 1, 0]); if (edgeOpen(i, j, 0, 1)) EDGES.push([i, j, 0, 1]); }
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const nodeDirs = (i, j) => DIRS.filter(d => edgeOpen(i, j, d[0], d[1]));

/* ---------- ground shape ---------- */
const HILL = { x: 120, z: -60, r: 50, h: 17 }, LAKE = { x: -120, z: 60, r: 38 };
const ISLE = 226;
function shoreDist(x, z) { const r = 70, qx = Math.abs(x) - (ISLE - r), qz = Math.abs(z) - (ISLE - r); return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r + Math.sin(x * .05) * 2.5 + Math.cos(z * .043) * 2.5; }
function terrainY(x, z) {
  let y = 0; const hd = Math.hypot(x - HILL.x, z - HILL.z); if (hd < HILL.r) y += HILL.h * (.5 + .5 * Math.cos(Math.PI * clamp((hd - 8) / (HILL.r - 8), 0, 1)));
  const ld = Math.hypot(x - LAKE.x, z - LAKE.z); if (ld < 48) y -= 4 * smooth(46, 30, ld) - 4.7 * smooth(15, 7, ld);
  if (Math.abs(x) > 150 || Math.abs(z) > 150) y -= 4.5 * smooth(-4, 14, shoreDist(x, z)); return y;
}
const WATER_Y = -1.1;
const RAMPS = [ // foot x,z, heading, width, length, height
  { x: 110, z: 92, a: 0, w: 8, l: 12, h: 4 }, { x: 110, z: 146, a: Math.PI, w: 8, l: 12, h: 4 }, { x: 134, z: 118, a: Math.PI / 2, w: 9, l: 9, h: 3 }, { x: 88, z: 120, a: -Math.PI / 2, w: 9, l: 9, h: 3 }, { x: 146, z: 142, a: Math.PI, w: 7, l: 16, h: 6.5 },
  { x: -120, z: 212, a: Math.PI / 2, w: 8, l: 12, h: 4 }, { x: 206, z: -40, a: 0, w: 8, l: 12, h: 4 }, { x: -206, z: 20, a: Math.PI, w: 8, l: 12, h: 4 }, { x: 60, z: -212, a: -Math.PI / 2, w: 8, l: 12, h: 4 }
];
for (const r of RAMPS) { r.s = Math.sin(r.a); r.c = Math.cos(r.a); }
function groundAt(x, z) {
  let y = terrainY(x, z);
  for (const r of RAMPS) { const dx = x - r.x, dz = z - r.z; if (Math.abs(dx) > 20 || Math.abs(dz) > 20) continue; const u = dx * r.s + dz * r.c, v = dx * r.c - dz * r.s; if (u > 0 && u < r.l && Math.abs(v) < r.w / 2) y = Math.max(y, terrainY(r.x, r.z) + r.h * u / r.l); } return y;
}
const isWater = (x, z) => terrainY(x, z) < WATER_Y - .25;

/* ---------- colliders in a coarse grid ---------- */
const CELL = 20, grid = new Map(), COLL = [];
function addBox(x0, x1, z0, z1, h) { const b = { x0, x1, z0, z1, h }; COLL.push(b); for (let i = Math.floor((x0 - 3) / CELL); i <= Math.floor((x1 + 3) / CELL); i++) for (let j = Math.floor((z0 - 3) / CELL); j <= Math.floor((z1 + 3) / CELL); j++) { const k = i * 1000 + j; grid.has(k) ? grid.get(k).push(b) : grid.set(k, [b]); } }
const nearBoxes = (x, z) => grid.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)) || [];
const insideBuilding = (x, y, z, pad = 0) => nearBoxes(x, z).some(b => x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad && y < b.h);

/* ---------- build it ---------- */
const LANDMARKS = [], TREES = [];
const SIDE = .09, GLASSY = '#11181c', FRAME = '#e9e6de', STEEL = '#3a4046';
function win(b, x, y, z, ry, w = 1.25, h = 1.5, frame = FRAME) { // framed sash window; x,y,z = centre of the sill on the wall face
  const s = Math.sin(ry), c = Math.cos(ry), at = (o, d) => [x + c * o + s * d, z - s * o + c * d], put = (o, yy, d, a, e, t) => { const [px, pz] = at(o, d); b.add('box', frame, px, y + yy, pz, a, e, t, 0, ry); };
  b.fin(.55); put(-w / 2, h / 2, .03, .1, h + .1, .1); put(w / 2, h / 2, .03, .1, h + .1, .1); put(0, h, .03, w + .1, .1, .1); put(0, h * .5, .02, w, .05, .06); put(0, -.02, .09, w + .3, .09, .24);
  b.fin(.06, .1, .32); const [gx, gz] = at(0, .015); b.quad('#2a3136', gx, y, gz, w, h, ry);
}
function acUnit(b, x, y, z) { b.fin(.6, .3).add('box', '#b9bcbb', x, y + .6, z, 1.8, 1.2, 1.3).add('cyl', '#4a4d50', x, y + 1.22, z, 1, .06, 1); }
const LAMPS = [];
function poolMesh(l, size) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,205,130,1)'); q.addColorStop(.45, 'rgba(255,190,110,.38)'); q.addColorStop(1, 'rgba(255,180,100,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), l.length); m.frustumCulled = false; const M = new THREE.Matrix4(); l.forEach(([x, z, h], i) => m.setMatrixAt(i, M.compose(_v.set(x, .11, z), _q.setFromEuler(_e.set(0, h || 0, 0)), _s.set(size[0], 1, size[1])))); m.renderOrder = 2; return m; }
function lampPost(b, x, z, dx, dz) { LAMPS.push([x + dx * 2, z + dz * 2]); b.fin(.45, .6).add('cyl6', STEEL, x, 3.3, z, .14, 6.6, .14).add('cyl6', STEEL, x, .35, z, .26, .7, .26).add('box', STEEL, x + dx, 6.6, z + dz, Math.abs(dx) * 2 + .1, .09, Math.abs(dz) * 2 + .1).add('box', STEEL, x + dx * 2, 6.58, z + dz * 2, dx ? .8 : .3, .1, dz ? .8 : .3).fin(.4, 0, 1).add('box', '#ffe3b0', x + dx * 2, 6.51, z + dz * 2, dx ? .66 : .2, .05, dz ? .66 : .2); }
function bench(b, x, z, ry) { const s = Math.sin(ry), c = Math.cos(ry); b.fin(.4, .8); for (const o of [-.7, .7]) b.add('box', STEEL, x + c * o, .25 + SIDE, z - s * o, .06, .5, .5, 0, ry); b.fin(.75); for (let k = 0; k < 3; k++) b.add('box', '#8a5f3a', x + s * (k * .15 - .1), .5 + SIDE, z + c * (k * .15 - .1), 1.8, .05, .12, 0, ry); for (let k = 0; k < 2; k++) b.add('box', '#8a5f3a', x - s * .27, .72 + k * .18 + SIDE, z - c * .27, 1.8, .12, .05, 0, ry); }
const hydrant = (b, x, z) => b.fin(.45, .2).add('cyl', '#c22a1c', x, .35, z, .24, .6, .24).add('dome', '#c22a1c', x, .64, z, .26, .26, .26).add('cyl6', '#d9d4c8', x, .45, z, .42, .11, .11, 0, 0, Math.PI / 2).add('cyl', '#c22a1c', x, .09, z, .34, .08, .34);

function tower(b, x, z, sx, sz, floors, fac, tint, R, top) { // shopfront base, windowed shaft, optional setback, roof kit
  const g = 4.6, H = g + floors * 3.3, base = R() < .5 ? 'lime' : 'concrete', cut = floors > 9 ? Math.round(floors * .62) : floors, h1 = g + cut * 3.3;
  b.mat(base).add('box', '#cfc8bc', x, .3, z, sx + .1, .6, sz + .1).add('box', '#d8d2c6', x, g - .35, z, sx + .5, .7, sz + .5); b.fin(.05, .15, .55).add('box', '#28302f', x, g / 2, z, sx - .5, g - .5, sz - .5);
  b.mat(base); for (let f = 0; f < 4; f++) { const w = f % 2 ? sz : sx, d = (f % 2 ? sx : sz) / 2, a = f * Math.PI / 2, n = Math.max(2, Math.round(w / 4.2)); for (let k = 0; k <= n; k++) { const o = k / n * (w - .8) - (w - .8) / 2; b.add('box', '#d8d2c6', x + Math.sin(a) * (d - .3) + Math.cos(a) * o, g / 2, z + Math.cos(a) * (d - .3) - Math.sin(a) * o, f % 2 ? .7 : .8, g, f % 2 ? .8 : .7); } }
  b.facade(fac, tint, x, g, z, sx, sz, h1 - g); const roof = (y, a, c) => { b.mat('concrete').add('box', '#8f8d88', x, y + .1, z, a, .2, c); for (const s of [-1, 1]) b.add('box', '#c9c4ba', x + s * (a / 2 - .15), y + .5, z, .4, 1, c + .1).add('box', '#c9c4ba', x, y + .5, z + s * (c / 2 - .15), a + .1, 1, .4); };
  roof(h1, sx, sz); if (cut < floors) { b.facade(fac, tint, x, h1, z, sx * .7, sz * .7, H - h1); roof(H, sx * .7, sz * .7); }
  acUnit(b, x - 2, H + .2, z + 1); acUnit(b, x + 2, H + .2, z - 1.5); b.mat('concrete').add('box', '#a9a59c', x + 1.5, H + 1.6, z + 2, 3, 3, 2.4); if (!top && R() < .5) b.fin(.4, .8).add('cyl6', '#9aa0a5', x - 1, H + 5, z - 1, .12, 10, .12);
  addBox(x - sx / 2, x + sx / 2, z - sz / 2, z + sz / 2, h1); return H;
}
function shop(b, x, z, side, i, R) {
  const wall = ['brick', 'plaster', 'brickw', 'lime', 'brick', 'plaster'][i % 6], tint = { brick: ['#ffffff', '#d9b9a4'], plaster: ['#d8c3a0', '#b9c7c4', '#d9b3a0', '#e6dfd0'], brickw: ['#f2efe8', '#c9d3d6'], lime: ['#e6dccb'] }[wall], tc = tint[i % tint.length], f2 = 2 + (i % 3 === 0 ? 1 : 0), h = 4.3 + f2 * 3.1, W = 13, zf = z + side * 6.5, ry = side > 0 ? 0 : Math.PI, col = SIGNS[i % 12][1];
  b.mat(wall).add('box', tc, x, h / 2, z, W, h, W); b.mat('concrete').add('box', '#8f8d88', x, h + .06, z, W - .4, .12, W - .4); b.mat('lime').add('box', '#e8e2d5', x, h + .25, zf, W + .5, .55, .7).add('box', '#e8e2d5', x, h + .2, z, W + .16, .4, W + .16).add('box', '#e8e2d5', x, h - .45, zf + side * .1, W + .2, .2, .35); acUnit(b, x + 2.5, h + .1, z - side * 2);
  // shopfront
  b.fin(.5).add('box', col, x, 1.9, zf + side * .06, W - .8, 3.7, .16); b.fin(.05, .1, .75).quad('#39423f', x - 1.7, .65, zf + side * .16, 7.6, 2.3, ry).quad('#39423f', x + 4, .3, zf + side * .16, 1.5, 2.65, ry); b.fin(.4); for (const o of [-5.5, -2.97, -.43, 2.1]) b.add('box', col, x + o, 1.8, zf + side * .18, .12, 2.3, .1); for (const o of [3.2, 4.8]) b.add('box', col, x + o, 1.6, zf + side * .18, .12, 2.7, .1);
  b.fin(.3, .9).add('box', '#c9a45a', x + 3.5, 1.35, zf + side * .24, .05, .5, .06); b.mat('sign').quad('#ffffff', x, 3.2, zf + side * .2, 5.6, .95, ry, signUV(i % 12)); b.fin(.8); // awning
  const n = 16; for (let s = 0; s < n; s++) b.add('box', s % 2 ? '#efeae0' : col, x - 1.7 + (s - n / 2 + .5) * .5, 2.98, zf + side * .85, .5, .04, 1.5, side * .42, 0, 0).add('box', s % 2 ? '#efeae0' : col, x - 1.7 + (s - n / 2 + .5) * .5, 2.6, zf + side * 1.53, .5, .22, .03);
  for (let k = 0; k < f2; k++) for (const o of [-4.4, -1.5, 1.5, 4.4]) { win(b, x + o, 5.1 + k * 3.1, zf, ry); if (o < 0) win(b, x + (side < 0 ? 6.5 : -6.5), 5.1 + k * 3.1, z + o * 1.1, side < 0 ? Math.PI / 2 : -Math.PI / 2); }
  addBox(x - 6.5, x + 6.5, z - 6.5, z + 6.5, h);
}
function house(b, x, z, f, i, R) { // f = +1/-1: street side
  const wall = ['plaster', 'brick', 'planks', 'plaster', 'brickw'][i % 5], tc = { plaster: ['#e9e0cf', '#c8d3d6', '#dfc9a8', '#d6ddc8'], brick: ['#ffffff', '#e8cfc0'], planks: ['#cfd6d9', '#e6e2d8', '#b8c6bb'], brickw: ['#f5f2ea', '#dfe3e2'] }[wall], c = tc[i % tc.length], h = 5.7, W = 10, D = 8.4, rise = 3, ry = f > 0 ? 0 : Math.PI, rf = i % 3 ? 'roof' : 'roofred', zf = z + f * D / 2;
  b.mat('concrete').add('box', '#a8a49b', x, .2, z, W + .2, .5, D + .2); b.mat(wall).add('box', c, x, h / 2 + .1, z, W, h, D).add('gable', c, x, h + .08, z, W, rise, D);
  const L = Math.hypot(D / 2 + .5, rise * (D / 2 + .5) / (D / 2)), t = Math.atan2(rise, D / 2); b.mat(rf); for (const s of [-1, 1]) b.add('box', '#ffffff', x, h + rise / 2 - .06, z + s * (D / 4 + .23), W + .9, .16, L, s * t); b.fin(.6); for (const s of [-1, 1]) b.add('box', FRAME, x, h - .32, z + s * (D / 2 + .52), W + .9, .16, .12);
  b.mat('brick').add('box', '#ffffff', x + 2.9, h + 2.6, z - f * 1.6, .9, 3, .9);
  for (const o of [-3, 3]) { win(b, x + o, 1.35, zf, ry, 1.7, 1.5); win(b, x + o, 3.9, zf, ry); win(b, x + o, 3.9, z - f * D / 2, ry + Math.PI); win(b, x + o, 1.35, z - f * D / 2, ry + Math.PI); } win(b, x, 3.9, zf, ry); for (const s of [-1, 1]) { win(b, x + s * W / 2, 1.35, z + 1.6, s * Math.PI / 2); win(b, x + s * W / 2, 3.9, z - 1.4, s * Math.PI / 2); }
  const dc = ['#7a1f1f', '#1f3b57', '#2f4a36', '#c98a1e'][i % 4]; b.fin(.45).add('box', FRAME, x, 1.5, zf + f * .03, 1.35, 2.5, .12).add('box', dc, x, 1.42, zf + f * .08, 1.05, 2.2, .1).fin(.3, .9).add('lo', '#c9a45a', x + .38, 1.35, zf + f * .16, .09, .09, .09);
  b.mat('concrete').add('box', '#c2bdb2', x, .22, zf + f * .9, 2.4, .34, 1.7).add('box', '#c9c5ba', x, .13, zf + f * 4.6, 1.3, .08, 6); b.fin(.6); for (const o of [-1.05, 1.05]) b.add('box', FRAME, x + o, 1.6, zf + f * 1.5, .14, 2.7, .14); b.mat(rf).add('box', '#ffffff', x, 3.05, zf + f * .85, 2.7, .14, 1.9, f * .16);
  addBox(x - W / 2, x + W / 2, z - D / 2, z + D / 2, h + 3);
}
const PARKED = [];
function buildWorld(scene) {
  const R = rng(77), pick = a => a[Math.floor(R() * a.length)], chunks = new Map(), chunk = (x, z) => { const k = Math.floor((x + 180) / 120) * 10 + Math.floor((z + 180) / 120); if (!chunks.has(k)) chunks.set(k, new Build()); return chunks.get(k); };
  // terrain: scanned grass blending into scanned sand
  const seg = 160, size = 560, g = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2), P = g.attributes.position, col = new Float32Array(P.count * 3), sp = new Float32Array(P.count), c = new THREE.Color();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), y = terrainY(x, z), ld = Math.hypot(x - LAKE.x, z - LAKE.z), nz = .5 + .5 * Math.sin(x * .21 + Math.sin(z * .13) * 2) * Math.cos(z * .17); P.setY(i, y - .02); let s = Math.max(smooth(184, 192, Math.max(Math.abs(x), Math.abs(z)) + nz * 3), ld < 46 && ld > 11 ? smooth(45, 39, ld) : 0); const dirt = smooth(63, 68, x) * smooth(177, 172, x) * smooth(63, 68, z) * smooth(177, 172, z); s = Math.max(s, dirt); sp[i] = s;
    c.setRGB(1, 1, 1).lerp(new THREE.Color('#d9d2a8'), nz * .35 * (1 - s)); if (dirt > .1) c.lerp(new THREE.Color('#c08a5c'), dirt * .85); if (y < -.5) c.lerp(new THREE.Color('#8f7a58'), smooth(-.5, -1.5, y)); c.toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('sp', new THREE.BufferAttribute(sp, 1)); { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, P.getX(i) / 5, P.getZ(i) / 5); } g.computeVertexNormals();
  const lm = new THREE.MeshStandardMaterial({ map: TX.grass, normalMap: TX.grass_n, vertexColors: true, roughness: 1, metalness: 0 });
  lm.onBeforeCompile = s => { s.uniforms.sandT = { value: TX.sand }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float sp;varying float vSp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSp=sp;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D sandT;varying float vSp;').replace('#include <map_fragment>', 'vec3 gA=texture2D(map,vUv).rgb,gB=texture2D(map,vUv*.137).rgb,sA=texture2D(sandT,vUv*.9).rgb,sB=texture2D(sandT,vUv*.11).rgb;float ea=clamp((vSp-.5)*2.2+.5+(gA.g-.25)*.8*(1.-abs(vSp*2.-1.)),0.,1.);gA=mix(vec3(dot(gA,vec3(.33,.5,.17)))*vec3(1.05,1.05,.8),gA,.72);diffuseColor.rgb*=mix(gA*(1.1+gB*4.),sA*(.6+sB*.75),ea);'); };
  const land = new THREE.Mesh(g, lm); land.receiveShadow = true; scene.add(land); WORLDM.push(lm);

  const white = '#d9d8d2', yellow = '#d9a72e';
  for (let j = 0; j < NODES; j++) for (let i = 0; i < NODES; i++) if (nodeDirs(i, j).length) {
    const x = nodeX(i), z = nodeX(j), D = nodeDirs(i, j), b = chunk(x - 1, z - 1); b.mat('asphalt').add('plane', '#c9c9cc', x, .03, z, ROAD, 1, ROAD);
    if (D.length > 2) for (const [dx, dz] of D) { b.fin(.8); for (let k = -4; k <= 4; k++) b.add('plane', white, x + dx * 7.7 + dz * k * 1.2, .05, z + dz * 7.7 + dx * k * 1.2, dx ? 2.6 : .55, 1, dz ? 2.6 : .55); b.add('plane', white, x + dx * 9.8 - dz * 3, .05, z + dz * 9.8 - dx * 3, dx ? .4 : 5.4, 1, dz ? .4 : 5.4); }
    b.fin(.6, .5).add('cyl', '#4a4c4f', x + 1.4, .045, z + 1.2, .75, .02, .75);
    const near = [[-1, -1], [0, -1], [-1, 0], [0, 0]].some(([a, d]) => blockAt(j + d, i + a) === 'D'); // signals downtown
    if (near && D.length > 3) for (const [sx, sz] of [[1, 1], [-1, -1]]) { const px = x + sx * 6.9, pz = z + sz * 6.9; b.fin(.45, .6).add('cyl6', STEEL, px, 2.9, pz, .16, 5.8, .16).add('box', STEEL, px - sx * 2.2, 5.6, pz, 4.4, .12, .12); for (const o of [2, 4.2]) { b.fin(.5).add('box', '#17191b', px - sx * o, 5.2, pz, .34, 1, .3); b.fin(.3, 0, 1.8).add('lo', '#25c04a', px - sx * o, 4.88, pz + sz * -.14, .2, .2, .08); b.fin(.4).add('lo', '#4a1412', px - sx * o, 5.5, pz + sz * -.14, .2, .2, .08).add('lo', '#4a3a10', px - sx * o, 5.2, pz + sz * -.14, .2, .2, .08); } }
  }
  for (const [i, j, dx, dz] of EDGES) {
    const x = nodeX(i) + dx * 30, z = nodeX(j) + dz * 30, b = chunk(x - 1, z - 1); b.mat('asphalt').add('plane', '#c9c9cc', x, .03, z, dx ? 48 : ROAD, 1, dz ? 48 : ROAD); b.fin(.8);
    for (let k = -3; k <= 3; k++) b.add('plane', yellow, x + dx * k * 5, .05, z + dz * k * 5, dx ? 2.6 : .14, 1, dz ? 2.6 : .14); for (const s of [-1, 1]) b.add('plane', white, x + dz * 5.6 * s, .05, z + dx * 5.6 * s, dx ? 39 : .12, 1, dz ? 39 : .12); if ((i * 7 + j * 3) % 4 === 0) b.mat('asphalt').add('plane', '#7e7e82', x + dx * 9 + dz * 2.6, .042, z + dz * 9 + dx * 2.6, dx ? 5 : 2.4, 1, dz ? 5 : 2.4);
  }
  const tree = (x, z, s = 1, kind = 0) => { TREES.push({ x, z, y: terrainY(x, z), s, kind, r: R() * TAU }); addBox(x - .35 * s, x + .35 * s, z - .35 * s, z + .35 * s, terrainY(x, z) + 4); };
  let shopN = 0, houseN = 0;
  for (let r = 0; r < 6; r++) for (let q = 0; q < 6; q++) {
    const t = PLAN[r][q], cx = blockC(q), cz = blockC(r), b = chunk(cx, cz); if (superB(t)) continue;
    b.mat('paving').add('plane', '#d6d2ca', cx, SIDE, cz, 48, 1, 48); b.mat('concrete'); for (const s of [-1, 1]) b.add('box', '#b9b5ab', cx, SIDE / 2, cz + s * 24, 48.3, SIDE + .05, .3).add('box', '#b9b5ab', cx + s * 24, SIDE / 2, cz, .3, SIDE + .05, 48.3);
    if (t === 'H' || t === 'P' || t === 'F') b.mat('grass').add('plane', '#ffffff', cx, SIDE + .02, cz, 42, 1, 42); else if (t === 'G') b.mat('asphalt').add('plane', '#dcdcde', cx, SIDE + .02, cz, 42, 1, 42);
    lampPost(b, cx - 23.2, cz - 12, -.9, 0); lampPost(b, cx + 23.2, cz + 12, .9, 0); lampPost(b, cx + 12, cz - 23.2, 0, -.9); lampPost(b, cx - 12, cz + 23.2, 0, .9); hydrant(b, cx + 23, cz - 19);
    if (t === 'D') {
      if (r === 2 && q === 2) { const H = tower(b, cx, cz, 25, 25, 21, 'f06', '#ffffff', R, true); b.fin(.18, .25).add('ball', '#f07a12', cx, H + 7.6, cz, 13, 12.4, 13).fin(.5).add('cyl6', '#5a4326', cx, H + 14, cz, .5, 1.6, .5).add('blob', '#3f7d3a', cx + 2, H + 14.4, cz, 4.4, .5, 2, 0, 0, .3); LANDMARKS.push(['Tower', cx, cz]); }
      else [[-11, -11], [11, -11], [-11, 11], [11, 11]].forEach(([dx, dz], k) => { const f = ['f18', 'f25', 'f20', 'f06'][(k + r + q * 2) % 4]; tower(b, cx + dx, cz + dz, 17.5, 17.5, 4 + Math.floor(R() * 13), f, f === 'f25' ? '#ffffff' : pick(['#ffffff', '#f0e6da', '#dfe4e8']), R); });
      for (const s of [-1, 1]) { tree(cx + s * 22.6, cz + s * 3, .8); tree(cx + s * 22.6, cz - s * 7, .75); bench(b, cx - s * 21.6, cz + s * 7, s * Math.PI / 2); }
    }
    if (t === 'S') { for (const side of [-1, 1]) for (let k = 0; k < 3; k++) shop(b, cx + (k - 1) * 13.6, cz + side * 12, side, shopN++, R); for (const dx of [-17, 0, 17]) tree(cx + dx, cz, .8); for (const s of [-1, 1]) { tree(cx - 6.8, cz + s * 22.6, .7); bench(b, cx + 7, cz + s * 21.8, s > 0 ? 0 : Math.PI); } }
    if (t === 'H') for (const [dx, dz] of [[-10.5, -10.5], [10.5, -10.5], [-10.5, 10.5], [10.5, 10.5]]) {
      const x = cx + dx, z = cz + dz, f = Math.sign(dz), n = houseN++, o = Math.sign(dx); house(b, x, z, f, n, R); tree(x + 7.6 * o, z + f * 6.5, .75 + R() * .3, R() < .25 ? 1 : 0); b.mat('concrete').add('box', '#bdb9af', x - o * 7.6, .1, z + f * 4.5, 3.2, .06, 12);
      b.fin(1); for (const k of [-3.4, -2.2, 2.2, 3.4]) b.add('blob', pick(['#2f5427', '#3b6330', '#46702f']), x + k, .5, z + f * 4.9, 1.2, .95, .9, 0, k); if (n % 2 === 0) { PARKED.push([x - o * 7.6, z + f * 3, f > 0 ? 0 : Math.PI, n]); addBox(x - o * 7.6 - .95, x - o * 7.6 + .95, z + f * 3 - 2.2, z + f * 3 + 2.2, 1.5); }
    }
    if (t === 'P') {
      b.mat('cobble').add('plane', '#d8cdb8', cx, .13, cz, 42, 1, 3.4).add('plane', '#d8cdb8', cx, .131, cz, 3.4, 1, 42).add('cyl', '#d8cdb8', cx, .09, cz, 17, .1, 17); b.mat('lime').add('cyl', '#d9d2c4', cx, .5, cz, 8.6, .9, 8.6).add('cyl', '#d9d2c4', cx, 1.7, cz, 1, 2.6, 1).add('cyl', '#d9d2c4', cx, 2.9, cz, 3.6, .35, 3.6); b.fin(.04, .1).add('cyl', '#27525c', cx, .93, cz, 7.8, .08, 7.8).add('cyl', '#27525c', cx, 3.08, cz, 3.2, .06, 3.2); b.fin(.1).add('cone', '#d8ecf0', cx, 3.6, cz, .35, 1.1, .35);
      addBox(cx - 4, cx + 4, cz - 4, cz + 4, 2); for (let k = 0; k < 11; k++) { const a = k / 11 * TAU + .3; tree(cx + Math.sin(a) * 16.5 + Math.sin(k * 7) * 1.5, cz + Math.cos(a) * 16.5, .95 + R() * .45); } for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .5; bench(b, cx + Math.sin(a) * 7.6, cz + Math.cos(a) * 7.6, a + Math.PI); }
      b.fin(.9); for (let k = 0; k < 90; k++) { const a = Math.floor(k / 15) * 1.05 + .25, u = Math.sin(a) * 12.5 + (R() - .5) * 3, v = Math.cos(a) * 12.5 + (R() - .5) * 3; b.add('blob', pick(['#c23a4a', '#e0b02e', '#e9e4e0', '#b0559a']), cx + u, .33, cz + v, .2, .16, .2).add('cone4', '#3b6330', cx + u, .2, cz + v, .14, .24, .14); } LANDMARKS.push(['Park', cx, cz]);
    }
    if (t === 'F') {
      const barn = r === 0 && q === 3; for (let a = 0; a < 4; a++) for (let d = 0; d < 4; d++) if (!(a > 1 && d > 1 && barn)) tree(cx - 15 + a * 10, cz - 15 + d * 10, .72, 2);
      if (barn) { const x = cx + 10, z = cz + 10; b.mat('planks').add('box', '#d8604a', x, 3.2, z, 12.6, 6.4, 13).add('gable', '#d8604a', x, 6.4, z, 13, 4, 12.6, 0, Math.PI / 2); b.mat('roof'); const L = Math.hypot(7, 4.4), a = Math.atan2(4, 6.3); for (const s of [-1, 1]) b.add('box', '#b9b4ac', x + s * 3.45, 8.35, z, L, .16, 14, 0, 0, -s * a); b.fin(.7).add('box', '#ece7db', x, 2.2, z + 6.55, 4.6, 4.4, .12); b.mat('planks').add('box', '#c04a38', x, 2.15, z + 6.6, 4.2, 4.1, .14); b.fin(.7).add('box', '#ece7db', x, 2.15, z + 6.7, .2, 5.6, .06, 0, 0, .8).add('box', '#ece7db', x, 2.15, z + 6.7, .2, 5.6, .06, 0, 0, -.8); addBox(x - 6.4, x + 6.4, z - 6.5, z + 6.5, 10); LANDMARKS.push(['Orchard', cx, cz]); }
    }
    if (t === 'K') {
      b.mat('plaster'); for (let k = 0; k < 6; k++) b.add(new THREE.CylinderGeometry(.5 - (k + 1) * .026, .5 - k * .026, 1, 28), k % 2 ? '#f2efe8' : '#b3271e', cx, 2 + k * 4, cz, 8, 4, 8); b.fin(.4, .6).add('cyl', STEEL, cx, 24.2, cz, 7, .4, 7).add('ring', STEEL, cx, 25.3, cz, 6.8, 6.8, 2, Math.PI / 2).add('cone', '#8a1d16', cx, 28.6, cz, 4.8, 2.4, 4.8); for (let k = 0; k < 10; k++) b.add('cyl6', STEEL, cx + Math.sin(k * .628) * 3.35, 24.8, cz + Math.cos(k * .628) * 3.35, .07, 1.1, .07); b.fin(.05, 0, 1).add('cyl', '#ffe9b8', cx, 26, cz, 3.2, 3, 3.2); for (const y of [6, 12, 18]) win(b, cx, y, cz + 3.86 - y * .05, 0, .9, 1.2);
      addBox(cx - 3.8, cx + 3.8, cz - 3.8, cz + 3.8, 24); LANDMARKS.push(['Lighthouse', cx, cz]); for (const [a, d] of [[-14, -14], [14, -13], [-13, 14], [15, 14]]) tree(cx + a, cz + d, 1, 1);
    }
    if (t === 'G') {
      b.mat('brickw').add('box', '#e9e6df', cx, 3.4, cz - 14, 34, 6.8, 12); b.mat('concrete').add('box', '#8f8d88', cx, 6.9, cz - 14, 34.5, .4, 12.5); b.fin(.5, .4).add('box', '#c2590e', cx, 6.1, cz - 7.9, 34.2, 1, .3); b.mat('sign').quad('#ffffff', cx, 6.6, cz - 7.6, 9, 2.2, 0, signUV(12)); b.fin(.5, .4).add('box', STEEL, cx, 7.7, cz - 7.75, 9.3, 2.4, .2);
      for (const o of [-11, 0, 11]) { b.fin(.5, .5); for (let k = 0; k < 11; k++) b.add('box', k % 2 ? '#8d9498' : '#a2a9ad', cx + o, .35 + k * .42, cz - 7.95, 7.4, .4, .12); } acUnit(b, cx - 8, 7.1, cz - 15); acUnit(b, cx + 9, 7.1, cz - 13);
      b.fin(.8); for (let k = -3; k <= 3; k++) b.add('plane', white, cx + k * 6, .125, cz + 12, .14, 1, 7); addBox(cx - 17, cx + 17, cz - 20, cz - 8, 7); LANDMARKS.push(['Garage', cx, cz]);
    }
  }
  // hill, lake, stunt yard, beach
  for (let k = 0; k < 30; k++) { const a = k / 30 * TAU + R() * .15, d = 40 + R() * 11; if (k % 5) tree(HILL.x + Math.sin(a) * d, HILL.z + Math.cos(a) * d, 1 + R() * .6); } LANDMARKS.push(['Hill', HILL.x, HILL.z]);
  { const b = chunk(HILL.x, HILL.z); b.fin(.4, .7).add('cyl6', '#c9cdd0', HILL.x, HILL.h + 4, HILL.z, .12, 8, .12).fin(.9).add('box', '#e0760f', HILL.x + 1.3, HILL.h + 7.2, HILL.z, 2.5, 1.5, .03); }
  for (let k = 0; k < 20; k++) { const a = k / 20 * TAU; if (k % 5 !== 2) tree(LAKE.x + Math.sin(a) * 50, LAKE.z + Math.cos(a) * 50, 1 + R() * .5); } tree(LAKE.x + 2, LAKE.z - 1, 1.1, 1); LANDMARKS.push(['Lake', LAKE.x, LAKE.z]);
  for (const p of RAMPS) { const y = terrainY(p.x, p.z), b = chunk(clamp(p.x, -179, 179), clamp(p.z, -179, 179)); b.mat('planks').add('wedge', '#d9b083', p.x, y, p.z, p.w, p.h, p.l, 0, p.a); const tilt = Math.atan2(p.h, p.l), len = Math.hypot(p.h, p.l); b.fin(.5, .5); for (const s of [-1, 1]) b.add('box', '#b8291d', p.x + p.s * p.l / 2 + p.c * s * p.w / 2, y + p.h / 2, p.z + p.c * p.l / 2 - p.s * s * p.w / 2, .16, .3, len, -tilt, p.a); b.fin(.8); for (let k = 0; k < 3; k++) { const u = p.l * (.25 + k * .25), uy = p.h * u / p.l; for (const s of [-1, 1]) b.add('box', '#e8e4da', p.x + p.s * u + p.c * s * p.w * .13, y + uy + .02, p.z + p.c * u - p.s * s * p.w * .13, p.w * .3, .03, .28, -tilt, p.a + s * .5); } }
  { const b = chunk(120, 120); for (const [x, z] of [[72, 72], [168, 72], [72, 168], [168, 168], [120, 70], [120, 170]]) { b.fin(.95); for (let k = 0; k < 4; k++) b.add('torus', k === 2 ? '#d8d4ca' : '#1b1c1e', x, .3 + k * .5, z, 1.7, 1.7, 1.7, Math.PI / 2); addBox(x - 1.2, x + 1.2, z - 1.2, z + 1.2, 2.2); }
    b.fin(.4, .7); for (const s of [-8, 8]) { b.add('box', STEEL, 63.5, 5, 120 + s, .5, 10, .5); addBox(63, 64, 119.5 + s, 120.5 + s, 10); } b.add('box', STEEL, 63.5, 9.9, 120, .5, .4, 16.4).add('box', STEEL, 63.5, 7.4, 120, .4, .3, 16); b.mat('sign').quad('#ffffff', 63.2, 7.5, 120, 9.4, 2.35, -Math.PI / 2, signUV(13)).quad('#ffffff', 63.8, 7.5, 120, 9.4, 2.35, Math.PI / 2, signUV(13)); LANDMARKS.push(['Stunt Yard', 120, 120]); }
  for (let k = 0; k < 46; k++) { const s = k % 4, o = (R() - .5) * 370, d = 196 + R() * 14, x = s === 0 ? o : s === 1 ? d : s === 2 ? o : -d, z = s === 0 ? -d : s === 1 ? o : s === 2 ? d : o; if (shoreDist(x, z) < -7 && !RAMPS.some(p => Math.hypot(p.x - x, p.z - z) < 24) && Math.hypot(x, z - 208) > 26) tree(x, z, 1 + R() * .4, 1); }
  for (let k = 0; k < 22; k++) { const o = -170 + k * 16 + R() * 6, z = k % 2 ? 214 : -214; if (Math.abs(o) < 24 && z > 0 || shoreDist(o, z) > -5 || RAMPS.some(p => Math.hypot(p.x - o, p.z - z) < 22)) continue; const kc = pick(['#b3362a', '#1f6f73', '#d99a2b', '#e8e2d4']), b = chunk(clamp(o, -179, 179), clamp(z, -179, 179)), y = terrainY(o, z); b.fin(.6).add('cyl6', '#d9d4c8', o, y + 1.3, z, .06, 2.6, .06).fin(.9).add(new THREE.ConeGeometry(.5, 1, 8, 1, true), kc, o, y + 2.4, z, 3.2, .7, 3.2); b.fin(.95).add('box', kc, o + 1.7, y + .03, z, .95, .04, 2); }
  { const b = chunk(-30, 179); b.mat('planks').add('box', '#d3bfa2', -30, .1, 232, 7, .3, 50); b.fin(.9); for (let k = 0; k < 6; k++) for (const s of [-3.2, 3.2]) b.add('cyl6', '#5c4632', -30 + s, -.8, 212 + k * 9, .4, 4.4, .4); }
  for (const b of chunks.values()) { const m = b.mesh(); scene.add(m); }

  // trees: real leaf cards on scanned-bark trunks, instanced by kind
  const trunk = new THREE.CylinderGeometry(.14, .26, 3, 9).translate(0, 1.5, 0), branches = [trunk]; for (let k = 0; k < 5; k++) { const a = k * 1.257, q = new THREE.CylinderGeometry(.05, .12, 2, 6).translate(0, 1, 0).rotateZ(.75).rotateY(a).translate(0, 2.3 + k * .15, 0); branches.push(q); }
  const merge = l => { const o = { position: [], normal: [], uv: [] }; for (const q of l) { const n = q.toNonIndexed(); for (const k in o) o[k].push(...n.attributes[k].array); } const m = new THREE.BufferGeometry(); for (const k in o) m.setAttribute(k, new THREE.Float32BufferAttribute(o[k], k === 'uv' ? 2 : 3)); return m; };
  const crown = (n, seed) => { const Q = rng(seed), l = []; for (let k = 0; k < n; k++) { const y = 1 - 2 * (k + .5) / n, a = k * 2.4, rr = Math.sqrt(1 - y * y), d = .62 + Q() * .5, s = 1.7 + Q() * .9, lb = k % 3, px = Math.sin(a) * rr * 1.6 * d + [0, .8, -.6][lb], py = 4.55 + y * 1.5 * d + [.55, -.25, -.1][lb], pz = Math.cos(a) * rr * 1.6 * d + [.1, -.5, .7][lb], q = new THREE.PlaneGeometry(s, s).rotateZ(Q() * 6).rotateX((Q() - .5) * 1.6).rotateY(a + (Q() - .5) * 1.4).translate(px, py, pz), N = q.attributes.normal, V = q.attributes.position; for (let i = 0; i < 4; i++) { _v.set(V.getX(i), (V.getY(i) - 4.1) * 1.1 + .5, V.getZ(i)).normalize(); N.setXYZ(i, _v.x, _v.y, _v.z); } l.push(q); } return merge(l); };
  const palmT = []; { let px = 0, py = 0; for (let k = 0; k < 7; k++) { const a = .02 + k * .025, h = .95; palmT.push(new THREE.CylinderGeometry(.15 - k * .008, .18 - k * .008, h + .08, 8).translate(0, h / 2, 0).rotateZ(-a).translate(px, py, 0)); px += Math.sin(a) * h; py += Math.cos(a) * h; } palmT.top = [px, py]; }
  const fr = []; for (let k = 0; k < 15; k++) { const a = k * 2.4, up = .75 - k * .07, q = new THREE.PlaneGeometry(1.15, 3.6, 2, 6).translate(0, 1.8, 0).rotateX(Math.PI / 2), V = q.attributes.position; for (let i = 0; i < V.count; i++) { const z = V.getZ(i), x = V.getX(i); V.setY(i, z * up * .8 - z * z * .17 - Math.abs(x) * .35); } q.rotateY(a).translate(palmT.top[0], palmT.top[1], 0); q.computeVertexNormals(); const N = q.attributes.normal; for (let i = 0; i < N.count; i++) N.setY(i, Math.abs(N.getY(i))); fr.push(q); }
  const leafM = new THREE.MeshStandardMaterial({ map: TX.leaves, alphaTest: .42, side: THREE.DoubleSide, roughness: .85, metalness: 0 }), frondM = new THREE.MeshStandardMaterial({ map: TX.frond, alphaTest: .4, side: THREE.DoubleSide, roughness: .7, metalness: 0 }), barkM = new THREE.MeshStandardMaterial({ map: TX.bark, roughness: 1, metalness: 0 }); WORLDM.push(leafM, frondM, barkM);
  for (const m of [leafM, frondM]) m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif(!gl_FrontFacing)normal=-normal;'); }; // light both sides of a card alike
  const inst = (geo, mat, l, tint) => { const m = new THREE.InstancedMesh(geo, mat, l.length), M = new THREE.Matrix4(), C = new THREE.Color(); l.forEach((t, i) => { M.compose(_v.set(t.x, t.y - .05, t.z), _q.setFromEuler(_e.set(0, t.r, 0)), _s.setScalar(t.s * (t.kind === 1 ? 1.05 : 1.25))); m.setMatrixAt(i, M); if (tint) m.setColorAt(i, C.setHSL(.24 + (i * 7 % 10) * .006, .32, .62 + (i * 3 % 7) * .035)); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  const quads = (l, f) => { const o = new Map(); l.forEach(t => { const k = (t.x > 0) * 2 + (t.z > 0); o.has(k) ? o.get(k).push(t) : o.set(k, [t]); }); for (const v of o.values()) f(v); };
  const crowns = [crown(46, 3), crown(42, 8), crown(50, 21)], broad = TREES.filter(t => t.kind !== 1), palms = TREES.filter(t => t.kind === 1), bg = merge(branches); inst(bg, barkM, broad); crowns.forEach((q, i) => inst(q, leafM, broad.filter((_, k) => k % 3 === i), true)); inst(merge(palmT), barkM, palms); inst(merge(fr), frondM, palms);
  { const q = new Build().fin(.35), O = rng(6); for (let k = 0; k < 15; k++) { const a = k * 2.4, y = 1 - 2 * (k + .5) / 15, rr = Math.sqrt(1 - y * y); q.add('lo', '#ee7a10', Math.sin(a) * rr * 2.15, 4.4 + y * 1.75, Math.cos(a) * rr * 2.15, .24, .26, .24); } inst(q.geo(), MAT, TREES.filter(t => t.kind === 2)); }

  const pools = poolMesh(LAMPS, [13, 13]); scene.add(pools);
  // big wheel
  const wheel = new THREE.Group(), fw = new Build(), fs = new Build(), cabins = []; fs.mat('concrete').add('box', '#b5b1a7', 0, .4, 209, 22, .8, 8); fs.fin(.35, .5); for (const z of [207, 211]) for (const s of [-1, 1]) fs.add('cyl6', '#e4e6e6', s * 4.6, 9, z, .5, 20.4, .5, 0, 0, s * .47); fs.fin(.35, .5).add('cyl', '#c9cdd0', 0, 18, 209, 1, 5.4, 1, Math.PI / 2); addBox(-11, 11, 205, 213, 18);
  const ring = new THREE.TorusGeometry(15, .17, 8, 64), r2 = new THREE.TorusGeometry(13.6, .1, 6, 48); fw.fin(.35, .5); for (const s of [-1.2, 1.2]) { fw.add(ring, '#e4e6e6', 0, 0, s).add(r2, '#e4e6e6', 0, 0, s); for (let k = 0; k < 12; k++) fw.add('cyl6', '#cfd3d5', 0, 0, s, .1, 30, .1, 0, 0, k / 12 * Math.PI); } for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; fw.add('cyl6', '#cfd3d5', Math.cos(a) * 15, Math.sin(a) * 15, 0, .1, 2.4, .1, Math.PI / 2); } fw.fin(.4, 0, 1); for (let k = 0; k < 48; k++) { const a = k / 48 * TAU; fw.add('lo', k % 2 ? '#ffd9a0' : '#ff9a4a', Math.cos(a) * 15.2, Math.sin(a) * 15.2, 1.4, .2, .2, .12); }
  wheel.add(fw.mesh()); wheel.position.set(0, 18, 209);
  for (let k = 0; k < 16; k++) { const cb = new Build(), cc = ['#b3271e', '#1f5f73', '#d99a2b', '#ecebe6'][k % 4]; cb.fin(.3, .3).add('box', cc, 0, -2.2, 0, 1.9, .9, 1.7).add('box', cc, 0, -.65, 0, 2, .16, 1.8); for (const a of [-.9, .9]) for (const d of [-.8, .8]) cb.add('cyl6', '#d9dcdc', a, -1.3, d, .07, 1.4, .07); cb.fin(.05, .1).add('box', '#20292d', 0, -1.3, 0, 1.7, 1, 1.5); const m = cb.mesh(); m.userData.a = k / 16 * TAU; scene.add(m); cabins.push(m); }
  scene.add(fs.mesh(), wheel); LANDMARKS.push(['Big Wheel', 0, 209]);

  // sea: two drifting layers of ripples over reflective water
  const wn = rippleTexture(), wm = new THREE.MeshStandardMaterial({ color: '#0d4450', roughness: .09, metalness: .05, normalMap: wn, transparent: true, opacity: .93 }); wm.normalScale.set(.24, .24); WORLDM.push(wm);
  const T2 = { value: 0 }; wm.onBeforeCompile = s => { s.uniforms.uT = T2; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <normal_fragment_maps>', 'vec3 n1=texture2D(normalMap,vUv+vec2(uT*.011,uT*.007)).xyz*2.-1.,n2=texture2D(normalMap,vUv*.37-vec2(uT*.006,-uT*.004)).xyz*2.-1.;float fd=1./(1.+length(vViewPosition)*.012);vec3 mn=normalize(vec3((n1.xy+n2.xy)*normalScale*fd,1.));normal=normalize((viewMatrix*vec4(mn.x,mn.z,-mn.y,0.)).xyz);'); };
  const sg = new THREE.CircleGeometry(1500, 64).rotateX(-Math.PI / 2), su = sg.attributes.uv, sp2 = sg.attributes.position; for (let i = 0; i < su.count; i++) su.setXY(i, sp2.getX(i) / 9, sp2.getZ(i) / 9); const sea = new THREE.Mesh(sg, wm); sea.position.y = WATER_Y; sea.receiveShadow = true; scene.add(sea);
  { const f = new THREE.IcosahedronGeometry(1, 4), V = f.attributes.position; for (let i = 0; i < V.count; i++) { const x = V.getX(i), y = V.getY(i), z = V.getZ(i), k = 1 + .16 * Math.sin(x * 5 + z * 3) + .1 * Math.sin(z * 11 + x * 4) + .06 * Math.sin(x * 19); V.setXYZ(i, x * k, y * k, z * k); } { const N = f.attributes.normal; for (let i = 0; i < V.count; i++) { const q = Math.sin(V.getX(i) * 14 + V.getZ(i) * 9) * .3; _v.set(V.getX(i) + q, V.getY(i) * 1.3, V.getZ(i) - q).normalize(); N.setXYZ(i, _v.x, _v.y, _v.z); } } const b = new Build().fin(1); for (const [a, d, s] of [[.6, 980, 150], [2.2, 900, 110], [3.9, 1040, 190], [5.1, 860, 90], [4.4, 1100, 130]]) b.add(f, '#4d6a4a', Math.sin(a) * d, -8, Math.cos(a) * d, s * 1.7, s * .42, s, 0, a); scene.add(b.mesh(null, false, false)); }
  return { wheel, pools, spin(t) { T2.value = t; wheel.rotation.z = t * .05; for (const m of cabins) { const a = m.userData.a + t * .05; m.position.set(Math.cos(a) * 15, 18 + Math.sin(a) * 15, 209); } } };
}
const WORLDM = []; // materials outside MATS that also take the sky's reflection strength
function rippleTexture() { const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), im = g.createImageData(S, S), R = rng(12), W = Array.from({ length: 26 }, () => { const a = R() * TAU, f = 2 + Math.floor(R() * 13); return [Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), R() * TAU, 1 / (2 + f)]; }), k = TAU / S; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { let dx = 0, dy = 0; for (const [a, b, p, m] of W) { const v = Math.cos((a * i + b * j) * k + p) * m; dx += a * v; dy += b * v; } const l = Math.hypot(dx * .22, dy * .22, 1), o = (j * S + i) * 4; im.data[o] = (dx * .22 / l * .5 + .5) * 255; im.data[o + 1] = (dy * .22 / l * .5 + .5) * 255; im.data[o + 2] = (1 / l * .5 + .5) * 255; im.data[o + 3] = 255; } g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }

/* ---------- flat map picture, 1px per metre ---------- */
function drawMap() {
  const S = 500, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), im = g.createImageData(S, S), d = im.data;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = i - 250, z = j - 250, y = terrainY(x, z), k = (j * S + i) * 4; let c = [146, 178, 116]; if (y < WATER_Y) c = [70, 140, 158]; else if (Math.max(Math.abs(x), Math.abs(z)) > 187 || y < -.2) c = [226, 208, 166]; else if (x > 64 && x < 176 && z > 64 && z < 176) c = [196, 158, 118]; else if (y > 1) { const f = 1 - y / 60; c = [120 * f, 156 * f, 96 * f]; } d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255; }
  g.putImageData(im, 0, 0); g.translate(250, 250); g.strokeStyle = '#f7f4ec'; g.lineWidth = 11; g.lineCap = 'square'; g.beginPath(); for (const [i, j, dx, dz] of EDGES) { g.moveTo(nodeX(i), nodeX(j)); g.lineTo(nodeX(i + dx), nodeX(j + dz)); } g.stroke();
  g.fillStyle = '#b9ab9a'; for (const b of COLL) if (b.x1 - b.x0 > 2) g.fillRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0); g.fillStyle = '#d9582e'; for (const r of RAMPS) { g.save(); g.translate(r.x, r.z); g.rotate(-r.a); g.fillRect(-r.w / 2, 0, r.w, r.l); g.restore(); } return cv;
}
