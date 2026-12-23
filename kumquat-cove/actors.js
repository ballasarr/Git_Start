/* Kumquat Cove: animal drivers, vehicles, geese, ducklings and hats. */
'use strict';
const DRIVERS = [
  { id: 'pip', name: 'Pip', kind: 'fox', fur: '#f2803a', belly: '#fff1dc', shirt: '#2f9e94' },
  { id: 'moss', name: 'Moss', kind: 'frog', fur: '#66bf55', belly: '#e6f5b8', shirt: '#ffc65c' },
  { id: 'bao', name: 'Bao', kind: 'panda', fur: '#fbf6ec', belly: '#fbf6ec', shirt: '#e8505b' },
  { id: 'dot', name: 'Dot', kind: 'bunny', fur: '#e9c9d8', belly: '#fff6fa', shirt: '#5b7fd6' },
  { id: 'gus', name: 'Gus', kind: 'penguin', fur: '#33455f', belly: '#ffffff', shirt: '#ff8a1f' },
  { id: 'rory', name: 'Rory', kind: 'dino', fur: '#8d74d6', belly: '#e4d8ff', shirt: '#ff8fb8' }
];
const HATS = [
  { name: 'No hat', cost: 0 }, { name: 'Racing cap', cost: 40 }, { name: 'Party hat', cost: 70 }, { name: 'Propeller', cost: 120 },
  { name: 'Straw hat', cost: 160 }, { name: 'Top hat', cost: 240 }, { name: 'Crown', cost: 400 }
];
function addHat(b, h, y) {
  if (h === 1) b.add('dome', '#e8505b', 0, y, 0, 1.06, .8, 1.06).add('box', '#e8505b', 0, y + .06, .62, .8, .08, .55);
  if (h === 2) { b.add('cone', '#5bc8d8', 0, y + .5, 0, .74, 1.2, .74).add('ball', '#ffd45e', 0, y + 1.12, 0, .28, .28, .28); }
  if (h === 3) b.add('dome', '#ffd45e', 0, y, 0, 1.06, .7, 1.06).add('cyl6', '#e8505b', 0, y + .45, 0, .08, .4, .08).add('box', '#e8505b', 0, y + .66, 0, 1.3, .05, .22).add('box', '#2f9e94', 0, y + .67, 0, .22, .05, 1.3);
  if (h === 4) b.add('cyl', '#f0cf7a', 0, y + .05, 0, 1.8, .1, 1.8).add('dome', '#f0cf7a', 0, y + .05, 0, 1.02, 1, 1.02).add('cyl', '#e8505b', 0, y + .14, 0, 1.06, .14, 1.06);
  if (h === 5) b.add('cyl', '#2b2f45', 0, y + .05, 0, 1.4, .08, 1.4).add('cyl', '#2b2f45', 0, y + .5, 0, .86, .95, .86).add('cyl', '#e8505b', 0, y + .2, 0, .9, .16, .9);
  if (h === 6) { b.add('cyl', '#ffc93c', 0, y + .16, 0, .95, .34, .95); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; b.add('cone', '#ffc93c', Math.sin(a) * .4, y + .48, Math.cos(a) * .4, .24, .42, .24).add('ball', k % 2 ? '#e8505b' : '#5bc8d8', Math.sin(a) * .4, y + .7, Math.cos(a) * .4, .14, .14, .14); } }
}
function addHead(b, d, y) { // sphere head centred at y, facing +z
  const f = d.fur, dark = '#26303f', k = d.kind;
  b.add('ball', f, 0, y, 0, 1.24, 1.12, 1.14);
  if (k === 'frog') { for (const s of [-1, 1]) b.add('ball', f, s * .33, y + .5, .18, .46, .46, .46).add('ball', '#fff', s * .33, y + .53, .3, .34, .34, .3).add('ball', dark, s * .33, y + .54, .42, .17, .2, .12); b.add('ball', d.belly, 0, y - .2, .28, .95, .5, .66).add('box', '#3c7f3a', 0, y - .1, .6, .5, .04, .06); return; }
  if (k === 'panda') for (const s of [-1, 1]) b.add('ball', dark, s * .27, y + .06, .43, .36, .42, .24, 0, 0, s * .4);
  for (const s of [-1, 1]) b.add('ball', '#fff', s * .25, y + .1, .49, .25, .29, .15).add('ball', dark, s * .24, y + .1, .56, .13, .17, .08);
  if (k === 'fox') { b.add('ball', d.belly, 0, y - .2, .34, .8, .5, .6).add('cone', d.belly, 0, y - .14, .66, .44, .5, .4, Math.PI / 2).add('ball', dark, 0, y - .1, .9, .17, .15, .15); for (const s of [-1, 1]) b.add('cone4', f, s * .38, y + .62, 0, .36, .62, .22, 0, 0, -s * .25).add('cone4', dark, s * .41, y + .77, .01, .17, .3, .16, 0, 0, -s * .25); }
  if (k === 'panda') { b.add('ball', '#fff', 0, y - .18, .46, .5, .34, .3).add('ball', dark, 0, y - .1, .62, .17, .12, .1); for (const s of [-1, 1]) b.add('ball', dark, s * .46, y + .45, 0, .4, .4, .24); }
  if (k === 'bunny') { b.add('ball', d.belly, 0, y - .18, .46, .46, .32, .3).add('ball', '#ff7fa0', 0, y - .08, .61, .13, .1, .1).add('box', '#fff', 0, y - .33, .57, .15, .16, .05); for (const s of [-1, 1]) b.add('ball', f, s * .26, y + .9, -.05, .28, 1.1, .2, 0, 0, -s * .16).add('ball', '#ffa8c0', s * .26, y + .9, .02, .14, .84, .16, 0, 0, -s * .16); }
  if (k === 'penguin') b.add('ball', '#fff', 0, y - .12, .22, .92, .74, .8).add('cone', '#ff9d2e', 0, y - .1, .74, .32, .42, .2, Math.PI / 2);
  if (k === 'dino') { b.add('ball', f, 0, y - .16, .46, .76, .5, .6); for (const s of [-1, 1]) b.add('ball', dark, s * .14, y - .08, .74, .08, .07, .06); for (let i = 0; i < 3; i++) b.add('cone4', '#ffd45e', 0, y + .56 - i * .24, -.2 - i * .22, .1, .34, .3, -.5 - i * .4); }
}
function addBody(b, d, y) { // seated / upright torso
  b.add('ball', d.shirt, 0, y, 0, .86, 1, .74).add('ball', d.belly, 0, y - .06, .16, .56, .62, .5);
}
function makePerson(d, hat = 0) { // stands ~2 units tall
  const g = new THREE.Group(), b = new Build(); addBody(b, d, .85); addHead(b, d, 1.65); if (hat) addHat(b, hat, 2.08);
  for (const s of [-1, 1]) b.add('ball', d.fur, s * .48, .95, .05, .24, .58, .26, 0, 0, s * .35);
  if (d.kind === 'fox') b.add('ball', d.fur, 0, .7, -.6, .36, .4, .9, -.5).add('ball', '#fff', 0, .92, -.95, .28, .3, .36);
  if (d.kind === 'dino') b.add('cone', d.fur, 0, .5, -.6, .5, 1, .4, -2); if (d.kind === 'bunny') b.add('ball', '#fff', 0, .6, -.42, .32, .32, .32);
  g.add(b.mesh()); g.legs = [];
  for (const s of [-1, 1]) { const l = new Build().add('ball', d.kind === 'penguin' ? '#ff9d2e' : d.kind === 'panda' ? '#26303f' : d.fur, 0, -.2, .06, .32, .44, .46).mesh(); l.position.set(s * .22, .42, 0); g.add(l); g.legs.push(l); }
  return g;
}

/* ---------- vehicles: drawn facing +z, wheels touch y=0 ---------- */
const GLASS = '#bfe9ff', DARK = '#2f3646', CREAM = '#fff6e4';
const wheelGeo = (() => { const b = new Build().add('cyl', DARK, 0, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2).add('cyl', CREAM, 0, 0, 0, .56, 1.04, .56, 0, 0, Math.PI / 2).add('box', '#ff8a1f', 0, 0, 0, 1.08, .14, .46); return b.geo(); })();
const eyes = (b, x, y, z, s = 1) => { for (const k of [-1, 1]) b.add('ball', '#fff2c9', k * x, y, z, .46 * s, .46 * s, .24 * s); };
const VEH = [
  { id: 'zippy', name: 'Zippy Kart', max: 26, acc: 21, turn: 2.5, grip: 7, r: 1.35, seat: [0, .55, -.35], wheels: [[.82, .36, 1.05, .72, .42], [.86, .42, -1.05, .84, .5]], cam: 7.2,
    build(b, c) { b.add(profile([[-1.5, .3], [1.75, .3], [1.85, .5], [.7, .78], [.2, .62], [-.8, .62], [-1.1, 1.1], [-1.5, 1.05]], 1.15, .1), c).add('box', CREAM, 0, .36, 1.7, 1.7, .24, .4).add('box', DARK, 0, .85, -1.45, .9, .4, .5).add('torus', DARK, 0, 1.12, .42, .5, .5, .4, -.6).add('box', CREAM, 0, 1.4, -1.55, 1.5, .1, .4); for (const s of [-1, 1]) b.add('box', c, s * .75, .4, 0, .3, .3, 1.4); eyes(b, .36, .62, 1.55, .8); } },
  { id: 'scoops', name: 'Scoops the Ice Cream Van', max: 21, acc: 13, turn: 1.9, grip: 7, r: 1.8, seat: [0, 1.0, .75], wheels: [[.95, .48, 1.35, .96, .46], [.95, .48, -1.35, .96, .46]], cam: 10,
    build(b) { b.add(profile([[-2.3, .45], [2.35, .45], [2.4, 1.2], [1.7, 1.45], [1.35, 1.5], [.15, 1.5], [.1, 3], [-2.3, 3]], 2.1, .16), '#ffd3e0').add('box', CREAM, 0, .8, 0, 2.16, .3, 4.5).add('box', GLASS, 1.06, 2.1, -1.1, .04, .9, 1.7).add('box', GLASS, -1.06, 2.1, -1.1, .04, .9, 1.7); for (let k = 0; k < 5; k++) for (const s of [-1, 1]) b.add('box', k % 2 ? '#fff' : '#e8505b', s * 1.3, 2.65, -1.9 + k * .4, .6, .06, .4, 0, 0, -s * .4); b.add('cone', '#e0a768', 0, 3.9, -1.1, 1.1, 1.7, 1.1, Math.PI).add('ball', '#ff9db8', 0, 4.9, -1.1, 1.4, 1.3, 1.4).add('ball', '#fff3dc', 0, 5.6, -1.1, 1, 1, 1).add('ball', '#e8505b', 0, 6.1, -1.1, .32, .32, .32).add('box', GLASS, 0, 1.75, 1.45, 1.8, .6, .06, -.3); eyes(b, .68, .95, 2.36); } },
  { id: 'dune', name: 'Dune Hopper', max: 27, acc: 18, turn: 2.2, grip: 5, r: 1.65, seat: [0, .85, -.1], wheels: [[1.1, .6, 1.35, 1.2, .6], [1.1, .64, -1.3, 1.3, .7]], cam: 8.6,
    build(b) { b.add(profile([[-1.7, .6], [1.9, .6], [2, .85], [.9, 1.15], [.4, .95], [-.8, .95], [-1, 1.3], [-1.7, 1.3]], 1.5, .12), '#ffc93c'); for (const s of [-1, 1]) b.add('cyl6', '#e8505b', s * .7, 1.95, -.95, .13, 1.7, .13, .1).add('cyl6', '#e8505b', s * .7, 1.75, .55, .13, 1.7, .13, -.6).add('cyl6', '#e8505b', s * .7, 2.72, -.35, .13, 1.4, .13, Math.PI / 2 - .12); b.add('cyl6', '#e8505b', 0, 2.75, -1, .13, 1.4, .13, 0, 0, Math.PI / 2).add('cyl6', '#e8505b', 0, 2.55, .15, .13, 1.4, .13, 0, 0, Math.PI / 2).add('box', DARK, 0, 1.35, -1.5, 1, .5, .6).add('cyl6', DARK, .8, 3.2, -1.6, .05, 2, .05).add('cone4', '#ff8a1f', .8, 4, -1.85, .1, .6, .4, Math.PI / 2); eyes(b, .5, .95, 1.82); } },
  { id: 'squirt', name: 'Squirt the Fire Truck', max: 23, acc: 14, turn: 1.75, grip: 7, r: 1.95, seat: [0, 1.1, 1.35], squirt: true, wheels: [[1, .54, 1.7, 1.08, .5], [1, .54, -1.5, 1.08, .5]], cam: 11,
    build(b) { b.add(profile([[-2.8, .5], [2.8, .5], [2.85, 1.3], [2.3, 1.7], [.7, 1.7], [.6, 2.3], [-2.8, 2.3]], 2.2, .14), '#e8402f').add('box', CREAM, 0, .95, 0, 2.26, .26, 5.5).add('box', '#c8ced9', 0, 1.75, -1.3, 2.26, .7, 2.6).add('box', GLASS, 0, 2, 2.15, 1.9, .6, .06, -.3); for (const s of [-1, 1]) b.add('box', '#fff', s * .4, 2.75, -1, .12, .12, 3.6); for (let k = 0; k < 7; k++) b.add('box', '#fff', 0, 2.75, -2.6 + k * .54, .8, .08, .1); b.add('cyl', '#ffc93c', 0, 2.6, .5, .5, .8, .5).add('cyl', '#ffc93c', 0, 3, 1.1, .34, 1.5, .34, Math.PI / 2 - .25).add('ball', '#4aa8ff', -.7, 2.5, .8, .4, .5, .4).add('ball', '#ff5a4a', .7, 2.5, .8, .4, .5, .4); eyes(b, .76, 1.1, 2.82); } },
  { id: 'stomper', name: 'Stomper', max: 25, acc: 19, turn: 2.0, grip: 5.5, r: 2.1, seat: [0, 2.0, 0], wheels: [[1.35, 1, 1.6, 2, 1], [1.35, 1, -1.6, 2, 1]], cam: 11.5,
    build(b) { b.add('box', DARK, 0, 1.3, 0, .9, .4, 3.6).add(profile([[-2.2, 1.75], [2.2, 1.75], [2.3, 2.5], [.9, 2.75], [-.7, 2.7], [-.8, 2.55], [-2.2, 2.55]], 2, .14), '#6cc04a').add('box', GLASS, 0, 3, .85, 1.7, .55, .06, -.4).add('box', '#ffd45e', 0, 2.15, 0, 2.06, .24, 4.2); for (const s of [-1, 1]) b.add('cone', CREAM, s * .85, 3.05, 1.6, .34, 1, .34, -.3, 0, -s * .5).add('cyl6', CREAM, s * .7, 3.2, -1.9, .24, 1.4, .24); b.add('box', '#fff', 0, 1.95, 2.3, 1.3, .3, .1); eyes(b, .62, 2.35, 2.24, 1.3); } },
  { id: 'comet', name: 'The Comet', max: 36, acc: 25, turn: 2.15, grip: 6.5, r: 1.7, seat: [0, .5, -.35], needStars: 8, wheels: [[.95, .44, 1.45, .88, .44], [.98, .48, -1.4, .96, .54]], cam: 9,
    build(b) { b.add(profile([[-2.2, .32], [2.4, .32], [2.5, .5], [1, .95], [.35, 1], [-.9, 1], [-1.3, 1.25], [-2.2, 1.1]], 2, .16), '#2fb4c4').add('box', CREAM, 0, .98, 1.1, .5, .06, 2.2, .3).add('box', GLASS, 0, 1.25, .5, 1.6, .5, .06, -.7).add('box', '#ff8a1f', 0, 1.75, -2.05, 2.1, .1, .6); for (const s of [-1, 1]) b.add('box', DARK, s * .7, 1.45, -2, .1, .6, .3).add('cyl', DARK, s * .5, .45, -2.25, .3, .3, .3, Math.PI / 2); eyes(b, .72, .66, 2.12); } },
  { id: 'bubble', name: 'Bubble Hovercraft', max: 26, acc: 15, turn: 1.9, grip: 2.4, r: 1.9, seat: [0, .9, .3], needFruit: 15, hover: true, wheels: [], cam: 10,
    build(b) { b.add('ball', '#ff8a1f', 0, .55, 0, 3.4, 1.1, 5).add('ball', CREAM, 0, .95, .1, 2.6, .8, 4).add('box', GLASS, 0, 1.6, 1.2, 1.7, .7, .06, -.4).add('torus', '#e8505b', 0, 2.2, -1.7, 2.1, 2.1, 1).add('box', CREAM, 0, 2.2, -1.7, 1.7, .25, .1, 0, 0, .8).add('box', CREAM, 0, 2.2, -1.7, 1.7, .25, .1, 0, 0, -.8).add('cyl6', DARK, 0, 1.4, -1.7, .3, 1.2, .3); eyes(b, .6, 1, 2.05); } }
];
function makeVehicle(def, color) {
  const g = new THREE.Group(), tilt = new THREE.Group(), b = new Build(); def.build(b, color || '#e8505b'); tilt.add(b.mesh()); g.add(tilt); g.tilt = tilt; g.wheels = [];
  for (const [x, y, z, d, w] of def.wheels) for (const s of [-1, 1]) { const m = new THREE.Mesh(wheelGeo, MAT); m.castShadow = true; m.scale.set(w, d, d); m.position.set(s * x, y, z); m.rotation.order = 'YXZ'; m.userData.front = z > 0; g.add(m); g.wheels.push(m); }
  return g;
}
function seatDriver(vehMesh, def, d, hat) { // small seated animal in an open cockpit
  const b = new Build(); addBody(b, d, .35); addHead(b, d, 1.15); if (hat) addHat(b, hat, 1.58); const m = b.mesh(); m.position.set(...def.seat); vehMesh.tilt.add(m); return m;
}
function makeTraffic(i, R) {
  const b = new Build(), c = ['#7fd1c4', '#f49ab0', '#ffc65c', '#9bc4f2', '#fff3dc', '#e8745b'][i % 6];
  if (i % 4 === 3) b.add(profile([[-3, .4], [3, .4], [3.05, 1.4], [2.8, 2.9], [-3, 2.9]], 2.1, .15), '#ffc65c').add('box', GLASS, 0, 2.05, 0, 2.14, .8, 5).add('box', '#e8505b', 0, 1.1, 0, 2.14, .2, 5.9);
  else b.add(profile([[-2, .35], [2, .35], [2.05, .95], [1, 1.1], [.55, 1.75], [-1.2, 1.75], [-1.7, 1.1], [-2, 1.05]], 1.8, .14), c).add('box', GLASS, 0, 1.4, -.3, 1.84, .42, 1.3).add('box', GLASS, 0, 1.42, .78, 1.4, .5, .06, -.62);
  const L = i % 4 === 3 ? 1.9 : 1.25; for (const x of [-.85, .85]) for (const z of [-L, L]) b.add('cyl', DARK, x, .4, z, .8, .36, .8, 0, 0, Math.PI / 2).add('cyl', CREAM, x, .4, z, .4, .4, .4, 0, 0, Math.PI / 2);
  eyes(b, .58, .8, i % 4 === 3 ? 3 : 2); return b.mesh();
}
const makeGoose = () => { const b = new Build().add('ball', '#fff', 0, .8, 0, .9, .8, 1.4).add('cyl6', '#fff', 0, 1.4, .55, .24, 1.1, .24, .15).add('ball', '#fff', 0, 1.95, .68, .46, .42, .5).add('cone', '#ff9d2e', 0, 1.9, 1, .26, .42, .2, Math.PI / 2).add('cone', '#fff', 0, 1, -.75, .5, .6, .3, -1.9); for (const s of [-1, 1]) b.add('ball', DARK, s * .19, 2.02, .8, .1, .1, .1).add('box', DARK, s * .17, 2.12, .84, .16, .05, .1, 0, 0, s * .5).add('ball', '#e9eef5', s * .45, .9, -.05, .2, .55, 1).add('ball', '#ff9d2e', s * .22, .12, .1, .28, .2, .44); return b.mesh(); };
const makeDuckling = () => new Build().add('ball', '#ffd93c', 0, .45, 0, .75, .7, .95).add('ball', '#ffe066', 0, 1, .25, .62, .6, .6).add('cone', '#ff9d2e', 0, .95, .6, .24, .3, .16, Math.PI / 2).add('ball', DARK, .17, 1.08, .5, .1, .1, .08).add('ball', DARK, -.17, 1.08, .5, .1, .1, .08).mesh();
const makeGrill = () => new Build().add('dome', '#e8505b', 0, 1.1, 0, 1.6, 1.2, 1.6, Math.PI).add('cyl', DARK, 0, 1.15, 0, 1.6, .14, 1.6).add('cyl6', DARK, .5, .4, .3, .12, .9, .12).add('cyl6', DARK, -.5, .4, .3, .12, .9, .12).add('cyl6', DARK, 0, .4, -.5, .12, .9, .12).add('cyl', '#d9774a', -.2, 1.32, 0, .22, .9, .22, Math.PI / 2).add('cyl', '#d9774a', .2, 1.32, 0, .22, .9, .22, Math.PI / 2).mesh();
