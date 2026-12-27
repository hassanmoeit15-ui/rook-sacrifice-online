'use strict';
const $ = id => document.getElementById(id);
const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
const CELL = 4, H = 3.4;
let N = 15;

// ---------- settings ----------
const cfg = { diff: 1, vol: 0.7, sens: 1, bright: 1.4, quality: 1, fx: 0, bsize: 64, bop: 0.85, hand: 0, invert: 0, vib: 1, fps: 0, music: 0.5, lang: /^ar/i.test(navigator.language || '') ? 1 : 0 };
let best = 0;
try { Object.assign(cfg, JSON.parse(localStorage.getItem('rs_cfg2') || '{}')); best = +localStorage.getItem('rs_best') || 0; } catch (e) {}
const DIFF = [
  { patrol: 2.0, chase: 4.1, sight: 13, rooks: 3 },
  { patrol: 2.5, chase: 4.7, sight: 17, rooks: 2 },
  { patrol: 3.0, chase: 5.1, sight: 21, rooks: 1 }
];

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: !isTouch });
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020103);
scene.fog = new THREE.Fog(0x020103, 5, 27);
const camera = new THREE.PerspectiveCamera(72, 1, 0.1, 60);
camera.rotation.order = 'YXZ';
scene.add(camera);
const ambient = new THREE.AmbientLight(0x554466, 0.35);
scene.add(ambient);
const torch = new THREE.SpotLight(0xfff0d0, 1.6, 22, 0.55, 0.6, 1);
torch.position.set(0.2, -0.2, 0);
torch.target.position.set(0, 0, -5);
camera.add(torch, torch.target);

function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * Math.min(cfg.quality, 1) * (cfg.quality > 1 ? 1 : 0.75));
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

function tex(draw, w = 128, h = 128) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  return t;
}
const rnd = n => Math.random() * n;
function grime(g, w, h, n, alpha, size) { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd(25)},${rnd(15)},${rnd(10)},${rnd(alpha)})`; g.fillRect(rnd(w), rnd(h), 1 + rnd(size), 1 + rnd(size)); } }
function smooth(t) { t.magFilter = THREE.LinearFilter; t.anisotropy = 4; return t; }
const wallTex = smooth(tex((g, w, h) => {
  g.fillStyle = '#675a50'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 64) { g.fillStyle = '#57483f'; g.fillRect(x, 0, 26, h); g.fillStyle = '#7a6a58'; g.fillRect(x + 30, 0, 2, h); }
  for (let i = 0; i < 14; i++) { const x = rnd(w), len = 60 + rnd(300), gr = g.createLinearGradient(0, 0, 0, len); gr.addColorStop(0, 'rgba(20,12,5,.6)'); gr.addColorStop(1, 'rgba(20,12,5,0)'); g.fillStyle = gr; g.fillRect(x, 0, 2 + rnd(14), len); }
  g.fillStyle = '#2b1a12'; g.fillRect(0, h * 0.68, w, h * 0.32);
  g.fillStyle = '#50321f'; g.fillRect(0, h * 0.68, w, 9);
  for (let x = 0; x < w; x += 85) { g.fillStyle = '#1b0f0a'; g.fillRect(x, h * 0.71, 4, h * 0.29); }
  g.strokeStyle = '#1a100c'; g.lineWidth = 2;
  for (let i = 0; i < 5; i++) { let x = rnd(w), y = rnd(h * 0.5); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += rnd(30) - 15; y += rnd(30); g.lineTo(x, y); } g.stroke(); }
  grime(g, w, h, 6000, 0.45, 4);
}, 512, 512));
const floorTex = smooth(tex((g, w, h) => {
  for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#211b18' : '#7d7364'; g.fillRect(x * 128, y * 128, 128, 128); g.strokeStyle = '#0b0807'; g.lineWidth = 3; g.strokeRect(x * 128, y * 128, 128, 128); }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(30,18,8,${rnd(0.35)})`; g.beginPath(); g.arc(rnd(w), rnd(h), 8 + rnd(45), 0, 7); g.fill(); }
  grime(g, w, h, 5000, 0.5, 4);
}, 512, 512));
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
floorTex.repeat.set(N, N);
const ceilTex = smooth(tex((g, w, h) => { g.fillStyle = '#39332f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#141110'; g.lineWidth = 6; for (let x = 0; x <= w; x += 128) for (let y = 0; y <= h; y += 128) g.strokeRect(x, y, 128, 128); grime(g, w, h, 1500, 0.6, 5); }, 256, 256));
ceilTex.wrapS = ceilTex.wrapT = THREE.RepeatWrapping;
ceilTex.repeat.set(N * 2, N * 2);

const mat = (color, extra) => new THREE.MeshLambertMaterial(Object.assign({ color }, extra));
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };

// ---------- the rook ----------
function makeRook(color, glow) {
  const g = new THREE.Group(), m = mat(color, { emissive: glow });
  const cyl = (a, b, h, y) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, 14), m); o.position.y = y; g.add(o); };
  cyl(0.2, 0.24, 0.1, 0.05); cyl(0.12, 0.17, 0.34, 0.27); cyl(0.19, 0.19, 0.1, 0.49);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.8; g.add(box(0.09, 0.1, 0.09, m, Math.cos(a) * 0.13, 0.59, Math.sin(a) * 0.13)); }
  return g;
}

// ---------- audio (all synthesized) ----------
let ac, master, drone;
function audioInit() {
  if (ac) { if (state !== 'pause') ac.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  ac = new C(); master = ac.createGain(); master.gain.value = muted ? 0 : cfg.vol; master.connect(ac.destination);
  drone = ac.createGain(); drone.gain.value = 0.05; drone.connect(master);
  loadAudio();
}
function tone(f, dur, vol, type = 'sine', end = f) {
  if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(end, 20), t + dur);
  g.gain.setValueAtTime(Math.max(vol, 0.001), t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur);
}

let noiseBuf;
function hiss(freq, dur, vol, type = 'bandpass', attack = 0.02) {
  if (!ac || vol <= 0.002) return;
  if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime;
  src.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = 3;
  g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f); f.connect(g); g.connect(master); src.start(t, Math.random()); src.stop(t + dur);
}
const growl = v => play('growl', v, 0.9 + Math.random() * 0.2);
const scream = v => play('scream', v);
const laugh = v => setTimeout(() => play('laugh', Math.min(1, v * 2)), 600);
// ambience, breathing and his footsteps (louder the closer he is)
let creak = 5, breath = 0, growlT = 3, footT = 0;
function updateSounds(dt, dist) {
  const near = Math.max(0, 1 - dist / 22);
  if ((creak -= dt) <= 0) {
    creak = 5 + Math.random() * 9;
    const k = Math.random() * 3 | 0;
    if (k === 0) tone(180 + Math.random() * 80, 0.9, 0.12, 'sawtooth', 90);
    else if (k === 1) for (let i = 0; i < 4; i++) setTimeout(() => hiss(3200, 0.28, 0.1), i * 210);
    else hiss(140, 0.7, 0.5, 'lowpass');
  }
  if ((footT -= dt) <= 0) { footT = M.mode === 'patrol' ? 0.62 : 0.3; if (near > 0) play('step', near * near, 0.9 + Math.random() * 0.2); }
  if ((growlT -= dt) <= 0) { growlT = 2.5 + Math.random() * 4; if (near > 0.15) growl(near * 0.7); }
  if ((breath -= dt) <= 0 && !P.holding) { const panic = P.sta < 0.5 || P.hidden || near > 0.6; breath = panic ? 0.85 : 3; if (panic) { hiss(900, 0.38, P.hidden && dist < 5 ? 0.05 : 0.18, 'bandpass', 0.15); setTimeout(() => hiss(600, 0.4, 0.13, 'bandpass', 0.1), 400); } }
}

// ---------- maze ----------
let map, level, floorCells;
const toCell = v => Math.floor(v / CELL);
const center = c => c * CELL + CELL / 2;
const wall = (x, z) => x < 0 || z < 0 || x >= N || z >= N || map[z][x] === 1;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
let R = Math.random;
function seeded(n) { return () => { n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

function makeMap() {
  map = Array.from({ length: N }, () => Array(N).fill(1));
  const stack = [[1, 1]]; map[1][1] = 0;
  while (stack.length) {
    const [x, z] = stack[stack.length - 1];
    const next = shuffle(DIRS.slice()).find(([dx, dz]) => { const nx = x + dx * 2, nz = z + dz * 2; return nx > 0 && nz > 0 && nx < N - 1 && nz < N - 1 && map[nz][nx]; });
    if (!next) { stack.pop(); continue; }
    map[z + next[1]][x + next[0]] = 0; map[z + next[1] * 2][x + next[0] * 2] = 0;
    stack.push([x + next[0] * 2, z + next[1] * 2]);
  }
  // extra openings so there are loops to escape through
  for (let i = 0; i < 26; i++) {
    const x = 1 + (R() * (N - 2) | 0), z = 1 + (R() * (N - 2) | 0);
    if ((x + z) % 2) map[z][x] = 0;
  }
  floorCells = [];
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (!map[z][x]) floorCells.push([x, z]);
}

// breadth-first path between cells
function path(from, to) {
  const key = (x, z) => z * N + x, prev = new Map([[key(...from), null]]), q = [from];
  for (let i = 0; i < q.length; i++) {
    const [x, z] = q[i];
    if (x === to[0] && z === to[1]) break;
    for (const [dx, dz] of DIRS) if (!wall(x + dx, z + dz) && !prev.has(key(x + dx, z + dz))) { prev.set(key(x + dx, z + dz), [x, z]); q.push([x + dx, z + dz]); }
  }
  const out = []; let c = to;
  if (!prev.has(key(...to))) return out;
  while (prev.get(key(...c))) { out.unshift(c); c = prev.get(key(...c)); }
  return out;
}
function canSee(ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.4);
  for (let i = 1; i < n; i++) if (wall(toCell(ax + (bx - ax) * i / n), toCell(az + (bz - az) * i / n))) return false;
  return true;
}

function unlockDoor() {
  const u = door.userData; u.bar.visible = u.lock.visible = false;
  u.sign.material.color.set(0x22ff66); play('creak', 0.9, 0.7);
}

// ---------- props, batteries, lamps ----------
let batteries, lamps, screens, whisperT = 20;
const lampLights = [0, 1].map(() => { const l = new THREE.PointLight(0xffb070, 0, 9); scene.add(l); return l; });
const TAPES = [
  ['TAPE 1: "Last game of the night"', 'Chat, some guest just challenged me. No name, no rating, no country. His clock already says zero. Whatever. One more game, then bed.'],
  ['TAPE 2: "The sacrifice"', 'I gave him my rook. I thought it was brilliant. He did not take it. He just typed: NOW IT IS MY TURN TO LOOK. My camera light turned red and it will not turn off.'],
  ['TAPE 3: "Do not resign"', 'I found out who he is. Every player who ever rage-quit left something behind, and it all moved into one opponent. If you hear this, do not resign. Finish the game. I did not.']
];
let fakes, tape;
function decorate(free) {
  solids = [];
  // cursed copies: same paper, but stamped with a red ??
  const fakeTex = tex((g, w, h) => { g.fillStyle = '#e8dcb8'; g.fillRect(0, 0, w, h); g.fillStyle = '#511'; g.font = 'bold 14px monospace'; ['1. e4 e5', '2. Ke2 ??', '3. RUN', '4. ...', '5. #'].forEach((t, i) => g.fillText(t, 10, 24 + i * 22)); g.fillStyle = '#c00'; g.font = 'bold 46px serif'; g.fillText('??', 44, 92); }, 100, 128);
  fakes = free.splice(0, floor + 1).map(([x, z]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.66), mat(0xffffff, { map: fakeTex, emissive: 0x2a2418 }));
    m.rotation.set(-Math.PI / 2, 0, Math.random() * 6.3); m.position.set(center(x), 0.03, center(z)); level.add(m); return m;
  });
  const [tx, tz] = free.shift();
  tape = new THREE.Group();
  tape.add(box(0.46, 0.09, 0.3, mat(0x222228, { emissive: 0x111118 })), box(0.34, 0.02, 0.13, mat(0xddddcc, { emissive: 0x444433 }), 0, 0.055, 0));
  for (const a of [-0.08, 0.08]) tape.add(box(0.05, 0.01, 0.05, mat(0x110000), a, 0.07, 0));
  tape.position.set(center(tx), 0.06, center(tz)); level.add(tape);
  batteries = free.splice(0, Math.round([6, 4, 3][diffNow()] * Math.max(1, floorCells.length / 250))).map(([x, z]) => {
    const g = new THREE.Group();
    g.add(box(0.12, 0.3, 0.12, mat(0x22aa55, { emissive: 0x0c4420 })), box(0.06, 0.05, 0.06, mat(0xcccccc), 0, 0.17, 0));
    g.rotation.z = Math.PI / 2; g.position.set(center(x) + 0.6, 0.07, center(z) - 0.5); level.add(g); return g;
  });
  const stain = new THREE.MeshBasicMaterial({ color: 0x220000, transparent: true, opacity: 0.75 });
  const piece = mat(0x6d665c), wood = mat(0x2a1a12);
  floorCells.forEach(([x, z]) => {
    const r = Math.random() / Math.min(1, 220 / floorCells.length), px = center(x) + Math.random() * 2 - 1, pz = center(z) + Math.random() * 2 - 1;
    if (r < 0.14) { const b = new THREE.Mesh(new THREE.CircleGeometry(0.2 + Math.random() * 0.6, 9), stain); b.rotation.x = -Math.PI / 2; b.position.set(px, 0.01 + Math.random() * 0.005, pz); level.add(b); }
    else if (r < 0.24) { const pawn = new THREE.Group(); const c = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 8), piece), k = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), piece); k.position.y = 0.19; pawn.add(c, k); pawn.rotation.set(0, Math.random() * 6, Math.PI / 2); pawn.position.set(px, 0.1, pz); level.add(pawn); }
    else if (r < 0.29) { const chair = new THREE.Group(); chair.add(box(0.55, 0.07, 0.55, wood, 0, 0.45, 0), box(0.55, 0.6, 0.06, wood, 0, 0.75, -0.25)); for (const a of [-0.23, 0.23]) for (const b of [-0.23, 0.23]) chair.add(box(0.06, 0.45, 0.06, wood, a, 0.22, b)); chair.position.set(px, 0.3, pz); chair.rotation.set(0, Math.random() * 6, 1.57); level.add(chair);
      if (x + z > 3) { chair.userData.r = 0.38; solids.push(chair); } }
    if (Math.random() < 0.05) level.add(box(0.02, 1 + Math.random(), 0.02, piece, px, H - 0.6, pz));
  });
  const card = (w, h, draw, px, py) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat(0xffffff, { map: smooth(tex(draw, px, py)), transparent: true }));
  const words = ['CHECK', 'HE SEES YOU', 'DO NOT RUN', 'ONE MORE GAME', 'RESIGN', '??'];
  const art = [
    () => card(1.1, 1.1, (c, w) => { c.fillStyle = '#2a170d'; c.fillRect(0, 0, w, w); for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) { c.fillStyle = (x + y) % 2 ? '#6b4a30' : '#c9b48c'; c.fillRect(8 + x * 30, 8 + y * 30, 30, 30); } c.font = '26px serif'; c.fillStyle = '#100'; for (let i = 0; i < 14; i++) c.fillText('♜♞♝♛♚♟'[i % 6], 10 + (rnd(8) | 0) * 30, 33 + (rnd(8) | 0) * 30); grime(c, w, w, 500, 0.7, 5); }, 256, 256),
    () => card(2.4, 0.8, (c, w, h) => { c.fillStyle = '#8a0505'; c.font = 'bold 54px Impact, sans-serif'; c.textAlign = 'center'; c.fillText(tr(words[rnd(words.length) | 0]), w / 2, 80); for (let i = 0; i < 14; i++) c.fillRect(60 + rnd(390), 75, 3, 10 + rnd(70)); }, 512, 170),
    () => card(1.4, 1.4, (c, w) => { c.strokeStyle = 'rgba(220,220,220,.45)'; for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(w * Math.cos(i * 0.22), w * Math.sin(i * 0.22)); c.stroke(); } for (let r = 30; r < w; r += 28) { c.beginPath(); c.arc(0, 0, r, 0, 1.57); c.stroke(); } }, 256, 256)
  ];
  floorCells.forEach(([x, z]) => {
    const side = DIRS.find(([dx, dz]) => wall(x + dx, z + dz));
    if (!side || Math.random() > 0.28 * Math.min(1, 220 / floorCells.length)) return;
    const k = rnd(art.length) | 0, m = art[k]();
    m.position.set(center(x) + side[0] * 1.97, k === 2 ? 2.7 : 1.8, center(z) + side[1] * 1.97);
    m.rotation.y = Math.atan2(-side[0], -side[1]); level.add(m);
  });
  screens = [];
  free.splice(0, 5).forEach(([x, z]) => {
    const desk = new THREE.Group(), dark = mat(0x151214);
    desk.add(box(1.2, 0.07, 0.6, mat(0x3a2418), 0, 0.75, 0), box(0.07, 0.75, 0.55, dark, -0.55, 0.37, 0), box(0.07, 0.75, 0.55, dark, 0.55, 0.37, 0), box(0.7, 0.45, 0.05, dark, 0, 1.08, -0.1));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.37), new THREE.MeshBasicMaterial({ color: 0x334455 })); scr.position.set(0, 1.08, -0.07); desk.add(scr); screens.push(scr);
    desk.position.set(center(x) + 1, 0, center(z) + 1); desk.rotation.y = -2.36; level.add(desk);
    desk.userData.r = 0.6; solids.push(desk);
  });
  lamps = shuffle(floorCells.slice()).slice(0, Math.max(14, floorCells.length / 16 | 0)).map(([x, z]) => {
    const m = box(0.7, 0.08, 0.25, new THREE.MeshBasicMaterial({ color: 0x664422 }), center(x), H - 0.06, center(z)); level.add(m); return m;
  });
}
let blackout = 0, nextBlackout = 35;
function updateWorld(dt) {
  if ((nextBlackout -= dt) <= 0) { nextBlackout = 30 + Math.random() * 30; blackout = 4; say('The lights...'); hiss(200, 0.8, 0.8, 'lowpass'); }
  blackout -= dt;
  lockers.forEach(l => { const u = l.userData; u.swing = Math.max(0, u.swing - dt * 1.5); u.door.rotation.y = -Math.sin(u.swing * Math.PI) * 1.4; });
  screens.forEach(m => m.material.color.setScalar(0.08 + Math.random() * 0.22));
  if ((whisperT -= dt) <= 0) { whisperT = 14 + Math.random() * 20; for (let i = 0; i < 6; i++) setTimeout(() => hiss(1500 + Math.random() * 2000, 0.2, 0.22), i * 140); if (Math.random() < 0.5) say(['...your move...', '...I can hear you...', '...behind you...'][Math.random() * 3 | 0], 2); }
  const d = m => Math.hypot(m.position.x - P.x, m.position.z - P.z);
  lamps.slice().sort((a, b) => d(a) - d(b)).slice(0, 2).forEach((m, i) => {
    const on = blackout <= 0 && !(cfg.fx && Math.sin(P.time * 17 + i * 3) > 0.96);
    lampLights[i].position.set(m.position.x, H - 0.4, m.position.z);
    lampLights[i].intensity = on && floor < 2 ? 0.7 * cfg.bright : 0;
  });
  door.userData.hinges.forEach((h, i) => { if (door.userData.open) h.rotation.y += ((i ? 1.5 : -1.5) - h.rotation.y) * Math.min(1, dt * 1.2); });
}

// ---------- level ----------
const FLOORS = [
  { name: 'Floor 1: The Studio', sheets: 4, tint: 0xffffff, rule: 'Learn his habits before he learns yours.' },
  { name: 'Floor 2: Tournament Hall', sheets: 5, tint: 0x8fa0c4, rule: 'Silence rule: he hears you run from ANYWHERE.' },
  { name: 'Floor 3: The Basement Board', sheets: 6, tint: 0x86a878, rule: 'No lamps. Only your flashlight.' }
];
let floor = 0, daily = false, runSeed = 1, wave = 0;
const diffNow = () => daily ? 1 : cfg.diff;
const today = () => new Date().toISOString().slice(0, 10);
let sheets, lockers, door, caster, lure, P, M, state = 'menu', clock = 0;

function buildLevel() {
  if (level) {
    scene.remove(level);
    level.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  }
  level = new THREE.Group(); scene.add(level);
  R = daily ? seeded(+today().replace(/-/g, '') * 10 + floor) : seeded(runSeed + floor * 7919);
  makeMap();
  const walls = [];
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (map[z][x]) walls.push([x, z]);
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(CELL, H, CELL), new THREE.MeshPhongMaterial({ map: wallTex, bumpMap: wallTex, bumpScale: 0.04, shininess: 6, color: FLOORS[floor].tint }), walls.length);
  const o = new THREE.Object3D();
  walls.forEach(([x, z], i) => { o.position.set(center(x), H / 2, center(z)); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); });
  level.add(inst);
  const plane = (m, y, rx) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(N * CELL, N * CELL), m); p.rotation.x = rx; p.position.set(N * CELL / 2, y, N * CELL / 2); level.add(p); };
  plane(new THREE.MeshPhongMaterial({ map: floorTex, bumpMap: floorTex, bumpScale: 0.015, shininess: 30, specular: 0x222222 }), 0, -Math.PI / 2);
  plane(mat(0x777777, { map: ceilTex }), H, Math.PI / 2);

  const far = ([x, z]) => Math.abs(x - 1) + Math.abs(z - 1);
  const free = shuffle(floorCells.filter(c => far(c) > 3));
  const exit = free.reduce((a, b) => far(b) > far(a) ? b : a);
  free.splice(free.indexOf(exit), 1);

  const sheetTex = tex((g, w, h) => { g.fillStyle = '#e8dcb8'; g.fillRect(0, 0, w, h); g.fillStyle = '#511'; g.font = 'bold 14px monospace'; ['1. e4 e5', '2. Ke2 ??', '3. RUN', '4. ...', '5. #'].forEach((s, i) => g.fillText(s, 10, 24 + i * 22)); }, 100, 128);
  sheets = free.splice(0, FLOORS[floor].sheets).map(([x, z]) => {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.66), mat(0xffffff, { map: sheetTex, emissive: 0x2a2418 }));
    s.rotation.set(-Math.PI / 2, 0, Math.random() * 6.3); s.position.set(center(x), 0.03, center(z)); level.add(s); return s;
  });

  decorate(free);

  lockers = [];
  for (const [x, z] of free) {
    if (lockers.length >= Math.max(10, floorCells.length / 30)) break;
    const side = DIRS.find(([dx, dz]) => wall(x + dx, z + dz));
    if (!side) continue;
    const g = makeLocker();
    g.position.set(center(x) + side[0] * 1.65, 0, center(z) + side[1] * 1.65);
    g.rotation.y = Math.atan2(-side[0], -side[1]);
    level.add(g); lockers.push(g);
  }

  door = makeDoor(exit);
  level.add(door);

  caster = makeCaster();
  caster.position.set(center(exit[0]), 0, center(exit[1]));
  level.add(caster);
  lure = null;
}

// ---------- game flow ----------
function show(id) { document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id)); }
function hudVisible(v) { $('hud').style.display = v ? 'block' : 'none'; $('touch').style.display = v && isTouch ? 'block' : 'none'; }
let msgTime = 0;
function say(t, s = 3) { $('msg').textContent = t; msgTime = s; }

// ---------- tutorial: he is not here yet ----------
let tut = null;
const TUT = [
  [() => isTouch ? 'Move with the left stick. Drag the right side to look.' : 'Move with WASD. Look with the mouse.', () => tut.walked > 2.5],
  [() => `Look DOWN. Take the clean score sheet (${isTouch ? 'USE' : 'E'}). A red ?? means FAKE.`, () => P.got >= 1],
  [() => `Turn your light off, then on again (${isTouch ? 'LIGHT' : 'F'}). Batteries die, so save them.`, () => { if (!P.light) tut.off = true; return tut.off && P.light; }],
  [() => `Throw your ${PIECES[P.sel][0]} (${isTouch ? 'the piece button' : 'R or click'}). ${isTouch ? 'SWAP' : 'Q'} changes piece.`, () => P.used >= 1],
  [() => `Find the blue locker and get in (${isTouch ? 'USE' : 'E'}).`, () => !!P.hidden],
  [() => `Hold your breath (hold ${isTouch ? 'BREATH' : 'SPACE'}) until this goes away.`, () => tut.held > 1.5]
];
function startTutorial() {
  daily = false; tut = { step: 0, walked: 0, held: 0, off: false };
  loadFloor(0, { time: 0, used: 0, hides: 0 });
  caster.visible = false; nextBlackout = 1e9;
  // lay out the practice items just ahead of the start
  const way = path([1, 1], [toCell(door.position.x), toCell(door.position.z)]);
  const at = (o, i) => { const [x, z] = way[Math.min(i, way.length - 1)]; o.position.x = center(x); o.position.z = center(z); };
  at(sheets[0], 0); at(fakes[0], 1);
  sheets.slice(1).forEach(o => o.visible = false); tape.visible = false;
  for (const [x, z] of [[1, 1], ...way]) {
    const side = DIRS.find(([dx, dz]) => wall(x + dx, z + dz));
    if (!side || (x === 1 && z === 1)) continue;
    lockers[0].position.set(center(x) + side[0] * 1.65, 0, center(z) + side[1] * 1.65);
    lockers[0].rotation.y = Math.atan2(-side[0], -side[1]);
    break;
  }
  if (way.length) P.yaw = Math.atan2(P.x - center(way[0][0]), P.z - center(way[0][1]));
}
function endTutorial() {
  tut = null;
  try { localStorage.setItem('rs_tut', '1'); } catch (e) {}
  startRun(false);
}
function updateTutorial(dt) {
  tut.walked += Math.hypot(P.vx, P.vz) * dt;
  tut.held = P.holding ? tut.held + dt : 0;
  P.sta = Math.max(P.sta, 0.3);
  if (TUT[tut.step][1]() && ++tut.step >= TUT.length) return endTutorial();
}

const PIECES = [['rook', '♜'], ['knight', '♞'], ['bishop', '♝'], ['queen', '♛']];
function loadFloor(f, carry) {
  floor = f; audioInit(); buildLevel(); closePuzzle();
  const d = DIFF[diffNow()];
  P = { x: center(1), z: center(1), yaw: wall(2, 1) ? Math.PI : -Math.PI / 2, pitch: 0, sta: 1, bat: 1, light: true, got: 0, inv: [d.rooks, 2, 2, 1], sel: 0, hidden: null, time: carry.time, used: carry.used, hides: carry.hides, lures: 0, bob: 0, tired: false, vx: 0, vz: 0 };
  P.start = { time: carry.time, used: carry.used, hides: carry.hides };
  M = { mode: 'patrol', path: [], wait: 0, repath: 0, lost: 0, grace: 6, step: 0, stun: 0 };
  blackout = 0; nextBlackout = 35; flare.intensity = 0; flareTime = 0; shownInv = '';
  $('locker').style.display = 'none';
  if (!daily && !tut) try { localStorage.setItem('rs_save', JSON.stringify({ floor: f, diff: cfg.diff, ...P.start })); } catch (e) {}
  resume();
  say(`${FLOORS[f].name}. ${FLOORS[f].rule}`, 6);
}
function startRun(isDaily) { tut = null; daily = isDaily; loadFloor(0, { time: 0, used: 0, hides: 0 }); }
const newGame = () => startRun(false);
const retry = () => tut ? startTutorial() : loadFloor(floor, P.start);
function readSave() { try { return JSON.parse(localStorage.getItem('rs_save')); } catch (e) { return null; } }

// ---------- puzzle lock: the game keeps running while you think ----------
const PUZZLES = [["6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1",["e1e8"]],["6rk/6pp/8/6N1/8/8/6PP/6K1 w - - 0 1",["g5f7"]],["r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",["h5f7"]],["7k/R7/6K1/8/8/8/8/8 w - - 0 1",["a7a8"]],["rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2",["d8h4"]],["N7/8/5K1k/P7/1PPR4/8/8/8 w - - 7 54",["d4h4"]],["8/1b2k3/r7/8/8/6p1/8/6K1 b - - 8 76",["a6a1"]],["r3kb2/1p6/8/2B5/p1q5/8/PP3r2/1R1K4 b q - 0 21",["c4f1"]],["B7/8/5P2/7p/5R1P/3K3P/8/3k4 w - - 5 44",["f4f1"]],["6r1/8/8/8/5K2/3k4/8/q7 b - - 3 76",["a1f6"]],["rnk5/3b3p/8/4p3/6r1/N1K5/5q2/8 b - - 1 20",["a8a3"]],["3k4/8/4P3/1QK5/8/8/8/8 w - - 9 45",["b5d7"]],["1rB1k3/3pb3/p4n2/8/7K/2PP4/4q3/R3N2R b - - 0 23",["e2g4"]],["4r3/3p2kp/4p3/2n3bP/3P4/K6P/4P3/1r5b b - - 0 30",["e8a8"]],["8/n1p3b1/pk6/6p1/6P1/PP6/K7/5r2 b - - 3 33",["f1a1"]],["8/2p4r/3pk3/p3p1K1/2p1P3/8/3r4/8 b - - 5 31",["d2g2"]],["8/8/3p1p2/1rp5/8/K1k5/8/8 b - - 27 69",["b5a5"]],["5k2/8/8/1p6/2p5/3pp2p/r7/5K2 b - - 5 48",["a2a1"]],["4k3/p1bb4/p6p/8/7K/8/1n6/5r2 b - - 16 69",["f1h1"]],["8/2p4Q/8/2k3p1/4K2P/PR4P1/8/2B3N1 w - - 0 28",["h7c7"]],["8/8/8/2r5/8/8/8/5k1K b - - 11 72",["c5h5"]],["8/8/1Q6/1P2k3/2R5/4BP1P/7P/3K4 w - - 13 33",["c4c5"]],["k7/5B2/K6R/7P/8/P1P5/8/8 w - - 27 74",["h6h8"]],["4k3/8/3pPP2/7p/R1p5/8/8/3K4 w - - 0 31",["a4a8"]],["7k/2n4p/7K/8/3q4/8/8/8 b - - 1 40",["d4h4"]],["8/4pr2/7b/3k4/2pn4/p7/8/3K4 b - - 19 48",["f7f1"]],["3N2k1/8/7Q/3P4/p7/P1PP4/3B1KP1/4R3 w - - 13 32",["e1e8"]],["2k5/8/3K4/8/R7/8/8/1R6 w - - 43 76",["a4a8"]],["8/6Q1/8/k3KP1B/2P5/P7/4R3/1N2N3 w - - 15 57",["g7a7"]],["8/p6p/2kp4/p7/r7/8/6r1/3K4 b - - 3 34",["a4a1"]],["2b3k1/8/2p5/Kp2p3/8/b7/r7/8 b - - 1 35",["a3c5"]],["8/8/8/8/7p/5R2/8/5K1k w - - 4 57",["f3h3"]],["r2k4/7q/p7/p2p4/1p2n1b1/8/8/5K2 b - - 1 33",["h7h1"]],["4k3/7p/1p6/5p1n/8/4p1R1/4K2P/2q4b b - - 1 25",["h5f4"]],["4k3/6b1/3p2Pp/2q2p2/p4K2/8/8/8 b - - 5 47",["c5f2"]],["8/8/p3R3/7p/4K1k1/P7/2NQPPPP/5B1R w - - 1 27",["d2f4"]],["8/5k2/2n5/4p3/6bP/3q4/4r3/2K4R b - - 1 24",["d3c2"]],["K1k5/7p/4r2p/2p4b/8/p7/8/8 b - - 5 54",["e6a6"]],["8/4k3/5p2/6Np/1P3P1P/4P3/2r5/rN4K1 b - - 3 25",["a1b1"]],["8/7k/8/4P3/PR6/5P2/6R1/3K3B w - - 31 73",["b4h4"]],["1n4k1/R7/7n/8/4P3/2R2P2/8/2K5 w - - 1 28",["c3c8"]],["8/1b3k1K/3p4/5p2/8/8/3q4/8 b - - 6 35",["d2h2"]],["B1b1k2r/3p4/5Q2/2p4p/8/7N/1PPK4/2B4R w - - 1 22",["h1e1"]],["3k4/8/3K4/6P1/3P1P2/1R6/N7/8 w - - 23 69",["b3b8"]],["8/1Q6/8/2B2Pp1/5k2/3B4/5K2/5N2 w - - 1 31",["b7e4"]]];
const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
let puzzle = null;
function openPuzzle() {
  const i = daily ? (Math.floor(Date.now() / 864e5) * 3 + floor) % PUZZLES.length : nextPuzzle();
  const [fen, mates] = PUZZLES[i], [rows, turn] = fen.split(' '), black = turn === 'b';
  puzzle = { mates, from: null };
  clearInput();
  const squares = [];
  rows.split('/').forEach((row, r) => { let f = 0; for (const ch of row) { if (+ch) for (let k = 0; k < +ch; k++) squares.push(['', 'abcdefgh'[f++] + (8 - r), r + f]); else squares.push([ch, 'abcdefgh'[f++] + (8 - r), r + f]); } });
  if (black) squares.reverse();
  $('board').innerHTML = '';
  for (const [ch, name, n] of squares) {
    const c = document.createElement('div');
    c.className = 'sq ' + (n % 2 ? 'l' : 'd'); c.dataset.sq = name;
    c.art = { light: !!(n % 2), piece: ch.toLowerCase(), white: ch !== '' && ch === ch.toUpperCase() };
    paintSquare(c, c.art);
    c.onpointerdown = () => pick(c, ch, black);
    $('board').appendChild(c);
  }
  $('ptitle').textContent = `${black ? 'BLACK' : 'WHITE'} to move. Mate in one.`;
  $('puzzle').style.display = 'flex';
  if (document.pointerLockElement) document.exitPointerLock();
}
function closePuzzle() { puzzle = null; $('puzzle').style.display = 'none'; }
function pick(c, ch, black) {
  if (!puzzle || state !== 'play') return;
  const mine = ch && (ch === ch.toLowerCase()) === black;
  if (mine) { document.querySelectorAll('#board .sq').forEach(e => paintSquare(e, { ...e.art, picked: e === c })); puzzle.from = c.dataset.sq; return; }
  if (!puzzle.from) return;
  if (puzzle.mates.includes(puzzle.from + c.dataset.sq)) {
    closePuzzle(); door.userData.open = true; M.stun = 3; award('lock');
    say('CHECKMATE. The door opens.', 2); tone(440, 0.8, 0.4, 'triangle', 880); hiss(500, 1.6, 0.6);
    const lvl = level; setTimeout(function go() { if (level !== lvl) return; if (state === 'pause') return setTimeout(go, 300); if (state === 'play') finish(true); }, 1400);
  } else {
    closePuzzle(); tone(120, 0.6, 0.6, 'square', 60); say('Wrong move. He heard the buzzer!');
    if (M.mode !== 'chase') { M.mode = 'search'; M.searches = 3; M.last = [toCell(P.x), toCell(P.z)]; M.path = path(mCell(), M.last); }
    lock();
  }
}

function resume() {
  state = 'play'; show(null); hudVisible(true); clearInput();
  if (puzzle) $('puzzle').style.display = 'flex';
  if (ac) ac.resume();
  if (!puzzle) lock();
}
function lock() {
  if (!isTouch && renderer.domElement.requestPointerLock) {
    const r = renderer.domElement.requestPointerLock();
    if (r && r.catch) r.catch(() => say('Click the game to capture the mouse'));
  }
}
function pause() {
  if (state !== 'play') return;
  state = 'pause'; $('skip').style.display = tut ? '' : 'none'; $('puzzle').style.display = 'none'; show('pause'); hudVisible(false); clearInput();
  if (ac) ac.suspend();
  if (document.pointerLockElement) document.exitPointerLock();
}
let scare = 0;
function jumpscare() {
  state = 'scare'; scare = 1.1; closePuzzle(); hudVisible(false); $('locker').style.display = 'none';
  caster.userData.jaw.scale.y = 2.8;
  scream(0.9); growl(1); hiss(1200, 1.1, 1);
  if (cfg.vib && navigator.vibrate) navigator.vibrate([200, 50, 300]);
}
// his head lunges to fill the screen
function updateScare(dt) {
  scare -= dt;
  const u = caster.userData, k = Math.min(1, (1.1 - scare) / 0.2);
  const dist = 2.2 - 1.3 * k, j = () => (Math.random() - 0.5) * (cfg.fx ? 0.08 : 0.02);
  camera.updateMatrixWorld();
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  caster.rotation.set(0, P.yaw, 0);
  u.body.rotation.x = 0; u.head.position.set(0, 2.25, 0.1); u.head.rotation.set(0, 0, j() * 3); u.jaw.scale.y = 2.8;
  const offset = u.head.position.clone().multiply(caster.scale).applyQuaternion(caster.quaternion);
  caster.position.copy(camera.position).addScaledVector(fwd, dist).sub(offset);
  caster.position.x += j(); caster.position.y += j();
  u.arms.forEach(a => a.rotation.x = -1.6);
  torch.intensity = 1.2 * cfg.bright;
  if (scare <= 0) finish(false);
}
function finish(won, filmed) {
  if (won && floor === FLOORS.length - 1 && !filmed) return playCine('out', () => finish(true, true));
  if (won && floor < FLOORS.length - 1) return loadFloor(floor + 1, { time: P.time, used: P.used, hides: P.hides });
  state = won ? 'won' : 'dead'; hudVisible(false); closePuzzle();
  if (won) { award('escape'); if (!P.used) award('brilliant'); }
  if (document.pointerLockElement) document.exitPointerLock();
  let note = '';
  if (won) try {
    if (daily) { const k = 'rs_daily_' + today(), old = +localStorage.getItem(k); if (!old || P.time < old) localStorage.setItem(k, P.time); note = ` Today's best: ${Math.min(old || P.time, P.time).toFixed(1)}s.`; }
    else { if (!best || P.time < best) { best = P.time; localStorage.setItem('rs_best', best); } localStorage.removeItem('rs_save'); }
  } catch (e) {}
  const grade = !won ? (floor > 0 ? 'Inaccuracy ?!' : 'BLUNDER ??') : !P.used ? 'BRILLIANT !! (no sacrifices)' : P.time < 600 ? 'Great move !' : 'Good move';
  $('endTitle').textContent = won ? 'You Escaped' : 'CHECKMATE';
  $('endText').textContent = (won ? `Stream ended. Time: ${P.time.toFixed(1)}s.` : `The Caster found you on floor ${floor + 1}.`) + note + ` Game review: ${grade}`;
  $('again').textContent = won ? 'Play Again' : 'Retry Floor';
  $('again').onclick = won ? () => startRun(daily) : retry;
  if (won) [330, 440, 660].forEach((f, i) => setTimeout(() => tone(f, 0.6, 0.3), i * 180));
  show('end');
}

// ---------- actions ----------
function nearby() {
  if (P.hidden) return { text: 'Leave locker', run: () => { P.hidden = null; $('locker').style.display = 'none'; } };
  const d = o => Math.hypot(o.position.x - P.x, o.position.z - P.z);
  const s = sheets.find(o => o.visible && d(o) < 1.7);
  if (s) return { text: 'Take score sheet', run: () => {
    s.visible = false; P.got++; play('paper', 0.8);
    if (P.got === FLOORS[floor].sheets) { unlockDoor(); say('Get to the EXIT and solve the lock.', 5); }
    else say(`${FLOORS[floor].sheets - P.got} left. He heard the paper...`);
    if (M.mode === 'patrol') M.path = path(mCell(), [toCell(P.x), toCell(P.z)]);
  } };
  const bad = fakes.find(o => o.visible && d(o) < 1.7);
  if (bad) return { text: 'Take score sheet', run: () => {
    bad.visible = false; award('fake'); scream(0.8); say('A FAKE! It screams. He knows where you are.', 3);
    if (M.mode !== 'chase') { M.mode = 'search'; M.searches = 3; M.last = [toCell(P.x), toCell(P.z)]; M.path = path(mCell(), M.last); }
  } };
  if (tape.visible && d(tape) < 1.7) return { text: 'Play tape', run: () => {
    tape.visible = false; earned['tape' + floor] = 1; save(); if (earned.tape0 && earned.tape1 && earned.tape2) award('tapes'); state = 'tape'; clearInput(); hudVisible(false);
    if (document.pointerLockElement) document.exitPointerLock();
    $('ttitle').textContent = TAPES[floor][0]; $('ttext').textContent = TAPES[floor][1];
    show('tape'); tapeSource = play('tape' + floor, 1);
  } };
  const cell = batteries.find(o => o.visible && d(o) < 1.5);
  if (cell) return { text: 'Take battery', run: () => { cell.visible = false; P.bat = Math.min(1, P.bat + 0.6); tone(500, 0.12, 0.3, 'square', 900); say('Battery +60%'); } };
  if (tut && d(door) < 2.3) return { text: 'Finish the tutorial first', run: () => {} };
  if (d(door) < 2.3) return { text: door.userData.open ? 'Door is opening' : P.got === FLOORS[floor].sheets ? 'Solve the lock' : `Locked: need all ${FLOORS[floor].sheets} sheets`, run: () => { if (P.got === FLOORS[floor].sheets && !door.userData.open) openPuzzle(); } };
  const l = lockers.find(o => d(o) < 1.6);
  if (l) return { text: 'Hide in locker', run: () => {
    // if he watched you climb in, hiding does not save you
    const seen = M.mode === 'chase' && M.lost > 3;
    P.hidden = { seen, noise: 0 }; l.userData.uses++; l.userData.swing = 1; play('creak', 0.35, 1.5); P.hides++; if (P.hides === 3) say('He has noticed you like lockers.'); if (seen) say('HE SAW YOU GET IN.'); else say(isTouch ? 'Hold BREATH when he is close' : 'Hold SPACE when he is close', 3); $('locker').style.display = 'block'; tone(120, 0.3, 0.4, 'square', 60);
  } };
  return null;
}
function use() { if (state === 'play') { const a = nearby(); if (a) a.run(); } }
const flare = new THREE.PointLight(0xaaccff, 0, 26); scene.add(flare);
let flareTime = 0;
function makePiece(k) {
  if (k === 0) return makeRook(0xffd54a, 0x664400);
  const g = new THREE.Group(), m = mat([0, 0x66ffaa, 0x88bbff, 0xff66cc][k], { emissive: [0, 0x115533, 0x223366, 0x551144][k] });
  const part = (geo, y) => { const o = new THREE.Mesh(geo, m); o.position.y = y; g.add(o); return o; };
  part(new THREE.CylinderGeometry(0.2, 0.24, 0.1, 14), 0.05);
  part(new THREE.CylinderGeometry(0.07, 0.17, k === 3 ? 0.55 : 0.4, 14), k === 3 ? 0.37 : 0.3);
  if (k === 1) { const h = part(new THREE.BoxGeometry(0.15, 0.18, 0.34), 0.56); h.rotation.x = 0.4; }
  if (k === 2) { part(new THREE.SphereGeometry(0.11, 12, 8), 0.56).scale.y = 1.4; part(new THREE.SphereGeometry(0.035, 8, 6), 0.75); }
  if (k === 3) { part(new THREE.CylinderGeometry(0.16, 0.08, 0.16, 8), 0.72); part(new THREE.SphereGeometry(0.06, 8, 6), 0.85); }
  return g;
}
function sacrifice() {
  if (state !== 'play' || P.hidden || puzzle) return;
  const k = P.sel;
  if (!P.inv[k]) return say(`No ${PIECES[k][0]} left.`);
  if (lure && k < 2) return say('He is still studying the last one.');
  P.inv[k]--; P.used++;
  // the knight flies over walls; the others stop at the first one
  let x = P.x, z = P.z;
  for (let i = 1; i <= (k === 1 ? 64 : 36); i++) {
    const nx = P.x - Math.sin(P.yaw) * i * 0.25, nz = P.z - Math.cos(P.yaw) * i * 0.25;
    if (!wall(toCell(nx), toCell(nz))) { x = nx; z = nz; } else if (k !== 1) break;
  }
  tone(1200, 0.15, 0.4, 'square', 500);
  if (k === 2) { flare.position.set(x, 2.4, z); flare.intensity = 2; flareTime = 12; return say('The bishop lights the way.'); }
  if (k === 3) {
    award('queen'); M.stun = 6; if (lure) { level.remove(lure.mesh); lure = null; }
    scream(0.6); return say('QUEEN SACRIFICE!! He is stunned. RUN!');
  }
  if (M.mode === 'chase') return say('He has seen you. No sacrifice will save you.');
  const mesh = makePiece(k); mesh.position.set(x, 0, z); mesh.add(new THREE.PointLight(k ? 0x44ff99 : 0xffc830, 1, 6));
  level.add(mesh);
  // he gets bored of the same trick
  lure = { mesh, x, z, t: Math.max(5, (k ? 8 : 11) - P.lures++ * 2) };
  M.mode = 'lured'; M.path = path(mCell(), [toCell(x), toCell(z)]); M.wait = 0;
  say(k ? 'A knight clatters beyond the wall...' : 'THE ROOK!!! He cannot resist the sacrifice.');
}
function cycle() { if (state === 'play') select((P.sel + 1) % 4); }
function select(k) { P.sel = k; tone(500 + k * 120, 0.06, 0.2, 'square'); }
function toggleLight() { if (state === 'play') { P.light = !P.light; tone(300, 0.05, 0.3, 'square'); } }

// ---------- input ----------
const keys = {};
let stick = { x: 0, y: 0 }, running = false, breathBtn = false, stickId = null, lookId = null, last = null;
function clearInput() { for (const k in keys) keys[k] = false; stick = { x: 0, y: 0 }; running = false; breathBtn = false; stickId = lookId = null; $('knob').style.transform = ''; $('bRun').style.background = ''; }
function look(dx, dy) { P.yaw -= dx * 0.0025 * cfg.sens; P.pitch = Math.max(-1.2, Math.min(1.2, P.pitch - dy * 0.0025 * cfg.sens * (cfg.invert ? -1 : 1))); }
addEventListener('keydown', e => {
  if (editing) { if (e.code === 'Escape') doneControls(); return; }
  keys[e.code] = true;
  if (e.repeat) return;
  if (e.code === 'Escape' && puzzle && state === 'play') { closePuzzle(); lock(); return; }
  if (/^Digit[1-4]$/.test(e.code) && state === 'play') select(+e.code[5] - 1);
  if (e.code === 'KeyQ') cycle();
  if (e.code === 'KeyP' || e.code === 'Escape') { if (state === 'play') pause(); else if (state === 'pause') resume(); }
  if (state === 'cine' && ['Escape', 'Enter', 'Space'].includes(e.code)) endCine();
  if (e.code === 'KeyE') use();
  if (e.code === 'KeyR') sacrifice();
  if (e.code === 'KeyF') toggleLight();
});
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('mousemove', e => { if ((state === 'play' || state === 'online') && document.pointerLockElement) look(e.movementX, e.movementY); });
renderer.domElement.addEventListener('mousedown', () => { if (isTouch || state !== 'play') return; if (document.pointerLockElement) sacrifice(); else lock(); });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && !isTouch && !puzzle) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

function moveStick(e) {
  const r = $('stick').getBoundingClientRect();
  let x = (e.clientX - r.left - 60) / 45, y = (e.clientY - r.top - 60) / 45;
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  stick = { x, y }; $('knob').style.transform = `translate(${x * 40}px,${y * 40}px)`;
}
$('stick').addEventListener('pointerdown', e => { stickId = e.pointerId; $('stick').setPointerCapture(stickId); moveStick(e); });
$('stick').addEventListener('pointermove', e => { if (e.pointerId === stickId) moveStick(e); });
const endStick = e => { if (e.pointerId === stickId) { stickId = null; stick = { x: 0, y: 0 }; $('knob').style.transform = ''; } };
$('stick').addEventListener('pointerup', endStick); $('stick').addEventListener('pointercancel', endStick);
renderer.domElement.addEventListener('pointerdown', e => { if (isTouch && lookId === null) { lookId = e.pointerId; last = e; } });
addEventListener('pointermove', e => { if (e.pointerId === lookId && (state === 'play' || state === 'online')) { look((e.clientX - last.clientX) * 2, (e.clientY - last.clientY) * 2); last = e; } });
const endLook = e => { if (e.pointerId === lookId) lookId = null; };
addEventListener('pointerup', endLook); addEventListener('pointercancel', endLook);
const tap = (id, fn) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); fn(); });
tap('bUse', use); tap('bRook', sacrifice); tap('bLight', toggleLight); tap('bPause', pause); tap('bPiece', cycle);
$('pclose').onclick = () => { closePuzzle(); lock(); };
tap('bBreath', () => breathBtn = true);
['pointerup', 'pointercancel', 'pointerleave'].forEach(n => $('bBreath').addEventListener(n, () => breathBtn = false));
tap('bRun', () => { running = !running; $('bRun').style.background = running ? '#7a1018' : ''; });

// ---------- menus ----------
let returnTo = 'menu';
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { returnTo = state === 'pause' ? 'pause' : 'menu'; show(b.dataset.go); });
document.querySelectorAll('.back').forEach(b => b.onclick = () => show(returnTo));
$('start').onclick = () => playCine('in', () => { let done; try { done = localStorage.getItem('rs_tut'); } catch (e) {} if (done) newGame(); else startTutorial(); });
$('skipcine').onclick = endCine;
$('tutorial').onclick = startTutorial; $('trophyBtn').onclick = showTrophies;
// behave like an app, not a web page: no scrolling, zooming or long-press menu
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('touchmove', e => { const box = e.target.closest && e.target.closest('.screen,#skinbox,#cside'); if (e.target.type !== 'range' && (!box || box.scrollHeight <= box.clientHeight)) e.preventDefault(); }, { passive: false }); $('skip').onclick = endTutorial; $('restart').onclick = retry;
$('daily').onclick = () => startRun(true);
$('continue').onclick = () => { const v = readSave(); if (!v) return; daily = false; cfg.diff = v.diff; $('diff').value = v.diff; loadFloor(v.floor, v); };
$('resume').onclick = resume; $('tclose').onclick = resume;
document.querySelectorAll('.quit').forEach(b => b.onclick = () => { tut = null; state = 'menu'; if (ac) ac.resume(); hudVisible(false); show('menu'); showBest(); });
for (const k in cfg) {
  $(k).value = cfg[k];
  $(k).oninput = () => {
    cfg[k] = +$(k).value;
    applyVolume();
    resize(); applyCfg();
    try { localStorage.setItem('rs_cfg2', JSON.stringify(cfg)); } catch (e) {}
  };
}
function applyCfg() {
  const st = document.documentElement.style;
  st.setProperty('--b', cfg.bsize + 'px'); st.setProperty('--bop', cfg.bop);
  document.body.classList.toggle('lefty', !!cfg.hand);
  document.body.classList.toggle('calm', !cfg.fx);
  $('fpsbox').style.display = cfg.fps ? 'block' : 'none';
  if (!!cfg.lang !== document.body.classList.contains('ar')) applyLanguage();
}
function showBest() { $('continue').style.display = readSave() ? '' : 'none'; $('best').textContent = best ? `Best escape: ${best.toFixed(1)}s` : ''; }

// ---------- Android back button (only inside the APK) ----------
const app = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
function back() {
  if (state === 'play') { if (puzzle) closePuzzle(); else pause(); return; }
  if (state === 'scare') return;
  if (editing) return doneControls();
  if (state === 'cine') return endCine();
  const open = document.querySelector('.screen.on');
  if (open && open.id === 'menu') { if (app) app.exitApp(); }
  else if (open && ['how', 'settings', 'trophies', 'story'].includes(open.id)) show(returnTo);
  else if (state === 'pause' || state === 'tape') resume();
  else { tut = null; state = 'menu'; hudVisible(false); show('menu'); showBest(); }
}
if (app) app.addListener('backButton', back);

// ---------- trophies ----------
const TROPHIES = { lock: ['Locksmith', 'Solve an exit lock'], fake: ['Fooled', 'Take a fake score sheet'], queen: ['Royal Sacrifice', 'Give up your queen'], tapes: ['Archivist', 'Play all three tapes'], escape: ['Escaped', 'Get out of all three floors'], brilliant: ['Brilliant !!', 'Escape without any sacrifice'] };
let earned = {};
try { earned = JSON.parse(localStorage.getItem('rs_trophies')) || {}; } catch (e) {}
function save() { try { localStorage.setItem('rs_trophies', JSON.stringify(earned)); } catch (e) {} }
function award(k) { if (earned[k] || tut) return; earned[k] = 1; save(); say(`Trophy: ${TROPHIES[k][0]}`, 3); }
function showTrophies() {
  $('tlist').innerHTML = Object.entries(TROPHIES).map(([k, [n, how]]) => `<div class="${earned[k] ? 'got' : ''}"><b>${earned[k] ? '★' : '☆'} ${n}</b><span>${how}</span></div>`).join('');
  returnTo = 'menu'; show('trophies');
}

// ---------- update ----------
const mCell = () => [toCell(caster.position.x), toCell(caster.position.z)];
function blocked(x, z, r = 0.45) {
  return [[r, r], [r, -r], [-r, r], [-r, -r]].some(([a, b]) => wall(toCell(x + a), toCell(z + b)));
}
// furniture is solid: each item is a circle on the floor
let solids = [];
function hitsProp(x, z) {
  const hit = (ox, oz, r) => { const d = Math.hypot(x - ox, z - oz); return d < r + 0.3 && d < Math.hypot(P.x - ox, P.z - oz); };  // moving away is always allowed
  if (solids.some(o => hit(o.position.x, o.position.z, o.userData.r))) return true;
  if (lockers.some(l => hit(l.position.x, l.position.z, 0.48))) return true;
  const a = door.rotation.y;
  return [-0.8, -0.4, 0, 0.4, 0.8].some(k => hit(door.position.x + Math.cos(a) * k, door.position.z - Math.sin(a) * k, 0.25));
}
function updatePlayer(dt) {
  P.time += dt;
  let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - stick.y;
  let s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + stick.x;
  const len = Math.hypot(f, s); if (len > 1) { f /= len; s /= len; }
  if (P.hidden || puzzle) f = s = 0;
  const moving = Math.hypot(f, s) > 0.1;
  const run = moving && !P.tired && (running || keys.ShiftLeft || keys.ShiftRight);
  P.sta = Math.max(0, Math.min(1, P.sta + (run ? -0.34 : moving ? 0.07 : 0.14) * dt));
  if (P.sta === 0) P.tired = true;
  if (P.sta > 0.5) P.tired = false;
  P.running = run;
  P.holding = !!P.hidden && (breathBtn || keys.Space) && P.sta > 0.02;
  if (P.holding) P.sta = Math.max(0, P.sta - 0.35 * dt);
  const ox = P.x, oz = P.z;
  const v = (run ? 5.4 : 3) * dt;
  const dx = (-Math.sin(P.yaw) * f + Math.cos(P.yaw) * s) * v, dz = (-Math.cos(P.yaw) * f - Math.sin(P.yaw) * s) * v;
  if (!blocked(P.x + dx, P.z) && !hitsProp(P.x + dx, P.z)) P.x += dx;
  if (!blocked(P.x, P.z + dz) && !hitsProp(P.x, P.z + dz)) P.z += dz;
  P.vx = (P.x - ox) / (dt || 1); P.vz = (P.z - oz) / (dt || 1);
  if (moving) { const before = Math.sin(P.bob); P.bob += dt * (run ? 13 : 8); if (before >= 0 && Math.sin(P.bob) < 0) tone(70, 0.08, run ? 0.35 : 0.15, 'triangle', 40); }
  if (P.light) P.bat = Math.max(0, P.bat - dt / 100);
  torch.intensity = P.light && P.bat > 0 ? (cfg.fx && P.bat < 0.2 && Math.sin(P.time * 23) > 0.8 ? 0.4 : 1.7) * cfg.bright : 0;
}

function updateCaster(dt) {
  const d = DIFF[diffNow()], c = caster.position, dist = Math.hypot(P.x - c.x, P.z - c.z);
  if (M.stun > 0) {
    M.stun -= dt; caster.userData.head.rotation.z = Math.sin(M.stun * 30) * 0.3;
    if (M.stun <= 0) { M.mode = 'search'; M.searches = 3; M.last = [toCell(P.x), toCell(P.z)]; M.path = []; M.lost = 0; }
    return;
  }
  M.grace -= dt; M.repath -= dt;
  const range = (P.light && P.bat > 0 ? d.sight : d.sight * 0.55);
  const sees = !P.hidden && M.grace <= 0 && dist < range && canSee(c.x, c.z, P.x, P.z) &&
    (M.mode === 'chase' || dist < 4 || (Math.sin(caster.rotation.y) * (P.x - c.x) + Math.cos(caster.rotation.y) * (P.z - c.z)) / dist > 0.2);

  if (lure) {
    lure.t -= dt; lure.mesh.rotation.y += dt * 2;
    if (lure.t <= 0) { level.remove(lure.mesh); lure = null; M.mode = 'patrol'; M.path = []; M.grace = Math.max(M.grace, 1); }
  }
  if (!lure) {
    if (sees) {
      if (M.mode !== 'chase') { scream(0.45); laugh(0.35); say('HE SEES YOU', 2); }
      M.mode = 'chase'; M.lost = 4.5;
    } else if (M.mode === 'chase') {
      if (!(P.hidden && P.hidden.seen)) M.lost -= dt;
      if (P.hidden && !P.hidden.seen) M.lost = 0;
      // lost you: he searches around the last place he knew
      if (M.lost <= 0) { M.mode = 'search'; M.searches = 4; M.last = [toCell(P.x), toCell(P.z)]; M.path = path(mCell(), M.last);
        // if you hide often, he checks the nearby locker first
        const near = lockers.filter(l => Math.hypot(l.position.x - P.x, l.position.z - P.z) < 14).sort((a, b) => b.userData.uses - a.userData.uses)[0];
        if (P.hides >= 2 && near) { M.last = [toCell(near.position.x), toCell(near.position.z)]; M.path = path(mCell(), M.last); }
      }
    }
    // running makes noise he can follow
    if ((M.mode === 'patrol' || M.mode === 'search') && P.running && dist < (floor === 1 ? 999 : 18) && M.repath <= 0 && M.grace <= 0) { M.path = path(mCell(), [toCell(P.x), toCell(P.z)]); M.repath = 1; }
    if (M.mode === 'chase' && M.repath <= 0) {
      // when far away he cuts toward where you are heading
      let goal = [toCell(P.x), toCell(P.z)];
      const ahead = [toCell(P.x + P.vx * 0.8), toCell(P.z + P.vz * 0.8)];
      if (dist > 8 && !wall(...ahead)) goal = ahead;
      M.path = path(mCell(), goal); M.repath = 0.25;
    }
  }

  let speed = M.mode === 'chase' || M.mode === 'lured' ? d.chase : M.mode === 'search' ? d.patrol * 1.3 : d.patrol;
  speed = Math.min(5.35, speed + P.got * 0.1 + floor * 0.12 + wave * 0.15);
  let target = null;
  if (M.path.length) target = [center(M.path[0][0]), center(M.path[0][1])];
  else if (M.mode === 'chase' && !P.hidden) target = [P.x, P.z];
  else if (M.mode === 'search') {
    if (M.searches-- > 0) {
      const near = floorCells.filter(([x, z]) => Math.abs(x - M.last[0]) + Math.abs(z - M.last[1]) <= 3);
      M.path = path(mCell(), near[Math.random() * near.length | 0] || M.last);
    } else M.mode = 'patrol';
  }
  else if (M.mode === 'patrol') {
    // drift toward the player's side of the maze half of the time
    const pool = Math.random() < 0.5 ? floorCells.filter(([x, z]) => Math.abs(center(x) - P.x) + Math.abs(center(z) - P.z) < 16) : floorCells;
    M.path = path(mCell(), pool[Math.random() * pool.length | 0] || floorCells[0]);
  }
  let moved = false;
  if (target) {
    const dx = target[0] - c.x, dz = target[1] - c.z, l = Math.hypot(dx, dz);
    if (l < 0.15) M.path.shift();
    else {
      const step = Math.min(l, speed * dt); c.x += dx / l * step; c.z += dz / l * step;
      caster.rotation.y = Math.atan2(dx, dz); moved = true;
    }
  }
  const u = caster.userData;
  if (moved) M.step += dt * speed * 2.2;
  animateCaster(dt, moved, M.mode === 'chase');
  u.head.rotation.z = Math.random() < 0.02 ? (Math.random() - 0.5) * 0.8 : u.head.rotation.z * 0.9;
  // at the rook he freezes over it, shaking and screeching
  const obsessed = M.mode === 'lured' && !moved && !M.path.length;
  // when he hunts you he drops forward and crawls, head still locked on you
  const crawl = M.mode === 'chase' ? 1.05 : 0;
  u.body.rotation.x += (crawl - u.body.rotation.x) * Math.min(1, dt * 5);
  u.head.rotation.x = obsessed ? 0.5 : -u.body.rotation.x;
  u.smoke.forEach(m => { const v = m.userData; v.y = (v.y + dt * 0.5) % 2.4; v.a += dt; m.position.set(Math.cos(v.a) * v.r, v.y, Math.sin(v.a) * v.r); m.scale.setScalar(1.6 - v.y * 0.5); });
  u.head.position.x = obsessed ? (Math.random() - 0.5) * 0.07 : 0;
  u.jaw.scale.y = obsessed ? 1.6 + Math.random() : M.mode === 'chase' ? 2 : 1;
  u.fingers.forEach((f, i) => f.rotation.x = Math.sin(P.time * (obsessed ? 22 : 7) + i * 1.7) * (obsessed ? 0.7 : 0.25));
  if (obsessed && Math.random() < dt * 2.5) { const v = Math.max(0.04, 0.4 - dist / 60); tone(1400 + Math.random() * 600, 0.25, v, 'sawtooth', 500); hiss(2800, 0.2, v); }

  // he stares at you through the dark when you are close
  u.head.rotation.y = dist < 9 && M.mode !== 'lured' ? Math.max(-1.4, Math.min(1.4, Math.atan2(Math.sin(Math.atan2(P.x - c.x, P.z - c.z) - caster.rotation.y), Math.cos(Math.atan2(P.x - c.x, P.z - c.z) - caster.rotation.y)))) : 0;
  // in a locker, hold your breath or he hears you
  if (P.hidden && !P.hidden.seen && M.mode !== 'lured') {
    P.hidden.noise = Math.max(0, P.hidden.noise + (dist < 3.5 && !P.holding ? dt : -dt));
    if (P.hidden.noise > (P.hides >= 3 ? 0.8 : 1.3)) return jumpscare();
  }
  const caught = Math.hypot(P.x - c.x, P.z - c.z) < 1;
  if (M.mode !== 'lured' && M.grace <= 0 && ((!P.hidden && caught) || (P.hidden && P.hidden.seen && M.mode === 'chase' && dist < 2.2))) jumpscare();
}

let beat = 0;
let shownInv = '', fpsT = 0, frames = 0;
function updateHud(dt) {
  frames++; if ((fpsT += dt) >= 1) { $('fpsbox').textContent = `${Math.round(frames / fpsT)} FPS`; fpsT = frames = 0; }
  // once every sheet is found, an arrow points to the exit
  const found = P.got === FLOORS[floor].sheets && !tut;
  $('arrow').style.display = found ? 'block' : 'none';
  if (found) $('arrow').style.transform = `rotate(${P.yaw - Math.atan2(P.x - door.position.x, P.z - door.position.z)}rad)`;
  const dist = Math.hypot(P.x - caster.position.x, P.z - caster.position.z);
  const fear = Math.max(0, 1 - dist / 16);
  beat -= dt;
  if (fear > 0.2 && beat <= 0) { tone(60, 0.15, fear * 0.9, 'sine', 35); beat = 1.1 - fear * 0.75; }
  
  $('fear').style.opacity = !cfg.fx ? (M.mode === 'chase' ? 0.3 : fear * 0.2) : M.mode === 'chase' ? 0.5 + Math.sin(P.time * 9) * 0.2 : fear * 0.4;
  $('hud').classList.toggle('chase', M.mode === 'chase');
  if (tut) { $('msg').textContent = `Tutorial ${tut.step + 1}/${TUT.length}: ${TUT[tut.step][0]()}`; msgTime = 1; }
  $('goal').textContent = `${daily ? 'Daily. ' : ''}Floor ${floor + 1} sheets ${P.got}/${FLOORS[floor].sheets}`;
  const inv = P.inv.join() + P.sel;
  if (inv !== shownInv) {
    shownInv = inv;
    $('rooks').innerHTML = PIECES.map(([, g], i) => `<b class="${i === P.sel ? 'sel' : ''}">${g}\uFE0E<small>${P.inv[i]}</small></b>`).join('');
    $('pieceIcon').textContent = PIECES[P.sel][1] + '\uFE0E'; $('pieceName').textContent = PIECES[P.sel][0];
  }
  flare.intensity = (flareTime -= dt) > 0 ? 2 : 0;
  updateSounds(dt, dist);
  if (cfg.fx && dist < 9 && caster.visible && Math.sin(P.time * 31) > 0.9) torch.intensity *= 0.35;
  $('bat').style.width = P.bat * 100 + '%';
  $('bat').parentNode.classList.toggle('low', P.bat < 0.25);
  $('sta').parentNode.classList.toggle('low', P.tired);
  if (P.bat === 0 && msgTime <= 0) say('Your light is dead. Find a battery.', 2);
  $('sta').style.width = P.sta * 100 + '%';
  msgTime -= dt; if (msgTime <= 0) $('msg').textContent = '';
  const a = nearby();
  $('bBreath').style.display = P.hidden ? 'block' : 'none';
  $('bUse').classList.toggle('ready', !!a);
  $('prompt').textContent = a ? (isTouch ? '' : '[E] ') + a.text : '';
}

// ---------- loop ----------
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min((t - clock) / 1000 || 0, 0.05); clock = t;
  if (state === 'play') {
    updatePlayer(dt);
    if (tut) updateTutorial(dt); else updateCaster(dt);
    updateWorld(dt);
    if (state === 'play') updateHud(dt);
  }
  ambient.intensity = 0.55 * cfg.bright;
  if (state === 'menu') {
    // menu backdrop: the camera slowly turns in the first room
    camera.position.set(center(1), 1.6, center(1)); camera.rotation.set(0, t / 6000, 0);
  } else if (P && !['cine', 'chess', 'online', 'skin', 'lobby'].includes(state)) {
    camera.position.set(P.x, P.hidden ? 1.5 : 1.65 + Math.sin(P.bob) * 0.05, P.z);
    camera.rotation.set(P.pitch, P.yaw, 0);
  }
  if (state === 'online' && G) { onlineFrame(dt); if (G) onlineCamera(); }
  if (state === 'scare') updateScare(dt);
  if (state === 'cine') updateCine(dt);
  updateMusic();
  renderer.render(scene, camera);
}
