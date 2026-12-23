/* Kumquat Cove: play. Driving, walking, jobs, geese, party games, split screen and phones together. */
'use strict';
const $ = id => document.getElementById(id);
const MODES = [
  { id: 'cruiser', name: 'Cruiser', blurb: 'No clock, friendly geese, always three stars. Good from about 7.' },
  { id: 'racer', name: 'Racer', blurb: 'Beat the clock for more stars. You can\u2019t fail. Good from about 10.' },
  { id: 'legend', name: 'Legend', blurb: 'Tight countdowns, fast geese, double coins. Good from about 13.' }
];
const ICON = {
  boost: '<svg viewBox="0 0 24 24"><path d="M13 2 5 14h6l-1 8 9-13h-6z"/></svg>', jump: '<svg viewBox="0 0 24 24"><path d="M12 3 4 12h5v8h6v-8h5z"/></svg>',
  horn: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l7 5V4L7 9zm14-1.500a6 6 0 0 1 0 9m2.200-12a10 10 0 0 1 0 15" /></svg>', water: '<svg viewBox="0 0 24 24"><path d="M12 2c4 5.500 7 8.600 7 12.500A7 7 0 0 1 5 14.500C5 10.600 8 7.500 12 2z"/></svg>',
  door: '<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="3"/><path d="M7 22v-6l-2-1 2-6h10l2 6-2 1v6h-4v-5h-2v5z"/></svg>', car: '<svg viewBox="0 0 24 24"><path d="M3 12l2-1 2-5h10l2 5 2 1v6h-2a2.500 2.500 0 0 1-5 0h-4a2.500 2.500 0 0 1-5 0H3zm5-4-1 3h10l-1-3z" fill-rule="evenodd"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="m12 2 3 6.600 7 .8-5.200 4.800 1.400 7L12 17.700 5.800 21.200l1.400-7L2 9.400l7-.8z"/></svg>', goose: '<svg viewBox="0 0 24 24"><path d="M2 5.5 5.500 4a2.800 2.800 0 0 1 5 1.700V11c3 0 5 .3 7 1.200L22 10c.3 6-3 9-8 9v2h-2v-2c-4 0-6-2.500-5.500-6.500L7 8 5 6.500z"/></svg>'
};

/* ---------- save ---------- */
const KEY = 'kumquat-cove-v1';
let store = { d: {}, sfx: true, music: true, pick: null }; try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.d) store = Object.assign(store, s); } catch (e) { }
const saveAll = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { } };
const saveOf = id => store.d[id] || (store.d[id] = { coins: 0, fruit: [], stars: {}, lvl: {}, hat: 0, hats: [0] });
const starsOf = s => Object.values(s.stars).reduce((a, b) => a + b, 0);

/* ---------- scene ---------- */
const canvas = $('view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let quality = 2; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.autoClear = false;
renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xb9cbe0, 160, 1350);
const sun = new THREE.DirectionalLight('#fff1dc', 1.3); scene.add(sun, sun.target); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 1, far: 260 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05;
const envs = (() => { const g = new THREE.PMREMGenerator(renderer), o = {}; for (const n of ['day', 'dusk']) { const t = TX['env_' + n]; t.mapping = THREE.EquirectangularReflectionMapping; o[n] = g.fromEquirectangular(t).texture; } g.dispose(); return o; })(); scene.environment = envs.day;
for (const n of ['sky_day', 'sky_dusk']) { TX[n].generateMipmaps = false; TX[n].minFilter = THREE.LinearFilter; }
const sky = new THREE.Mesh(new THREE.SphereGeometry(1550, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: TX.sky_day }, b: { value: TX.sky_dusk }, k: { value: 0 }, n: { value: 0 }, hz: { value: new THREE.Color() } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform sampler2D a,b;uniform float k,n;uniform vec3 hz;varying vec3 d;float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){vec3 v=normalize(d);float el=asin(clamp(v.y,-1.,1.));vec2 uv=vec2(atan(v.z,v.x)*.15915494+.5,clamp((el*.31830989+.5-.4375)/.5625,.002,.998));vec3 c=mix(texture2D(a,uv).rgb,texture2D(b,uv).rgb,k);vec3 dark=c*vec3(.028,.04,.085)+vec3(.0016,.0025,.007);vec3 q=floor(v*170.);float st=step(.9965,h3(q))*smoothstep(.55,.0,length(fract(v*170.)-.5))*smoothstep(.02,.3,v.y);dark+=st*.55;c=mix(c,dark,n);c=mix(hz,c,smoothstep(-.005,.09,v.y));gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <encodings_fragment>
}` })); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);
const world = buildWorld(scene), mapPic = drawMap();
let clock = 25; // seconds into a 300 s day
const HZ = ['#b4c6dc', '#c9b497', '#0b111d'].map(c => new THREE.Color(c)), SUNC = ['#fff0da', '#ffb066', '#8fa6d6'].map(c => new THREE.Color(c)), sunDir = new THREE.Vector3(); let envI = -1; const beams = poolMesh(Array(30).fill([0, 0]), [5, 14]); scene.add(beams);
function daylight(dt) {
  clock = (clock + dt) % 300; const f = clock / 300, dusk = f < .1 ? 1 - smooth(0, .07, f) : smooth(.52, .64, f), night = smooth(.68, .76, f) * (1 - smooth(.92, .99, f)), u = sky.material.uniforms;
  u.k.value = dusk; u.n.value = night; u.hz.value.copy(HZ[0]).lerp(HZ[1], dusk).lerp(HZ[2], night); scene.fog.color.copy(u.hz.value); sun.color.copy(SUNC[0]).lerp(SUNC[1], dusk).lerp(SUNC[2], smooth(.4, .6, night)); sun.intensity = lerp(1.75, 1.35, dusk) * Math.abs(1 - 2 * smooth(.2, .8, night)) * (night > .5 ? .42 : 1);
  const el = night > .5 ? .85 : lerp(.82, .3, dusk); sunDir.set(Math.cos(.63) * Math.cos(el), Math.sin(el), Math.sin(.63) * Math.cos(el)); scene.environment = dusk > .5 ? envs.dusk : envs.day; { const l = smooth(.35, .8, Math.max(night, dusk * .55)); setNight(l); world.pools.material.opacity = beams.material.opacity = l * .5; world.pools.visible = beams.visible = l > .02; }
  const e = lerp(lerp(1.35, 1.25, dusk), .5, night); if (Math.abs(e - envI) > .004) { envI = e; for (const m of [...Object.values(MATS).map(o => o.m), ...WORLDM]) m.envMapIntensity = e; }
}

/* ---------- particles ---------- */
const PN = 320, parts = [], pMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.5, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), PN), M4 = new THREE.Matrix4(), C3 = new THREE.Color(); pMesh.frustumCulled = false; pMesh.setColorAt(0, C3); scene.add(pMesh); let pi = 0;
function puff(x, y, z, vx, vy, vz, life, size, color, grav = 0) { parts[pi++ % PN] = { x, y, z, vx, vy, vz, t: life, life, size, c: color, g: grav }; }
const CONF = ['#ff8a1f', '#ffc93c', '#2fb4c4', '#e8505b', '#8d74d6', '#ffffff'];
function confetti(x, y, z, n = 26) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = 3 + Math.random() * 7; puff(x, y, z, Math.sin(a) * s, 6 + Math.random() * 9, Math.cos(a) * s, 1.4, .4, CONF[i % 6], 16); } }
function splashAt(x, z) { for (let i = 0; i < 34; i++) { const a = Math.random() * TAU, s = 2 + Math.random() * 7; puff(x, WATER_Y, z, Math.sin(a) * s, 5 + Math.random() * 10, Math.cos(a) * s, 1.1, .7, i % 3 ? '#8fe6f0' : '#ffffff', 18); } Sound.splash(); }
function stepParts(dt) {
  for (let i = 0; i < PN; i++) { const p = parts[i]; let s = 0; if (p && p.t > 0) { p.t -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; s = p.size * Math.max(0, p.t / p.life); pMesh.setColorAt(i, C3.set(p.c)); M4.makeScale(s, s, s).setPosition(p.x, p.y, p.z); } else M4.makeScale(0, 0, 0); pMesh.setMatrixAt(i, M4); }
  pMesh.instanceMatrix.needsUpdate = true; pMesh.instanceColor.needsUpdate = true;
}

/* ---------- things lying around ---------- */
const WR = rng(4242);
function instanced(geo, list, mat = MAT) { const m = new THREE.InstancedMesh(geo, mat, list.length); m.castShadow = true; m.frustumCulled = false; scene.add(m); return m; }
const free = (x, z, pad = 1.4) => !insideBuilding(x, .5, z, pad) && !isWater(x, z) && terrainY(x, z) > -.6;
// kumquats
const FRUIT = [];
{ const put = (x, z, up = 1.4) => FRUIT.push({ x, z, y: Math.max(groundAt(x, z), 0) + up });
  put(HILL.x - 3, HILL.z + 3); for (const [a, b] of [[-3, 3], [4, 2], [0, -4]]) put(LAKE.x + a, LAKE.z + b); put(-30, 250); put(150, -164); put(-30, -30 + 14); put(-90, -30 + 9);
  for (const i of [0, 2, 4, 5, 6, 8]) { const r = RAMPS[i], d = r.l + 5; FRUIT.push({ x: r.x + r.s * d, z: r.z + r.c * d, y: r.h + 2.4 }); }
  let guard = 0; while (FRUIT.length < 40 && guard++ < 9999) { const x = (WR() - .5) * 420, z = (WR() - .5) * 420, u = Math.abs(((x + 180) % 60 + 60) % 60 - 30), w = Math.abs(((z + 180) % 60 + 60) % 60 - 30); if ((u > 21 || w > 21) && Math.max(Math.abs(x), Math.abs(z)) < 186 || !free(x, z, 1.6) || FRUIT.some(f => Math.hypot(f.x - x, f.z - z) < 34)) continue; put(x, z); } }
const fruitMesh = instanced(new Build().fin(.22, .1, 1.05).add('ball', '#f07a10', 0, 0, 0, 1.15, 1.22, 1.15).fin(.6).add('blob', '#3f7d3a', .26, .68, 0, .62, .1, .3, 0, 0, .35).add('cyl6', '#5a4326', 0, .7, 0, .07, .24, .07).geo(), FRUIT);
// coins on the road
const COINS = []; EDGES.forEach(([i, j, dx, dz], n) => { if (n % 3 === 1) return; const s = WR() < .5 ? 3 : -3; for (let k = -1; k <= 1; k++) COINS.push({ x: nodeX(i) + dx * (30 + k * 5) + dz * s, z: nodeX(j) + dz * (30 + k * 5) + dx * s, off: 0 }); });
const coinMesh = instanced(new Build().fin(.2, .95, 1.04).add('cyl', '#f0b93a', 0, 0, 0, .78, .08, .78, Math.PI / 2).add('cyl', '#ffd76a', 0, 0, 0, .5, .13, .5, Math.PI / 2).geo(), COINS);
// knock-about props
const PK = [new Build().fin(.6).add('cone', '#e2551a', 0, .42, 0, .42, .8, .42).add('box', '#1d1e20', 0, .03, 0, .5, .06, .5).fin(.35).add(new THREE.CylinderGeometry(.095, .135, .15, 20), '#f2f0ea', 0, .46, 0).geo(),
  new Build().fin(.4, .6).add('cyl', '#4b5358', 0, .5, 0, .66, 1, .66).add('dome', '#3a4146', 0, 1, 0, .72, .3, .72).add('cyl', '#2b3034', 0, .8, 0, .7, .04, .7).add('cyl', '#2b3034', 0, .25, 0, .7, .04, .7).add('box', '#17191b', 0, 1.02, .3, .34, .13, .1).geo(),
  new Build().fin(.9).add('box', '#b98d5c', 0, .36, 0, .8, .7, .7).add('box', '#cdb489', 0, .36, 0, .14, .71, .71).add('box', '#a37a4c', 0, .715, 0, .8, .012, .012).geo(),
  new Build().fin(.35).add('ball', '#f1efe8', 0, .42, 0, .84, .84, .84).add('ball', '#b3271e', .02, .42, 0, .83, .85, .32).add('ball', '#1f5f8f', 0, .42, .02, .32, .85, .83).geo()];
const PROPS = [[], [], [], []];
{ const add = (k, x, z) => { if (free(x, z, .8)) PROPS[k].push({ x, z, y: terrainY(x, z), hx: x, hz: z, on: false, t: 0, vx: 0, vy: 0, vz: 0, r: 0, ry: WR() * 6 }); };
  EDGES.forEach(([i, j, dx, dz], n) => { const s = n % 2 ? 7.4 : -7.4, o = 14 + WR() * 30, k = 1 + n % 2; for (let e = 0; e < 2; e++) add(k, nodeX(i) + dx * (o + e * 1.7) + dz * s, nodeX(j) + dz * (o + e * 1.7) + dx * s); });
  for (let k = 0; k < 24; k++) add(0, 78 + (k % 8) * 11, k < 8 ? 82 : k < 16 ? 106 : 158); for (let k = 0; k < 26; k++) add(3, (WR() - .5) * 360, (k % 2 ? 1 : -1) * (196 + WR() * 12)); }
const propMesh = PROPS.map((l, k) => instanced(PK[k], l)), _qr = new THREE.Quaternion(), _er = new THREE.Euler(), _p3 = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1);
const setProp = (k, i) => { const p = PROPS[k][i]; M4.compose(_p3.set(p.x, p.y, p.z), _qr.setFromEuler(_er.set(p.r, p.ry, p.r * .6)), _one); propMesh[k].setMatrixAt(i, M4); propMesh[k].instanceMatrix.needsUpdate = true; };
PROPS.forEach((l, k) => l.forEach((_, i) => setProp(k, i)));

/* ---------- vehicles, traffic, townsfolk ---------- */
const vehicles = [];
function spawnVeh(id, x, z, h) { const def = VEH.find(v => v.id === id), mesh = makeVehicle(def, id === 'zippy' ? ['#a3150f', '#1d4a94', '#d9780f'][vehicles.length % 3] : 0); scene.add(mesh); const v = { def, mesh, x, z, y: groundAt(x, z), h, vx: 0, vz: 0, vy: 0, f: 0, air: 0, ground: true, pitch: 0, roll: 0, steer: 0, spin: 0, player: null, hx: x, hz: z, hh: h }; vehicles.push(v); return v; }
[['dune', -105, -78, 0], ['scoops', -99, -78, 0], ['zippy', -93, -78, 0], ['zippy', -87, -78, 0], ['comet', -81, -78, 0], ['bubble', -75, -78, 0], ['squirt', 104, 51, 1.57], ['stomper', 78, 100, 0], ['dune', -60, -203, 1.57], ['scoops', 56, 203, 1.57], ['zippy', -20, 128.6, 1.57], ['zippy', 128, 8.6, 1.57], ['bubble', -71, 86, 0], ['comet', 30, -8.6, 1.57], ['stomper', 8.6, -150, 0], ['cab', 43, -51.3, 1.57]].forEach(a => spawnVeh(...a));
const traffic = [], TR = rng(9);
{ const starts = EDGES.filter((_, i) => i % 6 === 2).slice(0, 12); starts.forEach(([i, j, dx, dz], k) => { const m = makeTraffic(k, TR); scene.add(m); traffic.push({ m, a: [i, j], d: [dx, dz], x: nodeX(i) + dx * 25 - dz * 3, z: nodeX(j) + dz * 25 + dx * 3, h: Math.atan2(dx, dz), leg: 0, sp: 0, wait: 0, r: m.r }); }); }
function stepTraffic(t, dt) {
  const [i, j] = t.a, [dx, dz] = t.d, ex = nodeX(i + dx), ez = nodeX(j + dz); // drive on the right of (dx,dz)
  const tx = t.leg ? nodeX(i) + dx * 9 - dz * 3 : ex - dx * 8 - dz * 3, tz = t.leg ? nodeX(j) + dz * 9 + dx * 3 : ez - dz * 8 + dx * 3;
  if (Math.hypot(tx - t.x, tz - t.z) < 3.4) { if (t.leg) t.leg = 0; else { t.a = [i + dx, j + dz]; let o = nodeDirs(...t.a).filter(d => !(d[0] === -dx && d[1] === -dz)); if (!o.length) o = [[-dx, -dz]]; t.d = o[Math.floor(Math.random() * o.length)]; t.leg = 1; } return; }
  const want = Math.atan2(tx - t.x, tz - t.z), diff = wrapA(want - t.h), fx = Math.sin(t.h), fz = Math.cos(t.h); let go = 9.5 - Math.min(5, Math.abs(diff) * 4), blocked = false;
  const chk = (x, z, r) => { const ax = x - t.x, az = z - t.z, f = ax * fx + az * fz; if (f > 0 && f < 7 + r && Math.abs(ax * fz - az * fx) < 2.1) blocked = true; };
  for (const o of traffic) if (o !== t && t.wait < 5) chk(o.x, o.z, 1.6); for (const v of vehicles) if (t.wait < 9) chk(v.x, v.z, v.def.r); for (const p of players) if (!p.veh) chk(p.x, p.z, .6); for (const p of peds) if (p.job) chk(p.x, p.z, .4);
  if (blocked) { go = 0; t.wait += dt; } else if (t.wait > 0) t.wait = Math.max(0, t.wait - dt * 2);
  t.sp += clamp(go - t.sp, -26 * dt, 8 * dt); t.h += clamp(diff, -2.6 * dt, 2.6 * dt); t.x += Math.sin(t.h) * t.sp * dt; t.z += Math.cos(t.h) * t.sp * dt; t.m.position.set(t.x, groundAt(t.x, t.z) + .03, t.z); t.m.rotation.y = t.h; for (const a of t.m.axles) a.rotation.x += t.sp * dt / t.m.wr;
}
const peds = [], statues = [], plainBlocks = []; PLAN.forEach((row, r) => [...row].forEach((t, c) => { if (!superB(t)) plainBlocks.push([blockC(c), blockC(r)]); }));
for (let k = 0; k < 20; k++) { const g = makePerson(TOWN[k % 9], k % 11 === 5 ? 4 : 0); scene.add(g); const b = plainBlocks[(k * 5) % plainBlocks.length]; peds.push({ g, b, t: WR() * 180, dir: k % 2 ? 1 : -1, sp: 1.1 + WR() * .35, ox: 0, oz: 0, y: 0, vy: 0, x: 0, z: 0, rest: 0, next: 8 + WR() * 30 }); }
for (const [x, z, h, id, c] of [[-31.5, -47.6, 1.4, 'c', 'idle'], [-30.2, -47.3, -1.7, 'd', 'idle'], [28, 21.8, .5, 'e', 'idle'], [29.4, 22.6, -2, 'g', 'idle'], [-84, -72, .1, 'f', 'wave'], [6, 200, 3.1, 'i', 'idle'], [-6, 199, 2.8, 'h', 'idle'], [118, -58, 3.9, 'a', 'idle']]) { const g = makePerson(id); g.position.set(x, Math.max(0, terrainY(x, z)) + (Math.max(Math.abs(x), Math.abs(z)) < 186 && terrainY(x, z) < .1 ? .1 : 0), z); g.rotation.y = h; scene.add(g); statues.push({ g, x, z, c, hx: x, hz: z }); }
for (const [x, z, h, n] of PARKED) { const m = makeTraffic(n % 7 === 3 ? n + 1 : n); m.position.set(x, .13, z); m.rotation.y = h; scene.add(m); }
const near = (x, z, d) => !playing || players.some(p => Math.hypot(who(p).x - x, who(p).z - z) < d);
const dodge = (p, dt) => { for (const v of vehicles) { const sp = Math.abs(v.f); if (!v.player) continue; const dx = p.x - v.x, dz = p.z - v.z, d = Math.hypot(dx, dz) || .1, need = v.def.r + 1.1; if (sp > 3 && d < v.def.r + 4.5) { const k = (v.def.r + 4.5 - d) * 7 * dt; p.ox += dx / d * k; p.oz += dz / d * k; p.run = .5; } if (d < need) { p.ox += dx / d * (need - d); p.oz += dz / d * (need - d); p.run = .5; } } }; // everyone steps clear, always
function stepPed(p, dt) {
  p.next -= dt; if (p.next < 0) { p.rest = p.rest ? 0 : 1; p.next = p.rest ? 3 + Math.random() * 6 : 15 + Math.random() * 30; } const mv = p.rest && !p.run ? 0 : 1; p.t = (p.t + p.dir * p.sp * dt * mv + 180) % 180; const s = Math.floor(p.t / 45), u = p.t % 45 - 22.5, e = 22.1, [lx, lz, h] = [[u, -e, Math.PI / 2], [e, u, 0], [-u, e, -Math.PI / 2], [-e, -u, Math.PI]][s];
  p.ox *= Math.exp(-.7 * dt); p.oz *= Math.exp(-.7 * dt); p.x = p.b[0] + lx + p.ox; p.z = p.b[1] + lz + p.oz; p.run = Math.max(0, (p.run || 0) - dt); dodge(p, dt); p.x = p.b[0] + lx + p.ox; p.z = p.b[1] + lz + p.oz;
  const th = h + (p.dir < 0 ? Math.PI : 0); p.h = p.h === undefined ? th : p.h + wrapA(th - p.h) * Math.min(1, 6 * dt); p.g.position.set(p.x, SIDE, p.z); p.g.rotation.y = p.h; p.g.visible = near(p.x, p.z, 150); if (p.g.visible) p.run ? p.g.play('run', dt, 1.3) : mv ? p.g.play('walk', dt, p.sp / 1.08) : p.g.play('idle', dt);
}
function stepStatue(p, dt) { p.ox = p.oz = 0; dodge(p, dt); p.x += p.ox + (p.hx - p.x) * .3 * dt; p.z += p.oz + (p.hz - p.z) * .3 * dt; p.g.position.x = p.x; p.g.position.z = p.z; p.g.visible = near(p.x, p.z, 150); if (p.g.visible) p.g.play(p.c === 'wave' && playing && near(p.x, p.z, 26) ? 'wave' : 'idle', dt); }

/* ---------- driving ---------- */
const NOIN = { x: 0, y: 0, boost: false };
function offroad(x, z) { if (Math.max(Math.abs(x), Math.abs(z)) > 187) return true; const u = Math.abs(((x + 210) % 60 + 60) % 60 - 30), w = Math.abs(((z + 210) % 60 + 60) % 60 - 30); return !(u < 9 || w < 9); }
function driveStep(v, inp, dt) {
  const d = v.def, p = v.player, fx = Math.sin(v.h), fz = Math.cos(v.h), rx = -fz, rz = fx; let f = v.vx * fx + v.vz * fz, s = v.vx * rx + v.vz * rz;
  let mag = Math.min(1, Math.hypot(inp.x, inp.y)), rev = inp.y > .5 && Math.abs(inp.x) < inp.y * 1.1, thr = mag < .12 ? 0 : rev ? -1 : mag;
  const rough = !d.hover && d.id !== 'dune' && d.id !== 'stomper' && offroad(v.x, v.z), boosting = p && inp.boost && p.fuel > 0 && thr > 0, max = d.max * (rough ? .78 : 1) * (boosting ? 1.38 : 1) * (p && p.mode === 0 ? .86 : 1);
  if (v.ground) {
    if (thr > 0) f += d.acc * (boosting ? 1.8 : 1) * thr * dt * (f < max ? 1 : 0); else if (thr < 0) f = f > .5 ? f - 34 * dt : Math.max(f - 12 * dt, -9); else f *= Math.exp(-(p ? 1.2 : 3) * dt);
    if (f > max) f += (max - f) * 2.2 * dt; if (thr > 0 && thr < 1 && f > max * thr) f += (max * thr - f) * 1.6 * dt; s *= Math.exp(-d.grip * dt);
  }
  const st = clamp(inp.x * 1.15, -1, 1); v.steer += (st - v.steer) * Math.min(1, 9 * dt); v.h -= v.steer * d.turn * dt * clamp(f / 7, -1, 1) * (v.ground ? 1 : .5) * (1 - .3 * clamp(f / 36, 0, 1));
  if (boosting) { p.fuel = Math.max(0, p.fuel - dt * .42); if (Math.random() < .7) puff(v.x - fx * 2, v.y + .7, v.z - fz * 2, -fx * 4 + Math.random() - .5, 1, -fz * 4 + Math.random() - .5, .4, .8, Math.random() < .5 ? '#ff8a1f' : '#ffd45e'); } else if (p) p.fuel = Math.min(1, p.fuel + dt * .13);
  const nx = Math.sin(v.h), nz = Math.cos(v.h); v.vx = (v.ground ? nx : fx) * f + (v.ground ? -nz : rx) * s; v.vz = (v.ground ? nz : fz) * f + (v.ground ? nx : rz) * s;
  const G = (x, z) => d.hover ? Math.max(groundAt(x, z), WATER_Y + .05) : groundAt(x, z);
  const g0 = G(v.x, v.z), ox = v.x, oz = v.z; v.x += v.vx * dt; v.z += v.vz * dt; let g1 = G(v.x, v.z);
  if (g1 - v.y > 1.1) { v.x = ox; v.z = oz; v.vx *= -.35; v.vz *= -.35; g1 = g0; if (p && Math.abs(f) > 6) Sound.bonk(.6); }
  const slope = (g1 - g0) / dt; v.vy -= 24 * dt; v.y += v.vy * dt;
  if (v.y <= g1 + .02 || (v.ground && v.y - g1 < .3 && slope > v.vy - 4 && slope <= 0)) {
    if (!v.ground && p) landed(p, v); v.y = g1; v.vy = clamp(slope, -14, 15); v.ground = true; v.air = 0;
    if (slope) { const k = Math.abs(f) > .01 ? slope / Math.max(3, Math.abs(f)) : 0; v.vx -= nx * k * 5 * dt * Math.sign(f); v.vz -= nz * k * 5 * dt * Math.sign(f); }
  } else { v.ground = false; v.air += dt; }
  // walls: slide along, never stop dead
  for (const b of nearBoxes(v.x, v.z)) { if (v.y > b.h - .3) continue; const cx = clamp(v.x, b.x0, b.x1), cz = clamp(v.z, b.z0, b.z1); let dx = v.x - cx, dz = v.z - cz, q = Math.hypot(dx, dz); if (q >= d.r) continue;
    if (q < .001) { const o = [[v.x - b.x0, -1, 0], [b.x1 - v.x, 1, 0], [v.z - b.z0, 0, -1], [b.z1 - v.z, 0, 1]].sort((a, c) => a[0] - c[0])[0]; dx = o[1]; dz = o[2]; v.x += dx * (o[0] + d.r); v.z += dz * (o[0] + d.r); } else { dx /= q; dz /= q; v.x += dx * (d.r - q); v.z += dz * (d.r - q); }
    const vn = v.vx * dx + v.vz * dz; if (vn < 0) { v.vx -= dx * vn * 1.3; v.vz -= dz * vn * 1.3; if (p && vn < -6) { Sound.bonk(Math.min(1, -vn / 20)); p.shake = Math.min(.6, -vn / 30); }
      if (f > 1 || thr > 0) { const side = nx * dz - nz * dx, k = p && p.mode === 0 ? 3.4 : 2; v.h += (Math.abs(side) < .05 ? .6 : Math.sign(side)) * k * dt * (rev ? 0 : 1); } } }
  if (d.hover) { const sd = shoreDist(v.x, v.z); if (sd > 80) { const q = Math.hypot(v.x, v.z); v.vx -= v.x / q * (sd - 80) * 3 * dt * 8; v.vz -= v.z / q * (sd - 80) * 3 * dt * 8; } if (isWater(v.x, v.z) && Math.abs(f) > 5 && Math.random() < .5) puff(v.x - nx * 2.4, v.y, v.z - nz * 2.4, Math.random() * 4 - 2, 3, Math.random() * 4 - 2, .5, .8, '#e6fbff', 9); }
  else if (isWater(v.x, v.z) && v.y < WATER_Y - .1) { splashAt(v.x, v.z); const s0 = v.safe || { x: v.hx, z: v.hz, h: v.hh }; Object.assign(v, { x: s0.x, z: s0.z, h: s0.h, vx: 0, vz: 0, vy: 0, y: groundAt(s0.x, s0.z), ground: true }); if (p) { say(p, 'Splash! Back on dry land.'); p.camH = v.h; } }
  else if (v.ground && !offroad(v.x, v.z)) { v.st = (v.st || 0) + dt; if (v.st > .6) { v.st = 0; v.safe = { x: v.x, z: v.z, h: v.h }; } }
  if (p && v.ground && (rough || Math.abs(s) > 6) && Math.abs(f) > 9 && Math.random() < .35) puff(v.x - nx * 1.8, v.y + .3, v.z - nz * 1.8, Math.random() - .5, 1.2, Math.random() - .5, .7, 1.1, Math.abs(s) > 6 && !rough ? '#ffffff' : '#ead2a0');
  v.f = f; const L = 1.4, gp = v.ground ? Math.atan2(G(v.x + nx * L, v.z + nz * L) - G(v.x - nx * L, v.z - nz * L), 2 * L) : clamp(v.vy * .03, -.4, .4); v.pitch += (clamp(gp, -.7, .7) - v.pitch) * Math.min(1, 10 * dt); v.roll += (v.steer * clamp(f / 30, -.4, 1) * .13 - v.roll) * Math.min(1, 8 * dt); v.spin += f * dt;
}
function drawVeh(v, t) { const m = v.mesh; m.position.set(v.x, v.y + (v.def.hover ? .25 + Math.sin(t * 3) * .08 : 0), v.z); m.rotation.set(-v.pitch, v.h, 0, 'YXZ'); m.tilt.rotation.z = v.roll; m.tilt.position.y = v.player ? Math.sin(t * 40) * .008 : 0; for (const w of m.wheels) { w.rotation.x = v.spin / (w.scale.y / 2); w.rotation.y = w.userData.front ? -v.steer * .45 : 0; } }
function bump(a, b, ra, rb, wa, wb) { const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01, o = ra + rb - d; if (o <= 0) return 0; const nx = dx / d, nz = dz / d; a.x -= nx * o * wa; a.z -= nz * o * wa; b.x += nx * o * wb; b.z += nz * o * wb; const rel = ((a.vx || 0) - (b.vx || 0)) * nx + ((a.vz || 0) - (b.vz || 0)) * nz; if (rel > 0) { if (a.vx !== undefined) { a.vx -= nx * rel * wa * 1.5; a.vz -= nz * rel * wa * 1.5; } if (b.vx !== undefined) { b.vx += nx * rel * wb * 1.5; b.vz += nz * rel * wb * 1.5; } } return Math.max(rel, .1); }

/* ---------- players ---------- */
let players = [], playing = false, paused = false, T = 0;
const who = p => p.veh || p;
function makePlayer(i, driver, mode) { const p = { i, driver, mode, save: saveOf(driver.id), x: -93 + i * 6, z: -72, y: 0, h: 0, vy: 0, veh: null, camH: 0, fuel: 1, stick: { x: 0, y: 0 }, btn: {}, inp: { x: 0, y: 0, boost: false }, job: null, near: null, mess: 0, flock: null, trail: [], shake: 0, ph: 0, cam: new THREE.PerspectiveCamera(60, 1, .3, 2000), eye: new THREE.Vector3(), foot: null, seat: null, party: 0 }; dress(p); enter(p, vehicles.filter(v => v.def.id === 'zippy' && !v.player)[0], true); snapCam(p); return p; }
function dress(p) { if (p.foot) scene.remove(p.foot); p.foot = makePerson(p.driver.id, p.save.hat); scene.add(p.foot); if (p.veh) { p.veh.mesh.tilt.remove(p.seat); p.seat = seatDriver(p.veh.mesh, p.veh.def, p.driver, p.save.hat); p.foot.visible = false; } }
const locked = (p, d) => (d.needStars && starsOf(p.save) < d.needStars) || (d.needFruit && p.save.fruit.length < d.needFruit);
function enter(p, v, quiet) { if (p.veh) leave(p, true); p.veh = v; v.player = p; p.seat = seatDriver(v.mesh, v.def, p.driver, p.save.hat); p.foot.visible = false; if (!quiet) { Sound.pop(); say(p, v.def.name); } }
function leave(p, quiet) { const v = p.veh; if (!v) return; v.mesh.tilt.remove(p.seat); p.seat = null; v.player = null; p.veh = null; let a = v.h + Math.PI / 2; for (let k = 0; k < 8; k++) { const b = a + k * Math.PI / 4, x = v.x + Math.sin(b) * (v.def.r + 1.2), z = v.z + Math.cos(b) * (v.def.r + 1.2); if (free(x, z, .7)) { p.x = x; p.z = z; break; } if (k === 7) { p.x = v.x; p.z = v.z; } } p.y = Math.max(groundAt(p.x, p.z), v.y); p.vy = 0; p.h = v.h; p.foot.visible = true; if (!quiet) Sound.pop(); }
function useVeh(p, id) { if (p.veh && p.veh.def.id === id) return; const at = who(p), x = at.x, z = at.z, h = p.veh ? p.veh.h : p.h; let v = vehicles.find(v => v.def.id === id && !v.player) || spawnVeh(id, x, z, h); const old = p.veh; if (old) { leave(p, true); Object.assign(old, { x: old.hx, z: old.hz, h: old.hh, vx: 0, vz: 0, y: groundAt(old.hx, old.hz) }); } Object.assign(v, { x, z, h, vx: 0, vz: 0, vy: 0, y: groundAt(x, z), safe: null }); enter(p, v, true); confetti(x, 2, z, 14); }
function moveTo(p, x, z, h) { const o = who(p); Object.assign(o, { x, z, h, y: groundAt(x, z), vy: 0 }); if (p.veh) Object.assign(o, { vx: 0, vz: 0, ground: true, safe: { x, z, h } }); p.camH = h; p.trail = []; snapCam(p); }
function gain(p, n) { p.save.coins = Math.max(0, p.save.coins + n); p.dirty = true; }
function landed(p, v) { if (v.air > .75) { const pts = Math.round(v.air * 100); say(p, `Big air! ${v.air.toFixed(1)} seconds`); gain(p, Math.round(v.air * 3)); Sound.jump(); if (p.job && p.job.def.id === 'stunt') { p.job.score += pts; } } if (v.air > .4) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; puff(v.x + Math.sin(a) * 1.5, v.y + .3, v.z + Math.cos(a) * 1.5, Math.sin(a) * 5, 1, Math.cos(a) * 5, .5, 1, '#fff6e4'); } }
function walkStep(p, dt) {
  const { x, y } = p.inp, mag = Math.min(1, Math.hypot(x, y)); if (mag > .12) { const a = p.camH + Math.atan2(-x, -y); p.h += wrapA(a - p.h) * Math.min(1, 12 * dt); p.x += Math.sin(a) * mag * 6.4 * dt; p.z += Math.cos(a) * mag * 6.4 * dt; const d = wrapA(p.h - p.camH); if (Math.abs(d) < 2.5) p.camH += d * 1.3 * dt; p.ph += mag * 15 * dt; }
  for (const b of nearBoxes(p.x, p.z)) { if (p.y > b.h - .2) continue; const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1), dx = p.x - cx, dz = p.z - cz, q = Math.hypot(dx, dz); if (q < .6 && q > .001) { p.x += dx / q * (.6 - q); p.z += dz / q * (.6 - q); } }
  const g = groundAt(p.x, p.z); p.vy -= 24 * dt; p.y += p.vy * dt; if (p.y <= g) { p.y = g; p.vy = 0; if (p.inp.boost) { p.vy = 10; Sound.jump(); } }
  if (isWater(p.x, p.z) && p.y < WATER_Y - .1) { splashAt(p.x, p.z); const s = p.safe || { x: -93, z: -68 }; p.x = s.x; p.z = s.z; p.y = groundAt(s.x, s.z); say(p, 'Splash! Back on dry land.'); } else if (terrainY(p.x, p.z) > -.3) p.safe = { x: p.x, z: p.z };
  p.foot.position.set(p.x, p.y, p.z); p.foot.rotation.y = p.h; mag > .45 ? p.foot.play('run', dt, mag * 1.95) : mag > .12 ? p.foot.play('walk', dt, mag * 5) : p.foot.play('idle', dt);
}
function camAim(p) { const v = p.veh, o = who(p), dist = v ? v.def.cam + Math.abs(v.f) * .06 : 3.7, up = v ? 1.1 + v.def.cam * .23 : 2.15, h = p.camH; return { o, dist, up, h, look: v ? .9 + v.def.cam * .06 : 1.45 }; }
function stepCam(p, dt) {
  const v = p.veh; if (v) { const back = v.f < -2 ? 0 : 1; p.camH += wrapA(v.h - p.camH) * Math.min(1, (back ? 4.2 : 1) * dt); }
  const c = camAim(p), tx = c.o.x, ty = c.o.y + c.look, tz = c.o.z; let k = 1; for (let i = 3; i <= 8; i++) { const u = i / 8, x = tx - Math.sin(c.h) * c.dist * u, z = tz - Math.cos(c.h) * c.dist * u; if (nearBoxes(x, z).some(b => b.x1 - b.x0 > 2 && x > b.x0 - .5 && x < b.x1 + .5 && z > b.z0 - .5 && z < b.z1 + .5 && ty + (c.up - c.look) * u < b.h)) { k = (i - 1) / 8; break; } }
  p.camK = lerp(p.camK || 1, k, Math.min(1, (k < (p.camK || 1) ? 14 : 2.5) * dt)); const d = c.dist * p.camK, ex = tx - Math.sin(c.h) * d, ez = tz - Math.cos(c.h) * d, ey = Math.max(c.o.y + c.up + (1 - p.camK) * 3, groundAt(ex, ez) + .9);
  p.eye.x = ex; p.eye.z = ez; p.eye.y += (ey - p.eye.y) * Math.min(1, 9 * dt); p.cam.position.copy(p.eye); if (p.shake > 0) { p.shake -= dt * 1.6; p.cam.position.y += Math.sin(T * 70) * p.shake * .4; } p.cam.lookAt(tx + Math.sin(c.h) * 3, ty, tz + Math.cos(c.h) * 3);
  const a = p.cam.aspect, fov = (a < .75 ? 72 : a < 1.2 ? 64 : 52) + (v ? clamp(v.f, 0, 45) * .28 : 0); p.cam.fov += (fov - p.cam.fov) * Math.min(1, 5 * dt); p.cam.updateProjectionMatrix();
}
function snapCam(p) { p.camH = p.veh ? p.veh.h : p.h; const c = camAim(p); p.eye.set(c.o.x, c.o.y + c.up, c.o.z); }

/* ---------- jobs ---------- */
const JOBS = [
  { id: 'pizza', name: 'Pizza Pronto', x: -30, z: -124.5, color: '#e8505b', blurb: 'Carry hot pizzas to hungry houses.' },
  { id: 'taxi', name: 'Cove Cab', x: 30, z: -55.5, color: '#ffc93c', blurb: 'Pick up townsfolk and take them where they\u2019re going.', veh: 'cab' },
  { id: 'ducks', name: 'Duckling Round-up', x: -90, z: 115.5, color: '#ffe066', blurb: 'Find the lost ducklings and lead them back to the lake.' },
  { id: 'splash', name: 'Splash Crew', x: 90, z: 55.5, color: '#4aa8ff', blurb: 'Cool down smoky barbecues with the fire truck.', veh: 'squirt' },
  { id: 'rally', name: 'Cove Rally', x: -150, z: -55.5, color: '#2f9e94', blurb: 'Drive through every gate around the island.' },
  { id: 'stunt', name: 'Stunt Show', x: 74, z: 120, color: '#8d74d6', blurb: 'Fly off the ramps in Stomper and rack up air time.', veh: 'stomper' }
];
const jobIcon = id => { const b = new Build().fin(.35, .1, 1.12), DARK = '#1d2024'; if (id === 'pizza') { b.add('cyl', '#e0a050', 0, 0, 0, 2.6, .3, 2.6, Math.PI / 2).add('cyl', '#ffd45e', 0, 0, 0, 2.2, .4, 2.2, Math.PI / 2); for (let e = 0; e < 5; e++) b.add('cyl', '#e8505b', Math.sin(e * 1.26) * .68, Math.cos(e * 1.26) * .68, 0, .46, .5, .46, Math.PI / 2); } if (id === 'taxi') b.add('dome', '#ffc93c', 0, -.6, 0, 2.6, 2.4, 2.6).add('cyl', DARK, 0, -.75, 0, 3, .3, 3).add('ball', DARK, 0, .75, 0, .5, .4, .5); if (id === 'ducks') b.add('ball', '#ffd93c', 0, -.3, 0, 1.6, 1.4, 2).add('ball', '#ffe066', 0, .8, .5, 1.2, 1.2, 1.2).add('cone', '#ff9d2e', 0, .7, 1.2, .5, .7, .4, Math.PI / 2); if (id === 'splash') b.add('ball', '#4aa8ff', 0, -.3, 0, 1.9, 1.9, 1.9).add('cone', '#4aa8ff', 0, .85, 0, 1.6, 1.8, 1.6); if (id === 'rally') { b.add('cyl6', '#fff', -1, 0, 0, .18, 3.2, .18); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) b.add('box', (i + j) % 2 ? DARK : '#fff', -.6 + i * .55, 1.2 - j * .55, 0, .55, .55, .1); } if (id === 'stunt') for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; b.add('cone4', '#ffc93c', Math.sin(a) * .8, Math.cos(a) * .8, 0, .8, 1.3, .5, 0, 0, -a); } if (id === 'stunt') b.add('ball', '#ffc93c', 0, 0, 0, 1.3, 1.3, .5); return b.mesh(); };
const beamMat = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, transparent: true, opacity: .26, depthWrite: false, side: THREE.DoubleSide }), beamGeo = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true);
for (const j of JOBS) { j.y = groundAt(j.x, j.z); j.icon = jobIcon(j.id); j.icon.scale.setScalar(.72); j.icon.position.set(j.x, j.y + 4, j.z); j.beam = new THREE.Mesh(beamGeo, beamMat(j.color)); j.beam.scale.set(3.4, 7, 3.4); j.beam.position.set(j.x, j.y + 3.5, j.z); scene.add(j.icon, j.beam); }
const beacon = new THREE.Mesh(beamGeo, beamMat('#ff8a1f')); beacon.scale.set(5, 60, 5); scene.add(beacon);
const gate = new Build().fin(.4, .1, 1.1).add(new THREE.TorusGeometry(5.4, .28, 10, 48), '#f07a10', 0, 4, 0).fin(.4, .1, 1.06).add(new THREE.TorusGeometry(5.4, .34, 8, 12, .3), '#f4f1ea', 0, 4, 0).mesh(); scene.add(gate);
const arrow = new Build().add('cone4', '#ff8a1f', 0, 0, .9, 1.3, 1.8, .5, Math.PI / 2).add('box', '#ff8a1f', 0, 0, -.5, .7, .36, 1.4).mesh(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false, depthTest: false }), false, false); arrow.renderOrder = 9; arrow.material.transparent = true; scene.add(arrow);
const curbs = EDGES.filter(([i, j, dx, dz]) => { const a = blockAt(j - (dx ? 1 : 0), i - (dz ? 1 : 0)), b = blockAt(j, i); return a && b; }).flatMap(([i, j, dx, dz]) => [-1, 1].map(s => ({ x: nodeX(i) + dx * 30 + dz * 4.5 * s, z: nodeX(j) + dz * 30 + dx * 4.5 * s, sx: dz * s, sz: dx * s })));
const RALLY = [[0, 2], [0, 0], [2, 0], [3, 0], [3, 2], [3, 3], [5, 3], [6, 3], [6, 4], [4, 4], [4, 6], [2, 6], [0, 6], [0, 5], [2, 5], [2, 3], [2, 2], [1, 2]].map(([i, j]) => ({ x: nodeX(i), z: nodeX(j), r: 9 }));
function chain(from, n, min = 55, max = 190) { const out = []; let c = from; for (let k = 0; k < n; k++) { let o = curbs.filter(q => { const d = Math.abs(q.x - c.x) + Math.abs(q.z - c.z); return d > min && d < max && !out.includes(q); }); c = o[Math.floor(Math.random() * o.length)] || curbs[0]; out.push(c); } return out; }
function startJob(p, def) {
  stopJob(p); if (def.veh) useVeh(p, def.veh); else if (!p.veh) useVeh(p, 'zippy'); const lvl = p.save.lvl[def.id] || 0, n = 3 + Math.min(lvl, 4), j = p.job = { def, lvl, t: 0, i: 0, score: 0, props: [], steps: [], ducks: [], grills: [] }, at = who(p);
  if (def.id === 'pizza') j.steps = chain(at, n).map((c, k) => ({ ...c, r: 7, text: `House ${k + 1} of ${n}` }));
  if (def.id === 'taxi') { const c = chain(at, n % 2 ? n + 1 : n, 50, 170); j.steps = c.map((q, k) => ({ ...q, r: 7, slow: p.mode > 0, pick: k % 2 === 0, text: k % 2 ? 'Drop off your passenger' : 'Pick up a passenger' })); j.steps.forEach((s, k) => { if (s.pick) { const g = makePerson(TOWN[(k + lvl * 2 + p.i) % 9]); s.wave = 1; g.position.set(s.x + s.sx * 2.6, SIDE, s.z + s.sz * 2.6); g.rotation.y = Math.atan2(-s.sx, -s.sz); scene.add(g); j.props.push(g); s.g = g; } }); }
  if (def.id === 'rally') { const m = lvl === 0 ? 8 : lvl === 1 ? 13 : RALLY.length; j.steps = RALLY.slice(0, m).map((s, k) => ({ ...s, gate: true, text: `Gate ${k + 1} of ${m}` })); }
  if (def.id === 'ducks') { chain(at, n + 1, 40, 150).forEach(c => { const g = makeDuckling(), d = { x: c.x + c.sx * 3, z: c.z + c.sz * 3, g, got: false, ph: Math.random() * 6 }; g.scale.setScalar(1.7); scene.add(g); j.props.push(g); j.ducks.push(d); }); j.home = { x: LAKE.x + .588 * 45, z: LAKE.z + .809 * 45, r: 9 }; }
  if (def.id === 'splash') chain(at, n, 45, 150).forEach(c => { const g = makeGrill(), x = c.x + c.sx * 3.4, z = c.z + c.sz * 3.4; g.position.set(x, .12, z); scene.add(g); j.props.push(g); j.grills.push({ x, z, heat: 1 }); });
  if (def.id === 'stunt') j.goal = 300 + 120 * Math.min(lvl, 5);
  let len = 0, c = at; for (const s of j.steps.length ? j.steps : j.ducks.length ? [...j.ducks, j.home] : j.grills) { len += Math.abs(s.x - c.x) + Math.abs(s.z - c.z); c = s; }
  j.par = def.id === 'stunt' ? 26 + j.goal / 14 : len / ((p.mode === 2 ? 15.5 : 11.5) * (def.id === 'rally' ? 1.5 : 1)) + 7 + 2.5 * (j.steps.length + j.ducks.length + j.grills.length) + (def.id === 'splash' ? 4 * n : def.id === 'taxi' ? 2 * j.steps.length : 0); if (p.mode === 2) j.limit = j.par * 1.4;
  say(p, def.name + (lvl ? `, round ${lvl + 1}` : '')); Sound.beep(true); hud(p);
}
function stopJob(p) { const j = p.job; if (!j) return; j.props.forEach(g => scene.remove(g)); p.job = null; p.cool = 2; }
function winJob(p) { const j = p.job, r = j.t / j.par, st = p.mode === 0 ? 3 : p.mode === 1 ? (r < 1 ? 3 : r < 1.6 ? 2 : 1) : (r < .85 ? 3 : r < 1.1 ? 2 : 1), id = j.def.id, s = p.save, pay = (20 + 10 * j.lvl + st * 10) * (p.mode === 2 ? 2 : 1), before = starsOf(s); s.stars[id] = Math.max(s.stars[id] || 0, st); s.lvl[id] = j.lvl + 1; gain(p, pay); stopJob(p); const o = who(p); confetti(o.x, o.y + 2, o.z, 60); Sound.win(); card(p, j.def.name, st, `+${pay} coins`); if (before < 8 && starsOf(s) >= 8) setTimeout(() => say(p, 'You unlocked The Comet! Find it at Home Garage.'), 3400); saveAll(); }
const target = p => { const j = p.job; if (p.party) return partyTarget(p); if (!j) return null; const o = who(p), near = l => l.reduce((a, b) => !a || Math.hypot(b.x - o.x, b.z - o.z) < Math.hypot(a.x - o.x, a.z - o.z) ? b : a, null); if (j.ducks.length) return near(j.ducks.filter(d => !d.got)) || j.home; if (j.grills.length) return near(j.grills.filter(g => g.heat > 0)); return j.steps[j.i] || null; };
function stepJob(p, dt) {
  const j = p.job, o = who(p), sp = p.veh ? Math.abs(p.veh.f) : 0; j.t += dt; if (j.limit && j.t > j.limit) { stopJob(p); Sound.sad(); say(p, 'Out of time! Have another go.'); return; }
  const at = s => Math.hypot(s.x - o.x, s.z - o.z) < s.r; for (const s of j.steps) if (s.g) s.g.play(Math.hypot(s.x - o.x, s.z - o.z) < 45 ? 'wave' : 'idle', dt);
  if (j.steps.length) { const s = j.steps[j.i]; if (at(s)) { if (s.slow && sp > 9) { p.slowT = .3; } else { j.i++; Sound.fruit(); confetti(o.x, o.y + 2, o.z, 14); if (s.pick) scene.remove(s.g); if (j.i >= j.steps.length) return winJob(p); } } }
  if (j.ducks.length) { let k = 0; for (const d of j.ducks) { d.ph += dt * 9; if (!d.got) { d.g.position.set(d.x, .12 + Math.abs(Math.sin(d.ph * .5)) * .5, d.z); d.g.rotation.y += dt; if (Math.hypot(d.x - o.x, d.z - o.z) < 5) { d.got = true; d.n = j.ducks.filter(q => q.got).length; Sound.pop(); say(p, `Quack! ${d.n} of ${j.ducks.length}`); } } else { const tr = p.trail[Math.min(p.trail.length - 1, 5 + (d.n - 1) * 3)] || o; d.x += (tr.x - d.x) * Math.min(1, 7 * dt); d.z += (tr.z - d.z) * Math.min(1, 7 * dt); d.g.position.set(d.x, groundAt(d.x, d.z) + Math.abs(Math.sin(d.ph)) * .35, d.z); d.g.rotation.y = Math.atan2(o.x - d.x, o.z - d.z); k++; } } if (k === j.ducks.length && at(j.home)) return winJob(p); }
  if (j.grills.length) { let left = 0; for (const g of j.grills) if (g.heat > 0) { left++; if (Math.random() < .5) puff(g.x + Math.random() - .5, 1.6, g.z + Math.random() - .5, 0, 3 + Math.random() * 2, 0, .7, .9, Math.random() < .6 ? '#ff8a1f' : '#ffd45e'); if (Math.random() < .15) puff(g.x, 3, g.z, .6, 4, 0, 1.6, 1.8, '#8d93a3'); } if (!left) return winJob(p); }
  if (j.goal && j.score >= j.goal) return winJob(p);
}
function squirt(p, dt) { const v = p.veh, fx = Math.sin(v.h), fz = Math.cos(v.h); let best = null, bd = 21; if (p.job) for (const g of p.job.grills) if (g.heat > 0) { const dx = g.x - v.x, dz = g.z - v.z, d = Math.hypot(dx, dz), a = Math.abs(wrapA(Math.atan2(dx, dz) - v.h)); if (d < bd && a < [2, 1.3, .8][p.mode]) { best = g; bd = d; } }
  let ax = fx, az = fz, sp = 22; if (best) { ax = (best.x - v.x) / bd; az = (best.z - v.z) / bd; sp = bd * 1.7; best.heat -= dt * 1.1; if (best.heat <= 0) { Sound.fruit(); say(p, 'Cooled down!'); for (let i = 0; i < 14; i++) puff(best.x, 1.5, best.z, Math.random() * 4 - 2, 3 + Math.random() * 3, Math.random() * 4 - 2, 1.3, 1.8, '#ffffff'); } }
  for (let i = 0; i < 3; i++) puff(v.x + fx * 1.8, v.y + 3.3, v.z + fz * 1.8, ax * sp + Math.random() * 2 - 1, 3.5 + Math.random() * 1.5, az * sp + Math.random() * 2 - 1, .75, .6, i ? '#7fd4ff' : '#ffffff', 15); if ((p.sq = (p.sq || 0) + dt) > .09) { p.sq = 0; Sound.spray(); } }

/* ---------- geese: the only trouble in town ---------- */
function callGeese(p) { p.mess = 0; const o = who(p); p.flock = { t: 0, birds: [0, 1, 2].map(k => { const g = makeGoose(), a = Math.random() * TAU; scene.add(g); return { g, x: o.x + Math.sin(a) * (24 + k * 3), z: o.z + Math.cos(a) * (24 + k * 3), ph: k }; }) }; Sound.goose(); say(p, p.mode === 0 ? 'Goose parade! They like you.' : 'You made a mess. Goose patrol!'); }
function stepGeese(p, dt) { const f = p.flock, o = who(p); f.t += dt; const life = p.mode === 0 ? 14 : 18; let hit = false;
  f.birds.forEach((b, k) => { let tx = o.x, tz = o.z, sp = [13, 14, 18.5][p.mode]; if (p.mode === 0) { const t = p.trail[Math.min(p.trail.length - 1, 5 + k * 4)]; if (t) { tx = t.x; tz = t.z; } sp = 24; } const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz) || 1, go = f.t > life || f.done; const s = go ? 22 : Math.min(sp, d * 4); b.x += dx / d * s * dt * (go ? -1 : 1); b.z += dz / d * s * dt * (go ? -1 : 1); b.ph += dt * 14; b.up = (b.up || 0) + (go ? dt * 9 : 0); b.g.position.set(b.x, Math.max(0, groundAt(b.x, b.z)) + Math.abs(Math.sin(b.ph)) * .3 + b.up, b.z); b.g.rotation.set(0, Math.atan2(dx, dz) + (go ? Math.PI : 0), Math.sin(b.ph) * .12); if (!go && p.mode && d < 3.2 && Math.abs(o.y - b.g.position.y) < 3) hit = true; });
  if (hit) { const n = Math.min(p.save.coins, p.mode === 2 ? 10 : 5); gain(p, -n); f.done = true; f.t = life; Sound.goose(); say(p, n ? `Honk! The geese took ${n} coins.` : 'Honk! Off they go.'); p.shake = .4; for (let i = 0; i < n; i++) puff(o.x, o.y + 2, o.z, Math.random() * 10 - 5, 8, Math.random() * 10 - 5, .9, .6, '#ffc93c', 16); }
  if (f.t > life && !f.done) { f.done = true; if (p.mode === 0) { gain(p, 5); say(p, 'The geese loved that. +5 coins'); } else { gain(p, 10); say(p, 'You outran the geese! +10 coins'); } }
  if (f.t > life + 4) { f.birds.forEach(b => scene.remove(b.g)); p.flock = null; } }

/* ---------- party games: everyone in town plays the same round from one seed ---------- */
let party = null; const seen = new Set(); const rushMesh = instanced(fruitMesh.geometry, Array(30).fill(0)); rushMesh.visible = false;
function startParty(kind, id, seed, left) {
  if (party) endParty(true); seen.add(id); players.forEach(p => { stopJob(p); p.party = 1; p.pi = 0; p.ps = 0; p.fin = 0; }); party = { id, kind, seed, t: -3.5, dur: kind === 'rush' ? 75 : 200, items: [], got: 0, out: null };
  if (kind === 'rush') { const R = rng(seed); while (party.items.length < 30) { const c = curbs[Math.floor(R() * curbs.length)], k = (R() - .5) * 30; if (Math.abs(c.x) < 125 && Math.abs(c.z) < 125) party.items.push({ x: c.x - c.sx * 2 + c.sz * k, z: c.z - c.sz * 2 + c.sx * k, on: true }); } }
  else { const me = net.on ? net.slot() * 2 : 0; players.forEach((p, k) => { useVeh(p, 'zippy'); const n = me + k; moveTo(p, -126 + Math.floor(n / 2) * 6, -60 + (n % 2 ? 3 : -3), -Math.PI / 2); }); }
  players.forEach(p => { say(p, kind === 'rush' ? 'Kumquat Rush! Grab the most.' : 'Cove Grand Prix! Follow the gates.'); hud(p); }); $('sheet').hidden = true; $('results').hidden = true; paused = false;
}
const partyTarget = p => { if (!party || party.t < 0) return null; if (party.kind === 'race') return p.fin ? null : { ...RALLY[p.pi], gate: true }; const o = who(p); return party.items.filter(f => f.on).reduce((a, b) => !a || Math.hypot(b.x - o.x, b.z - o.z) < Math.hypot(a.x - o.x, a.z - o.z) ? b : a, null); };
function stepParty(dt) {
  const q = party, a = Math.ceil(-q.t); q.t += dt; if (q.t < 0) { if (Math.ceil(-q.t) !== a) Sound.beep(false); return; } if (q.t - dt < 0) Sound.beep(true);
  for (const p of players) { const o = who(p); if (q.kind === 'rush') q.items.forEach((f, k) => { if (f.on && Math.hypot(f.x - o.x, f.z - o.z) < 3.4) { f.on = false; q.got |= 1 << k; p.ps++; Sound.fruit(); confetti(o.x, o.y + 2, o.z, 10); } }); else if (!p.fin) { const g = RALLY[p.pi]; if (Math.hypot(g.x - o.x, g.z - o.z) < 10) { p.pi++; p.ps = p.pi; Sound.fruit(); if (p.pi === RALLY.length) { p.fin = q.t; confetti(o.x, o.y + 2, o.z, 60); Sound.win(); say(p, `Finished in ${q.t.toFixed(1)} s!`); } } } }
  const all = scores(); if (q.kind === 'rush' ? q.t > q.dur || !q.items.some(f => f.on) : q.t > q.dur || (all.length > 0 && all.every(s => s.fin))) endParty();
}
function scores() { const a = players.map(p => ({ name: p.driver.name, s: p.ps, fin: p.fin, me: true })); if (party) for (const r of net.cars.values()) if (r.pg === party.id) a.push({ name: r.d.name, s: r.ps, fin: r.fin }); return a.sort((x, y) => party && party.kind === 'race' ? (x.fin || 1e9 - x.s) - (y.fin || 1e9 - y.s) : y.s - x.s); }
function endParty(quiet) { const list = scores(), q = party; players.forEach(p => { p.party = 0; p.cool = 2; gain(p, 10 + p.ps * 2); }); party = null; rushMesh.visible = false; if (quiet) return; saveAll(); Sound.win(); $('resTitle').textContent = q.kind === 'rush' ? 'Kumquat Rush' : 'Cove Grand Prix'; $('resList').replaceChildren(...list.map((s, i) => { const li = document.createElement('li'), n = document.createElement('b'), v = document.createElement('span'); n.textContent = s.name; v.textContent = q.kind === 'rush' ? `${s.s} kumquat${s.s === 1 ? '' : 's'}` : s.fin ? `${s.fin.toFixed(1)} s` : `${s.s} gates`; li.append(n, v); if (i === 0) li.className = 'top'; return li; })); $('results').hidden = false; lastKind = q.kind; }
let lastKind = 'rush'; const newParty = kind => startParty(kind, Date.now() % 1e9 * 100 + Math.floor(Math.random() * 100), Math.floor(Math.random() * 1e9));

/* ---------- phones together (optional: only where the page is given a live room) ---------- */
const net = { room: null, on: false, cars: new Map(), t: 0, slot() { const l = this.room.peers().map(p => p.peer).sort(), me = this.room.peers().find(p => p.sameTab); return me ? l.indexOf(me.peer) : 0; } };
const num = (v, a, b) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : 0, int = (v, n) => Math.floor(num(v, 0, n));
async function joinNet() {
  const say = t => { $('netmsg').textContent = t; }; $('netbtn').disabled = true; say('Looking for the other phones\u2026');
  try { const c = window.claude; net.room = net.room || (c && c.use ? await Promise.race([c.use('room'), new Promise(r => setTimeout(() => r(null), 15000))]) : null); } catch (e) { net.room = null; }
  if (!net.room) { say('This view can\u2019t link phones. You can still share one phone with split screen.'); $('netbtn').disabled = false; return; }
  net.on = true; $('netbtn').textContent = 'Linked'; const show = () => { const n = net.room.peers().filter(p => p.kind === 'viewer').length; say(n > 1 ? `${n} phones are in town. Pick a driver and play!` : 'Linked. Open this same page on the next phone and tap Link phones there.'); };
  net.room.onPeers(ch => { show(); const live = new Set(); for (const q of ch.peers) { if (q.sameTab || q.kind !== 'viewer') continue; const pr = q.presence || {}; (Array.isArray(pr.ps) ? pr.ps.slice(0, 2) : []).forEach((s, k) => { if (s && typeof s === 'object') { const id = q.peer + k; live.add(id); hearCar(id, s); } }); const g = pr.pg; if (g && typeof g === 'object' && playing) { const id = num(g.id, 0, 1e12); if (id && !seen.has(id)) { if (num(g.t, -9, 999) < 6) startParty(g.kind === 'race' ? 'race' : 'rush', id, int(g.seed, 1e9)); else seen.add(id); } if (party && party.id === id && party.kind === 'rush') { const got = num(g.got, -(2 ** 31), 2 ** 31) | 0; party.items.forEach((f, i) => { if (got >> i & 1) f.on = false; }); } } }
    for (const [id, r] of net.cars) if (!live.has(id)) dropCar(id, r); }, () => { net.on = false; say('The link dropped. You can keep playing here.'); for (const [id, r] of net.cars) dropCar(id, r); }); show();
}
function dropCar(id, r) { scene.remove(r.m); scene.remove(r.foot); net.cars.delete(id); }
function hearCar(id, s) {
  let r = net.cars.get(id); const d = DRIVERS[int(s.d, 5)], vi = s.v === -1 ? -1 : int(s.v, VEH.length - 1), hat = int(s.hat, 6), look = d.id + vi + '/' + hat, a = Array.isArray(s.p) ? s.p : [];
  if (!r || r.look !== look) { const old = r; if (r) dropCar(id, r); r = { look, d, vi, x: num(a[0], -400, 400), y: num(a[1], -20, 60), z: num(a[2], -400, 400), h: num(a[3], -1e3, 1e3), ph: 0, m: new THREE.Group(), foot: makePerson(d.id, hat) }; if (vi >= 0) { r.m = makeVehicle(VEH[vi], '#1d4a94'); seatDriver(r.m, VEH[vi], d, hat); } r.foot.visible = vi < 0; r.m.visible = vi >= 0; scene.add(r.m, r.foot); net.cars.set(id, r); if (!old && playing) players.forEach(p => window.say(p, `${d.name} is in town!`)); }
  r.tx = num(a[0], -400, 400); r.ty = num(a[1], -20, 60); r.tz = num(a[2], -400, 400); r.th = num(a[3], -1e3, 1e3); r.f = num(a[4], -60, 60); r.pg = num(s.pg, 0, 1e12); r.ps = int(s.ps, 99); r.fin = num(s.fin, 0, 999);
}
function stepNet(dt) {
  for (const r of net.cars.values()) { const k = Math.min(1, 9 * dt); if (Math.hypot(r.tx - r.x, r.tz - r.z) > 40) { r.x = r.tx; r.z = r.tz; } r.x += (r.tx - r.x) * k; r.y += (r.ty - r.y) * k; r.z += (r.tz - r.z) * k; r.h += wrapA(r.th - r.h) * k; const m = r.vi < 0 ? r.foot : r.m; m.position.set(r.x, r.y, r.z); m.rotation.y = r.h; if (r.vi < 0) r.f > 2.8 ? r.foot.play('run', dt, r.f / 4.6) : r.foot.play(r.f > .5 ? 'walk' : 'idle', dt); else r.m.wheels.forEach(w => { w.rotation.x += r.f * dt / (w.scale.y / 2); }); }
  net.t += dt; if (net.on && net.t > .08) { net.t = 0; const f2 = v => Math.round(v * 100) / 100; net.room.presence({ ps: players.map(p => { const o = who(p); return { d: DRIVERS.indexOf(p.driver), v: p.veh ? VEH.indexOf(p.veh.def) : -1, hat: p.save.hat, p: [f2(o.x), f2(o.y), f2(o.z), f2(wrapA(o.h)), f2(p.veh ? p.veh.f : Math.hypot(p.inp.x, p.inp.y) * 6.4)], pg: party ? party.id : 0, ps: p.ps || 0, fin: p.fin || 0 }; }), pg: party ? { id: party.id, kind: party.kind, seed: party.seed, t: f2(party.t), got: party.got } : null }).catch(() => { }); }
}

/* ---------- world step ---------- */
const keys = new Set();
function readInput(p) {
  const s = p.stick, two = players.length > 1, k = (a, b) => (keys.has(a) || (b && !two && keys.has(b)) ? 1 : 0), map = p.i ? ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'ShiftRight', 'Slash'] : ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space', 'KeyF'], alt = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
  const kx = k(map[1], alt[1]) - k(map[0], alt[0]), ky = k(map[3], alt[3]) - k(map[2], alt[2]); p.inp.x = kx || (ky ? 0 : s.x); p.inp.y = ky || (kx ? 0 : s.y); if (kx && !ky && p.veh) p.inp.y = -.3; p.inp.boost = !!p.btn.boost || keys.has(map[4]); p.inp.act = !!p.btn.act || keys.has(map[5]);
  if (party && party.t < 0) { p.inp.x = p.inp.y = 0; p.inp.boost = false; }
}
function step(dt) {
  T += dt; daylight(dt); world.spin(T);
  if (playing) {
    if (party) stepParty(dt);
    for (const v of vehicles) if (!v.player && (Math.abs(v.vx) + Math.abs(v.vz) > .05 || !v.ground)) driveStep(v, NOIN, dt);
    for (const p of players) {
      readInput(p); if (p.veh) driveStep(p.veh, p.inp, dt); else walkStep(p, dt); const v = p.veh, o = who(p);
      if (p.inp.act && v && v.def.squirt) squirt(p, dt); else if (p.inp.act && !p.was && v) { Sound.horn(v.def.id); if (p.flock && p.mode < 2) p.flock.birds.forEach(b => { b.x += (b.x - o.x) * .5; b.z += (b.z - o.z) * .5; }); } p.was = p.inp.act;
      const t0 = p.trail[0]; if (!t0 || Math.hypot(t0.x - o.x, t0.z - o.z) > .7) { p.trail.unshift({ x: o.x, z: o.z }); if (p.trail.length > 60) p.trail.pop(); }
      const R = v ? v.def.r : .6;
      if (v) { for (const w of vehicles) if (w !== v && Math.abs(w.y - v.y) < 2 && !(w.player && w.player.i < p.i)) { const h = bump(v, w, v.def.r * .95, w.def.r * .95, w.player ? .5 : .55, w.player ? .5 : .45); if (h > 4) Sound.bonk(.6); } for (const t of traffic) { const h = v.y < 2 ? bump(v, t, v.def.r, t.r, .7, .3) : 0; if (h > 5) { Sound.bonk(.8); p.shake = .25; t.sp = 0; } } for (const r of net.cars.values()) if (r.vi >= 0) { const h = bump(v, { x: r.x, z: r.z }, v.def.r * .9, 1.6, 1, 0); if (h > 4) Sound.bonk(.6); } }
      else for (const w of [...vehicles, ...traffic]) { const r = w.def ? w.def.r * .85 : w.r, dx = p.x - w.x, dz = p.z - w.z, d = Math.hypot(dx, dz) || .1; if (d < r + .5) { p.x = w.x + dx / d * (r + .5); p.z = w.z + dz / d * (r + .5); } }
      COINS.forEach(c => { if (!c.off && Math.abs(c.x - o.x) < 2.3 && Math.abs(c.z - o.z) < 2.3 && o.y < 2.5) { c.off = 40; gain(p, 1); p.fuel = Math.min(1, p.fuel + .06); Sound.coin(); } });
      FRUIT.forEach((f, k) => { if (Math.hypot(f.x - o.x, f.z - o.z) < R + 1.9 && Math.abs(f.y - o.y - 1) < 3.2) for (const q of players) if (!q.save.fruit.includes(k)) { q.save.fruit.push(k); gain(q, 10); q.fuel = 1; Sound.fruit(); confetti(f.x, f.y, f.z, 24); say(q, q.save.fruit.length === 15 ? 'You unlocked the Bubble Hovercraft! It\u2019s at Home Garage.' : q.save.fruit.length === 40 ? 'All 40 golden kumquats! You\u2019re the pride of the Cove.' : `Golden kumquat ${q.save.fruit.length} of 40`); saveAll(); } });
      if (v && Math.abs(v.f) > 4) PROPS.forEach((l, k) => l.forEach(q => { if (!q.on && Math.abs(q.x - v.x) < 3 && Math.abs(q.z - v.z) < 3 && Math.hypot(q.x - v.x, q.z - v.z) < v.def.r + .6 && Math.abs(q.y - v.y) < 2) { q.on = true; q.t = 0; q.vx = v.vx * 1.1 + Math.random() * 6 - 3; q.vz = v.vz * 1.1 + Math.random() * 6 - 3; q.vy = 7 + Math.random() * 5; Sound.bonk(.35); if (!p.flock && !p.party) { p.mess += 1; if (p.mess >= 7) callGeese(p); } } }));
      p.mess = Math.max(0, p.mess - dt * .14); if (p.flock) stepGeese(p, dt); if (p.job) stepJob(p, dt); p.cool = Math.max(0, (p.cool || 0) - dt); p.slowT = Math.max(0, (p.slowT || 0) - dt);
      p.near = null; if (!p.job && !p.party) for (const j of JOBS) if (Math.hypot(j.x - o.x, j.z - o.z) < 7.5) p.near = j;
      p.ride = null; if (!v) { let b = 5.5; for (const w of vehicles) if (!w.player) { const d = Math.hypot(w.x - p.x, w.z - p.z) - w.def.r; if (d < b) { b = d; p.ride = w; } } }
      stepCam(p, dt); Sound.engine(p.i, v ? Math.abs(v.f) : 0, !!v && !paused, v && v.def.r > 1.75);
    }
    stepNet(dt);
  }
  for (const t of traffic) stepTraffic(t, dt); for (const p of peds) stepPed(p, dt); for (const p of statues) stepStatue(p, dt); for (const v of vehicles) drawVeh(v, T); if (beams.visible) { let n = 0; for (const c of [...traffic, ...vehicles.filter(v => v.player)]) { M4.makeRotationY(c.h).setPosition(c.x + Math.sin(c.h) * 8.5, groundAt(c.x, c.z) + .12, c.z + Math.cos(c.h) * 8.5); beams.setMatrixAt(n++, M4); } beams.count = n; beams.instanceMatrix.needsUpdate = true; }
  PROPS.forEach((l, k) => l.forEach((q, i) => { if (!q.on) return; q.t += dt; q.vy -= 22 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const g = Math.max(terrainY(q.x, q.z), WATER_Y); if (q.y < g) { q.y = g; q.vy = q.vy < -3 ? -q.vy * (k === 3 ? .7 : .4) : 0; q.vx *= .8; q.vz *= .8; } q.r += Math.hypot(q.vx, q.vz) * dt * .6; if (q.t > 9 && !players.some(p => Math.hypot(who(p).x - q.hx, who(p).z - q.hz) < 45)) Object.assign(q, { on: false, x: q.hx, z: q.hz, y: terrainY(q.hx, q.hz), r: 0, vx: 0, vz: 0 }); setProp(k, i); }));
  COINS.forEach((c, i) => { if (c.off) c.off = Math.max(0, c.off - dt); const s = c.off ? 0 : 1; M4.makeRotationY(T * 2.6 + i).scale(_v.set(s, s, s)).setPosition(c.x, 1.1, c.z); coinMesh.setMatrixAt(i, M4); }); coinMesh.instanceMatrix.needsUpdate = true;
  FRUIT.forEach((f, i) => { const s = playing && players.every(p => p.save.fruit.includes(i)) ? 0 : 1; M4.makeRotationY(T * 1.4 + i).scale(_v.set(s, s, s)).setPosition(f.x, f.y + Math.sin(T * 2 + i) * .25, f.z); fruitMesh.setMatrixAt(i, M4); }); fruitMesh.instanceMatrix.needsUpdate = true;
  if (party && party.kind === 'rush') { rushMesh.visible = true; party.items.forEach((f, i) => { const s = f.on ? 1.35 : 0; M4.makeRotationY(T * 2 + i).scale(_v.set(s, s, s)).setPosition(f.x, 1.9 + Math.sin(T * 3 + i) * .3, f.z); rushMesh.setMatrixAt(i, M4); }); rushMesh.instanceMatrix.needsUpdate = true; }
  for (const j of JOBS) { j.icon.rotation.y = T * 1.3; j.icon.position.y = j.y + 4.2 + Math.sin(T * 2) * .3; } stepParts(dt);
}

/* ---------- drawing ---------- */
const titleCam = new THREE.PerspectiveCamera(50, 1, 2, 2400); let W = 1, H = 1;
function size() { W = Math.max(1, innerWidth); H = Math.max(1, innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, [1, 1.5, 2][quality])); renderer.setSize(W, H, false); titleCam.aspect = W / H; titleCam.fov = W < H ? 66 : 46; titleCam.updateProjectionMatrix(); players.forEach(layout); }
function rect(p) { const n = players.length; return n < 2 ? [0, 0, W, H] : W > H ? [p.i * W / 2, 0, W / 2, H] : [0, p.i * H / 2, W, H / 2]; }
function layout(p) { const [x, y, w, h] = rect(p); if (p.pane) Object.assign(p.pane.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' }); p.cam.aspect = w / h; }
function shot(cam, fx, fz) { sky.position.copy(cam.position); sun.target.position.set(fx, 0, fz); sun.position.set(fx, 0, fz).addScaledVector(sunDir, 130); renderer.render(scene, cam); }
function draw() {
  renderer.setScissorTest(true); const oneView = !playing;
  if (oneView) { const a = T * .03 + 3.75, r = W < H ? 150 : 132; titleCam.position.set(Math.sin(a) * r, 46, Math.cos(a) * r); titleCam.lookAt(0, W < H ? 14 : 16, 0); beacon.visible = gate.visible = arrow.visible = false; JOBS.forEach(j => { j.icon.visible = j.beam.visible = false; }); renderer.setViewport(0, 0, W, H); renderer.setScissor(0, 0, W, H); renderer.clear(); const c = sun.shadow.camera; if (c.right !== 130) { c.left = c.bottom = -130; c.right = c.top = 130; c.updateProjectionMatrix(); } shot(titleCam, 0, 0); return; }
  const c = sun.shadow.camera; if (c.right !== 46) { c.left = c.bottom = -46; c.right = c.top = 46; c.updateProjectionMatrix(); }
  for (const p of players) {
    const [x, y, w, h] = rect(p), yy = H - y - h, t = target(p), o = who(p); renderer.setViewport(x, yy, w, h); renderer.setScissor(x, yy, w, h); renderer.clear();
    JOBS.forEach(j => { j.icon.visible = j.beam.visible = !p.job && !p.party && Math.hypot(j.x - o.x, j.z - o.z) > 11; }); beacon.visible = !!t && !t.gate && Math.hypot(t.x - p.eye.x, t.z - p.eye.z) > 9; gate.visible = !!t && !!t.gate; arrow.visible = !!t;
    if (t) { const g = Math.max(0, terrainY(t.x, t.z)); beacon.position.set(t.x, g + 30, t.z); if (t.gate) { gate.position.set(t.x, g, t.z); gate.rotation.y = Math.atan2(t.x - o.x, t.z - o.z); } arrow.scale.setScalar(p.veh ? .5 + p.veh.def.cam * .04 : .5); arrow.position.set(o.x, o.y + (p.veh ? 1.5 + p.veh.def.cam * .22 : 2.5), o.z); arrow.rotation.y = Math.atan2(t.x - o.x, t.z - o.z); }
    shot(p.cam, o.x + Math.sin(p.camH) * 24, o.z + Math.cos(p.camH) * 24);
  }
}

/* ---------- on-screen controls and readouts ---------- */
function buildPane(p) {
  const el = document.createElement('section'); el.className = 'pane'; el.setAttribute('aria-label', p.driver.name); el.innerHTML = `<div class="zone"></div><div class="stick" hidden><i></i></div>
  <canvas class="mini" width="200" height="200" aria-hidden="true"></canvas><div class="tally"><span class="coins"></span><span class="fruit"></span><span class="stars"></span></div>
  <div class="job" hidden><b></b><span></span><button class="quit" type="button">Stop</button></div><div class="toast" role="status"></div><div class="count" aria-hidden="true"></div>
  <div class="card" hidden><h3></h3><p class="st"></p><p class="pay"></p></div><button class="go" type="button" hidden></button><div class="geese" hidden>${ICON.goose}${ICON.goose}${ICON.goose}</div>
  <div class="pads"><button class="pad door" type="button" aria-label="Hop out"></button><button class="pad act" type="button" aria-label="Horn"></button><button class="pad boost" type="button" aria-label="Boost"></button></div>`;
  $('panes').append(el); p.pane = el; const q = s => el.querySelector(s); p.ui = { mini: q('.mini').getContext('2d'), coins: q('.coins'), fruit: q('.fruit'), stars: q('.stars'), job: q('.job'), toast: q('.toast'), count: q('.count'), card: q('.card'), go: q('.go'), geese: q('.geese'), door: q('.door'), act: q('.act'), boost: q('.boost') };
  const zone = q('.zone'), st = q('.stick'), nub = st.firstElementChild; let pid = null, sx = 0, sy = 0;
  zone.addEventListener('pointerdown', e => { if (pid !== null) return; pid = e.pointerId; try { zone.setPointerCapture(pid); } catch (x) { } const r = el.getBoundingClientRect(); sx = e.clientX; sy = e.clientY; st.hidden = false; st.style.left = sx - r.left + 'px'; st.style.top = sy - r.top + 'px'; nub.style.transform = ''; el.classList.add('used'); });
  zone.addEventListener('pointermove', e => { if (e.pointerId !== pid) return; let x = (e.clientX - sx) / 46, y = (e.clientY - sy) / 46; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } p.stick.x = x; p.stick.y = y; nub.style.transform = `translate(${x * 34}px,${y * 34}px)`; });
  const up = e => { if (e.pointerId !== pid) return; pid = null; p.stick.x = p.stick.y = 0; st.hidden = true; }; zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
  for (const k of ['act', 'boost']) { const b = p.ui[k]; b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) { } p.btn[k] = true; b.classList.add('on'); }); const off = () => { p.btn[k] = false; b.classList.remove('on'); }; b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off); }
  p.ui.door.addEventListener('click', () => door(p)); p.ui.go.addEventListener('click', () => go(p)); q('.quit').addEventListener('click', () => { if (p.party) endParty(true); else stopJob(p); }); layout(p); hud(p);
}
function door(p) { if (p.party) return; if (p.veh) { if (Math.abs(p.veh.f) > 14) return say(p, 'Slow down to hop out.'); if (p.job && p.job.def.veh) return say(p, 'Finish or stop the job first.'); if (isWater(p.veh.x, p.veh.z)) return say(p, 'Park on land to hop out.'); leave(p); return; } if (p.ride) { const d = p.ride.def; if (locked(p, d)) { Sound.sad(); say(p, d.needStars ? `${d.name} needs ${d.needStars} stars. You have ${starsOf(p.save)}.` : `${d.name} needs ${d.needFruit} golden kumquats. You have ${p.save.fruit.length}.`); } else enter(p, p.ride); } }
function go(p) { if (p.near) startJob(p, p.near); }
window.say = function (p, t) { if (!p.ui) return; p.ui.toast.textContent = t; p.toastT = 2.8; };
const say = window.say;
function card(p, title, st, pay) { const c = p.ui.card; c.querySelector('h3').textContent = title; c.querySelector('.st').innerHTML = [0, 1, 2].map(i => `<span class="${i < st ? 'yes' : ''}">${ICON.star}</span>`).join(''); c.querySelector('.st').setAttribute('aria-label', `${st} of 3 stars`); c.querySelector('.pay').textContent = pay; c.hidden = false; p.cardT = 3.2; }
const setT = (el, t) => { if (el.textContent !== t) el.textContent = t; };
function hud(p) {
  const u = p.ui, s = p.save, o = who(p), j = p.job, t = target(p); if (!u) return; setT(u.coins, String(s.coins)); setT(u.fruit, `${s.fruit.length}/40`); setT(u.stars, String(starsOf(s)));
  const mode = p.veh ? (p.veh.def.squirt ? 'water' : 'horn') : 'foot'; if (p.hm !== mode) { p.hm = mode; u.act.innerHTML = mode === 'water' ? ICON.water : ICON.horn; u.act.setAttribute('aria-label', mode === 'water' ? 'Squirt water' : 'Horn'); u.act.classList.toggle('gone', mode === 'foot'); u.door.innerHTML = mode === 'foot' ? ICON.car : ICON.door; u.door.setAttribute('aria-label', mode === 'foot' ? 'Hop in' : 'Hop out'); u.boost.innerHTML = mode === 'foot' ? ICON.jump : ICON.boost; u.boost.setAttribute('aria-label', mode === 'foot' ? 'Jump' : 'Boost'); }
  u.door.classList.toggle('gone', !!p.party || (!p.veh && !p.ride)); u.boost.style.setProperty('--fuel', p.veh ? p.fuel : 1);
  u.go.hidden = !p.near || !!p.cool; if (p.near) setT(u.go, `Start ${p.near.name}`); u.geese.hidden = !p.flock || p.flock.done;
  u.job.hidden = !j && !p.party; p.pane.classList.toggle('busy', !u.job.hidden); const b = u.job.children[0], d = u.job.children[1]; const far = t ? `${Math.round(Math.hypot(t.x - o.x, t.z - o.z))} m` : '';
  if (p.party && party) { const L = scores(), pos = L.findIndex(x => x.me && x.name === p.driver.name) + 1; setT(b, party.kind === 'rush' ? `${p.ps} kumquats` : p.fin ? 'Finished!' : `Gate ${p.pi + 1} of ${RALLY.length}`); setT(d, party.kind === 'rush' ? `${Math.max(0, Math.ceil(party.dur - Math.max(0, party.t)))} s left` : L.length > 1 ? `Place ${pos} of ${L.length}` : `${Math.max(0, party.t).toFixed(0)} s`); }
  else if (j) { const got = j.ducks.filter(x => x.got).length, hot = j.grills.filter(x => x.heat > 0).length; setT(b, p.slowT ? 'Slow down to stop here' : j.ducks.length ? (got === j.ducks.length ? 'Lead them to the lake' : `Ducklings ${got} of ${j.ducks.length}`) : j.grills.length ? `${hot} barbecue${hot === 1 ? '' : 's'} to cool` : j.goal ? `Air points ${j.score} of ${j.goal}` : j.steps[j.i] ? j.steps[j.i].text : ''); setT(d, [far, j.limit ? `${Math.max(0, Math.ceil(j.limit - j.t))} s left` : p.mode ? `${Math.floor(j.t)} s` : ''].filter(Boolean).join(', ')); u.job.classList.toggle('hurry', !!j.limit && j.limit - j.t < 10); }
  setT(u.count, party && party.t < 0 ? String(Math.min(3, Math.ceil(-party.t))) : party && party.t < .7 ? 'Go!' : '');
  const g = u.mini, h = p.camH; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#40bed0'; g.fillRect(0, 0, 200, 200); g.save(); g.translate(100, 100); g.rotate(h + Math.PI); g.scale(1.25, 1.25); g.translate(-o.x, -o.z); g.drawImage(mapPic, -250, -250);
  const dot = (x, z, r, c, edge) => { if (edge) { const dx = x - o.x, dz = z - o.z, q = Math.hypot(dx, dz); if (q > 70) { x = o.x + dx / q * 70; z = o.z + dz / q * 70; } } g.beginPath(); g.arc(x, z, r, 0, TAU); g.fillStyle = c; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); };
  if (!j && !p.party) JOBS.forEach(q => dot(q.x, q.z, 6, q.color, true)); if (t) dot(t.x, t.z, 7.5, '#ff5a1f', true); for (const q of players) if (q !== p) dot(who(q).x, who(q).z, 6, q.driver.fur, true); for (const r of net.cars.values()) dot(r.x, r.z, 6, r.d.fur, true); if (p.flock && !p.flock.done) p.flock.birds.forEach(q => dot(q.x, q.z, 4, '#fff')); g.restore();
  g.save(); g.translate(100, 100); g.rotate(-wrapA(o.h - h)); g.beginPath(); g.moveTo(0, -13); g.lineTo(10, 11); g.lineTo(0, 5); g.lineTo(-10, 11); g.closePath(); g.fillStyle = '#23314d'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); g.restore();
}

/* ---------- title, pause sheet ---------- */
const portraits = DRIVERS.map((d, i) => { const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1, .1, 20); s.environment = envs.day; s.background = new THREE.Color(['#a9b9c2', '#b8a68f', '#9fb0a4', '#c2b2a4', '#a3adbd', '#bba9b0'][i]); const l = new THREE.DirectionalLight('#fff0dc', 1.1); l.position.set(1.5, 2.6, 3); s.add(l); PEOPLE.mat[d.id].envMapIntensity = .9; const g = makePerson(d.id); g.rotation.y = -.28; s.add(g); g.updateMatrixWorld(true); const h = new THREE.Vector3().setFromMatrixPosition(g.by.Head.matrixWorld); c.position.set(0, h.y + .04, 1.75); c.lookAt(0, h.y - .06, 0); renderer.setPixelRatio(1); renderer.setSize(192, 192, false); renderer.setScissorTest(false); renderer.setViewport(0, 0, 192, 192); renderer.clear(); renderer.render(s, c); return canvas.toDataURL('image/jpeg', .9); }); envI = -1;
const setup = Object.assign({ n: 1, who: [0, 1], mode: [1, 0] }, store.pick || {});
function drawTitle() {
  document.querySelectorAll('#howmany button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.n === setup.n)));
  $('seats').innerHTML = Array.from({ length: setup.n }, (_, i) => `<fieldset><legend>${setup.n > 1 ? `Player ${i + 1}` : 'Your driver'}</legend><div class="faces">${DRIVERS.map((d, k) => `<button type="button" data-i="${i}" data-d="${k}" aria-pressed="${setup.who[i] === k}" ${setup.n > 1 && setup.who[1 - i] === k ? 'disabled' : ''}><img src="${portraits[k]}" alt=""><span>${d.name}</span></button>`).join('')}</div><div class="modes">${MODES.map((m, k) => `<button type="button" data-i="${i}" data-m="${k}" aria-pressed="${setup.mode[i] === k}">${m.name}</button>`).join('')}</div><p class="blurb">${MODES[setup.mode[i]].blurb}</p></fieldset>`).join('');
}
$('howmany').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; setup.n = +b.dataset.n; if (setup.n > 1 && setup.who[0] === setup.who[1]) setup.who[1] = (setup.who[0] + 1) % 6; drawTitle(); });
$('seats').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i; if (b.dataset.d) setup.who[i] = +b.dataset.d; else setup.mode[i] = +b.dataset.m; Sound.start(); Sound.pop(); drawTitle(); });
function begin() { Sound.start(); store.pick = { n: setup.n, who: setup.who, mode: setup.mode }; saveAll(); for (let i = 0; i < setup.n; i++) { const p = makePlayer(i, DRIVERS[setup.who[i]], setup.mode[i]); players.push(p); } playing = true; paused = false; $('title').hidden = true; $('menu').hidden = false; document.body.classList.add('playing'); players.forEach(p => { buildPane(p); say(p, matchMedia('(pointer:coarse)').matches ? 'Slide your left thumb to drive.' : p.i ? 'Arrow keys to drive.' : 'W A S D to drive, or drag on the left.'); }); size(); }
function quitGame() { if (party) endParty(true); players.forEach(p => { stopJob(p); if (p.flock) p.flock.birds.forEach(b => scene.remove(b.g)); if (p.veh) leave(p, true); scene.remove(p.foot); p.pane.remove(); }); players = []; vehicles.forEach(v => Object.assign(v, { x: v.hx, z: v.hz, h: v.hh, vx: 0, vz: 0, vy: 0, y: groundAt(v.hx, v.hz), pitch: 0, safe: null })); playing = false; paused = false; Sound.ctx && Sound.quiet(); $('sheet').hidden = true; $('results').hidden = true; $('title').hidden = false; $('menu').hidden = true; document.body.classList.remove('playing'); if (net.on) net.room.presence({ ps: null, pg: null }).catch(() => { }); saveAll(); drawTitle(); }
let tab = 'map', wp = 0;
function sheet(open) { $('sheet').hidden = !open; paused = open && !net.on; if (open) { if (wp >= players.length) wp = 0; Sound.ctx && Sound.quiet(); drawSheet(); $('resume').focus({ preventScroll: true }); } else saveAll(); }
function drawSheet() {
  document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === tab))); const p = players[wp], s = p.save, box = $('tabbody'), sw = players.length > 1 && tab !== 'map' && tab !== 'party' ? `<div class="modes who">${players.map((q, i) => `<button type="button" data-who="${i}" aria-pressed="${i === wp}">${q.driver.name}</button>`).join('')}</div>` : '';
  if (tab === 'map') { box.innerHTML = '<canvas id="big" width="1000" height="1000" role="img" aria-label="Map of the island with jobs and landmarks"></canvas>'; const g = $('big').getContext('2d'); g.drawImage(mapPic, 0, 0, 1000, 1000); g.translate(500, 500); g.textAlign = 'center'; g.lineJoin = 'round'; const lab = (t, x, y, z = 25) => { g.font = `700 ${z}px Nunito, sans-serif`; g.lineWidth = 7; g.strokeStyle = '#fffaf0'; g.strokeText(t, x, y); g.fillStyle = '#23314d'; g.fillText(t, x, y); }; JOBS.forEach(j => { g.beginPath(); g.arc(j.x * 2, j.z * 2, 19, 0, TAU); g.fillStyle = j.color; g.fill(); g.lineWidth = 6; g.strokeStyle = '#23314d'; g.stroke(); }); LANDMARKS.forEach(([n, x, z]) => lab(n, x * 2, z * 2 + 12, 38)); players.forEach(q => { const o = who(q); g.save(); g.translate(o.x * 2, o.z * 2); g.beginPath(); g.arc(0, 0, 17, 0, TAU); g.fillStyle = q.driver.fur; g.fill(); g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke(); g.restore(); lab(q.driver.name, o.x * 2, o.z * 2 + 54, 38); }); box.insertAdjacentHTML('beforeend', `<ul class="key">${JOBS.map(j => `<li><i style="background:${j.color}"></i>${j.name}</li>`).join('')}</ul>`); }
  if (tab === 'jobs') box.innerHTML = sw + `<ul class="rows">${JOBS.map(j => `<li><i style="background:${j.color}"></i><div><b>${j.name}</b><span>${j.blurb}</span></div><span class="st" role="img" aria-label="${s.stars[j.id] || 0} of 3 stars">${[0, 1, 2].map(k => `<span class="${k < (s.stars[j.id] || 0) ? 'yes' : ''}">${ICON.star}</span>`).join('')}</span><button type="button" data-job="${j.id}">Play</button></li>`).join('')}</ul><p class="note">${starsOf(s) < 8 ? `Earn 8 stars to unlock The Comet. ${p.driver.name} has ${starsOf(s)}.` : 'The Comet is unlocked at Home Garage.'} ${s.fruit.length < 15 ? `Find 15 golden kumquats to unlock the Bubble Hovercraft. ${p.driver.name} has ${s.fruit.length}.` : 'The Bubble Hovercraft is unlocked.'}</p>`;
  if (tab === 'party') box.innerHTML = `<div class="party"><button type="button" data-party="rush"><b>Kumquat Rush</b><span>75 seconds. 30 giant kumquats. Whoever grabs the most wins.</span></button><button type="button" data-party="race"><b>Cove Grand Prix</b><span>Everyone in a kart, once round the island. First through the last gate wins.</span></button></div><p class="note">${net.on ? 'This starts the round on every linked phone.' : players.length > 1 ? 'Both of you play at once.' : 'On your own it\u2019s a practice run. Add a second player or link phones from the start screen to race someone.'}</p>`;
  if (tab === 'hats') box.innerHTML = sw + `<p class="note">${p.driver.name} has ${s.coins} coins.</p><div class="hats">${HATS.map((h, i) => { const own = s.hats.includes(i); return `<button type="button" data-hat="${i}" aria-pressed="${s.hat === i}" ${!own && s.coins < h.cost ? 'disabled' : ''}><b>${h.name}</b><span>${s.hat === i ? 'Wearing' : own ? 'Wear' : `${h.cost} coins`}</span></button>`; }).join('')}</div>`;
  if (tab === 'options') box.innerHTML = sw + `<h3>${players.length > 1 ? `${p.driver.name}\u2019s level` : 'Level'}</h3><div class="modes">${MODES.map((m, k) => `<button type="button" data-mode="${k}" aria-pressed="${p.mode === k}">${m.name}</button>`).join('')}</div><p class="blurb">${MODES[p.mode].blurb}</p><h3>Sound</h3><div class="modes"><button type="button" data-snd="sfx" aria-pressed="${store.sfx}">Sound effects</button><button type="button" data-snd="music" aria-pressed="${store.music}">Music</button></div><h3>Stuck?</h3><div class="modes"><button type="button" data-home="1">Back to Home Garage</button><button type="button" data-quit="1">Change drivers</button></div><p class="note">People: Microsoft Rocketbox (MIT, \u00a9 2020 Microsoft). Materials: ambientCG. Skies: Poly Haven. Engine: three.js.</p>`;
}
$('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; drawSheet(); $('tabbody').scrollTop = 0; } });
$('tabbody').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset, p = players[wp], s = p.save;
  if (d.who) wp = +d.who; if (d.job) { const j = JOBS.find(j => j.id === d.job); if (party) endParty(true); stopJob(p); moveTo(p, j.x, j.z, Math.PI); sheet(false); startJob(p, j); return; } if (d.party) return newParty(d.party);
  if (d.hat) { const i = +d.hat; if (!s.hats.includes(i)) { if (s.coins < HATS[i].cost) return; s.coins -= HATS[i].cost; s.hats.push(i); Sound.win(); } s.hat = i; dress(p); saveAll(); } if (d.mode) { p.mode = +d.mode; if (p.job) stopJob(p); store.pick.mode[p.i] = p.mode; } if (d.snd) { store[d.snd] = !store[d.snd]; applySound(); saveAll(); } if (d.home) { if (party) endParty(true); stopJob(p); moveTo(p, -93 + p.i * 6, -70, 0); return sheet(false); } if (d.quit) return quitGame(); drawSheet(); });
const applySound = () => { Sound.sfx = store.sfx; Sound.setMusic(store.music); }; applySound();
$('play').addEventListener('click', begin); $('menu').addEventListener('click', () => sheet(true)); $('resume').addEventListener('click', () => sheet(false)); $('netbtn').addEventListener('click', joinNet); $('resClose').addEventListener('click', () => { $('results').hidden = true; }); $('resAgain').addEventListener('click', () => newParty(lastKind));
addEventListener('keydown', e => { if (!playing || e.metaKey || e.ctrlKey) return; if (e.code === 'Escape') return sheet($('sheet').hidden); if (!$('sheet').hidden) return; keys.add(e.code); const p = players[0], q = players[1]; if (e.repeat) return; if (e.code === 'KeyE') door(p); if (e.code === 'KeyR') go(p); if (q && e.code === 'Period') door(q); if (q && e.code === 'Comma') go(q); if (/Arrow|Space|Slash/.test(e.code)) e.preventDefault(); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); players.forEach(p => { p.btn = {}; }); }); addEventListener('resize', size); if (window.visualViewport) visualViewport.addEventListener('resize', size);
for (const t of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (!e.target.closest || !e.target.closest('.scrolls')) e.preventDefault(); }, { passive: false });
document.addEventListener('visibilitychange', () => { if (document.hidden) { saveAll(); if (Sound.ctx) Sound.ctx.suspend(); } else if (Sound.ctx) Sound.ctx.resume(); }); addEventListener('pagehide', saveAll);

/* ---------- main loop, dropping detail on slower phones ---------- */
let last = 0, hudT = 0, slow = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000 || 0; last = now; let dt = Math.min(raw, .1);
  if (!document.hidden && raw < .5 && ++frames > 90) { slow = lerp(slow, raw > .024 ? 1 : 0, .02); if (slow > .7 && quality > 0) { quality--; slow = 0; frames = 0; if (quality === 0) { renderer.shadowMap.enabled = false; scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); } size(); } }
  if (!paused) { const n = Math.ceil(dt / .02); for (let i = 0; i < n; i++) step(dt / n); } Sound.tick();
  if (playing) { hudT += dt; if (hudT > .066) { for (const p of players) { p.toastT = (p.toastT || 0) - hudT; p.ui.toast.classList.toggle('show', p.toastT > 0); if (!p.ui.card.hidden && (p.cardT -= hudT) < 0) p.ui.card.hidden = true; hud(p); } hudT = 0; } } draw();
}
size(); drawTitle(); $('loading').hidden = true; $('title').hidden = false; requestAnimationFrame(frame);
window.KC = { get players() { return players; }, JOBS, startJob, step, target, net, newParty, moveTo, useVeh, vehicles, callGeese, FRUIT, curbs, get party() { return party; }, set clock(v) { clock = v; }, get quality() { return quality; } };
