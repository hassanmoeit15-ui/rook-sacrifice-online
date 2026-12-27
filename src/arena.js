// ========== fighting modes: team war, free for all, capture the flag, zombies, king of the hill; bots; diagnostics ==========
const ARENA = {
  2: { name: 'War (teams)', teams: true, time: 300, goal: 20 },
  3: { name: 'Free for all', teams: false, time: 300, goal: 12 },
  4: { name: 'Capture the flag', teams: true, time: 420, goal: 3 },
  5: { name: 'Zombie infection', teams: true, time: 180, goal: 0 },
  6: { name: 'King of the hill', teams: true, time: 300, goal: 60 }
};
const GUNS = [
  { name: 'Shotgun', cool: 0.8, clip: 2, reload: 1.2, pellets: 7, spread: 0.035, dmg: 15, range: 16, auto: false },
  { name: 'Rifle', cool: 0.14, clip: 30, reload: 1.6, pellets: 1, spread: 0.03, dmg: 11, range: 30, auto: true },
  { name: 'Sniper', cool: 1.3, clip: 5, reload: 2, pellets: 1, spread: 0, dmg: 80, range: 60, auto: false },
  { name: 'Pistol', cool: 0.35, clip: 8, reload: 1, pellets: 1, spread: 0.01, dmg: 28, range: 30, auto: false }
];
const TEAM_COLOR = ['#ff5a5a', '#5a9dff'], TEAM_HOODIE = [0, 1];
MAPS.push({ name: 'Battlefield', n: 29, layout: 'pillars', wall: 'crate', tint: 0xd8d0b8, fog: 0x0a0d12, ground: 0x9a8a68, far: 48 });
const battleOption = `<option value="${MAPS.length - 1}">Battlefield</option>`;
$('omap').insertAdjacentHTML('beforeend', battleOption); $('mapsel').insertAdjacentHTML('beforeend', battleOption);
$('omode').insertAdjacentHTML('beforeend', Object.entries(ARENA).map(([k, a]) => `<option value="${k}">${a.name}</option>`).join(''));
$('modewrap').insertAdjacentHTML('afterend', `<label id="botwrap">Bots<select id="obots">${[0, 1, 2, 3, 4, 5, 6, 7].map(n => `<option${n === 3 ? ' selected' : ''}>${n}</option>`).join('')}</select></label><button id="teamBtn"></button>`);
$('onlineBtn').insertAdjacentHTML('afterend', '<button id="botsBtn">Play against bots</button>');
$('onlineBack').insertAdjacentHTML('beforebegin', '<button id="testBtn">Test microphone</button><p id="testOut"></p><p id="testLevel" style="direction:ltr"></p>');
document.head.insertAdjacentHTML('beforeend', '<style>#radar{position:fixed;left:50%;bottom:8px;transform:translateX(-50%);width:110px;height:110px;z-index:2;display:none;pointer-events:none;border:1px solid #a3121d;opacity:.8}#testOut{font-size:13px}</style>');
document.body.insertAdjacentHTML('beforeend', '<canvas id="radar" width="220" height="220"></canvas>');

const isArena = () => !!(G && G.arena);
const zombie = id => [5, 8, 9].includes(G.arena) && G.p[id] && G.p[id].team === 1;
const foes = (a, b) => a !== b && (!ARENA[G.arena].teams || G.p[a].team !== G.p[b].team);
const living = () => Object.entries(G.p).filter(([, p]) => !p.dead);

// ---------- lobby ----------
const arenaLobby = drawLobby;
drawLobby = function () {
  arenaLobby();
  if (!net) return;
  const mode = net.host ? +$('omode').value : net.mode || 0, a = ARENA[mode], me = net.players[net.me];
  $('botwrap').style.display = net.host && a ? '' : 'none';
  const pickTeam = a && a.teams && ![5, 8, 9].includes(mode);
  $('teamBtn').style.display = pickTeam && me ? '' : 'none';
  if (me) { $('teamBtn').textContent = me.team === 0 ? 'Your team: Red' : me.team === 1 ? 'Your team: Blue' : 'Your team: Auto'; $('teamBtn').style.color = TEAM_COLOR[me.team] || ''; }
  if (net.host && a) {
    const everyone = Object.values(net.players);
    $('goBtn').disabled = !everyone.every(p => p.ready) || everyone.length + +$('obots').value < 2;
  }
  if (net.solo) { $('roomcode').textContent = ''; $('sendHint').textContent = 'Play against bots. No internet needed.'; $('copyBtn').style.display = $('lobbyMic').style.display = $('readyBtn').style.display = 'none'; }
  else $('lobbyMic').style.display = $('readyBtn').style.display = '';
};
const arenaPush = pushLobby;
pushLobby = function () { if (net && net.host) broadcast({ t: 'mode', v: +$('omode').value }); arenaPush(); };
$('omode').addEventListener('change', () => { if (net && net.host) pushLobby(); });
$('obots').oninput = () => drawLobby();
$('teamBtn').onclick = () => {
  const me = net && net.players[net.me]; if (!me) return;
  const next = me.team === undefined || me.team === null ? 0 : me.team === 0 ? 1 : null;
  me.team = next; if (net.host) pushLobby(); else { send({ t: 'team', v: next }); drawLobby(); }
};
const arenaHost = hostReceive;
hostReceive = function (conn, m) {
  if (net && m.t === 'team') { const p = net.players[conn.peer]; if (p) { p.team = m.v === 0 || m.v === 1 ? m.v : null; pushLobby(); } return; }
  arenaHost(conn, m);
  if (m.t === 'hello') broadcast({ t: 'mode', v: +$('omode').value });
};
const arenaClient = clientReceive;
clientReceive = function (m) {
  if (!net) return;
  if (m.t === 'mode') { net.mode = m.v; if (!G) drawLobby(); return; }
  if (m.t === 'asnap') { if (isArena()) arenaSnap(m); return; }
  arenaClient(m);
};
$('botsBtn').onclick = () => {
  if (net) return;
  audioInit(); $('pname').value = skin.name; myName();
  net = { host: true, solo: true, code: 'BOTS', conns: {}, players: {}, me: 'h', peer: { destroy() {} } };
  net.players.h = { id: 'h', name: skin.name, skin: { ...skin }, ready: true };
  $('omode').value = 2; $('omap').value = MAPS.findIndex(m => m.name === 'Battlefield'); netMsg(''); state = 'lobby'; show('lobby'); drawLobby();
};

// ---------- starting ----------
const arenaStartHost = hostStart;
hostStart = function () {
  const mode = +$('omode').value;
  if (!net || !net.host) return;
  if (!ARENA[mode]) return arenaStartHost();
  const players = JSON.parse(JSON.stringify(net.players));
  if (!Object.values(players).every(p => p.ready)) return;
  const bots = Math.min(+$('obots').value, MAXP - Object.keys(players).length);
  for (let i = 1; i <= bots; i++) players['bot' + i] = { id: 'bot' + i, bot: true, name: 'Bot ' + i, ready: true, skin: { hoodie: i + 1, tone: i % TONES.length, eyes: i % 7, hat: i % 6, mouth: i % 4 } };
  if (Object.keys(players).length < 2) return;
  const ids = Object.keys(players).sort(() => Math.random() - 0.5), count = [0, 0];
  if (mode === 5) { const first = ids[Math.random() * ids.length | 0]; ids.forEach(id => players[id].team = id === first ? 1 : 0); }
  else {
    for (const id of ids) if (players[id].team === 0 || players[id].team === 1) count[players[id].team]++; else players[id].team = null;
    ids.sort((a, b) => !!players[a].bot - !!players[b].bot);
    for (const id of ids) if (players[id].team === null) { const t = count[0] <= count[1] ? 0 : 1; players[id].team = t; count[t]++; }
  }
  const m = { t: 'start', seed: 1 + Math.random() * 1e8 | 0, ff: $('ff').checked, map: +$('omap').value, mode, seeker: null, diff: cfg.diff, players };
  broadcast(m); startWorld(m);
  Object.keys(G.p).forEach(spawn);
};
function cellsFrom(score) { return floorCells.slice().sort((a, b) => score(a) - score(b)); }
function dress(id) {  // the colour of a player shows their side
  const s = { ...net.players[id].skin, name: net.players[id].name }, team = G.p[id].team;
  if (zombie(id)) return { ...s, hoodie: 5, tone: 4, eyes: 3, mouth: 7, top: 1 };
  if (ARENA[G.arena].teams) { s.hoodie = TEAM_HOODIE[team]; s.top = 0; }
  return s;
}
function redress(id) {
  const r = remotes[id]; if (!r) return;
  level.remove(r.a); r.a = makeAvatar(dress(id), true); r.a.userData.gun.visible = !zombie(id); level.add(r.a);
}
function nameTags() {  // friends can be read through walls, enemies cannot
  for (const [id, r] of Object.entries(remotes)) r.a.children.forEach(o => { if (o.isSprite) o.material.depthTest = !ARENA[G.arena].teams || G.p[id].team !== G.p[net.me].team; });
}
const arenaStart = startWorld;
startWorld = function (m) {
  arenaStart(m);
  if (!ARENA[m.mode]) return;
  G.arena = m.mode; G.timer = ARENA[m.mode].time; G.score = [0, 0]; G.owner = -1; G.medT = {}; G.bots = {};
  sheets.concat(fakes, plates, pickups.filter(o => o.userData.kind !== 'med'), floorCoins, batteries).forEach(o => o.visible = false);
  locks.forEach(o => { o.visible = false; o.userData.done = true; o.userData.r = 0; o.position.set(-99, 0, -99); });
  door.visible = false; caster.visible = false; M.mode = 'gone';
  for (const [id, p] of Object.entries(G.p)) { Object.assign(p, { team: m.players[id].team || 0, kills: 0, deaths: 0, life: 0, dead: false, safe: 0 }); if (id !== net.me) redress(id); }
  nameTags();
  const bases = [cellsFrom(c => c[0] + c[1]), cellsFrom(c => -c[0] - c[1])];
  G.spawns = bases.map(list => list.slice(0, 10));
  const mid = cellsFrom(c => Math.hypot(c[0] - N / 2, c[1] - N / 2))[0];
  G.hill = { x: center(mid[0]), z: center(mid[1]) };
  G.flags = G.arena === 4 ? [0, 1].map(t => {
    const [x, z] = bases[t][0], g = new THREE.Group(), paint = new THREE.MeshBasicMaterial({ color: TEAM_COLOR[t] });
    g.add(box(0.08, 2.4, 0.08, mat(0xcccccc), 0, 1.2, 0), box(0.8, 0.5, 0.04, paint, 0.42, 2.1, 0)); level.add(g);
    return { o: g, home: { x: center(x), z: center(z) }, x: center(x), z: center(z), carrier: null, idle: 0 };
  }) : [];
  G.ring = null;
  if (G.arena === 6) { G.ring = new THREE.Mesh(new THREE.TorusGeometry(3, 0.09, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffffff })); G.ring.rotation.x = Math.PI / 2; G.ring.position.set(G.hill.x, 0.1, G.hill.z); level.add(G.ring); }
  Object.assign(P, { gun: m.mode === 5 ? 0 : 1, clips: GUNS.map(g => g.clip), life: 0, weapon: 0, bananas: 0, reloading: 0, hit: 0 });
  selfA.visible = false; showWeapon(); drawBar();
  $('radar').style.display = 'block';
  say({ 2: 'WAR! Shoot the other team.', 3: 'Everyone for themselves!', 4: 'Steal the enemy flag and bring it home.', 5: 'Survive the zombies for 3 minutes!', 6: 'Hold the circle in the middle.' }[m.mode], 5);
};
const arenaEnd = endWorld;
endWorld = function () { arenaEnd(); fireHeld = false; $('radar').style.display = 'none'; };

// ---------- host rules ----------
function spawn(id) {
  const p = G.p[id], enemies = living().filter(([o]) => foes(id, o));
  const list = G.arena === 3 || G.arena === 7 || (G.arena === 5 && G.timer < ARENA[5].time - 2) ? floorCells : G.spawns[p.team];
  let best = list[0], far = -1;
  for (let i = 0; i < 14; i++) {
    const c = list[Math.random() * list.length | 0], d = Math.min(99, ...enemies.map(([, q]) => Math.hypot(center(c[0]) - q.x, center(c[1]) - q.z)));
    if (d > far) { far = d; best = c; }
  }
  const x = center(best[0]) + Math.random() - 0.5, z = center(best[1]) + Math.random() - 0.5;
  Object.assign(p, { x, z, dead: false, hp: p.maxHp || (zombie(id) ? 160 : 100), safe: 2, life: p.life + 1 });
  if (G.bots[id]) G.bots[id] = null;
  fx({ k: 'spawn', id, x, z, life: p.life, yaw: Math.atan2(x - G.hill.x, z - G.hill.z) });
}
function damage(id, dmg, by) {
  const p = G.p[id]; if (!p || p.dead || p.safe > 0 || G.over) return;
  const hitter = G.p[by];
  if (hitter && hitter.buff === 'power' && by !== id) dmg *= 2;
  if (p.buff === 'shield') dmg *= 0.4;
  p.hp = Math.max(0, Math.round(p.hp - dmg));
  if (p.hp) return fx({ k: 'ahurt', id, by });
  p.dead = true; p.deaths++; p.respawn = p.foe ? 1e9 : G.arena === 5 ? 3 : G.arena >= 8 ? 8 : 4; p.buff = null;
  const killer = G.p[by];
  if (killer && by !== id && foes(by, id)) { killer.kills++; if (G.arena === 2) G.score[killer.team]++; }
  G.flags.forEach((f, team) => { if (f.carrier === id) { f.carrier = null; f.idle = 12; fx({ k: 'flag', what: 'dropped', team, id }); } });
  fx({ k: 'akill', id, by });
  if (G.arena === 5 && p.team === 0 && killer && killer.team === 1) { p.team = 1; fx({ k: 'infect', id }); }
}
function arenaShot(id, w, yaw) {
  const p = G.p[id], gun = GUNS[w], ends = [], hits = new Map();
  if (!gun || p.dead || zombie(id) || G.over || p.cool > 0) return;
  p.cool = gun.cool * 0.8; p.safe = 0;
  for (let i = 0; i < gun.pellets; i++) {
    const a = yaw + (gun.pellets > 1 ? (i - 3) * gun.spread : (Math.random() - 0.5) * gun.spread), dx = -Math.sin(a), dz = -Math.cos(a);
    let reach = 0; while (reach < gun.range && !wall(toCell(p.x + dx * (reach + 0.25)), toCell(p.z + dz * (reach + 0.25)))) reach += 0.25;
    let best = reach, who = null;
    for (const [oid, q] of living()) if (oid !== id && (G.ff || foes(id, oid))) { const t = rayHit(p.x, p.z, dx, dz, q.x, q.z, 0.45); if (t < best) { best = t; who = oid; } }
    if (who) hits.set(who, (hits.get(who) || 0) + (gun.pellets > 1 ? gun.dmg * Math.max(0.3, 1 - best / 20) : gun.dmg));
    if (i % 3 === 0) ends.push([p.x + dx * best, p.z + dz * best]);
  }
  fx({ k: 'ashot', id, w, x: p.x, z: p.z, ends });
  for (const [who, dmg] of hits) damage(who, dmg, id);
}
function botThink(id, dt) {
  const p = G.p[id], b = G.bots[id] || (G.bots[id] = { path: [], repath: 0, wait: 0, gun: Math.random() < 0.7 ? 1 : 0, side: 1, sideT: 0, clip: 0 });
  b.repath -= dt; b.sideT -= dt;
  const enemies = living().filter(([o]) => foes(id, o)).map(([o, q]) => ({ id: o, q, d: Math.hypot(q.x - p.x, q.z - p.z) })).sort((a, c) => a.d - c.d);
  const seen = enemies.find(e => e.d < 22 && e.q.safe <= 0 && canSee(p.x, p.z, e.q.x, e.q.z));
  const carrying = G.flags.findIndex(f => f.carrier === id);
  const move = (dx, dz, speed) => {
    const nx = p.x + dx * speed * dt, nz = p.z + dz * speed * dt;
    if (!wall(toCell(nx), toCell(p.z))) p.x = nx;
    if (!wall(toCell(p.x), toCell(nz))) p.z = nz;
  };
  let goal = null;
  if (G.arena === 4) goal = carrying >= 0 ? G.flags[p.team].home : G.flags[p.team].carrier ? G.p[G.flags[p.team].carrier] : G.flags[1 - p.team];
  else if (G.arena === 6) goal = Math.hypot(p.x - G.hill.x, p.z - G.hill.z) > 2 ? G.hill : null;
  else if (enemies[0] && !(G.arena === 5 && p.team === 0)) goal = enemies[0].q;
  if (G.arena === 5 && p.team === 0 && (!b.roam || Math.hypot(b.roam.x - p.x, b.roam.z - p.z) < 2 || (enemies[0] && enemies[0].d < 7 && b.repath <= 0))) {
    const far = cellsFrom(() => Math.random()).slice(0, 8).sort((a, c) => (enemies[0] ? Math.hypot(center(c[0]) - enemies[0].q.x, center(c[1]) - enemies[0].q.z) - Math.hypot(center(a[0]) - enemies[0].q.x, center(a[1]) - enemies[0].q.z) : 0))[0];
    b.roam = { x: center(far[0]), z: center(far[1]) }; b.path = [];
  }
  if (G.arena === 5 && p.team === 0) goal = b.roam;
  let fighting = false;
  if (seen && !zombie(id)) {
    const aim = Math.atan2(p.x - seen.q.x, p.z - seen.q.z);
    p.yaw = aim;
    b.wait += dt;
    if (b.wait > 0.7 - cfg.diff * 0.2 && p.cool <= 0) {
      const miss = (Math.random() - 0.5) * (0.24 - cfg.diff * 0.07);
      arenaShot(id, b.gun, aim + miss);
      p.cool = GUNS[b.gun].cool * (b.gun ? 1.8 : 1.3) + (++b.clip % 8 === 0 ? 1.4 : 0);
    }
    if (carrying < 0 && G.arena !== 6) {  // keep moving while shooting
      fighting = true;
      if (b.sideT <= 0) { b.side = -b.side; b.sideT = 0.6 + Math.random(); }
      move(Math.cos(aim) * b.side, -Math.sin(aim) * b.side, 1.6);
      if (seen.d > 8 || (b.gun === 0 && seen.d > 4)) move((seen.q.x - p.x) / seen.d, (seen.q.z - p.z) / seen.d, 2.2);
    }
  } else b.wait = Math.max(0, b.wait - dt * 0.5);
  if (!fighting && goal) {
    if (zombie(id) && seen && seen.d < 4) b.path = [];
    else if (b.repath <= 0) { b.path = path([toCell(p.x), toCell(p.z)], [toCell(goal.x), toCell(goal.z)]); b.repath = 0.6 + Math.random() * 0.4; }
    const next = b.path.length ? { x: center(b.path[0][0]), z: center(b.path[0][1]) } : goal;
    const d = Math.hypot(next.x - p.x, next.z - p.z);
    if (d < 0.25) b.path.shift();
    else { move((next.x - p.x) / d, (next.z - p.z) / d, p.speed || (zombie(id) ? 3.7 + cfg.diff * 0.3 : 3.1)); if (!seen) p.yaw = Math.atan2(p.x - next.x, p.z - next.z); }
  }
}
function flagRules(dt) {
  G.flags.forEach((f, team) => {
    if (f.carrier) {
      const c = G.p[f.carrier];
      if (!c) { f.carrier = null; f.idle = 12; return; }
      f.x = c.x; f.z = c.z;
      const own = G.flags[c.team];
      if (!own.carrier && own.x === own.home.x && own.z === own.home.z && Math.hypot(c.x - own.home.x, c.z - own.home.z) < 1.8) {
        G.score[c.team]++; fx({ k: 'flag', what: 'scored', team, id: f.carrier }); f.carrier = null; Object.assign(f, f.home);
      }
      return;
    }
    const away = f.x !== f.home.x || f.z !== f.home.z;
    if (away && (f.idle -= dt) <= 0) { Object.assign(f, f.home); fx({ k: 'flag', what: 'returned', team }); return; }
    for (const [id, p] of living()) if (Math.hypot(p.x - f.x, p.z - f.z) < 1.4) {
      if (p.team !== team) { f.carrier = id; fx({ k: 'flag', what: 'taken', team, id }); return; }
      if (away) { Object.assign(f, f.home); fx({ k: 'flag', what: 'returned', team }); return; }
    }
  });
}
function arenaTick(dt) {
  G.t += dt; G.timer -= dt;
  const rule = ARENA[G.arena];
  for (const [id, p] of Object.entries(G.p)) {
    p.cool = Math.max(0, (p.cool || 0) - dt); p.safe = Math.max(0, p.safe - dt);
    if (p.dead) { if ((p.respawn -= dt) <= 0) { spawn(id); redress(id); } continue; }
    if (net.players[id] && net.players[id].bot) botThink(id, dt);
    if (zombie(id)) for (const [oid, q] of living()) if (q.team === 0 && p.cool <= 0 && Math.hypot(q.x - p.x, q.z - p.z) < 1.2) { p.cool = 0.9; damage(oid, p.bite || 55, id); }
  }
  pickups.forEach((o, i) => {
    if (o.userData.kind !== 'med') return;
    if (!o.visible) { if ((G.medT[i] -= dt) <= 0) o.visible = true; return; }
    const who = living().find(([id, p]) => p.hp < 100 && !zombie(id) && Math.hypot(p.x - o.position.x, p.z - o.position.z) < 1);
    if (who) { who[1].hp = Math.min(100, who[1].hp + 40); o.visible = false; G.medT[i] = 15; fx({ k: 'med', id: who[0] }); }
  });
  if (G.arena === 4) flagRules(dt);
  if (G.arena === 6) {
    const inside = new Set(living().filter(([, p]) => Math.hypot(p.x - G.hill.x, p.z - G.hill.z) < 3).map(([, p]) => p.team));
    G.owner = inside.size === 1 ? [...inside][0] : -1;
    if (G.owner >= 0) G.score[G.owner] += dt;
  }
  let winner = null;
  if (rule.win) winner = rule.win(dt);
  else if (G.arena === 5) {
    const all = Object.values(G.p), humans = all.filter(p => p.team === 0).length;
    if (!humans) winner = { team: 1 };
    else if (G.timer <= 0 || humans === all.length) winner = { team: 0 };
  } else if (G.arena === 3) {
    const best = Object.entries(G.p).sort((a, b) => b[1].kills - a[1].kills)[0];
    if (best && (best[1].kills >= rule.goal || G.timer <= 0)) winner = { id: best[0] };
  } else if (Math.max(...G.score) >= rule.goal || G.timer <= 0) winner = { team: G.score[0] === G.score[1] ? -1 : G.score[0] > G.score[1] ? 0 : 1 };
  if (winner) {
    G.over = true;
    const board = Object.entries(G.p).filter(([, p]) => !p.foe).sort((a, b) => b[1].kills - a[1].kills).map(([id, p]) => `${nameOf(id)} ${p.kills}/${p.deaths}`);
    return fx({ k: 'aend', mode: G.arena, ...winner, teams: Object.fromEntries(Object.entries(G.p).map(([id, p]) => [id, p.team])), board });
  }
  if ((G.sent -= dt) <= 0) {
    G.sent = 0.1;
    broadcast({ t: 'asnap', p: G.p, s: G.score, tm: G.timer, o: G.owner, k: pickups.map(o => +o.visible), f: G.flags.map(f => [f.x, f.z, f.carrier]), u: (G.orbs || []).map(o => +o.o.visible), ball: G.ball ? [G.ball.x, G.ball.z] : 0 });
  }
}
function arenaSnap(m) {
  for (const [id, p] of Object.entries(m.p)) {
    if (!G.p[id]) continue;
    const keep = id === net.me ? { x: P.x, z: P.z, yaw: P.yaw, run: P.running, light: P.light } : {};
    Object.assign(G.p[id], p, keep);
  }
  G.score = m.s; G.timer = m.tm; G.owner = m.o;
  pickups.forEach((o, i) => o.visible = !!m.k[i]);
  m.f.forEach(([x, z, carrier], i) => G.flags[i] && Object.assign(G.flags[i], { x, z, carrier }));
}
const arenaTickBase = hostTick;
hostTick = function (dt) { if (!isArena()) return arenaTickBase(dt); if (!G.over) arenaTick(dt); };
const arenaAction = hostAction;
hostAction = function (id, m) {
  if (!isArena()) return arenaAction(id, m);
  const p = G.p[id]; if (!p) return;
  if (m.t === 'pos') { if (!p.dead && m.life === p.life) Object.assign(p, { x: +m.x, z: +m.z, yaw: +m.yaw, light: !!m.light, run: !!m.run }); }
  else if (m.t === 'afire') arenaShot(id, m.w | 0, +m.yaw);
  else if (m.t === 'ping') arenaAction(id, m);
};

// ---------- what everyone sees ----------
let tracers = [];
const teamName = t => t ? 'Blue' : 'Red';
const arenaEffect = effect;
effect = function (m) {
  if (!isArena()) return arenaEffect(m);
  const mine = m.id === net.me, p = G.p[m.id];
  if (m.k === 'spawn') {
    if (p) Object.assign(p, { x: m.x, z: m.z, dead: false, life: m.life });
    if (mine) { Object.assign(P, { x: m.x, z: m.z, yaw: m.yaw, pitch: 0, life: m.life, clips: GUNS.map(g => g.clip), cool: 0, reloading: 0, sta: 1 }); clearInput(); }
    const r = remotes[m.id]; if (r) { r.x = m.x; r.z = m.z; }
  } else if (m.k === 'ashot') {
    play('shot', m.id === net.me ? (m.w === 1 ? 0.5 : 1) : volAt(m.x, m.z, 40) * 0.7, m.w === 1 ? 1.7 : m.w === 2 ? 0.7 : 1);
    if (m.id === net.me) kick = m.w === 1 ? 0.4 : 1; else if (remotes[m.id]) remotes[m.id].flash = 0.08;
    const paint = new THREE.MeshBasicMaterial({ color: 0xffd860, fog: false });
    for (const [x, z] of m.ends) {
      const len = Math.max(0.1, Math.hypot(x - m.x, z - m.z) - 0.8), o = box(0.025, 0.025, len, paint, 0, 0, 0);
      o.position.set(x - (x - m.x) / (len + 0.8) * len / 2, 1.3, z - (z - m.z) / (len + 0.8) * len / 2); o.rotation.y = Math.atan2(x - m.x, z - m.z); level.add(o); tracers.push({ o, t: 0.07 });
    }
    muzzle.position.set(m.x, 1.4, m.z); muzzle.intensity = 2;
  } else if (m.k === 'ahurt') { if (mine) { red = 0.5; tone(110, 0.2, 0.5, 'sawtooth', 50); } else if (m.by === net.me) tone(1500, 0.05, 0.3, 'square'); }
  else if (m.k === 'akill') {
    if (p) { p.dead = true; p.hp = 0; p.respawn = p.foe ? 1e9 : G.arena === 5 ? 3 : G.arena >= 8 ? 8 : 4; }
    if (mine) { red = 1; tone(90, 0.7, 0.6, 'sawtooth', 40); if (cfg.vib && navigator.vibrate) navigator.vibrate(250); }
    if (m.by === net.me && !mine) { earn(3); tone(900, 0.15, 0.35, 'square', 1800); }
    say(`${nameOf(m.by)} got ${nameOf(m.id)}`, 2);
  } else if (m.k === 'infect') {
    if (p) p.team = 1;
    if (mine) { P.gun = 0; showWeapon(); drawBar(); say('You are a zombie now. Bite them!', 4); } else redress(m.id);
    nameTags(); play('growl', 0.6);
  } else if (m.k === 'flag') {
    const who = m.id ? nameOf(m.id) : teamName(m.team);
    say({ taken: `${who} took the ${teamName(m.team)} flag!`, dropped: `The ${teamName(m.team)} flag was dropped.`, returned: `The ${teamName(m.team)} flag is back home.`, scored: `${who} scored!` }[m.what], 3);
    tone(m.what === 'scored' ? 700 : 500, 0.3, 0.35, 'triangle', m.what === 'scored' ? 1400 : 300);
  } else if (m.k === 'med') { if (mine) { tone(600, 0.2, 0.3, 'sine', 1200); say('+40 health', 1.5); } }
  else if (m.k === 'aend') arenaOver(m);
  else arenaEffect(m);
};
function arenaOver(m) {
  const won = m.id ? m.id === net.me : m.teams[net.me] === m.team;
  const title = m.mode === 8 || m.mode === 9 ? (m.team ? 'The monsters win!' : 'You beat the monsters!') : m.id ? `${nameOf(m.id)} wins!` : m.mode === 5 ? (m.team ? 'The zombies win!' : 'The survivors win!') : m.team < 0 ? 'A draw.' : `${teamName(m.team)} team wins!`;
  endWorld();
  if (won) { earn(30); play('creak', 0.8); } else play('laugh', 0.6);
  for (const [id, p] of Object.entries(net.players)) if (p.bot) delete net.players[id]; else p.ready = !!net.solo;
  state = 'lobby'; show('lobby');
  if (net.host) pushLobby(); else drawLobby();
  netMsg(`${title}\n${m.board.join('  |  ')}`);
}
$('lobbymsg').style.whiteSpace = 'pre-line';

// ---------- controls ----------
let fireHeld = false;
const arenaFire = fire;
fire = function () {
  if (!isArena()) return arenaFire();
  if (state !== 'online' || P.down || P.cool > 0 || P.reloading > 0 || zombie(net.me)) return;
  if (!P.clips[P.gun]) return reload();
  const gun = GUNS[P.gun];
  P.clips[P.gun]--; P.cool = gun.cool;
  act({ t: 'afire', w: P.gun, yaw: P.yaw });
};
const arenaReload = reload;
reload = function () {
  if (!isArena()) return arenaReload();
  if (P.down || P.reloading > 0 || P.clips[P.gun] === GUNS[P.gun].clip || zombie(net.me)) return;
  P.reloading = GUNS[P.gun].reload; P.reloadGun = P.gun; tone(200, 0.08, 0.4, 'square', 90);
};
function nextGun() { if (!isArena() || zombie(net.me) || G.arena === 7) return; P.gun = (P.gun + 1) % GUNS.length; P.reloading = 0; P.cool = 0.3; drawBar(); say(GUNS[P.gun].name, 1.2); tone(500, 0.06, 0.2, 'square'); }
const oldSwap = FUN_KEYS.KeyC;
FUN_KEYS.KeyC = () => isArena() ? nextGun() : oldSwap();
for (const k of ['KeyB', 'KeyZ', 'KeyX']) { const old = FUN_KEYS[k]; FUN_KEYS[k] = () => { if (!isArena()) old(); }; }
const arenaBar = drawBar;
drawBar = function () {
  if (!isArena()) return arenaBar();
  G.barGhost = !!out();
  $('funbar').innerHTML = ''; $('funbar').style.display = 'flex';
  for (const [label, k, fn] of [...(zombie(net.me) ? [] : [[GUNS[P.gun].name, 'C', nextGun]]), ['Dance', 'T', dance]]) {
    const b = document.createElement('button');
    b.innerHTML = `<span>${label}</span>${isTouch ? '' : ` [${k}]`}`;
    b.onpointerdown = e => { e.preventDefault(); fn(); };
    $('funbar').appendChild(b);
  }
};
$('oFire').addEventListener('pointerdown', () => fireHeld = true);
['pointerup', 'pointercancel', 'pointerleave'].forEach(n => $('oFire').addEventListener(n, () => fireHeld = false));
renderer.domElement.addEventListener('mousedown', () => { if (document.pointerLockElement) fireHeld = true; });
addEventListener('mouseup', () => fireHeld = false);
addEventListener('keydown', e => { if (e.code === 'Space') fireHeld = true; });
addEventListener('keyup', e => { if (e.code === 'Space') fireHeld = false; });

const arenaNearby = onlineNearby;
onlineNearby = function () { return isArena() ? null : arenaNearby(); };
const arenaFrame = onlineFrame;
onlineFrame = function (dt) {
  if (isArena()) {
    scareIn = 30; P.bat = 1; if (zombie(net.me)) { P.sta = 1; P.tired = false; }
    if (P.reloading > 0 && (P.reloading -= dt) <= 0) { P.clips[P.reloadGun] = GUNS[P.reloadGun].clip; tone(320, 0.08, 0.4, 'square', 150); }
    if (fireHeld && GUNS[P.gun].auto) fire();
  }
  arenaFrame(dt);
  if (!isArena()) return;
  if (!net.host) G.timer = Math.max(0, G.timer - dt);
  for (const [id, r] of Object.entries(remotes)) { const p = G.p[id]; if (p) { r.a.visible = !p.dead; if (zombie(id)) r.a.userData.arms.forEach(a => a.rotation.x = -1.5); } }
  tracers = tracers.filter(t => { if ((t.t -= dt) > 0) return true; level.remove(t.o); return false; });
  G.flags.forEach(f => { const c = f.carrier; f.o.visible = c !== net.me; f.o.position.set(f.x + (c ? 0.3 : 0), c ? 0.3 : 0, f.z); });
  if (G.ring) G.ring.material.color.set(G.owner < 0 ? '#ffffff' : TEAM_COLOR[G.owner]);
  if (V && ARENA[G.arena].teams) for (const [id, l] of Object.entries(V.links)) if (G.p[id] && G.p[id].team === G.p[net.me].team) setVoice(l, 1, 9000, 0, 0);
  drawRadar();
};
function drawRadar() {
  const c = $('radar').getContext('2d'), s = 220 / N, mine = G.p[net.me];
  c.fillStyle = '#0b0807'; c.fillRect(0, 0, 220, 220); c.fillStyle = '#5a4e42';
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (!map[z][x]) c.fillRect(x * s, z * s, s + 0.5, s + 0.5);
  const spot = (x, z, color, r) => { c.fillStyle = color; c.beginPath(); c.arc(x / CELL * s, z / CELL * s, r, 0, 7); c.fill(); };
  if (G.arena === 6) spot(G.hill.x, G.hill.z, G.owner < 0 ? '#ddd' : TEAM_COLOR[G.owner], 11);
  G.flags.forEach((f, t) => { c.fillStyle = TEAM_COLOR[t]; c.fillRect(f.x / CELL * s - 7, f.z / CELL * s - 7, 14, 14); });
  if (ARENA[G.arena].teams) for (const [id, p] of living()) if (id !== net.me && p.team === mine.team) spot(p.x, p.z, TEAM_COLOR[p.team], 5);
  c.save(); c.translate(P.x / CELL * s, P.z / CELL * s); c.rotate(-P.yaw); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 8); c.lineTo(-7, 8); c.fill(); c.restore();
}
const arenaHud = drawOnlineHud;
drawOnlineHud = function (dt, near, dist) {
  arenaHud(dt, near, dist);
  if (!isArena()) return;
  const me = G.p[net.me], t = Math.max(0, Math.ceil(G.timer)), clock = `${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`;
  const all = Object.values(G.p);
  $('goal').textContent = G.arena === 3 ? `Kills ${me.kills}/${ARENA[3].goal}  ${clock}`
    : G.arena === 5 ? `Humans ${all.filter(p => !p.team).length}  Zombies ${all.filter(p => p.team).length}  ${clock}`
    : `Red ${Math.floor(G.score[0])} - ${Math.floor(G.score[1])} Blue  ${clock}`;
  $('rooks').textContent = zombie(net.me) ? `♥ ${me.hp}` : `♥ ${me.hp}   ● ${P.reloading > 0 ? '...' : P.clips[P.gun] + '/' + GUNS[P.gun].clip}`;
  $('rooks').style.color = ARENA[G.arena].teams ? TEAM_COLOR[me.team] : '';
  $('team').innerHTML = Object.entries(G.p).sort((a, b) => b[1].kills - a[1].kills).map(([id, p]) => `<div style="color:${ARENA[G.arena].teams ? TEAM_COLOR[p.team] : '#eee'}">${esc(nameOf(id))} <i>${p.kills}/${p.deaths}</i></div>`).join('');
  $('prompt').textContent = me.dead ? `Back in ${Math.max(1, Math.ceil(me.respawn || 0))}` : '';
  $('oWatch').style.display = 'none'; $('arrow').style.display = 'none';
  $('fear').style.opacity = me.dead ? 0.7 : red;
  gunModel.visible = !me.dead && !zombie(net.me);
  if (!!out() !== G.barGhost) drawBar();
};
const arenaCamera = onlineCamera;
onlineCamera = function () {
  if (!isArena()) return arenaCamera();
  const me = G.p[net.me];
  camera.position.set(P.x, me.dead ? 0.45 : 1.65 + Math.sin(P.bob) * 0.05, P.z);
  camera.rotation.set(P.pitch, P.yaw, me.dead ? 0.5 : 0);
  ambient.intensity = 1.5 * cfg.bright;
};

// ---------- microphone test (stays on this device) ----------
$('testBtn').onclick = async () => {
  audioInit();
  const put = t => $('testOut').textContent = t;
  put('Testing...');
  try {
    const s = await openMic(), meter = ac.createAnalyser(); meter.fftSize = 512; ac.createMediaStreamSource(s).connect(meter);
    put('Speak now...');
    ac.resume();
    const name = s.getAudioTracks()[0].label, level = $('testLevel');
    let top = 0; for (let i = 0; i < 40; i++) { await new Promise(r => setTimeout(r, 100)); const now = loudness(meter); top = Math.max(top, now); level.textContent = '▮'.repeat(Math.min(20, Math.round(now * 150))) || '▯'; }
    level.textContent = name;
    put(top > 0.012 ? 'The mic hears you.' : 'The mic is silent. Check that no other app is using it.');
    s.getTracks().forEach(t => t.stop());
  } catch (e) { put(`Mic failed: ${micError(e)}`); }
};

Object.assign(AR, {
  'War (teams)': 'حرب (فريقين)', 'Free for all': 'كل واحد لنفسه', 'Capture the flag': 'خطف العلم', 'Zombie infection': 'عدوى الزومبي', 'King of the hill': 'ملك التل', 'Bots': 'بوتات',
  'Play against bots': 'العب ضد البوتات', 'Test microphone': 'افحص المايك', 'Speak now...': 'اتكلم دلوقتي...', 'The mic hears you.': 'المايك سامعك.', 'The mic is silent. Check that no other app is using it.': 'المايك ساكت. اتأكد إن مفيش برنامج تاني مستخدمه.', 'Your team: Red': 'فريقك: الأحمر', 'Your team: Blue': 'فريقك: الأزرق', 'Your team: Auto': 'فريقك: تلقائي', 'Battlefield': 'ساحة الحرب',
  'Play against bots. No internet needed.': 'العب ضد البوتات من غير نت.', 'Rifle': 'رشاش', 'Sniper': 'قناصة', 'WAR! Shoot the other team.': 'حرب! اضرب الفريق التاني.', 'Everyone for themselves!': 'كل واحد لنفسه!',
  'Steal the enemy flag and bring it home.': 'اخطف علم العدو ورجّعه قاعدتك.', 'Survive the zombies for 3 minutes!': 'اصمدوا قدام الزومبي 3 دقايق!', 'Hold the circle in the middle.': 'سيطروا على الدايرة اللي في النص.',
  'You are a zombie now. Bite them!': 'بقيت زومبي. عضّهم!', '+40 health': '+40 صحة', 'The zombies win!': 'الزومبي كسبوا!', 'The survivors win!': 'الناجيين كسبوا!', 'A draw.': 'تعادل.', 'Testing...': 'بنفحص...'
});
AR_RULES.push(
  [/^Red (\d+) - (\d+) Blue  (\S+)$/, m => `أحمر ${m[1]} - ${m[2]} أزرق  ${m[3]}`], [/^Kills (\S+)  (\S+)$/, m => `قتلات ${m[1]}  ${m[2]}`], [/^Humans (\d+)  Zombies (\d+)  (\S+)$/, m => `بشر ${m[1]}  زومبي ${m[2]}  ${m[3]}`],
  [/^Mic failed: (.*)$/, m => `المايك مش شغال: ${m[1]}`],
  [/^Back in (\d+)$/, m => `راجع بعد ${m[1]}`], [/^(.*) got (.*)$/, m => `${m[1]} وقّع ${m[2]}`],
  [/^(.*) took the (Red|Blue) flag!$/, m => `${m[1]} خطف العلم ${m[2] === 'Red' ? 'الأحمر' : 'الأزرق'}!`], [/^The (Red|Blue) flag (was dropped|is back home)\.$/, m => `العلم ${m[1] === 'Red' ? 'الأحمر' : 'الأزرق'} ${m[2] === 'was dropped' ? 'وقع' : 'رجع مكانه'}.`],
  [/^(.*) scored!$/, m => `${m[1]} جاب نقطة!`],
  [/^(Red|Blue) team wins!\n([\s\S]*)$/, m => `الفريق ${m[1] === 'Red' ? 'الأحمر' : 'الأزرق'} كسب!\n${m[2]}`], [/^(.*) wins!\n([\s\S]*)$/, m => `${m[1]} كسب!\n${m[2]}`],
  [/^(The zombies win!|The survivors win!|A draw\.)\n([\s\S]*)$/, m => `${tr(m[1])}\n${m[2]}`]);
translateNode(document.body);
