/* Loads pictures and people first, with honest progress, then starts the game. */
'use strict';
(async () => {
  const bar = document.getElementById('bar'), msg = document.getElementById('loadmsg'), A = 'assets/', colour = ['brick', 'brickw', 'plaster', 'concrete', 'lime', 'roof', 'roofred', 'planks', 'paving', 'cobble', 'asphalt', 'grass', 'sand', 'bark', 'f18', 'f20', 'f06', 'f25', 'f18_e', 'f20_e', 'f06_e', 'f25_e', 'sky_day', 'sky_dusk', 'env_day', 'env_dusk'].map(n => [n, 'jpg', 1]), data = ['brick', 'brickw', 'plaster', 'roof', 'roofred', 'planks', 'paving', 'cobble', 'asphalt', 'grass', 'sand', 'f18', 'f20', 'f06', 'f25'].map(n => [n + '_n', 'jpg', 0]).concat(['f18', 'f20', 'f06', 'f25'].map(n => [n + '_r', 'jpg', 0]));
  const list = [...colour, ...data, ...['leaves', 'frond', 'pip', 'moss', 'bao', 'dot', 'gus', 'rory', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'].map(n => [n, 'webp', 1])]; let done = 0; const total = list.length + 6, tick = (n = 1) => { done += n; bar.style.width = `${done / total * 100}%`; };
  const pic = ([n, x, srgb], again) => new Promise((ok, no) => { const im = new Image(); im.onload = () => { const t = new THREE.Texture(im); if (!/^(sky|env)/.test(n)) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; t.needsUpdate = true; TX[n] = t; tick(); ok(); }; im.onerror = () => again ? no(new Error(n)) : pic([n, x, srgb], true).then(ok, no); im.src = `${A}${n}.${x}${again ? '?again' : ''}`; });
  try {
    const people = fetch(A + 'people.json').then(r => { if (!r.ok) throw new Error('people'); return r.json(); }).then(j => { tick(6); return j; }); await Promise.all([people, ...list.map(l => pic(l))]); msg.textContent = 'Building the island\u2026'; await new Promise(r => setTimeout(r, 40)); initMaterials(); initPeople(await people);
    await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'game.js'; s.onload = ok; s.onerror = no; document.body.append(s); });
  } catch (e) { console.error(e); msg.textContent = 'Some of the island didn\u2019t download. Check your connection and try again.'; document.getElementById('retry').hidden = false; }
})();
