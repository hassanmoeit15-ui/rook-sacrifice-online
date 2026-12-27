// ========== not war: car race, football, hot potato bomb ==========
const RACE = 10, BALL = 11, BOMB = 12, LAPS = 3;
const trackMap = MAPS.push({ name: 'Race track', n: 31, layout: 'track', wall: 'brick', tint: 0x9aa4b8, fog: 0x1a2440, ground: 0x777777, far: 90 }) - 1;
const pitchMap = MAPS.push({ name: 'Stadium', n: 21, layout: 'pitch', wall: 'crate', tint: 0xc8d0ff, fog: 0x1a2440, ground: 0x3fae4a, far: 110 }) - 1;
const FIXED_MAP = { [RACE]: trackMap, [BALL]: pitchMap };
const fieldMap = makeMap;
makeMap = function () {
  fieldMap();
  const layout = MAPS[curMap].layout;
  if (layout !== 'track' && layout !== 'pitch') return;
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const open = layout === 'track' ? x >= 2 && x <= 28 && z >= 2 && z <= 28 && !(x >= 7 && x <= 23 && z >= 7 && z <= 23) : x >= 3 && x <= 17 && z >= 1 && z <= 19;
    map[z][x] = open ? 0 : 1;
  }
  if (layout === 'track') for (const [x, z] of [[11, 2], [11, 3], [19, 5], [19, 6], [28, 11], [27, 11], [24, 19], [25, 19], [19, 28], [19, 27], [11, 24], [11, 25]]) map[z][x] = 1;  // chicanes
  floorCells = [];
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (!map[z][x]) floorCells.push([x, z]);
};
const at = (x, z) => ({ x: center(x), z: center(z) });
const LINE = () => [at(4, 4), at(15, 4), at(26, 4), at(26, 15), at(26, 26), at(15, 26), at(4, 26), at(4, 15)];
const GATES = () => [at(15, 4), at(26, 15), at(15, 26), at(4, 15)];
const PADS = () => [at(8, 4), at(26, 8), at(22, 26), at(4, 22)];
const headTo = (a, b) => Math.atan2(a.x - b.x, a.z - b.z);
const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

Object.assign(ARENA, {
  [RACE]: { name: 'Car race', teams: false, time: 240, goal: LAPS * 4, win() {
    const order = ranking();
    return G.p[order[0]].cp >= LAPS * 4 || G.timer <= 0 ? { id: order[0] } : null;
  } },
  [BALL]: { name: 'Football', teams: true, time: 300, goal: 5, win() {
    return Math.max(...G.score) >= 5 || G.timer <= 0 ? { team: G.score[0] === G.score[1] ? -1 : G.score[0] > G.score[1] ? 0 : 1 } : null;
  } },
  [BOMB]: { name: 'Hot potato bomb', teams: false, time: 300, goal: 0, win() {
    const left = Object.entries(G.p).filter(([, p]) => !p.dead);
    return left.length <= 1 || G.timer <= 0 ? { id: left[0] ? left[0][0] : net.me } : null;
  } }
});
$('omode').insertAdjacentHTML('beforeend', [RACE, BALL, BOMB].map(k => `<option value="${k}">${ARENA[k].name}</option>`).join(''));
const ranking = () => Object.keys(G.p).sort((a, b) => progress(b) - progress(a));
function progress(id) { const p = G.p[id], gate = GATES()[(p.cp || 0) % 4]; return (p.cp || 0) * 1000 - Math.hypot(p.x - gate.x, p.z - gate.z); }

// ---------- lobby and start ----------
const fieldHost = hostStart;
hostStart = function () {
  const fixed = FIXED_MAP[+$('omode').value];
  if (fixed === undefined) return fieldHost();
  const select = $('omap'), before = select.value;
  select.insertAdjacentHTML('beforeend', `<option value="${fixed}"></option>`); select.value = fixed;
  fieldHost();
  select.lastElementChild.remove(); select.value = before;
};
const fieldLobby = drawLobby;
drawLobby = function () {
  fieldLobby();
  if (!net || !net.host) return;
  const mode = +$('omode').value;
  if (FIXED_MAP[mode] !== undefined) $('mapwrap').style.display = 'none';
  if (mode >= RACE) $('ffwrap').style.display = 'none';
};

function carModel(color) {
  const g = new THREE.Group(), paint = new THREE.MeshPhongMaterial({ color, shininess: 60, emissive: color, emissiveIntensity: 0.25 }), black = mat(0x101010);
  g.add(box(1.3, 0.38, 2.2, paint, 0, 0.55, 0), box(1.05, 0.34, 0.9, paint, 0, 0.9, -0.35), box(0.95, 0.24, 0.05, mat(0x99ddff, { emissive: 0x224455 }), 0, 0.93, 0.11), box(1.35, 0.1, 0.35, black, 0, 1.05, -1.05));
  for (const x of [-0.72, 0.72]) for (const z of [-0.75, 0.75]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14), black); w.rotation.z = Math.PI / 2; w.position.set(x, 0.34, z); g.add(w); }
  for (const x of [-0.4, 0.4]) g.add(box(0.25, 0.14, 0.06, mat(0xffffcc, { emissive: 0xaaaa66 }), x, 0.58, 1.12));
  g.userData = { legs: [], arms: [], gun: new THREE.Object3D(), head: new THREE.Object3D() };
  return g;
}
const carColor = id => HOODIES[(net.players[id].skin.hoodie + Object.keys(net.players).indexOf(id)) % HOODIES.length];
let myCar = null, ball = null, bombBox = null, pads = [];
const fieldStart = startWorld;
startWorld = function (m) {
  fieldStart(m);
  myCar = ball = bombBox = null;
  if (!ARENA[m.mode] || m.mode < RACE) return;
  G.orbs.forEach((orb, i) => { orb.o.visible = false; G.orbT[i] = 1e9; });
  pickups.forEach(o => o.visible = false);
  if (FIXED_MAP[m.mode] !== undefined) {
    solids.forEach(o => { o.visible = false; o.userData.r = 0; o.position.set(-99, 0, -99); });
    level.children[2].visible = false;  // open sky
  }
  for (const [id, p] of Object.entries(G.p)) { p.nades = 0; p.cp = 0; p.slot = Object.keys(G.p).sort().indexOf(id); }
  if (m.mode === RACE) {
    for (const [id, r] of Object.entries(remotes)) { level.remove(r.a); r.a = carModel(carColor(id)); level.add(r.a); }
    myCar = carModel(carColor(net.me)); level.add(myCar);
    pads = PADS().map(s => { const o = box(2.6, 0.06, 2.6, new THREE.MeshBasicMaterial({ color: 0xffe14d }), s.x, 0.04, s.z); level.add(o); return o; });
    const line = box(20, 0.05, 0.8, new THREE.MeshBasicMaterial({ color: 0xffffff }), center(4), 0.03, center(15)); level.add(line);
    G.beam = box(0.5, 14, 0.5, new THREE.MeshBasicMaterial({ color: 0x33ff77, transparent: true, opacity: 0.45, fog: false }), 0, 7, 0); level.add(G.beam);
    Object.assign(P, { speed: 0, boost: 0, gates: 0 });
    say(`Race! ${LAPS} laps. Follow the green light.`, 5);
  }
  if (m.mode === BALL) {
    G.ball = { x: center(10), z: center(10), vx: 0, vz: 0 };
    ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.8, 1), new THREE.MeshPhongMaterial({ color: 0xffffff, emissive: 0x555555, flatShading: true })); ball.position.set(G.ball.x, 0.8, G.ball.z); level.add(ball);
    for (const team of [0, 1]) {
      const z = team ? center(19) + 1.7 : center(1) - 1.7, paint = new THREE.MeshBasicMaterial({ color: TEAM_COLOR[team] });
      level.add(box(0.3, 3, 0.3, paint, center(10) - 7, 1.5, z), box(0.3, 3, 0.3, paint, center(10) + 7, 1.5, z), box(14.3, 0.3, 0.3, paint, center(10), 3, z));
    }
    level.add(box(60, 0.03, 0.25, new THREE.MeshBasicMaterial({ color: 0xffffff }), center(10), 0.02, center(10)));
    say('Football! Push the ball, or kick it.', 5);
  }
  if (m.mode === BOMB) {
    bombBox = new THREE.Group();
    bombBox.add(new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), mat(0x111111, { emissive: 0x330000 })), box(0.06, 0.22, 0.06, mat(0xff8800, { emissive: 0xff5500 }), 0, 0.42, 0));
    level.add(bombBox); G.holder = null; G.fuse = 0; G.armed = 4; G.pass = 0;
    say('Hot potato! Do not be holding the bomb when it blows.', 5);
  }
  drawBar();
};
const fieldEnd = endWorld;
endWorld = function () { fieldEnd(); myCar = ball = bombBox = null; };

// starting places
const fieldSpawn = spawn;
spawn = function (id) {
  if (G.arena !== RACE && G.arena !== BALL) return fieldSpawn(id);
  const p = G.p[id];
  let x, z, yaw;
  if (G.arena === RACE) { x = center(2 + (p.slot % 4) * 1.3); z = center(16 + (p.slot / 4 | 0) * 1.2); yaw = 0; }
  else {
    const mates = Object.values(G.p).filter(q => q.team === p.team), i = mates.indexOf(p);
    x = center(10) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 6; z = center(p.team ? 15 : 5) + (i % 3) * (p.team ? 1.5 : -1.5); yaw = p.team ? 0 : Math.PI;
  }
  Object.assign(p, { x, z, yaw, dead: false, hp: 100, safe: 0, life: p.life + 1 });
  if (G.bots[id]) G.bots[id] = null;
  fx({ k: 'spawn', id, x, z, life: p.life, yaw });
};

// ---------- host rules and bots ----------
function kickBall(id, yaw) {
  const p = G.p[id], b = G.ball;
  if (!p || p.dead || G.over || Math.hypot(b.x - p.x, b.z - p.z) > 2.8) return;
  b.vx = -Math.sin(yaw) * 24; b.vz = -Math.cos(yaw) * 24; fx({ k: 'kick', id, x: b.x, z: b.z });
}
const fieldAction = hostAction;
hostAction = function (id, m) {
  if (isArena() && m.t === 'kick') return G.arena === BALL ? kickBall(id, +m.yaw) : undefined;
  if (isArena() && G.arena >= RACE && (m.t === 'afire' || m.t === 'nade')) return;
  fieldAction(id, m);
};
function walk(p, dx, dz, speed, dt, r = 0.4) {
  const nx = p.x + dx * speed * dt, nz = p.z + dz * speed * dt;
  if (!wall(toCell(nx + Math.sign(dx) * r), toCell(p.z))) p.x = nx;
  if (!wall(toCell(p.x), toCell(nz + Math.sign(dz) * r))) p.z = nz;
}
function chase(p, b, goal, speed, dt) {
  if ((b.repath -= dt) <= 0 || !b.path.length) { b.path = path([toCell(p.x), toCell(p.z)], [toCell(goal.x), toCell(goal.z)]); b.repath = 0.5; }
  const next = b.path.length > 1 || !canSee(p.x, p.z, goal.x, goal.z) ? { x: center((b.path[0] || [toCell(goal.x)])[0]), z: center((b.path[0] || [0, toCell(goal.z)])[1]) } : goal;
  const d = Math.hypot(next.x - p.x, next.z - p.z);
  if (d < 0.5) b.path.shift();
  if (d > 0.05) { walk(p, (next.x - p.x) / d, (next.z - p.z) / d, speed, dt); p.yaw = headTo(p, next); }
}
const fieldBot = botThink;
botThink = function (id, dt) {
  if (G.arena < RACE) return fieldBot(id, dt);
  const p = G.p[id], b = G.bots[id] || (G.bots[id] = { path: [], repath: 0, point: 0, side: Math.random() * 6 - 3, pace: 12.5 + cfg.diff * 1.2 + Math.random() * 1.5, speed: 0, gun: 0 });
  if (G.arena === RACE) {
    if (G.t < 3) return;
    const line = LINE(), aim = { x: line[b.point % 8].x + b.side, z: line[b.point % 8].z + b.side };
    if (Math.hypot(aim.x - p.x, aim.z - p.z) < 7) { b.point++; b.side = Math.random() * 6 - 3; }
    const turn = turnTo(p.yaw, headTo(p, aim));
    p.yaw += Math.max(-2.8 * dt, Math.min(2.8 * dt, turn));
    const want = Math.abs(turn) > 0.6 ? 8 : b.pace;
    b.speed += Math.max(-25 * dt, Math.min(9 * dt, want - b.speed));
    const x = p.x, z = p.z;
    walk(p, -Math.sin(p.yaw), -Math.cos(p.yaw), b.speed, dt, 0.8);
    if (Math.hypot(p.x - x, p.z - z) < b.speed * dt * 0.5) { b.speed *= 0.9; p.yaw += Math.sign(turn || 1) * 2 * dt; }
  } else if (G.arena === BALL) {
    const ballAt = G.ball, goal = { x: center(10), z: center(p.team ? 1 : 19) };
    const gx = ballAt.x - goal.x, gz = ballAt.z - goal.z, gd = Math.hypot(gx, gz) || 1;
    const behind = { x: ballAt.x + gx / gd * 1.6, z: ballAt.z + gz / gd * 1.6 };
    const near = Math.hypot(ballAt.x - p.x, ballAt.z - p.z);
    const lined = Math.abs(turnTo(headTo(p, ballAt), headTo(ballAt, goal))) < 0.8;
    chase(p, b, near < 3 && lined ? ballAt : behind, 4 + cfg.diff * 0.5, dt);
    if (near < 2.4 && lined && (b.wait = (b.wait || 0) - dt) <= 0) { b.wait = 1.2; kickBall(id, headTo(ballAt, goal) + (Math.random() - 0.5) * 0.5); }
  } else {
    const others = living().filter(([o]) => o !== id).map(([, q]) => q).sort((u, v) => Math.hypot(u.x - p.x, u.z - p.z) - Math.hypot(v.x - p.x, v.z - p.z));
    if (G.holder === id) { if (others[0]) chase(p, b, others[0], 4.4, dt); return; }
    const danger = G.holder && G.p[G.holder];
    if (!b.roam || Math.hypot(b.roam.x - p.x, b.roam.z - p.z) < 2 || (danger && Math.hypot(danger.x - p.x, danger.z - p.z) < 8 && (b.again = (b.again || 0) - dt) <= 0)) {
      b.again = 1.5;
      const spots = Array.from({ length: 8 }, () => floorCells[Math.random() * floorCells.length | 0]).map(([x, z]) => at(x, z));
      b.roam = danger ? spots.sort((u, v) => Math.hypot(v.x - danger.x, v.z - danger.z) - Math.hypot(u.x - danger.x, u.z - danger.z))[0] : spots[0];
      b.path = [];
    }
    chase(p, b, b.roam, 3.4, dt);
  }
};
function raceTick() {
  for (const [id, p] of Object.entries(G.p)) {
    const gate = GATES()[p.cp % 4];
    if (Math.hypot(p.x - gate.x, p.z - gate.z) < 11) { p.cp++; fx({ k: 'gate', id, cp: p.cp }); }
  }
}
function ballTick(dt) {
  const b = G.ball, mid = center(10), low = CELL + 0.8, high = CELL * 20 - 0.8;
  for (const [, p] of living()) {
    const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz);
    if (d < 1.4 && d > 0.01) { b.vx = dx / d * 8; b.vz = dz / d * 8; b.x = p.x + dx / d * 1.4; b.z = p.z + dz / d * 1.4; }
  }
  b.x += b.vx * dt; b.z += b.vz * dt;
  const slow = Math.pow(0.45, dt); b.vx *= slow; b.vz *= slow;
  if (b.x < CELL * 3 + 0.8) { b.x = CELL * 3 + 0.8; b.vx = Math.abs(b.vx); }
  if (b.x > CELL * 18 - 0.8) { b.x = CELL * 18 - 0.8; b.vx = -Math.abs(b.vx); }
  const inGoal = Math.abs(b.x - mid) < 6.5;
  if (b.z < low || b.z > high) {
    if (inGoal) {
      const team = b.z > high ? 0 : 1;
      G.score[team]++; fx({ k: 'goal', team });
      Object.assign(b, { x: mid, z: center(10), vx: 0, vz: 0 });
      Object.keys(G.p).forEach(spawn);
    } else { b.vz = b.z < low ? Math.abs(b.vz) : -Math.abs(b.vz); b.z = Math.max(low, Math.min(high, b.z)); }
  }
  // out of the corners, where nobody can get behind it
  if (Math.hypot(b.vx, b.vz) < 0.5 && (b.x < CELL * 3 + 1.5 || b.x > CELL * 18 - 1.5 || b.z < low + 0.7 || b.z > high - 0.7)) { b.vx = (mid - b.x) * 0.3; b.vz = (center(10) - b.z) * 0.3; }
}
function bombTick(dt) {
  if (G.armed > 0) {
    if ((G.armed -= dt) > 0) return;
    const left = living(); if (left.length < 2) return;
    fx({ k: 'potato', id: left[Math.random() * left.length | 0][0] }); G.fuse = 14 + Math.random() * 10; G.pass = 1.5;
    return;
  }
  const holder = G.p[G.holder];
  if (!holder || holder.dead) { G.armed = 3; G.holder = null; return; }
  G.pass -= dt;
  if ((G.fuse -= dt) <= 0) {
    fx({ k: 'boom', x: holder.x, z: holder.z }); holder.safe = 0; holder.buff = null;
    damage(G.holder, 999, G.holder); holder.respawn = 1e9; G.holder = null; G.armed = 3;
    return;
  }
  if (G.pass <= 0) for (const [id, p] of living()) if (id !== G.holder && Math.hypot(p.x - holder.x, p.z - holder.z) < 1.5) { G.pass = 1.5; fx({ k: 'potato', id }); break; }
}
const fieldTick = arenaTick;
arenaTick = function (dt) {
  if (G.arena === RACE) raceTick(); else if (G.arena === BALL) ballTick(dt); else if (G.arena === BOMB) bombTick(dt);
  fieldTick(dt);
};
const fieldSnap = arenaSnap;
arenaSnap = function (m) { fieldSnap(m); if (m.ball && G.ball) Object.assign(G.ball, { x: m.ball[0], z: m.ball[1] }); };

const fieldEffect = effect;
effect = function (m) {
  if (!isArena()) return fieldEffect(m);
  if (m.k === 'gate') {
    if (G.p[m.id]) G.p[m.id].cp = m.cp;
    if (m.id === net.me) { P.gates = m.cp; tone(900, 0.15, 0.3, 'square', 1500); if (m.cp % 4 === 0 && m.cp < LAPS * 4) say(`Lap ${m.cp / 4 + 1} of ${LAPS}`, 2); }
  } else if (m.k === 'kick') { tone(140, 0.12, 0.5 * volAt(m.x, m.z, 50), 'square', 60); }
  else if (m.k === 'goal') { say(`GOAL for ${teamName(m.team)}!`, 3); play('bang', 0.6); [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.25, 0.35, 'square'), i * 140)); }
  else if (m.k === 'potato') { G.holder = m.id; say(m.id === net.me ? 'YOU have the bomb! Touch someone!' : `${nameOf(m.id)} has the bomb!`, 3); tone(m.id === net.me ? 200 : 500, 0.4, 0.4, 'sawtooth', 900); }
  else {
    fieldEffect(m);
    if (m.k === 'spawn' && m.id === net.me) Object.assign(P, { speed: 0, boost: 0 });
    if (m.k === 'akill' && G && m.id === G.holder) G.holder = null;
  }
};

// ---------- driving, kicking ----------
const fieldMove = updatePlayer;
updatePlayer = function (dt) {
  if (state !== 'online' || !isArena() || G.arena !== RACE) return fieldMove(dt);
  P.time += dt;
  if (G.timer > ARENA[RACE].time - 3) { P.running = false; return; }  // countdown
  const gas = isTouch ? (stick.y > 0.45 ? -1 : 1) : (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - stick.y;
  const steer = Math.max(-1, Math.min(1, (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + stick.x));
  const nitro = (running || keys.ShiftLeft || keys.ShiftRight) && P.sta > 0.02 && gas > 0;
  P.sta = Math.max(0, Math.min(1, P.sta + dt * (nitro ? -0.45 : 0.12)));
  P.boost = Math.max(0, P.boost - dt);
  if (pads.some(o => Math.hypot(o.position.x - P.x, o.position.z - P.z) < 2)) { if (!P.boost) tone(300, 0.4, 0.35, 'sawtooth', 1200); P.boost = 1.2; }
  const top = P.boost ? 23 : nitro ? 21 : 15;
  const want = gas > 0.1 ? top * Math.min(1, gas) : gas < -0.1 ? -6 : 0;
  P.speed += Math.max(-(gas < -0.1 ? 28 : 9) * dt, Math.min((P.boost || nitro ? 20 : 10) * dt, want - P.speed));
  P.heading = P.heading === undefined || P.life !== P.headLife ? P.yaw : P.heading;
  P.headLife = P.life;
  P.heading -= steer * 2.4 * dt * Math.max(-1, Math.min(1, P.speed / 6));
  P.yaw = P.heading; P.pitch = 0;
  const x = P.x, z = P.z;
  walk(P, -Math.sin(P.heading), -Math.cos(P.heading), P.speed, dt, 0.9);
  if (Math.abs(P.speed) > 3 && Math.hypot(P.x - x, P.z - z) < Math.abs(P.speed) * dt * 0.6) { P.speed *= 0.9; }
  for (const [id, r] of Object.entries(remotes)) {  // cars bump
    const dx = P.x - r.x, dz = P.z - r.z, d = Math.hypot(dx, dz);
    if (G.p[id] && d < 1.7 && d > 0.01) { walk(P, dx / d, dz / d, 5, dt, 0.9); P.speed *= 0.97; }
  }
  P.running = false;
};
const gunKick = () => { if (isArena() && G.arena === BALL && !P.down && !(P.kickCool > 0)) { P.kickCool = 0.6; act({ t: 'kick', yaw: P.yaw }); } };
const fieldFire = fire;
fire = function () { if (!isArena() || G.arena < RACE) return fieldFire(); gunKick(); };
const fieldReload = reload;
reload = function () { if (!isArena() || G.arena < RACE) fieldReload(); };
const fieldGun = nextGun;
nextGun = function () { if (!isArena() || G.arena < RACE) fieldGun(); };
const fieldNade = nade;
nade = function () { if (!isArena() || G.arena < RACE) fieldNade(); };
const fieldBar = drawBar;
drawBar = function () {
  if (!isArena() || G.arena < RACE) return fieldBar();
  G.barGhost = !!out(); G.shownNades = 0;
  $('funbar').innerHTML = ''; $('funbar').style.display = 'flex';
  for (const [label, k, fn] of [...(G.arena === BALL ? [['Kick', 'Space', gunKick]] : []), ...(G.arena === RACE ? [] : [['Dance', 'T', dance]])]) {
    const b = document.createElement('button');
    b.innerHTML = `<span>${label}</span>${isTouch ? '' : ` [${k}]`}`;
    b.onpointerdown = e => { e.preventDefault(); fn(); };
    $('funbar').appendChild(b);
  }
};

const fieldCamera = onlineCamera;
onlineCamera = function () {
  if (!isArena() || G.arena !== RACE) return fieldCamera();
  let d = 0; while (d < 6 && !wall(toCell(P.x + Math.sin(P.yaw) * (d + 0.5)), toCell(P.z + Math.cos(P.yaw) * (d + 0.5)))) d += 0.25;
  camera.position.set(P.x + Math.sin(P.yaw) * d, 3.2 + (6 - d) * 0.3, P.z + Math.cos(P.yaw) * d);
  camera.rotation.set(-0.3 - (6 - d) * 0.07, P.yaw, 0);
  ambient.intensity = 2 * cfg.bright;
};
const fieldFrame = onlineFrame;
onlineFrame = function (dt) {
  if (isArena()) P.kickCool = Math.max(0, (P.kickCool || 0) - dt);
  if (isArena() && G.arena === BOMB && G.holder === net.me) { P.sta = 1; P.tired = false; }
  fieldFrame(dt);
  if (!isArena() || G.arena < RACE) return;
  if (G.arena === RACE && myCar) {
    myCar.position.set(P.x, 0, P.z); myCar.rotation.set(0, P.yaw + Math.PI, 0);
    const gate = GATES()[(P.gates || 0) % 4]; G.beam.position.set(gate.x, 7, gate.z);
  }
  if (ball) {
    const k = Math.min(1, dt * 15), x = ball.position.x, z = ball.position.z;
    ball.position.x += (G.ball.x - x) * k; ball.position.z += (G.ball.z - z) * k;
    ball.rotation.x += (ball.position.z - z) / 0.8; ball.rotation.z -= (ball.position.x - x) / 0.8;
  }
  if (bombBox) {
    const h = G.holder, r = h && h !== net.me && remotes[h];
    bombBox.visible = !!r;
    if (r) { bombBox.position.set(r.x, 2.5, r.z); bombBox.scale.setScalar(1 + Math.abs(Math.sin(P.time * 7)) * 0.4); }
    if (h && (P.tick = (P.tick || 0) - dt) <= 0) { P.tick = 0.7; tone(900, 0.05, h === net.me ? 0.4 : 0.15, 'square'); }
  }
};
const fieldHud = drawOnlineHud;
drawOnlineHud = function (dt, near, dist) {
  fieldHud(dt, near, dist);
  if (!isArena() || G.arena < RACE) return;
  const me = G.p[net.me], t = Math.max(0, Math.ceil(G.timer)), clock = `${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`;
  gunModel.visible = false; $('rooks').textContent = ''; $('fear').style.opacity = me.dead ? 0.6 : 0;
  if (G.arena === RACE) {
    const order = ranking();
    $('goal').textContent = `Lap ${Math.min(LAPS, (P.gates / 4 | 0) + 1)}/${LAPS}  Place ${order.indexOf(net.me) + 1}/${order.length}  ${clock}`;
    $('rooks').textContent = `${Math.round(Math.abs(P.speed) * 6)} km/h`;
    $('team').innerHTML = order.map((id, i) => `<div>${i + 1}. ${esc(nameOf(id))}</div>`).join('');
    const wait = Math.ceil(G.timer - (ARENA[RACE].time - 3));
    $('prompt').textContent = wait > 0 ? String(wait) : '';
  } else {
    $('team').innerHTML = Object.entries(G.p).map(([id, p]) => `<div style="color:${G.arena === BALL ? TEAM_COLOR[p.team] : '#eee'}">${esc(nameOf(id))} <i>${p.dead ? '☠' : G.holder === id ? '💣' : ''}</i></div>`).join('');
    if (G.arena === BALL) $('goal').textContent = `Red ${G.score[0]} - ${G.score[1]} Blue  ${clock}`;
    else { $('goal').textContent = `Players left ${living().length}  ${clock}`; $('prompt').textContent = me.dead ? 'You are out. Watch the rest.' : G.holder === net.me ? 'You have the bomb!' : ''; }
  }
};
const fieldOver = arenaOver;
arenaOver = function (m) {
  const winner = m.id ? nameOf(m.id) : '';  // bots leave the list when the match ends
  fieldOver(m);
  if (m.mode === RACE || m.mode === BOMB) netMsg(`${winner} wins!`);
};

Object.assign(AR, {
  'Car race': 'سباق عربيات', 'Football': 'كورة', 'Hot potato bomb': 'القنبلة', 'Kick': 'شوط',
  'Race! 3 laps. Follow the green light.': 'سباق! 3 لفات. امشي ورا النور الأخضر.', 'Football! Push the ball, or kick it.': 'كورة! زق الكورة أو شوطها.',
  'Hot potato! Do not be holding the bomb when it blows.': 'القنبلة! ماتخليهاش تنفجر وهي معاك.', 'YOU have the bomb! Touch someone!': 'القنبلة معاك! المس حد!',
  'You have the bomb!': 'القنبلة معاك!', 'You are out. Watch the rest.': 'خرجت. اتفرج على الباقي.'
});
AR_RULES.push(
  [/^Lap (\d+) of (\d+)$/, m => `اللفة ${m[1]} من ${m[2]}`], [/^Lap (\S+)  Place (\S+)  (\S+)$/, m => `لفة ${m[1]}  المركز ${m[2]}  ${m[3]}`], [/^(\d+) km\/h$/, m => `${m[1]} كم/س`],
  [/^GOAL for (Red|Blue)!$/, m => `جوووون للفريق ${m[1] === 'Red' ? 'الأحمر' : 'الأزرق'}!`], [/^(.*) has the bomb!$/, m => `القنبلة مع ${m[1]}!`], [/^Players left (\d+)  (\S+)$/, m => `فاضل ${m[1]}  ${m[2]}`],
  [/^(.*) wins!$/, m => `${m[1]} كسب!`]);
translateNode(document.body);
