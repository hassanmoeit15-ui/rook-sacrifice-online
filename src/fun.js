// ========== fun update: emotes and pranks, ghost powers, silly weapons, coins and shop, hide and seek ==========

document.head.insertAdjacentHTML('beforeend', `<style>
#funbar{position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:5;display:none;gap:6px}
#funbar button{min-width:54px;padding:7px 6px;font-size:12px;letter-spacing:0;touch-action:none}
#splat{position:fixed;inset:0;z-index:4;pointer-events:none;display:none;background:radial-gradient(circle at 40% 45%,#fff7e0 0 24%,transparent 25%),radial-gradient(circle at 65% 60%,#ffeecb 0 20%,transparent 21%),radial-gradient(circle at 55% 25%,#fff 0 13%,transparent 14%),radial-gradient(circle at 25% 70%,#fff3d6 0 12%,transparent 13%)}
#blindfold{position:fixed;inset:0;z-index:4;display:none;align-items:center;justify-content:center;background:#000;font-size:28px;text-align:center;padding:20px;pointer-events:none}
</style>`);
document.body.insertAdjacentHTML('beforeend', '<div id="funbar"></div><div id="splat"></div><div id="blindfold"></div>');

// ---------- coins and the shop ----------
let coins = +readJSON('rs_coins', 0), owned = readJSON('rs_owned', []);
const earn = n => { coins += n; store('rs_coins', coins); tone(1300, 0.08, 0.25, 'square', 1900); };
FACES.push('Sunglasses', 'Ninja mask');
HATS.push('Gold crown', 'Watermelon', 'Toilet roll');
TOPS.push('Hero cape', 'Gold armor');
const SHOP = [['face', 'Sunglasses', 30], ['hat', 'Toilet roll', 40], ['hat', 'Watermelon', 60], ['face', 'Ninja mask', 80], ['top', 'Hero cape', 100], ['hat', 'Gold crown', 150], ['top', 'Gold armor', 200]];
const options = k => SKIN_FIELDS.find(f => f[0] === k)[2];
const itemAt = (k, i) => SHOP.find(s => s[0] === k && options(k)[i] === s[1]);
const owns = (k, i) => { const it = itemAt(k, i); return !it || owned.includes(it[1]); };

const funAvatar = makeAvatar;
makeAvatar = function (s, withName) {
  const g = funAvatar(s, withName), head = g.userData.head;
  const m = (c, e = 0) => new THREE.MeshPhongMaterial({ color: c, emissive: e, shininess: 70 });
  const add = (geo, mt, x, y, z, parent = g) => { const o = new THREE.Mesh(geo, mt); o.position.set(x, y, z); parent.add(o); return o; };
  const face = FACES[s.face], hat = HATS[s.hat], top = TOPS[s.top];
  if (face === 'Sunglasses') { for (const x of [-0.11, 0.11]) add(new THREE.BoxGeometry(0.17, 0.1, 0.03), m(0x050505), x, 0.045, 0.34, head); add(new THREE.BoxGeometry(0.08, 0.02, 0.02), m(0x050505), 0, 0.07, 0.34, head); }
  if (face === 'Ninja mask') add(new THREE.CylinderGeometry(0.285, 0.25, 0.2, 18), m(0x15151c), 0, -0.13, 0.01, head);
  if (hat === 'Gold crown') { const gold = m(0xffcc22, 0x664400); add(new THREE.CylinderGeometry(0.22, 0.2, 0.13, 16), gold, 0, 0.3, 0, head); for (let i = 0; i < 7; i++) add(new THREE.ConeGeometry(0.05, 0.19, 6), gold, Math.cos(i * 0.9) * 0.2, 0.45, Math.sin(i * 0.9) * 0.2, head); add(new THREE.SphereGeometry(0.045, 8, 6), m(0xe0102c, 0x400000), 0, 0.31, 0.22, head); }
  if (hat === 'Watermelon') { add(new THREE.SphereGeometry(0.31, 20, 10, 0, 6.3, 0, 1.4), m(0x2e8b36), 0, 0.04, 0, head); for (let i = 0; i < 6; i++) add(new THREE.TorusGeometry(0.312, 0.01, 5, 20, 1.3), m(0x0f4a18), 0, 0.04, 0, head).rotation.set(0, i * 1.05, 0.2); }
  if (hat === 'Toilet roll') { add(new THREE.CylinderGeometry(0.15, 0.15, 0.2, 18), m(0xf6f6f0, 0x333333), 0, 0.34, 0, head); add(new THREE.CylinderGeometry(0.055, 0.055, 0.205, 12), m(0x8a6a45), 0, 0.34, 0, head); add(new THREE.BoxGeometry(0.02, 0.42, 0.16), m(0xf6f6f0, 0x333333), 0.16, 0.2, 0, head); }
  if (top === 'Hero cape') { const c = add(new THREE.BoxGeometry(0.6, 0.95, 0.03), m(0xd01020), 0, 0.95, -0.38); c.rotation.x = 0.22; add(new THREE.BoxGeometry(0.13, 0.13, 0.02), m(0xffd42a, 0x443300), 0, 1.15, 0.29).rotation.z = 0.785; }
  if (top === 'Gold armor') { const gold = m(0xffcc22, 0x553800); add(new THREE.CylinderGeometry(0.265, 0.32, 0.64, 16), gold, 0, 1.05, 0); for (const x of [-0.31, 0.31]) add(new THREE.SphereGeometry(0.14, 12, 10), gold, x, 1.34, 0); }
  return g;
};

// the skin menu only offers what you own; the shop sells the rest
let shopOpen = false;
function changed() {
  store('rs_skin2', JSON.stringify(skin)); drawSkinMenu(); refreshPreview();
  if (net) send({ t: 'skin', skin });
  if (net && net.host) { net.players[net.me].skin = { ...skin }; pushLobby(); }
}
const funMenu = drawSkinMenu;
drawSkinMenu = function () {
  funMenu();
  const rows = $('skinRows');
  rows.querySelectorAll('button[data-k]').forEach(b => b.onclick = () => {
    const [k, , opts] = SKIN_FIELDS.find(f => f[0] === b.dataset.k), n = Array.isArray(opts) ? opts.length : opts;
    do skin[k] = (skin[k] + +b.dataset.d + n) % n; while (!owns(k, skin[k]));
    changed();
  });
  $('sillyBtn').onclick = () => {
    for (const [k, , opts] of SKIN_FIELDS) { const n = Array.isArray(opts) ? opts.length : opts; do skin[k] = Math.random() * n | 0; while (!owns(k, skin[k])); }
    changed();
  };
  rows.insertAdjacentHTML('afterbegin', `<button id="shopBtn" style="width:100%;margin-bottom:5px">${shopOpen ? 'Back to skins' : `Shop (${coins} coins)`}</button>`);
  $('shopBtn').onclick = () => { shopOpen = !shopOpen; drawSkinMenu(); };
  if (!shopOpen) return;
  rows.querySelectorAll('div, #sillyBtn').forEach(e => e.remove());
  for (const [k, name, price] of SHOP) {
    const b = document.createElement('button'), have = owned.includes(name);
    b.style.cssText = 'width:100%;margin-bottom:5px';
    b.innerHTML = `<span>${name}</span> <span>${have ? '✓' : price + ' ●'}</span>`;
    b.onclick = () => {
      if (!have) { if (coins < price) return tone(120, 0.3, 0.4, 'square', 60); earn(-price); owned.push(name); store('rs_owned', JSON.stringify(owned)); }
      skin[k] = options(k).indexOf(name); changed();
    };
    rows.appendChild(b);
  }
};

let floorCoins = [];
function makeCoins(n, random) {
  const gold = new THREE.MeshPhongMaterial({ color: 0xffcc22, emissive: 0x775200, shininess: 90 }), geo = new THREE.CylinderGeometry(0.17, 0.17, 0.04, 16);
  return Array.from({ length: n }, () => {
    const [x, z] = floorCells[random() * floorCells.length | 0];
    const c = new THREE.Mesh(geo, gold); c.position.set(center(x) + random() * 2 - 1, 0.3, center(z) + random() * 2 - 1); c.rotation.x = Math.PI / 2; level.add(c); return c;
  });
}
const spin = dt => floorCoins.forEach(c => c.rotation.z += dt * 3);
const coinLoad = loadFloor;
loadFloor = function (f, carry) { coinLoad(f, carry); floorCoins = tut ? [] : makeCoins(Math.max(20, floorCells.length / 14 | 0), Math.random); };
const coinWorld = updateWorld;
updateWorld = function (dt) {
  coinWorld(dt); spin(dt);
  for (const c of floorCoins) if (c.visible && Math.hypot(c.position.x - P.x, c.position.z - P.z) < 0.9) { c.visible = false; earn(1); say(`+1 coin (${coins})`, 1); }
};

// ---------- silly weapons ----------
const WEAPONS = ['Shotgun', 'Water gun', 'Slipper', 'Pie'];
const WAIT = [0, 0.35, 5, 8];
const gunParts = [...gunModel.children];
function shape(w) {  // the little model used both in your hand and in flight
  const g = new THREE.Group();
  if (w === 1) g.add(box(0.07, 0.09, 0.26, mat(0x22aaff, { emissive: 0x0a3355 })), box(0.06, 0.13, 0.06, mat(0xff8a1a, { emissive: 0x442200 }), 0, -0.09, 0.07), box(0.09, 0.09, 0.09, mat(0x55ff66, { emissive: 0x115522 }), 0, 0.09, 0.02));
  if (w === 2) g.add(box(0.13, 0.035, 0.3, mat(0x2f8f46, { emissive: 0x0c3318 })), box(0.13, 0.05, 0.04, mat(0xffd42a, { emissive: 0x443300 }), 0, 0.04, -0.04));
  if (w === 3) { const tin = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.06, 16), mat(0xb8813a, { emissive: 0x2a1a05 })), cream = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), mat(0xfff7e8, { emissive: 0x555048 })); cream.scale.y = 0.45; cream.position.y = 0.05; g.add(tin, cream); }
  return g;
}
const handModels = [1, 2, 3].map(w => { const g = shape(w); g.scale.setScalar(0.65); gunModel.add(g); return g; });
function showWeapon() {
  const w = P && P.weapon || 0;
  gunParts.forEach(o => o.visible = w === 0);
  handModels.forEach((o, i) => o.visible = w === i + 1);
}
function swapWeapon() {
  if (!G || (G.hunt && G.seeker === net.me)) return;
  P.weapon = ((P.weapon || 0) + 1) % 4; if (G.hunt && !P.weapon) P.weapon = 1;
  P.cool = Math.max(P.cool, 0.4); showWeapon(); drawBar(); say(WEAPONS[P.weapon], 1.5); tone(500, 0.06, 0.2, 'square');
}
function sillyFire() {
  P.cool = WAIT[P.weapon]; act({ t: 'silly', w: P.weapon, yaw: P.yaw });
}
// ---------- host: hits ----------
function sillyHit(id, w, yaw) {
  const p = G.p[id], dx = -Math.sin(yaw), dz = -Math.cos(yaw), range = [0, 9, 15, 12][w];
  let best = 0; while (best < range && !wall(toCell(p.x + dx * (best + 0.25)), toCell(p.z + dz * (best + 0.25)))) best += 0.25;
  let who = null;
  for (const [oid, q] of Object.entries(G.p)) if (oid !== id && !q.dead && !q.down && !q.out && !q.hidden) { const t = rayHit(p.x, p.z, dx, dz, q.x, q.z, 0.5); if (t < best) { best = t; who = oid; } }
  if (!G.hunt && G.banish <= 0) { const t = rayHit(p.x, p.z, dx, dz, caster.position.x, caster.position.z, 0.7); if (t < best) { best = t; who = 'monster'; } }
  fx({ k: 'throw', id, w, x: p.x, z: p.z, tx: p.x + dx * best, tz: p.z + dz * best });
  if (who === 'monster') {
    if (w === 1) G.wet = 1.5;
    if (w === 2) G.stun = Math.max(G.stun, 1.5);
    if (w === 3) { G.blind = 6; M.mode = 'search'; M.searches = 2; M.last = [toCell(caster.position.x), toCell(caster.position.z)]; M.path = []; fx({ k: 'blind' }); }
  } else if (who) fx({ k: w === 2 ? 'slip' : 'splash', id: who, w });
}

// ---------- bananas, dances and noises ----------
let bananas = [], flying = [], selfA = null;
function bananaModel() {
  const g = new THREE.Group(), yellow = mat(0xffe135, { emissive: 0x665500 });
  for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 6), yellow); s.rotation.set(0, i * 1.57, 1.45, 'YXZ'); s.position.set(Math.sin(i * 1.57 - 1.57) * 0.16, 0.05, Math.cos(i * 1.57 - 1.57) * 0.16); g.add(s); }
  const mid = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 6), yellow); mid.position.y = 0.13; g.add(mid);
  return g;
}
function dropBanana() {
  if (!G || P.down || P.hidden || !P.bananas) return;
  P.bananas--; drawBar(); act({ t: 'banana' });
}
const NOISES = [
  () => { tone(110, 0.5, 0.6, 'sawtooth', 45); hiss(220, 0.45, 0.5, 'lowpass'); },
  () => [0, 180, 360].forEach(d => setTimeout(() => tone(520, 0.13, 0.5, 'square', 300), d)),
  () => { tone(400, 0.35, 0.4, 'sine', 1600); setTimeout(() => tone(1600, 0.35, 0.4, 'sine', 300), 350); }
];
function dance() { if (G && !P.down && !P.hidden && !(P.emote > 0)) act({ t: 'emote', n: Math.random() * 3 | 0 }); }
function noise() { if (G && !P.down && !(P.noiseCool > 0)) { P.noiseCool = 2; act({ t: 'honk', n: Math.random() * NOISES.length | 0 }); } }
// ---------- ghost powers (while down or dead) ----------
function boo() {
  if (!G || !out() || P.booCool > 0) return;
  const target = watching || (watchable()[0] || [])[0];
  if (!target) return;
  P.booCool = 12; act({ t: 'boo', id: target });
}
function warn() { if (G && out() && !(P.warnCool > 0)) { P.warnCool = 12; act({ t: 'warn' }); } }

const funAction = hostAction;
hostAction = function (id, m) {
  const p = G.p[id]; if (!p) return;
  const up = !p.down && !p.dead && !p.out, ghostly = p.down || p.dead || p.out;
  if (m.t === 'silly') { if (up && !G.over && [1, 2, 3].includes(m.w) && !(G.hunt && id === G.seeker)) sillyHit(id, m.w, +m.yaw); }
  else if (m.t === 'banana') { if (up && !G.over) fx({ k: 'banana', id, n: ++G.bananaN, x: p.x, z: p.z }); }
  else if (m.t === 'emote') { if (up) fx({ k: 'emote', id, n: m.n | 0 }); }
  else if (m.t === 'honk') {
    if (!up) return;
    fx({ k: 'honk', id, n: m.n | 0, x: p.x, z: p.z });
    if (!G.hunt) { M.mode = 'search'; M.searches = 3; M.last = [toCell(p.x), toCell(p.z)]; M.path = path(mCell(), M.last); }  // he hears it too
  }
  else if (m.t === 'boo') { if (ghostly && G.p[m.id]) fx({ k: 'boo', id: m.id, from: id }); }
  else if (m.t === 'warn') {
    const who = G.hunt ? G.p[G.seeker] : null, c = who || caster.position;
    if (ghostly) fx({ k: 'warn', from: id, x: c.x, z: c.z });
  }
  else if (m.t === 'search') {  // the seeker opens a locker
    if (G.hunt && id === G.seeker && !G.over) for (const [oid, q] of Object.entries(G.p)) if (oid !== id && q.hidden && !q.dead && Math.hypot(q.x - p.x, q.z - p.z) < 2.6) tag(oid);
  }
  else {
    if (m.t === 'revive' && G.hunt) { if (id === G.seeker || !G.p[m.id]) return; G.p[m.id].safe = 3; }
    funAction(id, m);
  }
};

const funEffect = effect;
effect = function (m) {
  if (!G) return;
  const mine = m.id === net.me, loud = (x, z) => Math.max(0.05, 1 - Math.hypot(x - P.x, z - P.z) / 30);
  if (m.k === 'coin') { const c = floorCoins[m.i]; if (c) c.visible = false; if (mine) { earn(1); say(`+1 coin (${coins})`, 1); } }
  else if (m.k === 'coinback') { const c = floorCoins[m.i]; if (c) c.visible = true; }
  else if (m.k === 'throw') {
    const o = shape(m.w === 1 ? 0 : m.w);
    if (m.w === 1) for (let i = 0; i < 5; i++) o.add(box(0.07, 0.07, 0.14, new THREE.MeshBasicMaterial({ color: 0x55c8ff }), rnd(0.2) - 0.1, rnd(0.2) - 0.1, -i * 0.22));
    o.scale.setScalar(1.6); o.position.set(m.x, 1.35, m.z); o.rotation.y = Math.atan2(m.tx - m.x, m.tz - m.z); level.add(o);
    flying.push({ o, w: m.w, x: m.x, z: m.z, tx: m.tx, tz: m.tz, t: 0, len: Math.max(0.1, Math.hypot(m.tx - m.x, m.tz - m.z) / 18) });
    if (m.w === 1) hiss(2500, 0.2, 0.5 * loud(m.x, m.z)); else tone(500, 0.2, 0.4 * loud(m.x, m.z), 'triangle', 150);
    if (mine) kick = 0.6;
  }
  else if (m.k === 'blind') { say('Pie in his face! He cannot see.', 3); play('growl', 0.6, 1.6); }
  else if (m.k === 'splash') {
    if (mine) { if (m.w === 3) { $('splat').style.display = 'block'; P.splat = 3; } else { hiss(1800, 0.5, 0.6); say('Splash! You are soaked.', 2); } }
    else tone(300, 0.15, 0.2, 'sine', 80);
  }
  else if (m.k === 'slip') { if (mine) { P.slip = 1.6; P.hidden = null; $('locker').style.display = 'none'; say('BONK!', 1.5); tone(900, 0.5, 0.5, 'sine', 90); } else say(`${nameOf(m.id)} got bonked!`, 2); }
  else if (m.k === 'banana') { const o = bananaModel(); o.position.set(m.x, 0.02, m.z); level.add(o); bananas.push({ o, n: m.n, id: m.id, x: m.x, z: m.z, age: 0 }); }
  else if (m.k === 'peel') { const i = bananas.findIndex(b => b.n === m.n); if (i >= 0) { level.remove(bananas[i].o); bananas.splice(i, 1); } tone(900, 0.5, 0.35, 'sine', 90); if (m.monster) say('He slipped on a banana!', 2); }
  else if (m.k === 'emote') { if (mine) P.emote = 3; else if (remotes[m.id]) { remotes[m.id].emote = 3; remotes[m.id].style = m.n; } if (mine) P.style = m.n; [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.14, mine ? 0.25 : 0.12, 'square'), i * 130)); }
  else if (m.k === 'honk') NOISES[m.n % NOISES.length]();
  else if (m.k === 'boo') { if (mine) { say(`Ghost ${nameOf(m.from)}: BOO!`, 2); startScare(['eyes', 'grin', 'hands'][Math.random() * 3 | 0]); } }
  else if (m.k === 'warn') { const o = box(0.3, 2.6, 0.3, new THREE.MeshBasicMaterial({ color: 0xff2222, fog: false, depthTest: false, transparent: true, opacity: 0.8 }), m.x, 1.7, m.z); level.add(o); markers.push({ o, t: 4 }); tone(700, 0.4, 0.3, 'sine', 1200); if (!mine && m.from !== net.me) say(`Ghost ${nameOf(m.from)}: he is THERE!`, 3); }
  else if (m.k === 'tagged') {
    const p = G.p[m.id]; if (p) { p.dead = true; p.down = 0; p.hp = 0; p.hidden = false; }
    if (mine) { P.hidden = null; $('locker').style.display = 'none'; $('face').style.display = 'block'; faceTime = 1; play('shriek', 1); say('Caught! A friend can wake you.', 3); }
    else { play('shriek', 0.3); say(`${nameOf(m.id)} was caught!`, 2); }
  }
  else if (m.k === 'huntend') {
    const seeker = net.me === m.seeker, win = m.caught ? seeker : !seeker;
    finishOnline({ won: win, n: 0 }); netMsg(m.caught ? 'The monster caught everyone!' : 'The runners survived!'); if (win) earn(30);
  }
  else { if (m.k === 'end' && m.won) earn(20); funEffect(m); }
};

// ---------- hide and seek ----------
const HUNT_TIME = 180, HIDE_TIME = 15;
function pickSeeker() {
  const ids = Object.keys(net.players);
  return +$('omode').value === 1 && ids.length > 1 ? ids[Math.random() * ids.length | 0] : null;
}
function tag(id) { const q = G.p[id]; if (q && !q.dead && !(q.safe > 0)) fx({ k: 'tagged', id }); }
function huntTick(dt) {
  G.t += dt;
  const seeker = G.p[G.seeker], runners = Object.entries(G.p).filter(([id]) => id !== G.seeker);
  for (const [id, q] of runners) {
    q.safe = Math.max(0, (q.safe || 0) - dt);
    if (seeker && G.freeze <= 0 && !q.hidden && !q.dead && Math.hypot(q.x - seeker.x, q.z - seeker.z) < 1.2) tag(id);
  }
  if (!G.over) {
    const caught = runners.length > 0 && runners.every(([, q]) => q.dead);
    if (caught || G.timer <= 0 || !seeker || !runners.length) { G.over = true; return fx({ k: 'huntend', caught: caught && !!seeker, seeker: G.seeker }); }
  }
  if ((G.sent -= dt) <= 0) {
    G.sent = 0.08;
    broadcast({ t: 'snap', p: G.p, m: [0, 0, 0, 'gone'], s: sheets.map(() => 0), f: fakes.map(() => 0), b: batteries.map(o => +o.visible), k: pickups.map(() => 0), l: locks.map(() => 1), pl: plates.map(() => 0), pd: false });
  }
}
const funTick = hostTick;
hostTick = function (dt) {
  if (!G || G.over) return G && !G.hunt && funTick(dt);
  // bananas and coins are checked by the host
  for (const b of bananas.slice()) {
    if (!G.hunt && G.banish <= 0 && Math.hypot(caster.position.x - b.x, caster.position.z - b.z) < 0.9) { G.stun = Math.max(G.stun, 2.5); fx({ k: 'peel', n: b.n, monster: true }); continue; }
    const hit = Object.entries(G.p).find(([id, q]) => (id !== b.id || b.age > 3) && !q.dead && !q.down && !q.out && Math.hypot(q.x - b.x, q.z - b.z) < 0.7);
    if (hit) { fx({ k: 'peel', n: b.n }); fx({ k: 'slip', id: hit[0] }); }
  }
  floorCoins.forEach((c, i) => {
    if (!c.visible) { if ((c.userData.back -= dt) <= 0) fx({ k: 'coinback', i }); return; }
    const who = Object.entries(G.p).find(([, q]) => !q.dead && !q.down && !q.out && Math.hypot(q.x - c.position.x, q.z - c.position.z) < 0.9);
    if (who) { c.userData.back = 30; fx({ k: 'coin', i, id: who[0] }); }
  });
  G.blind = Math.max(0, (G.blind || 0) - dt);
  if (G.hunt) return huntTick(dt);
  // a soaked monster is slower for a moment
  const slow = (G.wet = Math.max(0, (G.wet || 0) - dt)) > 0, x = caster.position.x, z = caster.position.z;
  funTick(dt);
  if (slow) { caster.position.x = x + (caster.position.x - x) * 0.45; caster.position.z = z + (caster.position.z - z) * 0.45; }
};

// ---------- setting up and cleaning up a match ----------
const funStart = startWorld;
startWorld = function (m) {
  funStart(m);
  floorCoins = makeCoins(Math.max(30, floorCells.length / 12 | 0), seeded(m.seed + 9));
  bananas = []; flying = []; G.bananaN = 0;
  Object.assign(P, { weapon: 0, bananas: 3, slip: 0, emote: 0, splat: 0, noiseCool: 0, booCool: 0, warnCool: 0 });
  selfA = makeAvatar(m.players[net.me].skin, false); selfA.visible = false; level.add(selfA);
  G.hunt = m.mode === 1 && !!m.seeker;
  if (G.hunt) {
    Object.assign(G, { seeker: m.seeker, timer: HUNT_TIME, freeze: HIDE_TIME });
    sheets.concat(fakes, pickups, plates).forEach(o => o.visible = false);
    locks.forEach(o => { o.visible = false; o.userData.done = true; o.userData.r = 0; o.position.set(-99, 0, -99); });
    caster.visible = false; M.mode = 'gone'; P.weapon = 1;
    if (remotes[m.seeker]) {  // everyone sees the seeker as the monster
      level.remove(remotes[m.seeker].a);
      const beast = makeCaster(); beast.userData.gun = new THREE.Object3D(); beast.add(beast.userData.gun); level.add(beast); remotes[m.seeker].a = beast;
    }
    say(m.seeker === net.me ? 'YOU are the monster! Wait, then catch them all.' : `${nameOf(m.seeker)} is the monster. HIDE!`, 6);
  }
  showWeapon(); $('funbar').style.display = 'flex'; drawBar();
};
const funEnd = endWorld;
endWorld = function () {
  funEnd();
  bananas = []; flying = []; selfA = null;
  if (P) P.weapon = 0;
  gunParts.forEach(o => o.visible = true); handModels.forEach(o => o.visible = false);
  for (const id of ['funbar', 'splat', 'blindfold']) $(id).style.display = 'none';
};

// ---------- what the local player does each frame ----------
const funMove = updatePlayer;
updatePlayer = function (dt) {
  if (state !== 'online' || !G) return funMove(dt);
  const seeker = G.hunt && G.seeker === net.me;
  if (P.slip > 0 || (seeker && G.freeze > 0)) { P.time += dt; P.running = false; return; }
  if (seeker) { P.sta = 1; P.tired = false; P.bat = 1; }
  funMove(dt);
};
const funFrame = onlineFrame;
onlineFrame = function (dt) {
  for (const k of ['slip', 'emote', 'splat', 'noiseCool', 'booCool', 'warnCool']) P[k] = Math.max(0, P[k] - dt);
  if (!P.splat) $('splat').style.display = 'none';
  if (G.hunt) { G.timer = Math.max(0, G.timer - dt); G.freeze = Math.max(0, G.freeze - dt); scareIn = 30; }
  funFrame(dt);
  if (!G) return;
  spin(dt);
  bananas.forEach(b => b.age += dt);
  flying = flying.filter(f => {
    f.t += dt; const k = Math.min(1, f.t / f.len);
    f.o.position.set(f.x + (f.tx - f.x) * k, 1.35 + Math.sin(k * Math.PI) * 0.4, f.z + (f.tz - f.z) * k);
    if (f.w > 1) f.o.rotation.x += dt * 14;
    if (k >= 1) level.remove(f.o);
    return k < 1;
  });
  const pose = (a, style, t) => {
    if (style === 0) { a.position.y = Math.abs(Math.sin(t * 9)) * 0.3; a.userData.arms.forEach((x, i) => x.rotation.set(-2.8 + Math.sin(t * 9 + i * 3) * 0.5, 0, 0)); }
    else if (style === 1) { a.rotation.y += t * 11; a.userData.arms.forEach((x, i) => x.rotation.set(0, 0, i ? 1.5 : -1.5)); }
    else { a.rotation.z = Math.sin(t * 8) * 0.45; a.userData.legs.forEach((x, i) => x.rotation.x = Math.sin(t * 8 + i * 3.14) * 1.1); a.userData.arms.forEach((x, i) => x.rotation.set(Math.sin(t * 16 + i * 3) * 1.6, 0, 0)); }
  };
  for (const r of Object.values(remotes)) {
    if (r.emote > 0) { r.emote -= dt; pose(r.a, r.style, r.emote); if (r.emote <= 0) r.a.userData.arms.forEach(x => x.rotation.z = 0); }
  }
  if (selfA) {
    selfA.visible = P.emote > 0 && !P.down;
    if (selfA.visible) { selfA.position.set(P.x, 0, P.z); selfA.rotation.set(0, P.yaw + Math.PI, 0); pose(selfA, P.style, P.emote); gunModel.visible = false; }
    else selfA.userData.arms.forEach(x => x.rotation.set(0, 0, 0));
  }
  // pie on the monster's face
  if (G.pie && G.pie.parent !== caster.userData.head) G.pie = null;
  if (!G.pie) { G.pie = shape(3); G.pie.scale.setScalar(2.2); G.pie.rotation.x = Math.PI / 2; G.pie.position.set(0, 0, 0.27); caster.userData.head.add(G.pie); G.pie.visible = false; }
  G.pie.visible = G.pieT > 0; G.pieT = Math.max(0, (G.pieT || 0) - dt);
  if (G.hunt && G.seeker === net.me) gunModel.visible = false;
  // hiding players hear the monster's footsteps coming
  const beast = G.hunt && G.seeker !== net.me && remotes[G.seeker];
  if (beast && G.freeze <= 0 && (P.stepT = (P.stepT || 0) - dt) <= 0) { P.stepT = 0.4; const near = 1 - Math.hypot(beast.x - P.x, beast.z - P.z) / 18; if (near > 0) play('step', near * near, 0.9); }
};
const pieEffect = effect;
effect = function (m) { if (m.k === 'blind' && G) G.pieT = 6; pieEffect(m); };

const funCamera = onlineCamera;
onlineCamera = function () {
  funCamera();
  if (P.emote > 0 && !P.down) {  // step out of your body to watch yourself dance
    let d = 0; while (d < 2.4 && !wall(toCell(P.x - Math.sin(P.yaw) * (d + 0.4)), toCell(P.z - Math.cos(P.yaw) * (d + 0.4)))) d += 0.2;
    camera.position.set(P.x - Math.sin(P.yaw) * d, 1.7, P.z - Math.cos(P.yaw) * d); camera.rotation.set(-0.2, P.yaw + Math.PI, 0);
  } else if (P.slip > 0) { camera.position.y = 0.5; camera.rotation.z = 0.9 * Math.min(1, P.slip); }
};

const funNearby = onlineNearby;
onlineNearby = function () {
  if (P.slip > 0) return null;
  if (G.hunt && G.seeker === net.me) {
    const l = lockers.find(o => Math.hypot(o.position.x - P.x, o.position.z - P.z) < 1.8);
    return l ? { text: 'Search the locker', run: () => { l.userData.swing = 1; play('bang', 0.6); act({ t: 'search' }); } } : null;
  }
  const a = funNearby();
  return G.hunt && a && a.text.startsWith('Locked') ? null : a;
};

const funHud = drawOnlineHud;
drawOnlineHud = function (dt, near, dist) {
  funHud(dt, near, dist);
  const seeker = G.hunt && G.seeker === net.me;
  if (G.hunt) {
    const t = Math.ceil(G.timer);
    $('goal').textContent = `Hide and seek ${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`;
    $('rooks').textContent = `● ${coins}`; $('arrow').style.display = 'none';
  } else $('rooks').textContent += `   ★ ${coins}`;
  $('blindfold').style.display = seeker && G.freeze > 0 ? 'flex' : 'none';
  if (seeker && G.freeze > 0) $('blindfold').textContent = `Let them hide... ${Math.ceil(G.freeze)}`;
  const ghostly = !!out();
  if (ghostly !== G.barGhost) drawBar();
};

function drawBar() {
  if (!G) return;
  G.barGhost = !!out();
  const seeker = G.hunt && G.seeker === net.me, key = k => isTouch ? '' : ` [${k}]`;
  const items = G.barGhost ? [['Boo!', 'Z', boo], ['Warn', 'X', warn]]
    : [...(seeker ? [] : [[WEAPONS[P.weapon || 0], 'C', swapWeapon], [`Banana ${P.bananas}`, 'B', dropBanana]]), ['Dance', 'T', dance], ['Noise', 'Y', noise]];
  $('funbar').innerHTML = '';
  for (const [label, k, fn] of items) {
    const b = document.createElement('button');
    b.innerHTML = `<span>${label}</span>${key(k)}`;
    b.onpointerdown = e => { e.preventDefault(); fn(); };
    $('funbar').appendChild(b);
  }
}
const FUN_KEYS = { KeyC: swapWeapon, KeyB: dropBanana, KeyT: dance, KeyY: noise, KeyZ: boo, KeyX: warn };
addEventListener('keydown', e => { if (state === 'online' && G && !e.repeat && FUN_KEYS[e.code]) FUN_KEYS[e.code](); });

const funLobby = drawLobby;
drawLobby = function () {
  funLobby();
  if (!net) return;
  $('modewrap').style.display = net.host ? '' : 'none';
  if (net.host && +$('omode').value === 1 && Object.keys(net.players).length < 2) $('goBtn').disabled = true;
};
$('omode').oninput = () => { netMsg(+$('omode').value === 1 ? 'Hide and seek needs at least 2 players.' : ''); drawLobby(); };

Object.assign(AR, {
  "Game mode": "نوع اللعب", "Escape from him": "اهربوا منه", "Hide and seek": "استخباية", "Hide and seek needs at least 2 players.": "الاستخباية محتاجة لاعبين على الأقل.",
  "Shotgun": "بندقية", "Water gun": "مسدس مية", "Slipper": "شبشب", "Pie": "تورتة", "Dance": "ارقص", "Noise": "صوت", "Boo!": "بخ!", "Warn": "حذّرهم",
  "Back to skins": "ارجع للسكنات", "Sunglasses": "نضارة شمس", "Ninja mask": "قناع نينجا", "Gold crown": "تاج دهب", "Watermelon": "بطيخة", "Toilet roll": "رول مناديل", "Hero cape": "عباية بطل", "Gold armor": "درع دهب",
  "Pie in his face! He cannot see.": "تورتة في وشه! مش شايف.", "Splash! You are soaked.": "طشش! اتبليت.", "BONK!": "طاخ!", "He slipped on a banana!": "اتزحلق في قشرة الموز!",
  "Caught! A friend can wake you.": "اتمسكت! صاحبك يقدر يصحيك.", "Search the locker": "فتّش الدولاب", "YOU are the monster! Wait, then catch them all.": "إنت الوحش! استنى وبعدين امسكهم كلهم.",
  "The monster caught everyone!": "الوحش مسك الكل!", "The runners survived!": "اللي بيستخبوا كسبوا!"
});
AR_RULES.push(
  [/^Shop \((\d+) coins\)$/, m => `المحل (${m[1]} كوين)`], [/^\+1 coin \((\d+)\)$/, m => `+1 كوين (${m[1]})`], [/^Banana (\d+)$/, m => `موزة ${m[1]}`],
  [/^Hide and seek (\d+:\d+)$/, m => `استخباية ${m[1]}`], [/^Let them hide\.\.\. (\d+)$/, m => `سيبهم يستخبوا... ${m[1]}`],
  [/^(.*) got bonked!$/, m => `${m[1]} اتضرب بالشبشب!`], [/^(.*) was caught!$/, m => `${m[1]} اتمسك!`], [/^(.*) is the monster\. HIDE!$/, m => `${m[1]} هو الوحش. استخبوا!`],
  [/^Ghost (.*): BOO!$/, m => `شبح ${m[1]}: بخ!`], [/^Ghost (.*): he is THERE!$/, m => `شبح ${m[1]}: هو هناك!`]);
translateNode(document.body);
