// ========== autosave, map, second monster, survival, skins, more puzzles, chess ==========
let survival = false, restoring = null, saveT = 0, mapItem = null, hasMap = false, mapOn = false, pawn = null, total = 0;
const readJSON = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };

// ---------- our own piece drawings, painted on a canvas ----------
// A canvas keeps its real colors even when a phone browser forces its dark mode on the page.
const dot = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const PIECE_ART = {
  p: dot(20, 13, 6) + 'M16 19h8l4 13H12z',
  r: 'M10 7h5v4h3V7h4v4h3V7h5v9l-4 3 2 13H12l2-13-4-3z',
  n: 'M12 32c0-8 8-9 8-14l-9 3-3-5 10-9 1-4 4 4c7 2 9 10 7 25z',
  b: dot(20, 6, 3) + 'M20 9c12 9 8 16 3 19l4 4H13l4-4c-5-3-9-10 3-19z',
  q: 'M8 11l7 9 5-14 5 14 7-9-5 21H13z' + dot(8, 9, 2.5) + dot(20, 5, 2.5) + dot(32, 9, 2.5),
  k: 'M18 3h4v4h4v4h-4v5h-4v-5h-4V7h4zM20 15c5-6 16-1 11 7l-4 10H13L9 22c-5-8 6-13 11-7z'
};
function paintSquare(el, o) {
  const cv = el.firstChild || el.appendChild(document.createElement('canvas'));
  cv.width = cv.height = 96;
  const c = cv.getContext('2d');
  c.scale(2.4, 2.4);
  if (!o.bare) {
    c.fillStyle = o.check ? '#d0342c' : o.picked ? (o.light ? '#f2d24a' : '#c9a21e') : o.last ? (o.light ? '#d9c36a' : '#a8872f') : o.light ? '#e8d3ac' : '#9a6a45';
    c.fillRect(0, 0, 40, 40);
  }
  if (o.piece) {
    const white = o.white;
    c.fillStyle = white ? '#fffaf0' : '#171012'; c.strokeStyle = white ? '#111111' : '#f3e3d3';
    c.lineWidth = white ? 1.8 : 1.2; c.lineJoin = 'round';
    for (const d of [PIECE_ART[o.piece], 'M9 32h22v5H9z']) { const path = new Path2D(d); c.fill(path); c.stroke(path); }
    c.fillStyle = c.strokeStyle = white ? '#111111' : '#f3e3d3';
    if (o.piece === 'n') { c.beginPath(); c.arc(19, 12, 1.6, 0, 7); c.fill(); }
    if (o.piece === 'b') { c.beginPath(); c.moveTo(23, 14); c.lineTo(17, 22); c.stroke(); }
  }
  if (o.dot) { c.fillStyle = 'rgba(10,120,40,.75)'; c.beginPath(); c.arc(20, 20, o.piece ? 4 : 6, 0, 7); c.fill(); }
}

// ---------- puzzles do not repeat until all are seen ----------
function nextPuzzle() {
  let seen = readJSON('rs_puz', []);
  if (seen.length >= PUZZLES.length) seen = [];
  const left = PUZZLES.map((_, i) => i).filter(i => !seen.includes(i)), i = left[Math.random() * left.length | 0];
  store('rs_puz', JSON.stringify([...seen, i]));
  return i;
}

// ---------- autosave in the middle of a floor ----------
const hidden = list => list.map(o => o.visible ? 0 : 1);
function saveRun() {
  if (daily || tut || survival || !P || !['play', 'pause', 'tape'].includes(state)) return;
  store('rs_save', JSON.stringify({ floor, diff: cfg.diff, ...P.start, seed: runSeed, mid: {
    x: P.x, z: P.z, yaw: P.yaw, bat: P.bat, inv: P.inv, got: P.got, now: [P.time, P.used, P.hides], hasMap,
    sheets: hidden(sheets), fakes: hidden(fakes), batteries: hidden(batteries), tape: !tape.visible
  } }));
}
function restoreRun(m) {
  [[sheets, m.sheets], [fakes, m.fakes], [batteries, m.batteries]].forEach(([list, gone]) => list.forEach((o, i) => o.visible = !gone[i]));
  tape.visible = !m.tape;
  Object.assign(P, { x: m.x, z: m.z, yaw: m.yaw, bat: m.bat, inv: m.inv, got: m.got, time: m.now[0], used: m.now[1], hides: m.now[2] });
  hasMap = m.hasMap; if (hasMap && mapItem) mapItem.visible = false;
  if (P.got === FLOORS[floor].sheets) unlockDoor();
  // start him as far from you as possible
  const far = floorCells.reduce((a, c) => Math.hypot(center(c[0]) - P.x, center(c[1]) - P.z) > Math.hypot(center(a[0]) - P.x, center(a[1]) - P.z) ? c : a);
  caster.position.set(center(far[0]), 0, center(far[1]));
  M.grace = 8; shownInv = '';
}
const loadBase = loadFloor;
loadFloor = function (f, carry) {
  if (!restoring && !daily) runSeed = carry.seed !== undefined ? carry.seed : Math.random() * 1e9 | 0;
  mapOn = false; hasMap = false; wave = 0; total = 0;
  loadBase(f, carry);
  P.start.seed = runSeed;
  placeExtras();
  if (restoring) { restoreRun(restoring); restoring = null; }
  if (survival) { door.visible = false; door.position.set(-99, 0, -99); say('Survive. The sheets keep coming.', 5); }
  saveRun();
};
$('continue').onclick = () => {
  const v = readSave(); if (!v) return;
  daily = false; survival = false; tut = null; cfg.diff = v.diff; $('diff').value = v.diff;
  if (v.seed !== undefined) runSeed = v.seed;
  restoring = v.mid || null;
  loadFloor(v.floor, v);
};
const startBase = startRun;
startRun = function (d) { survival = false; startBase(d); };
const tutBase = startTutorial;
startTutorial = function () { survival = false; tutBase(); };
$('daily').onclick = () => startRun(true);
$('tutorial').onclick = startTutorial;
addEventListener('visibilitychange', () => { if (document.hidden) saveRun(); });
addEventListener('pagehide', () => saveRun());
const pauseBase = pause;
pause = function () { pauseBase(); saveRun(); };
tap('bPause', () => saveRun());

// ---------- map item and second monster ----------
function makePawn() {
  const g = new THREE.Group(), stone = new THREE.MeshPhongMaterial({ map: skinTex, color: 0xd8d0c4, shininess: 5 });
  const profile = [[0.42, 0], [0.4, 0.14], [0.24, 0.22], [0.15, 0.8], [0.13, 1.15], [0.28, 1.24], [0.11, 1.32]].map(([r, y]) => new THREE.Vector2(r, y));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 20), stone));
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 20, 16), stone); head.position.y = 1.52; g.add(head);
  const black = new THREE.MeshBasicMaterial({ color: 0x050000 });
  for (const x of [-0.08, 0.08]) { const e = box(0.05, 0.11, 0.03, black, x, 1.55, 0.235); e.rotation.z = x * 4; g.add(e); }
  g.add(box(0.015, 0.2, 0.02, black, 0.02, 1.68, 0.21), box(0.12, 0.02, 0.02, black, 0, 1.41, 0.23));
  for (const side of [-1, 1]) { const arm = new THREE.Group(); arm.position.set(side * 0.2, 1.08, 0); segment(arm, 0.6, 0.045, 0.025, stone); arm.rotation.set(-1.3, 0, side * 0.35); g.add(arm); }
  return g;
}
function spot(minDist) {
  const list = floorCells.filter(([x, z]) => Math.hypot(center(x) - P.x, center(z) - P.z) > minDist);
  return list[Math.random() * list.length | 0] || floorCells[floorCells.length - 1];
}
function placeExtras() {
  mapItem = null; pawn = null;
  if (tut) return;
  if (!survival) {
    const [x, z] = spot(12);
    mapItem = new THREE.Group();
    mapItem.add(box(0.5, 0.04, 0.4, mat(0xcdbb8a, { emissive: 0x4a3c18 })), box(0.3, 0.01, 0.03, mat(0x661111), 0, 0.03, 0.04), box(0.03, 0.01, 0.2, mat(0x661111), 0.08, 0.03, -0.03));
    mapItem.position.set(center(x) - 0.7, 0.05, center(z) + 0.6); level.add(mapItem);
  }
  if (floor === 2 && !survival) addPawn();
}
function addPawn() {
  pawn = makePawn(); const [x, z] = spot(14); pawn.position.set(center(x), 0, center(z)); pawn.userData = { path: [], repath: 0, grace: 10 }; level.add(pawn);
  say('Something else is down here. It only moves when you do not look.', 5);
}
function updatePawn(dt) {
  const u = pawn.userData, c = pawn.position, dx = c.x - P.x, dz = c.z - P.z, dist = Math.hypot(dx, dz);
  u.grace -= dt; u.repath -= dt;
  const facing = (-Math.sin(P.yaw) * dx - Math.cos(P.yaw) * dz) / (dist || 1);
  const watched = !P.hidden && facing > 0.55 && dist < 22 && canSee(P.x, P.z, c.x, c.z) && (torch.intensity > 0.3 || dist < 5);
  if (watched || u.grace > 0 || P.hidden) return;
  if (u.repath <= 0) { u.path = path([toCell(c.x), toCell(c.z)], [toCell(P.x), toCell(P.z)]); u.repath = 0.5; }
  const goal = u.path.length ? [center(u.path[0][0]), center(u.path[0][1])] : [P.x, P.z];
  const gx = goal[0] - c.x, gz = goal[1] - c.z, l = Math.hypot(gx, gz);
  if (l < 0.15) u.path.shift();
  else { const step = Math.min(l, (2.4 + wave * 0.1) * dt); c.x += gx / l * step; c.z += gz / l * step; pawn.rotation.y = Math.atan2(-dx, -dz); if (Math.random() < dt * 4) play('step', Math.max(0, 1 - dist / 15), 1.9); }
  if (dist < 0.9) { say('The pawn got you.', 3); jumpscare(); }
}
const nearbyBase = nearby;
nearby = function () {
  if (!P.hidden && mapItem && mapItem.visible && Math.hypot(mapItem.position.x - P.x, mapItem.position.z - P.z) < 1.7)
    return { text: 'Take the map', run: () => { mapItem.visible = false; hasMap = true; play('paper', 0.8); say('You found a map. It drains the battery.', 4); saveRun(); } };
  return nearbyBase();
};
function toggleMap() {
  if (state !== 'play' || !hasMap) return;
  if (!mapOn && P.bat < 0.05) return say('The battery is too low for the map.');
  mapOn = !mapOn; tone(mapOn ? 800 : 500, 0.08, 0.2, 'square');
}
function drawMap() {
  const c = $('map').getContext('2d'), s = 300 / N;
  c.fillStyle = '#120a08'; c.fillRect(0, 0, 300, 300);
  c.fillStyle = '#7a6a58';
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (!map[z][x]) c.fillRect(x * s, z * s, s + 1, s + 1);
  c.fillStyle = '#22dd55'; c.fillRect(toCell(door.position.x) * s + 3, toCell(door.position.z) * s + 3, s - 6, s - 6);
  c.save(); c.translate(P.x / CELL * s, P.z / CELL * s); c.rotate(-P.yaw);
  c.fillStyle = '#e11'; c.beginPath(); c.moveTo(0, -9); c.lineTo(6, 7); c.lineTo(-6, 7); c.fill(); c.restore();
}
tap('bMap', toggleMap);
addEventListener('keydown', e => { if (e.code === 'KeyN' && !e.repeat) toggleMap(); });

// ---------- survival ----------
function startSurvival() { daily = false; tut = null; survival = true; loadFloor(0, { time: 0, used: 0, hides: 0 }); }
$('survival').onclick = startSurvival;
function nextWave() {
  wave++; total += P.got; P.got = 0;
  sheets.forEach(s => { const [x, z] = spot(8); s.position.set(center(x), 0.03, center(z)); s.visible = true; });
  batteries.forEach(b => b.visible = true);
  P.inv[0]++; if (wave % 2 === 0) { P.inv[1]++; P.inv[2]++; }
  if (wave === 2 && !pawn) addPawn(); else say(`Wave ${wave + 1}. He is faster.`, 4);
  if (wave === 2) award('survivor');
  scream(0.4);
}
const worldBase = updateWorld;
updateWorld = function (dt) {
  worldBase(dt);
  if (tut) return;
  if (survival && P.got >= sheets.length) nextWave();
  if (pawn) updatePawn(dt);
  if (mapOn) { P.bat = Math.max(0, P.bat - dt / 45); if (P.bat === 0) mapOn = false; else drawMap(); }
  if ((saveT -= dt) <= 0) { saveT = 4; saveRun(); }
};
const finishBase = finish;
finish = function (won, filmed) {
  mapOn = false;
  finishBase(won, filmed);
  if (won) return;
  if (survival) {
    const got = total + P.got, top = Math.max(got, readJSON('rs_surv', 0)); store('rs_surv', top);
    $('endText').textContent = `You survived ${P.time.toFixed(1)}s, wave ${wave + 1}, ${got} sheets. Best: ${top} sheets.`;
    $('again').textContent = 'Play Again'; $('again').onclick = startSurvival;
  } else if (!daily && !tut) store('rs_save', JSON.stringify({ floor, diff: cfg.diff, ...P.start }));
};
const hudBase = updateHud;
updateHud = function (dt) {
  hudBase(dt);
  if (survival) { $('goal').textContent = `Survival: wave ${wave + 1}, sheets ${P.got}/${sheets.length}`; $('arrow').style.display = 'none'; }
  $('bMap').style.display = hasMap ? 'flex' : 'none';
  $('map').style.display = mapOn ? 'block' : 'none';
};
const hudShow = hudVisible;
hudVisible = function (v) { hudShow(v); if (!v) $('map').style.display = 'none'; };
$('restart').onclick = () => survival ? startSurvival() : retry();

// ---------- piece skins, unlocked by trophies ----------
Object.assign(TROPHIES, { slayer: ['Stream Slayer', 'Beat The Caster at chess'], survivor: ['Survivor', 'Reach wave 3 in Survival'] });
const SKINS = [null, ['fake', 0xd9d2bd, 0x333022], ['queen', 0xaa0a10, 0x330000], ['escape', 0x99ddff, 0x225577]];
function applySkins() {
  [...$('skin').options].forEach((o, i) => o.disabled = !!SKINS[i] && !earned[SKINS[i][0]]);
  $('skin').value = readJSON('rs_skin', 0);
}
$('skin').oninput = () => store('rs_skin', $('skin').value);
const awardBase = award;
award = function (k) { awardBase(k); applySkins(); };
const pieceBase = makePiece;
makePiece = function (k) {
  const g = pieceBase(k), skin = SKINS[readJSON('rs_skin', 0)];
  if (skin) g.traverse(o => { if (o.isMesh) { o.material.color.set(skin[1]); o.material.emissive.set(skin[2]); } });
  return g;
};

// ---------- chess against The Caster ----------
const Chess = chessEngine();
let chess = null, worker = null;
try {
  worker = new Worker(URL.createObjectURL(new Blob([`const E=(${chessEngine})();onmessage=e=>postMessage([e.data.id,E.best(e.data.s,e.data.level,e.data.history)])`], { type: 'text/javascript' })));
  worker.onmessage = e => reply(...e.data);
  worker.onerror = () => { worker = null; if (chess && chess.s.w !== chess.white) think(); };
} catch (e) { worker = null; }
const TAUNTS = ['I saw that.', 'Interesting... very interesting.', 'The stream is watching you.', 'Your king is shaking.'];
function openChess() {
  audioInit(); state = 'chess'; show(null); hudVisible(false);
  $('chess').style.display = 'flex';
  // he sits across the dark room, watching
  if (!chess || chess.over) newMatch(); else { drawChess(); if (chess.s.w !== chess.white) think(); }
}
function newMatch() {
  chess = { s: Chess.start(), white: $('ccolor').value === '1', history: [], sel: -1, last: null, over: null, id: Math.random(), busy: false };
  chess.history.push(Chess.key(chess.s));
  $('ctaunt').textContent = 'Sit down. One game.'; $('cpromo').innerHTML = '';
  drawChess();
  if (!chess.white) think();
}
function closeChess() { $('chess').style.display = 'none'; state = 'menu'; show('menu'); showBest(); }
const END = { stalemate: 'Stalemate. A draw.', fifty: 'Fifty moves. A draw.', material: 'Not enough pieces. A draw.', repeat: 'Three repeats. A draw.' };
function drawChess() {
  const c = chess, mine = c.s.w === c.white && !c.over;
  const moves = mine && c.sel >= 0 ? Chess.legal(c.s).filter(m => m.from === c.sel) : [];
  const king = Chess.inCheck(c.s) ? c.s.b.indexOf(c.s.w ? 'K' : 'k') : -1;
  $('cboard').innerHTML = '';
  for (let n = 0; n < 64; n++) {
    const i = c.white ? n : 63 - n, p = c.s.b[i], el = document.createElement('div');
    el.className = 'sq';
    el.dataset.i = i;
    paintSquare(el, { light: !(((i % 8) + (i >> 3)) % 2), piece: p.toLowerCase(), white: p === p.toUpperCase(), picked: i === c.sel, last: c.last && (i === c.last.from || i === c.last.to), check: i === king, dot: moves.some(m => m.to === i) });
    el.onpointerdown = () => tapSquare(i);
    $('cboard').appendChild(el);
  }
  $('cstatus').textContent = c.over === 'mate' ? (c.s.w === c.white ? 'Checkmate. He wins.' : 'Checkmate. You win!') : c.over ? END[c.over] : !mine ? 'He is thinking...' : king >= 0 ? 'CHECK!' : 'Your turn.';
}
function tapSquare(i) {
  const c = chess;
  if (c.over || c.s.w !== c.white) return;
  $('cpromo').innerHTML = '';
  const options = c.sel < 0 ? [] : Chess.legal(c.s).filter(m => m.from === c.sel && m.to === i);
  if (options.length > 1) {  // promotion: let the player pick
    for (const m of options) { const b = document.createElement('button'); paintSquare(b, { bare: true, piece: m.promo, white: chess.white }); b.onclick = () => { $('cpromo').innerHTML = ''; chessMove(m); }; $('cpromo').appendChild(b); }
    return;
  }
  if (options.length) return chessMove(options[0]);
  const p = c.s.b[i];
  c.sel = p && (p === p.toUpperCase()) === c.white ? i : -1;
  drawChess();
}
function chessMove(m) {
  const c = chess, byPlayer = c.s.w === c.white, taken = c.s.b[m.to];
  c.s = Chess.make(c.s, m); c.last = m; c.sel = -1;
  c.over = Chess.result(c.s, c.history.concat(Chess.key(c.s)));
  c.history.push(Chess.key(c.s));
  play('paper', 0.5, taken ? 0.7 : 1.4); tone(taken ? 140 : 300, 0.08, 0.4, 'square', 90);
  if (byPlayer && taken && taken.toLowerCase() !== 'p') $('ctaunt').textContent = TAUNTS[Math.random() * TAUNTS.length | 0];
  if (!byPlayer && taken && taken.toLowerCase() === 'r') { $('ctaunt').textContent = 'You gave me a rook?'; laugh(0.4); }
  if (!c.over && Chess.inCheck(c.s)) growl(0.5);
  if (c.over === 'mate') {
    if (byPlayer) { award('slayer'); $('ctaunt').textContent = 'No. That was not in the script.'; scream(0.6); }
    else { $('ctaunt').textContent = 'Stay with me forever.'; laugh(0.6); }
  }
  drawChess();
  if (!c.over && c.s.w !== c.white) think();
}
function think() {
  const c = chess, job = { id: c.id + c.history.length, s: c.s, level: +$('clevel').value, history: c.history };
  c.job = job.id;
  if (worker) worker.postMessage(job); else setTimeout(() => reply(job.id, Chess.best(job.s, job.level, job.history)), 60);
}
function reply(id, move) {
  // answer a little slowly, as if he is looking at you
  setTimeout(() => { if (chess && chess.job === id && state === 'chess' && move) { chess.job = null; chessMove(move); } }, 350);
}
$('chessBtn').onclick = openChess; $('cnew').onclick = newMatch; $('cexit').onclick = closeChess; $('ccolor').onchange = newMatch;
const backBase = back;
back = function () { if (state === 'chess') return closeChess(); backBase(); };
addEventListener('keydown', e => { if (e.code === 'Escape' && state === 'chess') closeChess(); });
const frameBase = updateMusic;
updateMusic = function () {
  frameBase();
  if (state !== 'chess') return;
  // the menu camera looks straight at him
  camera.position.set(center(1), 1.7, center(1)); camera.rotation.set(0, wall(2, 1) ? Math.PI : -Math.PI / 2, 0);
  const dx = -Math.sin(camera.rotation.y), dz = -Math.cos(camera.rotation.y);
  caster.visible = true; caster.position.set(center(1) + dx * 4.2 - dz * 0.75, -0.1, center(1) + dz * 4.2 + dx * 0.75); caster.rotation.y = camera.rotation.y;
  torch.intensity = 1.3 * cfg.bright;
  const t = performance.now() / 1000;
  caster.userData.jaw.scale.y = 1 + Math.max(0, Math.sin(t * 1.7)) * 0.6;
  caster.userData.head.rotation.z = Math.sin(t * 0.6) * 0.18;
  caster.userData.fingers.forEach((f, i) => f.rotation.x = Math.sin(t * 3 + i) * 0.2);
};
