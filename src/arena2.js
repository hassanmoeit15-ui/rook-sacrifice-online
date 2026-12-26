// ========== more gameplay: gun game, horde, boss fight, grenades, power-ups, kill streaks ==========
const LADDER = [1, 0, 3, 2, 1, 0, 3, 2], WAVES = 5;
const humans = () => Object.values(G.p).filter(p => !p.foe);
const monsters = () => Object.entries(G.p).filter(([, p]) => p.foe);
const wiped = () => humans().every(p => p.dead) || G.timer <= 0;
function wake(id, hp, speed, bite) {
  Object.assign(G.p[id], { maxHp: hp, speed, bite, respawn: 1e9 });
  spawn(id);
}
Object.assign(ARENA, {
  7: { name: 'Gun game', teams: false, time: 360, goal: LADDER.length, win() {
    for (const [id, b] of Object.entries(G.bots)) if (b) b.gun = LADDER[Math.min(G.p[id].kills, LADDER.length - 1)];
    const best = Object.entries(G.p).sort((a, b) => b[1].kills - a[1].kills)[0];
    return best && (best[1].kills >= LADDER.length || G.timer <= 0) ? { id: best[0] } : null;
  } },
  8: { name: 'Zombie horde (co-op)', teams: true, time: 600, goal: 0, win(dt) {
    if (wiped()) return { team: 1 };
    if (monsters().some(([, p]) => !p.dead)) return null;
    if (G.wave === WAVES) return { team: 0 };
    if (G.rest === undefined || G.rest === null) G.rest = G.wave ? 6 : 3;
    if ((G.rest -= dt) > 0) return null;
    G.rest = null; G.wave++;
    const count = Math.min(12, 1 + G.wave * 2 + (humans().length >> 1));
    monsters().slice(0, count).forEach(([id]) => wake(id, 45 + G.wave * 15, 2.1 + G.wave * 0.25, 18 + G.wave * 2));
    humans().forEach(p => { if (p.dead) p.respawn = 0; });
    fx({ k: 'wave', n: G.wave });
    return null;
  } },
  9: { name: 'Boss fight (co-op)', teams: true, time: 360, goal: 0, win() {
    if (!G.wave) {
      G.wave = 1;
      wake('boss', 500 + 350 * humans().length, 2.9, 45);
      return null;
    }
    const boss = G.p.boss;
    if (!boss || boss.dead) return { team: 0 };
    if (wiped()) return { team: 1 };
    // he calls for help when hurt
    if (boss.hp < boss.maxHp * (G.wave === 1 ? 0.66 : 0.33) && G.wave < 3) {
      G.wave++;
      monsters().filter(([id, p]) => id !== 'boss' && p.dead).slice(0, 4).forEach(([id]) => wake(id, 60, 3, 15));
      fx({ k: 'summon' });
    }
    return null;
  } }
});
$('omode').insertAdjacentHTML('beforeend', [7, 8, 9].map(k => `<option value="${k}">${ARENA[k].name}</option>`).join(''));

const coopStart = hostStart;
hostStart = function () {
  const mode = +$('omode').value;
  if (!net || !net.host) return;
  if (mode !== 8 && mode !== 9) return coopStart();
  const players = JSON.parse(JSON.stringify(net.players));
  if (!Object.values(players).every(p => p.ready)) return;
  const friends = Math.min(+$('obots').value, MAXP - Object.keys(players).length);
  Object.values(players).forEach(p => p.team = 0);
  const bot = (id, name, team, extra) => players[id] = { id, bot: true, name, ready: true, team, skin: { hoodie: 2, tone: 1, eyes: 0, hat: 1, mouth: 0 }, ...extra };
  for (let i = 1; i <= friends; i++) bot('bot' + i, 'Bot ' + i, 0);
  if (mode === 9) bot('boss', 'The Caster', 1, { foe: true, boss: true });
  for (let i = 1; i <= (mode === 8 ? 12 : 4); i++) bot('z' + i, 'Zombie ' + i, 1, { foe: true });
  const m = { t: 'start', seed: 1 + Math.random() * 1e8 | 0, ff: false, map: +$('omap').value, mode, seeker: null, diff: cfg.diff, players };
  broadcast(m); startWorld(m);
  Object.keys(G.p).filter(id => !G.p[id].foe).forEach(spawn);
};
// co-op modes can be started alone
const coopLobby = drawLobby;
drawLobby = function () {
  coopLobby();
  if (net && net.host && +$('omode').value >= 8) $('goBtn').disabled = !Object.values(net.players).every(p => p.ready);
};

const coopRedress = redress;
redress = function (id) {
  if (!net.players[id] || !net.players[id].boss) return coopRedress(id);
  const r = remotes[id]; if (!r) return;
  level.remove(r.a); r.a = makeCaster(); r.a.scale.setScalar(1.15); r.a.userData.gun = new THREE.Object3D(); r.a.add(r.a.userData.gun); level.add(r.a);
};

// ---------- power-ups and grenades ----------
const ORBS = { speed: ['#ffe14d', 'SPEED!'], shield: ['#4dd2ff', 'SHIELD!'], power: ['#ff4dd2', 'DOUBLE DAMAGE!'] };
let bombs = [], booms = [], streaks = {};
const moreStart = startWorld;
startWorld = function (m) {
  moreStart(m);
  if (!ARENA[m.mode]) return;
  bombs = []; booms = []; streaks = {}; G.wave = 0; G.rest = null; G.orbT = [];
  for (const [id, p] of Object.entries(G.p)) {
    p.nades = 2;
    if (m.players[id].foe) Object.assign(p, { foe: true, boss: !!m.players[id].boss, dead: true, respawn: 1e9 });
  }
  const random = seeded(m.seed + 21);
  G.orbs = Array.from({ length: 5 }, (_, i) => {
    const type = Object.keys(ORBS)[i % 3], [x, z] = floorCells[random() * floorCells.length | 0];
    const o = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28), new THREE.MeshBasicMaterial({ color: ORBS[type][0] }));
    o.position.set(center(x), 0.9, center(z)); level.add(o); return { o, type };
  });
  drawBar();
  if (m.mode === 7) say('Every kill gives you the next weapon.', 5);
  if (m.mode === 8) say('Fight together. Survive 5 waves!', 4);
  if (m.mode === 9) say('Bring down The Caster together!', 5);
};
function throwNade(id, yaw) {
  const p = G.p[id];
  if (!p || p.dead || zombie(id) || G.over || !p.nades) return;
  p.nades--; p.safe = 0;
  const dx = -Math.sin(yaw), dz = -Math.cos(yaw);
  let d = 0; while (d < 10 && !wall(toCell(p.x + dx * (d + 0.5)), toCell(p.z + dz * (d + 0.5)))) d += 0.25;
  const bomb = { id, x: p.x + dx * d, z: p.z + dz * d, t: 1.2 };
  bombs.push(bomb); fx({ k: 'nade', id, x: p.x, z: p.z, tx: bomb.x, tz: bomb.z });
}
const moreAction = hostAction;
hostAction = function (id, m) { if (isArena() && m.t === 'nade') return throwNade(id, +m.yaw); moreAction(id, m); };
const moreSpawn = spawn;
spawn = function (id) { if (G.p[id]) { G.p[id].nades = 2; G.p[id].buff = null; } moreSpawn(id); };

const moreTick = arenaTick;
arenaTick = function (dt) {
  G.orbs.forEach((orb, i) => {
    if (!orb.o.visible) { if ((G.orbT[i] -= dt) <= 0) orb.o.visible = true; return; }
    const who = living().find(([id, p]) => !zombie(id) && Math.hypot(p.x - orb.o.position.x, p.z - orb.o.position.z) < 1);
    if (who) { who[1].buff = orb.type; who[1].buffT = 10; orb.o.visible = false; G.orbT[i] = 20; fx({ k: 'orb', id: who[0], type: orb.type }); }
  });
  for (const p of Object.values(G.p)) if (p.buff && (p.buffT -= dt) <= 0) p.buff = null;
  bombs = bombs.filter(b => {
    if ((b.t -= dt) > 0) return true;
    fx({ k: 'boom', x: b.x, z: b.z });
    for (const [oid, q] of living()) {
      const d = Math.hypot(q.x - b.x, q.z - b.z);
      if (d < 5 && canSee(b.x, b.z, q.x, q.z) && (oid === b.id || G.ff || foes(b.id, oid))) damage(oid, 130 * (1 - d / 6) * (oid === b.id ? 0.4 : 1), b.id);
    }
    return false;
  });
  moreTick(dt);
};
const moreSnap = arenaSnap;
arenaSnap = function (m) { moreSnap(m); if (m.u) G.orbs.forEach((orb, i) => orb.o.visible = !!m.u[i]); };

const moreEffect = effect;
effect = function (m) {
  if (!isArena()) return moreEffect(m);
  if (m.k === 'nade') {
    const o = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mat(0x2f5a22, { emissive: 0x335511 })); level.add(o);
    booms.push({ o, fly: true, t: 0, x: m.x, z: m.z, tx: m.tx, tz: m.tz }); tone(300, 0.2, 0.3, 'triangle', 700);
  } else if (m.k === 'boom') {
    const o = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff8a20, transparent: true, fog: false })); o.position.set(m.x, 1, m.z); level.add(o);
    booms.push({ o, t: 0 }); play('bang', Math.max(0.2, volAt(m.x, m.z, 45)), 0.8);
  } else if (m.k === 'orb') { if (m.id === net.me) { say(ORBS[m.type][1], 2); tone(500, 0.4, 0.4, 'triangle', 1500); } }
  else if (m.k === 'wave') { say(`Wave ${m.n} of ${WAVES}`, 3); play('growl', 0.8); }
  else if (m.k === 'summon') { say('He calls his zombies!', 3); play('laugh', 0.9); }
  else {
    moreEffect(m);
    if (m.k === 'akill' && G) {
      streaks[m.id] = 0;
      if (m.by !== m.id && G.p[m.by] && !G.p[m.by].foe) {
        const n = streaks[m.by] = (streaks[m.by] || 0) + 1;
        if (n === 3 || n === 5 || n === 8) { say(n === 3 ? `${nameOf(m.by)} is on fire!` : n === 5 ? `${nameOf(m.by)} is unstoppable!` : `${nameOf(m.by)} is a LEGEND!`, 3); tone(400, 0.5, 0.4, 'square', 1600); }
      }
    }
  }
};

// ---------- controls and drawing ----------
function nade() { if (isArena() && !P.down && !zombie(net.me) && G.p[net.me].nades > 0 && !(P.nadeCool > 0)) { P.nadeCool = 0.8; act({ t: 'nade', yaw: P.yaw }); } }
const oldBomb = FUN_KEYS.KeyB;
FUN_KEYS.KeyB = () => isArena() ? nade() : oldBomb();
const moreBar = drawBar;
drawBar = function () {
  moreBar();
  if (!isArena() || zombie(net.me) || !G.p[net.me]) return;
  const b = document.createElement('button');
  G.shownNades = G.p[net.me].nades;
  b.innerHTML = `<span>Grenade ${G.shownNades || 0}</span>${isTouch ? '' : ' [B]'}`;
  b.onpointerdown = e => { e.preventDefault(); nade(); };
  $('funbar').appendChild(b);
};
const moreMove = updatePlayer;
updatePlayer = function (dt) {
  const fast = state === 'online' && isArena() && G.p[net.me].buff === 'speed', x = P.x, z = P.z;
  moreMove(dt);
  if (!fast) return;
  const nx = P.x + (P.x - x) * 0.45, nz = P.z + (P.z - z) * 0.45, pad = v => v > 0 ? 0.4 : -0.4;
  if (!wall(toCell(nx + pad(P.x - x)), toCell(P.z))) P.x = nx;
  if (!wall(toCell(P.x), toCell(nz + pad(P.z - z)))) P.z = nz;
};
const moreFrame = onlineFrame;
onlineFrame = function (dt) {
  if (isArena()) {
    P.nadeCool = Math.max(0, (P.nadeCool || 0) - dt);
    if (G.arena === 7) { const gun = LADDER[Math.min(G.p[net.me].kills, LADDER.length - 1)]; if (P.gun !== gun) { P.gun = gun; P.reloading = 0; P.clips[gun] = GUNS[gun].clip; drawBar(); } }
  }
  moreFrame(dt);
  if (!isArena()) return;
  G.orbs.forEach(orb => { orb.o.rotation.y += dt * 3; });
  booms = booms.filter(b => {
    b.t += dt;
    if (b.fly) { const k = Math.min(1, b.t / 1.2), f = Math.min(1, k * 2); b.o.position.set(b.x + (b.tx - b.x) * f, 0.15 + Math.sin(f * Math.PI) * 1.4, b.z + (b.tz - b.z) * f); if (k < 1) return true; }
    else { b.o.scale.setScalar(0.3 + b.t * 9); b.o.material.opacity = Math.max(0, 1 - b.t / 0.35); if (b.t < 0.35) return true; }
    level.remove(b.o); return false;
  });
};
const moreHud = drawOnlineHud;
drawOnlineHud = function (dt, near, dist) {
  moreHud(dt, near, dist);
  if (!isArena()) return;
  const me = G.p[net.me], t = Math.max(0, Math.ceil(G.timer)), clock = `${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`;
  if (G.arena === 7) $('goal').textContent = `Weapon ${Math.min(me.kills + 1, LADDER.length)}/${LADDER.length}  ${clock}`;
  if (G.arena === 8) $('goal').textContent = `Zombies left ${monsters().filter(([, p]) => !p.dead).length}  ${clock}`;
  if (G.arena === 9) { const b = G.p.boss; $('goal').textContent = `Boss ${b && !b.dead && b.maxHp ? Math.ceil(b.hp / b.maxHp * 100) : 0}%  ${clock}`; }
  if (G.arena >= 8) $('team').innerHTML = Object.entries(G.p).filter(([, p]) => !p.foe).map(([id, p]) => `<div>${esc(nameOf(id))} <i>${p.dead ? '☠' : '♥ ' + p.hp}</i></div>`).join('');
  if (!zombie(net.me) && me.nades !== G.shownNades) drawBar();
};

Object.assign(AR, {
  'Gun game': 'سباق السلاح', 'Zombie horde (co-op)': 'هجوم الزومبي (مع بعض)', 'Boss fight (co-op)': 'معركة الزعيم (مع بعض)', 'Pistol': 'مسدس',
  'SPEED!': 'سرعة!', 'SHIELD!': 'درع!', 'DOUBLE DAMAGE!': 'ضرب مضاعف!', 'He calls his zombies!': 'بينادي الزومبي بتوعه!',
  'Every kill gives you the next weapon.': 'كل قتلة بتديك السلاح اللي بعده.', 'Fight together. Survive 5 waves!': 'حاربوا مع بعض واصمدوا 5 موجات!', 'Bring down The Caster together!': 'وقّعوا الزعيم مع بعض!',
  'You beat the monsters!': 'غلبتوا الوحوش!', 'The monsters win!': 'الوحوش كسبت!'
});
AR_RULES.push(
  [/^Grenade (\d+)$/, m => `قنبلة ${m[1]}`], [/^Wave (\d+) of (\d+)$/, m => `الموجة ${m[1]} من ${m[2]}`], [/^Weapon (\S+)  (\S+)$/, m => `سلاح ${m[1]}  ${m[2]}`],
  [/^Zombies left (\d+)  (\S+)$/, m => `زومبي فاضل ${m[1]}  ${m[2]}`], [/^Boss (\d+%)  (\S+)$/, m => `الزعيم ${m[1]}  ${m[2]}`],
  [/^(.*) is on fire!$/, m => `${m[1]} مولّع!`], [/^(.*) is unstoppable!$/, m => `محدش قادر على ${m[1]}!`], [/^(.*) is a LEGEND!$/, m => `${m[1]} أسطورة!`],
  [/^(You beat the monsters!|The monsters win!)\n([\s\S]*)$/, m => `${tr(m[1])}\n${m[2]}`]);
translateNode(document.body);
