// ========== party update: maps, silly skins, watching after death, restocking, more scares ==========

// ---------- maps ----------
const WALLS = {
  brick: (g, w, h) => { g.fillStyle = '#3b2a24'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) { g.fillStyle = `rgb(${130 + rnd(50)},${55 + rnd(25)},${40 + rnd(20)})`; g.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); } grime(g, w, h, 1800, 0.5, 4); },
  tiles: (g, w, h) => { g.fillStyle = '#6d8583'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = y > 5 ? '#4e8a80' : '#cfdcd6'; g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30); } g.fillStyle = 'rgba(110,0,0,.6)'; for (let i = 0; i < 9; i++) g.fillRect(rnd(w), rnd(h), 3 + rnd(7), 20 + rnd(90)); grime(g, w, h, 1200, 0.45, 4); },
  hedge: (g, w, h) => { g.fillStyle = '#10240f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { g.fillStyle = `rgb(${20 + rnd(50)},${70 + rnd(90)},${20 + rnd(35)})`; g.beginPath(); g.arc(rnd(w), rnd(h), 3 + rnd(8), 0, 7); g.fill(); } },
  cave: (g, w, h) => { g.fillStyle = '#4a4038'; g.fillRect(0, 0, w, h); for (let i = 0; i < 220; i++) { const v = 35 + rnd(75); g.fillStyle = `rgba(${v + 10},${v},${v - 8},.8)`; g.beginPath(); g.arc(rnd(w), rnd(h), 6 + rnd(26), 0, 7); g.fill(); } grime(g, w, h, 1800, 0.55, 4); },
  crate: (g, w, h) => { g.fillStyle = '#6a4a28'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2c1c0c'; g.lineWidth = 9; for (const x of [0, 128]) for (const y of [0, 128]) { g.strokeRect(x + 6, y + 6, 116, 116); g.beginPath(); g.moveTo(x + 8, y + 8); g.lineTo(x + 120, y + 120); g.stroke(); } grime(g, w, h, 1500, 0.5, 4); },
  candy: (g, w, h) => { for (let i = -8; i < 16; i++) { g.fillStyle = i % 2 ? '#ff77b8' : '#ffe3f1'; g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 32, 0); g.lineTo(i * 32 + 288, h); g.lineTo(i * 32 + 256, h); g.fill(); } for (let i = 0; i < 12; i++) { g.fillStyle = ['#59d8ff', '#ffe14d', '#8cff6a'][i % 3]; g.beginPath(); g.arc(rnd(w), rnd(h), 9, 0, 7); g.fill(); } }
};
const wallSkins = {};
for (const k in WALLS) wallSkins[k] = smooth(tex(WALLS[k], 256, 256));
// layout: maze, rooms, halls (open areas) or pillars
const MAPS = [
  { name: 'Classic Studio' },
  { name: 'Big Palace', n: 31, layout: 'rooms', wall: 'brick', tint: 0xffffff, fog: 0x070202 },
  { name: 'Old Hospital', n: 35, layout: 'rooms', wall: 'tiles', tint: 0xb8c8c4, fog: 0x020706 },
  { name: 'Night Garden', n: 33, layout: 'maze', wall: 'hedge', tint: 0xffffff, fog: 0x02080a, ground: 0x4f8a48 },
  { name: 'Deep Cave', n: 39, layout: 'halls', wall: 'cave', tint: 0xffffff, fog: 0x050302, ground: 0x8a6a50 },
  { name: 'Warehouse', n: 31, layout: 'pillars', wall: 'crate', tint: 0xffffff, fog: 0x060402 },
  { name: 'Silly House', n: 33, layout: 'halls', wall: 'candy', tint: 0xffffff, fog: 0x1c0716, ground: 0xff9ad0, far: 34 },
  { name: 'Giant Labyrinth', n: 47, layout: 'maze', wall: 'brick', tint: 0x8899bb, fog: 0x02020a }
];
const savedMap = () => Math.min(MAPS.length - 1, +readJSON('rs_map', 0) || 0);
let curMap = savedMap(), onlineBuild = false;

const mazeBase = makeMap;
makeMap = function () {
  mazeBase();
  const m = MAPS[curMap];
  if (!m.n) return;
  const open = (x, z) => { if (x > 0 && z > 0 && x < N - 1 && z < N - 1) map[z][x] = 0; };
  if (m.layout === 'rooms') {  // square rooms with two doorways in every shared wall
    for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) map[z][x] = x % 6 === 0 || z % 6 === 0 ? 1 : 0;
    for (let a = 6; a < N - 1; a += 6) for (let b = 0; b < N - 1; b += 6) for (let k = 0; k < 2; k++) {
      const d = Math.min(N - 2, b + 1 + (R() * 5 | 0)), e = Math.min(N - 2, b + 1 + (R() * 5 | 0));
      open(a, d); open(e, a);
    }
    for (let z = 3; z < N - 2; z += 6) for (let x = 3; x < N - 2; x += 6) if (R() < 0.6) map[z][x] = 1;
  } else if (m.layout === 'pillars') {
    for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) map[z][x] = x % 2 === 0 && z % 2 === 0 && R() < 0.85 ? 1 : 0;
  } else if (m.layout === 'halls') {
    for (let i = 0; i < N / 2.5; i++) {
      const cx = 2 + (R() * (N - 4) | 0), cz = 2 + (R() * (N - 4) | 0), r = 1 + (R() * 3 | 0);
      for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) if (Math.abs(x) + Math.abs(z) <= r + 1) open(cx + x, cz + z);
    }
  }
  if (m.layout === 'maze') for (let i = 0; i < N * N / 14; i++) { const x = 1 + (R() * (N - 2) | 0), z = 1 + (R() * (N - 2) | 0); if ((x + z) % 2) map[z][x] = 0; }
  floorCells = [];
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (!map[z][x]) floorCells.push([x, z]);
};

const themedBuild = buildLevel;
buildLevel = function () {
  const m = MAPS[curMap];
  N = m.n || (onlineBuild ? ON_N : 15);
  floorTex.repeat.set(N, N); ceilTex.repeat.set(N * 2, N * 2);
  themedBuild();
  const fog = m.n ? m.fog : 0x020103;
  scene.background.set(fog); scene.fog.color.set(fog); scene.fog.far = m.far || 27;
  if (!m.n) return;
  const [walls, ground] = level.children;
  walls.material.map = walls.material.bumpMap = wallSkins[m.wall]; walls.material.color.set(m.tint);
  if (m.ground) ground.material.color.set(m.ground);
};

// the map choice: main menu for single player, lobby for the host
const mapOptions = MAPS.map((m, i) => `<option value="${i}">${m.name}</option>`).join('');
$('start').insertAdjacentHTML('beforebegin', `<label id="soloMap">Map<select id="mapsel">${mapOptions}</select></label>`);
$('omap').innerHTML = mapOptions;
$('mapsel').value = $('omap').value = savedMap();
$('mapsel').oninput = () => { store('rs_map', +$('mapsel').value); $('omap').value = $('mapsel').value; curMap = savedMap(); buildLevel(); };
const lobbyBase = drawLobby;
drawLobby = function () { lobbyBase(); if (net) $('mapwrap').style.display = net.host ? '' : 'none'; };

const mappedLoad = loadFloor;
loadFloor = function (f, carry) {
  // a saved run keeps its own map; the tutorial and the daily maze stay classic
  curMap = tut || daily ? 0 : restoring ? +readJSON('rs_savemap', 0) : savedMap();
  if (!tut && !daily && !survival) store('rs_savemap', curMap);
  mappedLoad(f, carry);
};

// ---------- silly skins ----------
const FACES = ['Normal', 'Red cheeks', 'Clown nose', 'Giant glasses', 'Crying', 'Pig nose', 'Monobrow', 'Big beard'];
const TOPS = ['Hoodie', 'No shirt', 'Six pack', 'Big belly', 'Tank top', 'Bikini top', 'Suspenders'];
const BOTTOMS = ['Jeans', 'Heart boxers', 'Bikini', 'Swim shorts', 'Grass skirt', 'Duck float'];
EYES.push('Heart eyes', 'Dizzy', 'Stalk eyes');
HATS.push('Propeller', 'Bucket', 'Chicken', 'Bunny ears', 'Banana', 'Fried egg');
MOUTHS.push('Buck teeth', 'Duck beak', 'Giant tongue', 'Screaming');
Object.assign(skin, Object.assign({ face: 0, top: 0, bottom: 0 }, skin));
SKIN_FIELDS.push(['face', 'Face', FACES], ['top', 'Top', TOPS], ['bottom', 'Bottom', BOTTOMS]);

const plainAvatar = makeAvatar;
makeAvatar = function (s, withName) {
  const g = plainAvatar(s, withName), u = g.userData, head = u.head;
  const M2 = c => new THREE.MeshPhongMaterial({ color: c, shininess: 20 });
  const flesh = M2(TONES[s.tone % TONES.length]), black = mat(0x0a0808), white = mat(0xffffff, { emissive: 0x555555 }), red = M2(0xe0202c), pink = M2(0xff5fa8), yellow = M2(0xffd42a), blue = M2(0x2a7fe0), green = M2(0x4fae3a);
  const add = (geo, m, x, y, z, parent = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const ball = (r, m, x, y, z, parent) => add(new THREE.SphereGeometry(r, 14, 10), m, x, y, z, parent);
  const tube = (a, b, h, m, x, y, z, parent) => add(new THREE.CylinderGeometry(a, b, h, 16), m, x, y, z, parent);
  const cube = (w, h, d, m, x, y, z, parent) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, parent);
  const ring = (r, t, m, x, y, z, parent, arc) => add(new THREE.TorusGeometry(r, t, 8, 24, arc || Math.PI * 2), m, x, y, z, parent);

  // ----- top -----
  const top = s.top | 0, [torso, shoulders] = g.children, hoodie = torso.material;
  const paint = m => u.arms.forEach(a => a.children.forEach(o => { if (o.material === hoodie) o.material = m; }));
  if (top) { torso.material = shoulders.material = flesh; paint(flesh); }
  if (top && top !== 4) ball(0.018, black, 0, 0.9, 0.29);  // belly button
  if (top === 2) {
    for (const x of [-0.065, 0.065]) for (const y of [0.91, 1.02, 1.13]) ball(0.06, flesh, x, y, 0.235 - (y - 0.91) * 0.12).scale.set(1, 0.75, 0.55);
    for (const x of [-0.1, 0.1]) ball(0.11, flesh, x, 1.29, 0.17).scale.set(1.1, 0.65, 0.6);
    u.arms.forEach(a => ball(0.11, flesh, 0, -0.17, 0, a));
  }
  if (top === 3) { ball(0.34, flesh, 0, 0.99, 0.08).scale.set(1, 0.9, 1); ball(0.025, black, 0, 0.95, 0.42); }
  if (top === 4) { torso.material = white; for (const x of [-0.13, 0.13]) cube(0.07, 0.2, 0.34, white, x, 1.42, 0); }
  if (top === 5) {
    for (const x of [-0.11, 0.11]) ball(0.095, pink, x, 1.22, 0.22).scale.set(1, 0.85, 0.65);
    ring(0.268, 0.018, pink, 0, 1.2, 0).rotation.x = Math.PI / 2;
    for (const x of [-0.14, 0.14]) cube(0.025, 0.2, 0.025, pink, x, 1.37, 0.2).rotation.x = -0.35;
  }
  if (top === 6) {
    for (const x of [-0.13, 0.13]) for (const z of [-1, 1]) cube(0.055, 0.72, 0.022, red, x, 1.09, z * 0.272).rotation.x = -z * 0.09;
    for (const x of [-0.13, 0.13]) ball(0.035, yellow, x, 0.8, 0.31);
  }

  // ----- bottom -----
  const bottom = s.bottom | 0;
  if (bottom) u.legs.forEach(l => l.children.forEach((o, i) => { if (i < 3) o.material = flesh; }));
  const shorts = (m, long) => { tube(0.305, 0.315, 0.18, m, 0, 0.77, 0); u.legs.forEach(l => tube(0.125, 0.12, long, m, 0, -long / 2, 0, l)); };
  if (bottom === 1) { shorts(white, 0.24); ring(0.31, 0.025, blue, 0, 0.86, 0).rotation.x = Math.PI / 2; for (const x of [-0.16, 0, 0.16]) { const y = x ? 0.78 : 0.73, z = x ? 0.28 : 0.32; for (const d of [-0.018, 0.018]) ball(0.024, red, x + d, y, z); cube(0.038, 0.038, 0.02, red, x, y - 0.018, z + 0.008).rotation.z = 0.785; } }
  if (bottom === 2) { tube(0.305, 0.31, 0.15, pink, 0, 0.75, 0); for (let i = 0; i < 12; i++) ball(0.022, yellow, Math.sin(i * 0.52) * 0.31, 0.75 + (i % 2) * 0.04 - 0.02, Math.cos(i * 0.52) * 0.31); }
  if (bottom === 3) { shorts(blue, 0.34); for (let i = 0; i < 10; i++) ball(0.028, yellow, Math.sin(i * 0.63) * 0.305, 0.73 + (i % 3) * 0.04, Math.cos(i * 0.63) * 0.305); }
  if (bottom === 4) { shorts(green, 0.1); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, b = cube(0.045, 0.4, 0.012, i % 2 ? green : yellow, Math.sin(a) * 0.33, 0.62, Math.cos(a) * 0.33); b.rotation.set(-0.22, a, 0, 'YXZ'); } }
  if (bottom === 5) {
    shorts(blue, 0.24);
    ring(0.4, 0.11, yellow, 0, 0.83, 0).rotation.x = Math.PI / 2;
    tube(0.05, 0.06, 0.24, yellow, 0, 0.98, 0.45); ball(0.11, yellow, 0, 1.13, 0.47); cube(0.1, 0.04, 0.12, M2(0xff8a1a), 0, 1.11, 0.59);
    for (const x of [-0.05, 0.05]) ball(0.022, black, x, 1.17, 0.565);
  }

  // ----- face, eyes, mouth and hat extras -----
  const face = s.face | 0;
  if (face === 1) for (const x of [-0.16, 0.16]) ball(0.06, red, x, -0.05, 0.205, head).scale.z = 0.4;
  if (face === 2) { ball(0.072, red, 0, -0.025, 0.3, head); for (const x of [-0.27, 0.27]) ball(0.13, M2(0xff7a1a), x, 0.1, -0.03, head); }
  if (face === 3) { for (const x of [-0.115, 0.115]) ring(0.11, 0.018, black, x, 0.04, 0.33, head); cube(0.05, 0.018, 0.018, black, 0, 0.06, 0.33, head); }
  if (face === 4) for (const x of [-0.11, 0.11]) for (let i = 0; i < 3; i++) ball(0.028 + i * 0.008, blue, x, -0.05 - i * 0.075, 0.26 - i * 0.012, head).scale.y = 1.4;
  if (face === 5) { tube(0.075, 0.075, 0.07, pink, 0, -0.03, 0.285, head).rotation.x = Math.PI / 2; for (const x of [-0.026, 0.026]) ball(0.015, black, x, -0.03, 0.325, head); }
  if (face === 6) cube(0.34, 0.055, 0.05, black, 0, 0.13, 0.27, head);
  if (face === 7) for (let i = 0; i < 22; i++) ball(0.055 + (i % 3) * 0.012, black, Math.sin(i * 1.7) * 0.15, -0.16 - (i % 5) * 0.035, 0.2 - (i % 4) * 0.015, head);

  const eyes = s.eyes | 0;
  for (const x of [-0.095, 0.095]) {
    if (eyes === 7) { for (const d of [-0.028, 0.028]) ball(0.043, red, x + d, 0.06, 0.305, head); cube(0.064, 0.064, 0.03, red, x, 0.028, 0.31, head).rotation.z = 0.785; }
    if (eyes === 8) { ball(0.078, white, x, 0.04, 0.27, head); for (let i = 1; i <= 3; i++) ring(i * 0.022, 0.006, black, x, 0.04, 0.35, head); }
    if (eyes === 9) { tube(0.02, 0.02, 0.22, flesh, x, 0.17, 0.27, head); ball(0.075, white, x, 0.3, 0.27, head); ball(0.033, black, x, 0.3, 0.34, head); }
  }

  const mouth = s.mouth | 0;
  if (mouth === 4) for (const x of [-0.033, 0.033]) cube(0.056, 0.095, 0.02, white, x, -0.19, 0.25, head);
  if (mouth === 5) for (const y of [-0.085, -0.145]) ball(0.1, M2(0xff9a1a), 0, y, 0.3, head).scale.set(1.2, 0.3, 1.1);
  if (mouth === 6) { cube(0.11, 0.3, 0.025, pink, 0, -0.27, 0.27, head); ball(0.056, pink, 0, -0.42, 0.27, head).scale.z = 0.3; }
  if (mouth === 7) { ball(0.11, black, 0, -0.13, 0.19, head).scale.set(0.9, 1.15, 0.9); cube(0.09, 0.028, 0.02, white, 0, -0.045, 0.29, head); }

  const hat = s.hat | 0;
  if (hat === 6) { ball(0.2, blue, 0, 0.18, 0, head).scale.y = 0.55; tube(0.015, 0.015, 0.13, black, 0, 0.34, 0, head); for (const a of [0, 1.57]) cube(0.4, 0.015, 0.07, a ? yellow : red, 0, 0.41, 0, head).rotation.y = a; }
  if (hat === 7) { const m = M2(0x8a9299); tube(0.22, 0.31, 0.3, m, 0, 0.27, 0, head).rotation.z = 0.15; ring(0.31, 0.015, black, 0, 0.14, 0, head).rotation.x = Math.PI / 2; }
  if (hat === 8) { ball(0.17, white, 0, 0.33, 0, head); for (const z of [-0.07, 0, 0.07]) ball(0.05, red, 0, 0.5, z, head); add(new THREE.ConeGeometry(0.05, 0.11, 8), yellow, 0, 0.33, 0.2, head).rotation.x = Math.PI / 2; for (const x of [-0.07, 0.07]) ball(0.022, black, x, 0.39, 0.15, head); }
  if (hat === 9) for (const x of [-0.11, 0.11]) { const ear = ball(0.08, white, x, 0.47, 0, head); ear.scale.set(0.8, 2.8, 0.45); ear.rotation.z = -x * 1.5; ball(0.045, pink, x * 1.05, 0.47, 0.035, head).scale.set(0.8, 3.6, 0.3); }
  if (hat === 10) { const b = ring(0.25, 0.065, yellow, 0, 0.45, 0, head, Math.PI); b.rotation.z = Math.PI + 0.2; ball(0.045, black, -0.245, 0.4, 0, head); }
  if (hat === 11) { ball(0.3, white, 0.03, 0.25, 0, head).scale.set(1.1, 0.16, 1); ball(0.12, yellow, 0, 0.29, 0.03, head).scale.y = 0.65; }
  return g;
};

const skinMenuBase = drawSkinMenu;
drawSkinMenu = function () {
  skinMenuBase();
  $('skinRows').insertAdjacentHTML('afterbegin', '<button id="sillyBtn" style="width:100%;margin-bottom:5px">Random silly!</button>');
  $('sillyBtn').onclick = () => {
    for (const [k, , opts] of SKIN_FIELDS) skin[k] = Math.random() * (Array.isArray(opts) ? opts.length : opts) | 0;
    store('rs_skin2', JSON.stringify(skin)); drawSkinMenu(); refreshPreview();
    if (net) send({ t: 'skin', skin });
    if (net && net.host) { net.players[net.me].skin = { ...skin }; pushLobby(); }
  };
};

// ---------- watching your friends while you are down or dead ----------
let watch = 0;
const out = () => G && (P.down || G.p[net.me].out);
const watchable = () => Object.entries(G.p).filter(([id, p]) => id !== net.me && remotes[id] && !p.dead && !p.down && !p.out);
function nextWatch() {
  if (state !== 'online' || !out()) return;
  // cycle through living friends, then your own body
  const extra = G.p[net.me].out ? 0 : 1;
  watch = (watch + 1) % Math.max(1, watchable().length + extra); tone(600, 0.06, 0.2, 'square');
}
const bodyCamera = onlineCamera;
let watching = null;
onlineCamera = function () {
  watching = null;
  if (!out()) { watch = 0; return bodyCamera(); }
  const list = watchable(), pick = list[watch];
  if (!pick) {
    if (G.p[net.me].out) return;
    camera.position.set(P.x, 0.5, P.z); camera.rotation.set(P.pitch, P.yaw, 0.5); return;
  }
  const [id, p] = pick, r = remotes[id];
  watching = id;
  // behind their shoulder, pulled in when a wall is in the way
  let d = 0;
  while (!p.hidden && d < 2.2 && !wall(toCell(r.x + Math.sin(p.yaw) * (d + 0.45)), toCell(r.z + Math.cos(p.yaw) * (d + 0.45)))) d += 0.15;
  camera.position.set(r.x + Math.sin(p.yaw) * d, p.hidden ? 1.6 : 2.15, r.z + Math.cos(p.yaw) * d);
  camera.rotation.set(p.hidden ? 0 : -0.22, p.yaw, 0);
  torch.intensity = 0.7 * cfg.bright;
};
const watchHud = drawOnlineHud;
drawOnlineHud = function (dt, near, dist) {
  watchHud(dt, near, dist);
  const me = G.p[net.me], dead = out();
  $('oWatch').style.display = dead && isTouch ? 'flex' : 'none';
  if (!dead) return;
  const who = watching ? `Watching ${nameOf(watching)}` : me.out ? 'Watching your friends...' : me.dead ? 'You are dead. A friend can wake you.' : `Down! ${Math.ceil(me.down)}s`;
  $('prompt').textContent = who + (isTouch ? '' : ' [Q]');
};
tap('oWatch', nextWatch);
addEventListener('keydown', e => { if (e.code === 'KeyQ' && !e.repeat) nextWatch(); });
renderer.domElement.addEventListener('mousedown', () => { if (!isTouch && document.pointerLockElement) nextWatch(); });

// ---------- new things appear on the floor when the old ones run out ----------
const RESTOCK = 6;
function freeSpot(people) {
  for (let i = 0; i < 40; i++) {
    const [x, z] = floorCells[Math.random() * floorCells.length | 0];
    if (people.every(p => Math.hypot(center(x) - p.x, center(z) - p.z) > 10)) return [center(x), center(z)];
  }
  const [x, z] = floorCells[floorCells.length - 1]; return [center(x), center(z)];
}
const groups = () => ({ battery: batteries, ammo: pickups.filter(o => o.userData.kind === 'ammo'), med: pickups.filter(o => o.userData.kind === 'med') });
let stockT = {};
const stockTick = hostTick;
hostTick = function (dt) {
  stockTick(dt);
  if (!G || G.over) return;
  for (const [name, list] of Object.entries(groups())) {
    if (!list.length || list.some(o => o.visible)) { stockT[name] = RESTOCK; continue; }
    if ((stockT[name] -= dt) > 0) continue;
    stockT[name] = RESTOCK;
    const all = name === 'battery' ? batteries : pickups;
    fx({ k: 'restock', kind: name === 'battery' ? 'battery' : 'pickup', items: list.map(o => [all.indexOf(o), ...freeSpot(Object.values(G.p))]) });
  }
};
const stockEffect = effect;
effect = function (m) {
  if (m.k !== 'restock') return stockEffect(m);
  if (!G) return;
  const list = m.kind === 'battery' ? batteries : pickups;
  for (const [i, x, z] of m.items) if (list[i]) { list[i].position.x = x; list[i].position.z = z; list[i].visible = true; }
  play('paper', 0.6); say('New supplies dropped on the floor.');
};
let soloStock = RESTOCK;
const stockWorld = updateWorld;
updateWorld = function (dt) {
  stockWorld(dt);
  if (tut || !batteries.length || batteries.some(o => o.visible)) { soloStock = RESTOCK; return; }
  if ((soloStock -= dt) > 0) return;
  batteries.forEach(o => { const [x, z] = freeSpot([P]); o.position.x = x; o.position.z = z; o.visible = true; });
  say('New supplies dropped on the floor.');
};

// ---------- many more jump scares ----------
document.body.insertAdjacentHTML('beforeend', '<canvas id="boo" width="640" height="360" style="position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:4;display:none"></canvas>');
function boo(draw) { const c = $('boo').getContext('2d'); c.clearRect(0, 0, 640, 360); draw(c); $('boo').style.display = 'block'; }
const oval = (c, color, x, y, rx, ry) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
const buzz = () => { if (cfg.vib && navigator.vibrate) navigator.vibrate(160); };
function monsterAt(x, y, z, yaw) {
  const obj = scareFace(); obj.rotation.set(0, yaw, 0); obj.position.set(x, y, z);
  obj.userData.head.rotation.set(0, 0, 0); obj.userData.jaw.scale.set(1.5, 1.4, 1); obj.userData.body.rotation.x = 0; level.add(obj); return obj;
}
const clearAhead = max => { let d = 0; while (d < max) { const [x, z] = ahead(d + 0.4); if (wall(toCell(x), toCell(z))) break; d += 0.4; } return d; };
Object.assign(SCARES, {
  eyes() {
    boo(c => { c.fillStyle = '#000'; c.fillRect(0, 0, 640, 360); for (const x of [220, 420]) { oval(c, '#fff', x, 170, 70, 42); oval(c, '#d00', x, 170, 24, 30); oval(c, '#000', x, 170, 8, 22); } });
    play('shriek', 0.9); buzz(); return { t: 0.5, step() {} };
  },
  grin() {
    boo(c => {
      oval(c, '#cfc7bd', 320, 180, 190, 230);
      for (const x of [245, 395]) { oval(c, '#000', x, 110, 45, 62); oval(c, '#fff', x, 116, 6, 6); }
      oval(c, '#100', 320, 255, 120, 75); c.fillStyle = '#e8dcb0';
      for (let i = 0; i < 11; i++) for (const [y, d] of [[195, 34], [316, -34]]) { const x = 220 + i * 20; c.beginPath(); c.moveTo(x - 9, y); c.lineTo(x + 9, y); c.lineTo(x, y + d); c.fill(); }
    });
    play('sting', 1); buzz(); return { t: 0.55, step(dt, k) { $('boo').style.transform = `scale(${1 + k * 0.5}) translate(${rnd(10) - 5}px,${rnd(10) - 5}px)`; } };
  },
  ceiling() {  // he drops down upside down in front of your nose
    if (clearAhead(2) < 1.2) return null;
    const [x, z] = ahead(1.3), obj = monsterAt(x, H + 2.6, z, P.yaw);
    obj.rotation.z = Math.PI; play('shriek', 0.9); buzz();
    return { obj, t: 0.9, step(dt, k) { obj.position.y = camera.position.y + 2.57 + Math.max(0, 1 - k * 5) * 2; obj.userData.head.rotation.z = Math.sin(k * 60) * 0.5; } };
  },
  rush() {  // he sprints at you from the end of the corridor
    const d = clearAhead(16); if (d < 6) return null;
    const obj = monsterAt(0, 0, 0, P.yaw); play('scream', 0.9);
    return { obj, t: 0.9, step(dt, k) { const [x, z] = ahead(d - (d - 0.6) * k); obj.position.set(x, 0, z); obj.userData.legs.forEach((l, i) => l.rotation.x = Math.sin(k * 40 + i * 3.14)); obj.userData.arms.forEach(a => a.rotation.x = -1.5); } };
  },
  crawl() {  // something on all fours crosses right in front of you
    if (clearAhead(3) < 2.4) return null;
    const [x, z] = ahead(2.2), sx = Math.cos(P.yaw), sz = -Math.sin(P.yaw);
    const obj = monsterAt(x, 0, z, P.yaw + Math.PI / 2); obj.userData.body.rotation.x = 1.3; play('growl', 0.9); play('whisper', 0.8);
    return { obj, t: 1, step(dt, k) { const o = (k - 0.5) * 6; obj.position.set(x + sx * o, -0.2, z + sz * o); obj.userData.legs.forEach((l, i) => l.rotation.x = Math.sin(k * 45 + i * 3.14) * 0.9); } };
  },
  rookfall() {  // a giant rook crashes down
    const d = clearAhead(5); if (d < 3) return null;
    const [x, z] = ahead(d - 0.8), obj = makeRook(0x8a0a10, 0x300000); obj.scale.setScalar(3); obj.position.set(x, H, z); level.add(obj);
    let hit = false;
    return { obj, t: 1.6, step(dt, k) { obj.position.y = Math.max(0, H * (1 - k * 5)); if (!hit && k > 0.2) { hit = true; play('bang', 1); buzz(); } } };
  }
});
const booEnd = endEvent;
endEvent = function () { booEnd(); const b = $('boo'); if (b) { b.style.display = 'none'; b.style.transform = ''; } };
const SCARE_GAP = [null, [20, 20], [9, 12], [4, 6]];
updateScares = function (dt) {
  if (event) { event.t -= dt; event.step(dt, 1 - event.t / event.len); if (event && event.t <= 0) endEvent(); return; }
  if (!cfg.scares || tut || P.hidden || P.down || M.mode === 'chase') return;
  if ((scareIn -= dt) > 0) return;
  const names = Object.keys(SCARES).filter(n => n !== lastScare);
  const gap = SCARE_GAP[cfg.scares] || SCARE_GAP[2];
  scareIn = startScare(names[Math.random() * names.length | 0]) ? gap[0] + rnd(gap[1]) : 1.5;
};
// switch existing players to "A lot" once; they can still turn it down in Settings
if (!readJSON('rs_party', 0)) { cfg.scares = 2; $('scares').value = 2; store('rs_cfg2', JSON.stringify(cfg)); store('rs_party', 1); }
scareIn = 10;

Object.assign(AR, {
  "Map": "المابة", "Classic Studio": "الاستوديو القديم", "Big Palace": "القصر الكبير", "Old Hospital": "المستشفى القديم", "Night Garden": "جنينة بالليل", "Deep Cave": "الكهف", "Warehouse": "المخزن", "Silly House": "بيت العبط", "Giant Labyrinth": "المتاهة العملاقة",
  "Face": "الوش", "Top": "من فوق", "Bottom": "من تحت", "Random silly!": "اعبطني!", "Insane": "مجنون",
  "Red cheeks": "خدود حمرا", "Clown nose": "مهرج", "Giant glasses": "نضارة ضخمة", "Crying": "بيعيط", "Pig nose": "مناخير خنزير", "Monobrow": "حاجب واحد", "Big beard": "دقن كبيرة",
  "No shirt": "من غير تيشيرت", "Six pack": "سكس باكس", "Big belly": "كرش", "Tank top": "فانلة حمالات", "Bikini top": "حمالة بكيني", "Suspenders": "حمالات بنطلون",
  "Jeans": "جينز", "Heart boxers": "بوكسر قلوب", "Bikini": "بكيني", "Swim shorts": "شورت بحر", "Grass skirt": "جيبة قش", "Duck float": "عوامة بطة",
  "Heart eyes": "عين قلوب", "Dizzy": "دايخ", "Stalk eyes": "عين طالعة", "Propeller": "مروحة", "Bucket": "جردل", "Chicken": "فرخة", "Bunny ears": "ودان أرنب", "Banana": "موزة", "Fried egg": "بيضة مقلية",
  "Buck teeth": "سنان أرنب", "Duck beak": "منقار بطة", "Giant tongue": "لسان طويل", "Screaming": "بيصوّت",
  "watch": "فرجة", "You are dead. A friend can wake you.": "إنت ميت. صاحبك يقدر يصحيك.", "New supplies dropped on the floor.": "نزلت حاجات جديدة على الأرض."
});
AR_RULES.push(
  [/^Watching (.*?)( \[Q\])?$/, m => `بتتفرج على ${m[1]}${m[2] || ''}`],
  [/^(You are dead\. A friend can wake you\.|Watching your friends\.\.\.|Down! \d+s) \[Q\]$/, m => `${tr(m[1])} [Q]`],
  [/^Hold to wake (.*)$/, m => `دوس مطول تصحّي ${m[1]}`]);
translateNode(document.body);
