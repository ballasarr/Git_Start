/* Kumquat Cove: realistic people. Bodies are Microsoft Rocketbox avatars (MIT), slimmed by tools/build-people.mjs. */
'use strict';
const PEOPLE = { data: null, geo: {}, mat: {}, anim: {}, rest: {} };
const _un = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
function initPeople(data) {
  PEOPLE.data = data;
  for (const [id, d] of Object.entries(data.people)) {
    const g = new THREE.BufferGeometry(), p = _un(d.pos, Int16Array), P = new Float32Array(p.length); for (let i = 0; i < p.length; i++) P[i] = p[i] / 12000;
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(_un(d.nor, Int8Array), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(_un(d.uv, Uint16Array), 2, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(_un(d.jt, Uint8Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(_un(d.wt, Uint8Array), 4, true)); g.setIndex(new THREE.BufferAttribute(_un(d.idx, Uint16Array), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 1.5); PEOPLE.geo[id] = g;
    const t = TX[id]; t.flipY = false; t.needsUpdate = true; const m = new THREE.MeshStandardMaterial({ map: t, alphaTest: .45, roughness: .78, metalness: 0, side: THREE.DoubleSide }); PEOPLE.mat[id] = m; WORLDM.push(m);
  }
  for (const sex of ['M', 'F']) { PEOPLE.anim[sex] = {}; for (const [n, c] of Object.entries(data.anim[sex])) { const rot = {}; for (const [b, s] of Object.entries(c.rot)) rot[b] = _un(s, Int16Array); PEOPLE.anim[sex][n] = { n: c.n, dur: c.dur, rot, pos: c.pos }; } }
}
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qc = new THREE.Quaternion(), _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3();
class Person extends THREE.Group {
  constructor(id, hat = 0) {
    super(); const d = PEOPLE.data.people[id]; this.cast = id; this.sex = d.sex; this.bones = d.bones.map(b => { const o = new THREE.Bone(); o.name = b.n; o.position.fromArray(b.t); o.quaternion.fromArray(b.q); return o; }); this.by = {};
    d.bones.forEach((b, i) => { this.by[b.n] = this.bones[i]; b.p < 0 ? this.add(this.bones[i]) : this.bones[b.p].add(this.bones[i]); });
    const m = this.skin = new THREE.SkinnedMesh(PEOPLE.geo[id], PEOPLE.mat[id]); m.castShadow = m.receiveShadow = true; this.add(m); this.updateMatrixWorld(true); m.bind(new THREE.Skeleton(this.bones, d.bones.map(b => b.m ? new THREE.Matrix4().fromArray(b.m) : new THREE.Matrix4())), new THREE.Matrix4());
    this.clip = null; this.t = Math.random() * 5; this.mix = 1; this.from = null; this.pose('idle', 0); if (hat) this.wear(hat);
  }
  wear(hat) { this.updateMatrixWorld(true); const h = this.by.Head, b = new Build(); addHat(b, hat, 0); const m = b.mesh(), w = new THREE.Group(), p = _v1.setFromMatrixPosition(h.matrixWorld).clone(); this.worldToLocal(p); w.add(m); m.scale.setScalar(.2); m.position.set(p.x, p.y + .145, p.z + .035); this.add(w); w.updateMatrixWorld(true); h.attach(m); this.remove(w); }
  pose(name, t) { // write one clip frame, blending from the last pose while `mix` < 1
    const c = PEOPLE.anim[this.sex][name], f = c.n > 1 ? (t / c.dur % 1 + 1) % 1 * c.n : 0, a = Math.floor(f) % c.n, b = (a + 1) % c.n, u = f - Math.floor(f);
    for (const o of this.bones) { const r = c.rot[o.name]; if (!r) continue; const i = a * 4, j = b * 4; _qa.set(r[i], r[i + 1], r[i + 2], r[i + 3]).normalize(); _qb.set(r[j], r[j + 1], r[j + 2], r[j + 3]).normalize(); _qa.slerp(_qb, u); this.mix < 1 ? o.quaternion.slerp(_qa, this.mix) : o.quaternion.copy(_qa); }
    const y = lerp(c.pos[a * 3 + 1], c.pos[b * 3 + 1], u), R = this.by.Root; R.position.set(0, this.mix < 1 ? lerp(R.position.y, y, this.mix) : y, 0);
  }
  play(name, dt, rate = 1) { if (this.clip !== name) { this.clip = name; this.mix = .02; if (name === 'wave') this.t = 0; } this.t += dt * rate; this.mix = Math.min(1, this.mix + dt * 2.2); if (this.visible) this.pose(name, this.t); }
  reach(side, target) { // two-bone arm solve so hands rest on the wheel; target in this person's space
    this.updateMatrixWorld(true); const U = this.by[side + ' UpperArm'], F = this.by[side + ' Forearm'], H = this.by[side + ' Hand'], T = this.localToWorld(target.clone()), aim = (bone, from, to) => { const p = bone.getWorldPosition(new THREE.Vector3()), q = new THREE.Quaternion().setFromUnitVectors(from.clone().sub(p).normalize(), to.clone().sub(p).normalize()), w = bone.getWorldQuaternion(new THREE.Quaternion()), pw = bone.parent.getWorldQuaternion(new THREE.Quaternion()); bone.quaternion.copy(pw.invert().multiply(q.multiply(w))); this.updateMatrixWorld(true); };
    const s = U.getWorldPosition(new THREE.Vector3()), e = F.getWorldPosition(new THREE.Vector3()), h = H.getWorldPosition(new THREE.Vector3()), a = s.distanceTo(e), b = e.distanceTo(h), D = clamp(s.distanceTo(T), .05, a + b - .01), dir = T.clone().sub(s).normalize(), pole = this.localToWorld(new THREE.Vector3((side === 'L' ? 1 : -1) * .5, -1.2, 0)).sub(this.getWorldPosition(new THREE.Vector3())).normalize(), perp = pole.sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize(), x = (a * a - b * b + D * D) / (2 * D), y = Math.sqrt(Math.max(0, a * a - x * x)), el = s.clone().addScaledVector(dir, x).addScaledVector(perp, y);
    aim(U, e, el); aim(F, H.getWorldPosition(new THREE.Vector3()), T);
  }
  drive() { this.mix = 1; this.pose('sit', 0); for (const s of ['L', 'R']) this.reach(s, new THREE.Vector3((s === 'L' ? 1 : -1) * .16, .93, .46)); this.clip = 'drive'; }
}
const makePerson = (id, hat = 0) => new Person(id, hat);
