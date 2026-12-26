// ========== online co-op (up to 4). The host's device runs the monster and the rules. ==========
const MAXP = 8, ON_N = 25, ON_SHEETS = 10;
let net = null;  // { peer, host, conns, conn, code, me, players: {id: info} }
const HOODIES = [0xb3202c, 0x1f5fbf, 0x2f8f46, 0xd19a1a, 0x7a3db8, 0x222228, 0xd8d8d8, 0xe0609a];
const TONES = [0xf1c7a3, 0xd49a6a, 0xa86b45, 0x6d4530, 0x9ab09a, 0xb9b4ad];
const EYES = ['Normal', 'Cross-eyed', 'Up and down', 'Huge', 'Angry', 'One eye', 'Sleepy'];
const HATS = ['None', 'Cap', 'Crown', 'Headphones', 'Horns', 'Rook'];
const MOUTHS = ['Smile', 'Scared', 'Tongue', 'Mustache'];
let skin = { hoodie: 0, tone: 1, eyes: 0, hat: 0, mouth: 0, name: '' };
try { Object.assign(skin, JSON.parse(localStorage.getItem('rs_skin2') || '{}')); } catch (e) {}
const esc = t => String(t).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));

// ---------- the player model ----------
function makeAvatar(s, withName) {
  const g = new THREE.Group();
  const cloth = new THREE.MeshPhongMaterial({ color: HOODIES[s.hoodie % HOODIES.length], shininess: 8 }), flesh = new THREE.MeshPhongMaterial({ color: TONES[s.tone % TONES.length], shininess: 12 });
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff }), black = mat(0x0a0808), jeans = mat(0x25304a), gold = mat(0xd9a92b, { emissive: 0x332200 });
  const ball = (r, m, x, y, z, parent = g) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), m); o.position.set(x, y, z); parent.add(o); return o; };
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.62, 14), cloth); torso.position.y = 1.05; g.add(torso); ball(0.24, cloth, 0, 1.36, 0).scale.y = 0.6;
  const legs = [-0.13, 0.13].map(x => { const hip = group(g, x, 0.76, 0); segment(hip, 0.66, 0.11, 0.09, jeans); hip.add(box(0.18, 0.1, 0.3, black, 0, -0.7, 0.05)); return hip; });
  const arms = [-0.31, 0.31].map(x => { const sh = group(g, x, 1.32, 0); segment(sh, 0.5, 0.09, 0.065, cloth); ball(0.07, flesh, 0, -0.57, 0, sh); return sh; });
  const head = group(g, 0, 1.72, 0); ball(0.27, flesh, 0, 0, 0, head);
  const eye = (x, y, r, px, py) => { ball(r, white, x, y, 0.235, head); ball(r * 0.45, black, x + px * r, y + py * r, 0.235 + r * 0.95, head); };
  if (s.eyes === 1) { eye(-0.095, 0.04, 0.072, 0.55, 0); eye(0.095, 0.04, 0.072, -0.55, 0); }
  else if (s.eyes === 2) { eye(-0.095, 0.04, 0.072, 0, 0.6); eye(0.095, 0.04, 0.072, 0, -0.6); }
  else if (s.eyes === 3) { eye(-0.11, 0.05, 0.105, 0, 0); eye(0.11, 0.05, 0.105, 0, 0); }
  else if (s.eyes === 5) eye(0, 0.05, 0.12, 0, 0);
  else {
    eye(-0.095, 0.04, 0.07, 0, 0); eye(0.095, 0.04, 0.07, 0, 0);
    if (s.eyes === 4) for (const x of [-1, 1]) { const b = box(0.14, 0.035, 0.04, black, x * 0.095, 0.125, 0.27); b.rotation.z = x * 0.5; head.add(b); }
    if (s.eyes === 6) for (const x of [-1, 1]) head.add(box(0.15, 0.075, 0.03, flesh, x * 0.095, 0.075, 0.305));
  }
  if (s.mouth === 1) ball(0.055, black, 0, -0.11, 0.235, head);
  else { const m = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.015, 6, 14, Math.PI), black); m.position.set(0, -0.085, 0.245); m.rotation.z = Math.PI; head.add(m); }
  if (s.mouth === 2) head.add(box(0.07, 0.1, 0.02, mat(0xe0556a), 0.02, -0.19, 0.245));
  if (s.mouth === 3) for (const x of [-1, 1]) { const m = box(0.11, 0.035, 0.03, black, x * 0.05, -0.07, 0.268); m.rotation.z = -x * 0.3; head.add(m); }
  if (s.hat === 1) { const dome = new THREE.Mesh(new THREE.SphereGeometry(0.285, 18, 10, 0, 6.3, 0, 1.25), cloth); dome.position.y = 0.02; head.add(dome, box(0.3, 0.035, 0.2, cloth, 0, 0.13, 0.3)); }
  if (s.hat === 2) { const band = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.08, 14, 1, true), gold); band.position.y = 0.27; head.add(band); for (let i = 0; i < 6; i++) spike(head, 0.04, 0.14, gold, Math.cos(i * 1.05) * 0.18, 0.37, Math.sin(i * 1.05) * 0.18); }
  if (s.hat === 3) { const band = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.025, 6, 20, Math.PI), black); head.add(band); for (const x of [-0.29, 0.29]) ball(0.085, black, x, 0, 0, head).scale.x = 0.6; }
  if (s.hat === 4) for (const x of [-1, 1]) spike(head, 0.06, 0.24, mat(0xaa1111), x * 0.17, 0.27, 0).rotation.z = -x * 0.45;
  if (s.hat === 5) { const r = makeRook(0xd9d2bd, 0x222211); r.scale.set(0.55, 0.45, 0.55); r.position.y = 0.23; head.add(r); }
  const gun = group(g, 0.2, 1.02, 0.22);
  gun.add(box(0.07, 0.07, 0.62, mat(0x2b2d31), 0, 0.03, 0.2), box(0.07, 0.07, 0.62, mat(0x2b2d31), 0.075, 0.03, 0.2), box(0.16, 0.12, 0.26, mat(0x5a3018), 0.04, -0.01, -0.2));
  if (withName) {
    const t = tex((c, w, h) => { c.font = 'bold 34px sans-serif'; c.textAlign = 'center'; c.lineWidth = 6; c.strokeStyle = '#000'; c.strokeText(s.name, w / 2, 44); c.fillStyle = '#fff'; c.fillText(s.name, w / 2, 44); }, 256, 64);
    t.magFilter = THREE.LinearFilter;
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); tag.scale.set(1.2, 0.3, 1); tag.position.y = 2.35; g.add(tag);
  }
  g.userData = { head, arms, legs, gun };
  return g;
}

// ---------- screens: name, lobby, skin ----------
let preview = null;
function faceCamera() {
  camera.position.set(center(1), 1.6, center(1)); camera.rotation.set(0, wall(2, 1) ? Math.PI : -Math.PI / 2, 0);
  return [-Math.sin(camera.rotation.y), -Math.cos(camera.rotation.y)];
}
function refreshPreview() {
  if (preview) scene.remove(preview);
  preview = makeAvatar(skin, false); scene.add(preview);
  const [dx, dz] = faceCamera(), side = innerWidth > innerHeight ? 0.75 : 0;
  preview.position.set(center(1) + dx * 2 - dz * side, innerWidth > innerHeight ? 0.2 : 0.6, center(1) + dz * 2 + dx * side);
  preview.rotation.y = Math.atan2(-dx, -dz) - 0.25;
  caster.visible = false;
}
const SKIN_FIELDS = [['hoodie', 'Hoodie', HOODIES.length], ['tone', 'Skin', TONES.length], ['eyes', 'Eyes', EYES], ['hat', 'Hat', HATS], ['mouth', 'Mouth', MOUTHS]];
function drawSkinMenu() {
  $('skinRows').innerHTML = SKIN_FIELDS.map(([k, label, opts]) => `<div><button data-k="${k}" data-d="-1">‹</button><span>${label}</span><span>${Array.isArray(opts) ? opts[skin[k]] : '#' + (skin[k] + 1)}</span><button data-k="${k}" data-d="1">›</button></div>`).join('');
  $('skinRows').querySelectorAll('button').forEach(b => b.onclick = () => {
    const [k, , opts] = SKIN_FIELDS.find(f => f[0] === b.dataset.k), n = Array.isArray(opts) ? opts.length : opts;
    skin[k] = (skin[k] + +b.dataset.d + n) % n; store('rs_skin2', JSON.stringify(skin)); drawSkinMenu(); refreshPreview();
    if (net) send({ t: 'skin', skin });
    if (net && net.host) { net.players[net.me].skin = { ...skin }; pushLobby(); }
  });
}
function openSkin() { audioInit(); state = 'skin'; show(null); $('skinbox').style.display = 'flex'; drawSkinMenu(); refreshPreview(); }
function closeSkin() {
  $('skinbox').style.display = 'none'; scene.remove(preview); preview = null; caster.visible = true;
  if (net) { state = 'lobby'; show('lobby'); } else { state = 'menu'; show('online'); }
}
function myName() {
  skin.name = ($('pname').value.trim() || skin.name || 'Player ' + (10 + Math.random() * 89 | 0)).slice(0, 12);
  $('pname').value = skin.name; store('rs_skin2', JSON.stringify(skin)); return skin.name;
}
const netMsg = t => { $('netmsg').textContent = t; $('lobbymsg').textContent = t; };

// ---------- connection ----------
function newPeer(id) {
  let opts = {};
  try { opts = JSON.parse(localStorage.getItem('rs_peer') || '{}'); } catch (e) {}  // lets you use your own PeerJS server
  return id ? new Peer(id, opts) : new Peer(opts);
}
const peerError = e => {
  if (e.type === 'webrtc') return;  // a voice call failing must not end the game
  // losing the matchmaking server does not matter once players are connected
  if (net && net.players[net.me] && ['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected'].includes(e.type)) { setTimeout(() => { if (net && net.peer.disconnected && !net.peer.destroyed) net.peer.reconnect(); }, 2000); return; }
  const text = e.type === 'peer-unavailable' ? 'No room with that code.' : e.type === 'browser-incompatible' ? 'This browser cannot play online.' : 'Connection problem. Check your internet and try again.';
  const local = net && net.lan;
  leaveRoom(); netMsg(local ? 'Cannot reach the host. Same Wi-Fi or hotspot? Check the address.' : `${text} (${e.type})`);
};
function createRoom() {
  if (net) return;
  myName(); audioInit(); netMsg('Connecting...');
  const code = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random() * 32 | 0]).join('');
  net = { host: true, code, conns: {}, players: {}, me: 'h' };
  net.peer = newPeer('rooksac-' + code);
  net.peer.on('open', () => { net.players.h = { id: 'h', name: skin.name, skin: { ...skin }, ready: false }; netMsg(''); state = 'lobby'; show('lobby'); drawLobby(); });
  net.peer.on('error', e => { if (e.type === 'unavailable-id') { leaveRoom(); createRoom(); } else if (!net || !net.players.h) peerError(e); });
  net.peer.on('connection', conn => {
    conn.on('data', m => hostReceive(conn, m));
    conn.on('close', () => dropPlayer(conn.peer));
  });
}
function joinRoom() {
  if (net) return;
  const code = $('code').value.trim().toUpperCase();
  if (code.length !== 4) return netMsg('Type the 4-letter room code.');
  myName(); audioInit(); netMsg('Connecting...');
  net = { host: false, code, players: {} };
  net.peer = newPeer('rs-' + Math.random().toString(36).slice(2, 12));
  net.peer.on('error', peerError);
  net.peer.on('open', () => {
    net.me = net.peer.id;
    net.conn = net.peer.connect('rooksac-' + code, { reliable: true });
    net.conn.on('open', () => send({ t: 'hello', name: skin.name, skin }));
    net.conn.on('data', clientReceive);
    net.conn.on('close', () => { leaveRoom(); netMsg('The host left the room.'); });
  });
  setTimeout(() => { if (net && !net.host && !net.players[net.me]) { leaveRoom(); netMsg('Could not reach that room. Check the code, or try the same Wi-Fi.'); } }, 15000);
}
const send = m => { if (net && !net.host && net.conn && net.conn.open) net.conn.send(m); };
const broadcast = m => { if (net && net.host) Object.values(net.conns).forEach(c => c.open && c.send(m)); };
function leaveRoom() {
  const n = net; net = null;
  if (n && n.peer) setTimeout(() => n.peer.destroy(), 100);
  if (G) endWorld();
  if (preview) { scene.remove(preview); preview = null; }
  $('skinbox').style.display = 'none'; state = 'menu'; if (caster) caster.visible = true; show('online');
}
function drawLobby() {
  if (!net) return;
  const list = Object.values(net.players);
  $('roomcode').textContent = net.code;
  $('plist').innerHTML = list.map(p => `<div class="${p.ready ? 'got' : ''}"><b style="color:#${HOODIES[p.skin.hoodie % HOODIES.length].toString(16).padStart(6, '0')}">${esc(p.name)}</b><span>${p.ready ? 'READY' : 'Not ready'}${p.id === 'h' ? ' (host)' : ''}</span></div>`).join('');
  const me = net.players[net.me];
  $('readyBtn').textContent = me && me.ready ? 'Not ready' : 'Ready';
  $('goBtn').style.display = net.host ? '' : 'none';
  $('goBtn').disabled = !list.every(p => p.ready);
  $('ffwrap').style.display = net.host ? '' : 'none';
}
function pushLobby() { broadcast({ t: 'lobby', players: net.players }); drawLobby(); }
function toggleReady() {
  if (!net) return;
  const me = net.players[net.me]; if (!me) return;
  me.ready = !me.ready;
  if (net.host) pushLobby(); else { send({ t: 'ready', v: me.ready }); drawLobby(); }
}
function hostReceive(conn, m) {
  if (!net) return;
  const id = conn.peer, p = net.players[id];
  if (m.t === 'hello') {
    if (G || Object.keys(net.players).length >= MAXP) { conn.send({ t: 'full' }); return; }
    net.conns[id] = conn;
    net.players[id] = { id, name: String(m.name).slice(0, 12), skin: cleanSkin(m.skin, m.name), ready: false };
    return pushLobby();
  }
  if (!p) return;
  if (m.t === 'ready') { p.ready = !!m.v; pushLobby(); }
  else if (m.t === 'skin') { p.skin = cleanSkin(m.skin, p.name); pushLobby(); }
  else if (G) hostAction(id, m);
}
const cleanSkin = (s, name) => ({ hoodie: s.hoodie | 0, tone: s.tone | 0, eyes: s.eyes | 0, hat: s.hat | 0, mouth: s.mouth | 0, face: s.face | 0, top: s.top | 0, bottom: s.bottom | 0, name: String(name).slice(0, 12) });
function dropPlayer(id) {
  if (!net || !net.players[id]) return;
  delete net.players[id]; delete net.conns[id];
  if (G) { removeRemote(id); delete G.p[id]; broadcast({ t: 'gone', id }); }
  pushLobby();
}
function clientReceive(m) {
  if (!net) return;
  if (m.t === 'lobby') { net.players = m.players; if (!G) { if (state === 'menu') { netMsg(''); state = 'lobby'; show('lobby'); } drawLobby(); } }
  else if (m.t === 'full') { leaveRoom(); netMsg('That room is full or already playing.'); }
  else if (m.t === 'start') startWorld(m);
  else if (!G) return;
  else if (m.t === 'snap') applySnap(m);
  else if (m.t === 'fx') effect(m);
  else if (m.t === 'gone') removeRemote(m.id);
}
// an event everyone should see and hear
function fx(m) { m.t = 'fx'; broadcast(m); effect(m); }
function hostStart() {
  if (!net || !net.host || !Object.values(net.players).every(p => p.ready)) return;
  const m = { t: 'start', seed: 1 + Math.random() * 1e8 | 0, ff: $('ff').checked, map: +$('omap').value, mode: +$('omode').value, seeker: pickSeeker(), diff: cfg.diff, players: net.players };
  broadcast(m); startWorld(m);
}

// ---------- the shared world ----------
let G = null, locks = [], plates = [], pickups = [], remotes = {}, markers = [];
let base = null;
function scatter(n, minFar, used) {
  const free = floorCells.filter(([x, z]) => x + z > minFar && !used.has(x + ',' + z));
  const out = [];
  for (let i = 0; i < n && free.length; i++) { const c = free.splice(R() * free.length | 0, 1)[0]; used.add(c.join()); out.push(c); }
  return out;
}
function startWorld(m) {
  if (G) endWorld();
  net.players = m.players;
  closeSkinIfOpen(); show(null); closePuzzle();
  tut = null; daily = false; survival = false;
  // build the same big map on every device
  base = { N, sheets: FLOORS[1].sheets, diff: cfg.diff, floor };
  curMap = m.map | 0; onlineBuild = true; floor = 1; FLOORS[1].sheets = ON_SHEETS; cfg.diff = m.diff; runSeed = m.seed; const realRandom = Math.random;
  Math.random = seeded(m.seed + 5);
  buildLevel();
  const used = new Set(['1,1']);
  sheets.concat(fakes, batteries).forEach(o => used.add(toCell(o.position.x) + ',' + toCell(o.position.z)));
  lockers.forEach(o => used.add(toCell(o.position.x) + ',' + toCell(o.position.z)));
  tape.visible = false; tape.position.set(-99, 0, -99);
  locks = scatter(3, 12, used).map(([x, z], i) => {
    const g = new THREE.Group(), lamp = new THREE.MeshBasicMaterial({ color: 0xff2222 });
    g.add(box(0.7, 1.15, 0.4, new THREE.MeshPhongMaterial({ map: rustTex, color: 0x999999 }), 0, 0.57, 0), box(0.5, 0.34, 0.04, mat(0x0b1410, { emissive: 0x0d2a18 }), 0, 0.82, 0.22), box(0.12, 0.12, 0.12, lamp, 0, 1.25, 0));
    g.position.set(center(x) - 1.3, 0, center(z) - 1.3); g.rotation.y = Math.PI / 4; g.userData = { r: 0.45, lamp, type: ['chess', 'memory', 'knight'][i], done: false }; level.add(g); solids.push(g); return g;
  });
  plates = scatter(2, 14, used).map(([x, z]) => {
    const o = box(1.3, 0.08, 1.3, mat(0x555a66, { emissive: 0x101828 }), center(x), 0.04, center(z)); o.userData.on = false; level.add(o); return o;
  });
  const extra = Math.max(14, Math.round(floorCells.length / 24));
  pickups = scatter(extra, 4, used).map(([x, z], i) => {
    const kind = i < extra * 0.64 ? 'ammo' : 'med', g = new THREE.Group();
    if (kind === 'ammo') { g.add(box(0.34, 0.16, 0.22, mat(0x8a1a12, { emissive: 0x2a0500 }))); for (const a of [-0.09, 0, 0.09]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 8), mat(0xd9a92b, { emissive: 0x332200 })); s.position.set(a, 0.11, 0); g.add(s); } }
    else g.add(box(0.36, 0.2, 0.26, mat(0xeeeeee, { emissive: 0x333333 })), box(0.18, 0.02, 0.05, mat(0xd01010, { emissive: 0x500000 }), 0, 0.11, 0), box(0.05, 0.02, 0.18, mat(0xd01010, { emissive: 0x500000 }), 0, 0.11, 0));
    g.position.set(center(x), 0.1, center(z)); g.userData.kind = kind; level.add(g); return g;
  });
  Math.random = realRandom;
  const ids = Object.keys(m.players).sort();
  G = { ff: m.ff, p: {}, t: 0, sent: 0, plateDone: false, over: false, stun: 0, hurtM: 0, banish: 0, monsterGrace: 8 };
  const offsets = ids.map((_, i) => [(i % 3) * 0.55, (i / 3 | 0) * 0.55]);
  ids.forEach((id, i) => {
    const x = center(1) + offsets[i][0] - 0.35, z = center(1) + offsets[i][1] - 0.35;
    G.p[id] = { x, z, yaw: 0, hp: 100, down: 0, dead: false, out: false, hidden: false, light: true, run: false };
    if (id !== net.me) { const a = makeAvatar(m.players[id].skin, true); a.position.set(x, 0, z); level.add(a); remotes[id] = { a, x, z, yaw: 0, step: 0 }; }
  });
  const mine = G.p[net.me];
  P = { x: mine.x, z: mine.z, yaw: wall(2, 1) ? Math.PI : -Math.PI / 2, pitch: 0, sta: 1, bat: 1, light: true, got: 0, inv: [2, 1, 1, 0], sel: 0, hidden: null, time: 0, used: 0, hides: 0, lures: 0, bob: 0, tired: false, vx: 0, vz: 0, ammo: 4, clip: 2, cool: 0, revive: 0, down: false, spec: 0 };
  M = { mode: 'patrol', path: [], wait: 0, repath: 0, lost: 0, grace: 8, step: 0, stun: 0 };
  caster.position.set(center(N - 2), 0, center(N - 2));
  state = 'online'; blackout = 0; nextBlackout = 40; hudVisible(true); $('touch').style.display = 'none';
  $('ohud').style.display = 'block'; $('otouch').style.display = isTouch ? 'block' : 'none'; document.body.classList.add('online');
  if (isTouch) $('touch').style.display = 'block';
  clearInput(); lock();
  say(`Find ${ON_SHEETS} sheets, fix 3 locks, stand on both plates. Do not trust the dark.`, 7);
}
function closeSkinIfOpen() { $('skinbox').style.display = 'none'; if (preview) { scene.remove(preview); preview = null; } }
function removeRemote(id) { if (remotes[id]) { level.remove(remotes[id].a); delete remotes[id]; } }
function endWorld() {
  G = null; remotes = {}; markers = []; locks = []; plates = []; pickups = [];
  closePad(); closePuzzle(); endEvent();
  $('ohud').style.display = 'none'; $('otouch').style.display = 'none'; $('omenu').style.display = 'none'; document.body.classList.remove('online'); hudVisible(false);
  if (document.pointerLockElement) document.exitPointerLock();
  if (base) { N = base.N; FLOORS[1].sheets = base.sheets; cfg.diff = base.diff; floor = 0; curMap = savedMap(); onlineBuild = false; base = null; }
  runSeed = 1; buildLevel(); P = null; M = null;
}

// ---------- host rules ----------
const alive = () => Object.entries(G.p).filter(([, p]) => !p.dead && !p.down && !p.out);
function hurt(id, dmg, why) {
  const p = G.p[id]; if (!p || p.down || p.dead || p.out) return;
  p.hp = Math.max(0, p.hp - dmg);
  if (p.hp === 0) { p.down = 30; p.hidden = false; fx({ k: 'down', id, why }); } else fx({ k: 'hurt', id });
}
function hostAction(id, m) {
  const p = G.p[id]; if (!p) return;
  if (m.t === 'pos') { if (!p.dead) Object.assign(p, { x: +m.x, z: +m.z, yaw: +m.yaw, hidden: !!m.hidden, light: !!m.light, run: !!m.run }); return; }
  if (p.down || p.dead || G.over) return;
  const near = (o, d = 2.6) => o && Math.hypot(o.position.x - p.x, o.position.z - p.z) < d;
  if (m.t === 'take') {
    const list = { sheet: sheets, fake: fakes, battery: batteries, pickup: pickups }[m.kind], o = list && list[m.i];
    if (!o || !o.visible || !near(o)) return;
    o.visible = false; fx({ k: 'take', kind: m.kind, i: m.i, id, item: o.userData.kind });
    if (m.kind === 'sheet' || m.kind === 'fake') { M.mode = 'search'; M.searches = 3; M.last = [toCell(p.x), toCell(p.z)]; M.path = path(mCell(), M.last); }
  } else if (m.t === 'solved' && locks[m.i] && !locks[m.i].userData.done && near(locks[m.i])) fx({ k: 'solved', i: m.i, id });
  else if (m.t === 'noise') { M.mode = 'search'; M.searches = 3; M.last = [toCell(p.x), toCell(p.z)]; M.path = path(mCell(), M.last); }
  else if (m.t === 'revive') { const q = G.p[m.id]; if (q && (q.down || q.dead) && !q.out && Math.hypot(q.x - p.x, q.z - p.z) < 2.6) { q.down = 0; q.dead = false; q.hp = 50; G.monsterGrace = Math.max(G.monsterGrace, 3); fx({ k: 'revived', id: m.id }); } }
  else if (m.t === 'ping') fx({ k: 'ping', x: +m.x, z: +m.z, id });
  else if (m.t === 'shot') hostShot(id, +m.yaw);
}
// distance along a ray to a circle, or Infinity
function rayHit(x, z, dx, dz, ox, oz, r) {
  const t = (ox - x) * dx + (oz - z) * dz; if (t < 0) return Infinity;
  return Math.hypot(x + dx * t - ox, z + dz * t - oz) < r ? t : Infinity;
}
function hostShot(id, yaw) {
  const p = G.p[id], hits = new Map();
  for (let pellet = 0; pellet < 7; pellet++) {
    const a = yaw + (pellet - 3) * 0.035, dx = -Math.sin(a), dz = -Math.cos(a);
    let reach = 0; while (reach < 18 && !wall(toCell(p.x + dx * (reach + 0.25)), toCell(p.z + dz * (reach + 0.25)))) reach += 0.25;
    let best = reach, who = null;
    for (const [oid, q] of Object.entries(G.p)) if (oid !== id && !q.dead && !q.down && !q.out && !q.hidden) { const t = rayHit(p.x, p.z, dx, dz, q.x, q.z, 0.4); if (t < best) { best = t; who = oid; } }
    const mt = G.banish > 0 ? Infinity : rayHit(p.x, p.z, dx, dz, caster.position.x, caster.position.z, 0.6);
    if (mt < best) { best = mt; who = 'monster'; }
    if (who) hits.set(who, (hits.get(who) || 0) + Math.max(0.3, 1 - best / 20));
  }
  fx({ k: 'shot', id, x: p.x, z: p.z });
  for (const [who, power] of hits) {
    if (who !== 'monster') { if (G.ff) hurt(who, Math.round(power * 11), 'friend'); continue; }
    G.stun = Math.max(G.stun, 0.5 + power * 0.35); G.hurtM += power; fx({ k: 'mhit' });
    if (G.hurtM >= 14) { G.hurtM = 0; G.banish = 20; G.stun = 0; fx({ k: 'banish' }); }
  }
  if (!hits.has('monster') && G.banish <= 0) { M.mode = 'search'; M.searches = 3; M.last = [toCell(p.x), toCell(p.z)]; M.path = path(mCell(), M.last); }
}
function hostMonster(dt) {
  const c = caster.position;
  if (G.banish > 0) {
    G.banish -= dt; M.mode = 'gone';
    if (G.banish <= 0) { const far = floorCells.filter(([x, z]) => alive().every(([, p]) => Math.hypot(center(x) - p.x, center(z) - p.z) > 20)); const [x, z] = far[Math.random() * far.length | 0] || floorCells[floorCells.length - 1]; c.set(center(x), 0, center(z)); M.mode = 'patrol'; M.path = []; fx({ k: 'back' }); }
    return;
  }
  if (G.stun > 0) { G.stun -= dt; M.mode = 'stunned'; if (G.stun <= 0) { M.mode = 'chase'; M.lost = 3; } return; }
  if (M.mode === 'stunned' || M.mode === 'gone') M.mode = 'patrol';
  G.monsterGrace -= dt; M.repath -= dt;
  const d = DIFF[cfg.diff];
  let target = null, best = 1e9;
  for (const [id, p] of alive()) {
    const dist = Math.hypot(p.x - c.x, p.z - c.z);
    const front = (Math.sin(caster.rotation.y) * (p.x - c.x) + Math.cos(caster.rotation.y) * (p.z - c.z)) / (dist || 1);
    const sees = !(G.blind > 0) && !p.hidden && G.monsterGrace <= 0 && dist < (p.light ? d.sight : d.sight * 0.55) && (M.mode === 'chase' || dist < 4 || front > 0.2) && canSee(c.x, c.z, p.x, p.z);
    const heard = !p.hidden && p.run && dist < 18;
    const score = sees ? dist : heard ? dist + 100 : 1e9;
    if (score < best) { best = score; target = { id, p, sees }; }
  }
  if (target && target.sees) {
    if (M.mode !== 'chase') fx({ k: 'spotted', id: target.id });
    M.mode = 'chase'; M.lost = 4; M.prey = target.id; M.last = [toCell(target.p.x), toCell(target.p.z)];
  } else if (M.mode === 'chase') { M.lost -= dt; if (M.lost <= 0) { M.mode = 'search'; M.searches = 4; } }
  else if (target && M.repath <= 0 && G.monsterGrace <= 0) { M.mode = 'search'; M.searches = 2; M.last = [toCell(target.p.x), toCell(target.p.z)]; M.path = path(mCell(), M.last); M.repath = 1.5; }
  const prey = M.mode === 'chase' && G.p[M.prey];
  if (prey && M.repath <= 0) { M.path = path(mCell(), [toCell(prey.x), toCell(prey.z)]); M.repath = 0.25; }
  const speed = Math.min(5.3, (M.mode === 'chase' ? d.chase : M.mode === 'search' ? d.patrol * 1.3 : d.patrol) + locks.filter(l => l.userData.done).length * 0.15);
  let goal = M.path.length ? [center(M.path[0][0]), center(M.path[0][1])] : prey ? [prey.x, prey.z] : null;
  if (!goal) {
    if (M.mode === 'search' && M.searches-- > 0) { const near = floorCells.filter(([x, z]) => Math.abs(x - M.last[0]) + Math.abs(z - M.last[1]) <= 3); M.path = path(mCell(), near[Math.random() * near.length | 0] || M.last); }
    else {
      M.mode = 'patrol';
      const living = alive(), pick = living[Math.random() * living.length | 0];
      const pool = pick && Math.random() < 0.6 ? floorCells.filter(([x, z]) => Math.abs(center(x) - pick[1].x) + Math.abs(center(z) - pick[1].z) < 20) : floorCells;
      M.path = path(mCell(), pool[Math.random() * pool.length | 0] || floorCells[0]);
    }
  } else {
    const dx = goal[0] - c.x, dz = goal[1] - c.z, l = Math.hypot(dx, dz);
    if (l < 0.15) M.path.shift();
    else { const step = Math.min(l, speed * dt); c.x += dx / l * step; c.z += dz / l * step; caster.rotation.y = Math.atan2(dx, dz); }
  }
  if (G.monsterGrace <= 0) for (const [id, p] of alive()) if (!p.hidden && Math.hypot(p.x - c.x, p.z - c.z) < 1.1) {
    fx({ k: 'caught', id }); hurt(id, 100, 'monster'); G.monsterGrace = 4; M.mode = 'patrol'; M.path = [];
  }
}
function hostTick(dt) {
  G.t += dt;
  hostMonster(dt);
  for (const p of Object.values(G.p)) if (p.down && !p.dead) { p.down = Math.max(0, p.down - dt); if (p.down === 0) p.dead = true; }
  // both plates at once (one player is enough when playing alone)
  if (!G.plateDone) {
    const on = plates.map(pl => alive().some(([, p]) => Math.hypot(p.x - pl.position.x, p.z - pl.position.z) < 1));
    plates.forEach((pl, i) => pl.userData.on = on[i]);
    const team = Object.values(G.p).filter(p => !p.dead).length;
    if (team > 1 ? on[0] && on[1] : (on[0] || on[1])) fx({ k: 'plates' });
  }
  const goals = sheets.every(s => !s.visible) && locks.every(l => l.userData.done) && G.plateDone;
  if (goals && !door.userData.open) fx({ k: 'open' });
  if (door.userData.open) for (const [id, p] of alive()) if (Math.hypot(p.x - door.position.x, p.z - door.position.z) < 2.4) { p.out = true; fx({ k: 'out', id }); }
  if (!G.over) {
    const list = Object.values(G.p);
    const playing = list.filter(p => !p.dead && !p.out);
    if (!playing.length || playing.every(p => p.down)) { G.over = true; fx({ k: 'end', won: list.some(p => p.out), n: list.filter(p => p.out).length }); }
  }
  if (G && (G.sent -= dt) <= 0) {
    G.sent = 0.08;
    broadcast({ t: 'snap', p: G.p, m: [caster.position.x, caster.position.z, caster.rotation.y, M.mode], s: sheets.map(o => +o.visible), f: fakes.map(o => +o.visible), b: batteries.map(o => +o.visible), k: pickups.map(o => +o.visible), l: locks.map(o => +o.userData.done), pl: plates.map(o => +o.userData.on), pd: G.plateDone });
  }
}
function applySnap(m) {
  for (const [id, p] of Object.entries(m.p)) {
    if (!G.p[id]) continue;
    const mine = id === net.me, keep = mine ? { x: P.x, z: P.z, yaw: P.yaw, hidden: !!P.hidden, light: P.light, run: P.running } : {};
    Object.assign(G.p[id], p, keep);
  }
  G.mt = m.m; M.mode = m.m[3];
  [[sheets, m.s], [fakes, m.f], [batteries, m.b], [pickups, m.k]].forEach(([list, v]) => list.forEach((o, i) => o.visible = !!v[i]));
  locks.forEach((o, i) => { if (m.l[i]) markLock(o); });
  plates.forEach((o, i) => o.userData.on = !!m.pl[i]);
  G.plateDone = m.pd;
}
function markLock(o) { if (o.userData.done) return; o.userData.done = true; o.userData.lamp.color.set(0x22ff55); }

// ---------- what everyone sees and hears ----------
const nameOf = id => (net.players[id] || {}).name || '?';
const volAt = (x, z, range = 30) => Math.max(0.05, 1 - Math.hypot(x - P.x, z - P.z) / range);
function effect(m) {
  if (!G) return;
  const mine = m.id === net.me;
  if (m.k === 'take') {
    const list = { sheet: sheets, fake: fakes, battery: batteries, pickup: pickups }[m.kind]; list[m.i].visible = false;
    if (m.kind === 'sheet') { play('paper', mine ? 0.8 : 0.3); say(`${sheets.filter(s => s.visible).length} sheets left.`); }
    if (m.kind === 'fake') { play('shriek', 0.8); say('A FAKE! He knows where you are.'); }
    if (mine && m.kind === 'battery') { P.bat = Math.min(1, P.bat + 0.6); tone(500, 0.12, 0.3, 'square', 900); }
    if (mine && m.kind === 'pickup') { play('paper', 0.7); if (m.item === 'ammo') { P.ammo += 4; say('Shells +4'); } else { P.meds = (P.meds || 0) + 1; say(isTouch ? 'Med kit. Tap HEAL to use it.' : 'Med kit. Press H to use it.'); } }
  } else if (m.k === 'heal') { const p = G.p[m.id]; if (p) p.hp = Math.min(100, p.hp + 50); }
  else if (m.k === 'solved') { markLock(locks[m.i]); play('creak', 0.8); say(`${locks.filter(l => l.userData.done).length}/3 locks fixed.`); }
  else if (m.k === 'plates') { G.plateDone = true; play('bang', 0.7); say('The plates click. Something unlocks.'); }
  else if (m.k === 'open') { door.userData.open = true; unlockDoor(); say('The exit is open. Everyone RUN to it!', 6); }
  else if (m.k === 'shot') { play('shot', mine ? 1 : volAt(m.x, m.z, 40)); if (mine) kick = 1; else if (remotes[m.id]) remotes[m.id].flash = 0.08; muzzle.position.set(m.x, 1.4, m.z); muzzle.intensity = 3; }
  else if (m.k === 'mhit') play('growl', volAt(caster.position.x, caster.position.z) * 0.7, 1.5);
  else if (m.k === 'banish') { play('shriek', 1, 0.7); say('He screams and vanishes... for now.', 4); }
  else if (m.k === 'back') { play('laugh', 0.8); say('He is back.'); }
  else if (m.k === 'spotted') { if (mine) { play('scream', 0.7); say('HE SEES YOU', 2); } else { play('scream', 0.25); say(`He is after ${nameOf(m.id)}!`, 2); } }
  else if (m.k === 'caught') { if (mine) { $('face').style.display = 'block'; faceTime = 1.1; play('shriek', 1); play('sting', 1); if (cfg.vib && navigator.vibrate) navigator.vibrate([200, 60, 300]); } else play('shriek', volAt(G.p[m.id].x, G.p[m.id].z, 45)); }
  else if (m.k === 'hurt') { if (mine) { red = 0.6; tone(110, 0.25, 0.6, 'sawtooth', 50); } }
  else if (m.k === 'down') { const p = G.p[m.id]; if (p && !p.down) p.down = 30; if (p) p.hp = 0; say(mine ? 'You are down. Wait for a friend.' : m.why === 'friend' ? `${nameOf(m.id)} was shot down by a friend!` : `${nameOf(m.id)} is down. Go help!`, 4); if (mine) { closePad(); closePuzzle(); P.hidden = null; $('locker').style.display = 'none'; } }
  else if (m.k === 'revived') { const p = G.p[m.id]; if (p) { p.down = 0; p.dead = false; p.hp = 50; } if (mine) say('You are back up.'); }
  else if (m.k === 'out') { const p = G.p[m.id]; if (p) p.out = true; say(mine ? 'You escaped! Watch your friends.' : `${nameOf(m.id)} escaped.`, 4); }
  else if (m.k === 'ping') { const o = box(0.18, 1.2, 0.18, new THREE.MeshBasicMaterial({ color: HOODIES[net.players[m.id].skin.hoodie % HOODIES.length], fog: false }), m.x, 2.4, m.z); level.add(o); markers.push({ o, t: 6 }); tone(1100, 0.18, 0.25, 'sine', 1500); if (!mine) say(`${nameOf(m.id)}: look here!`, 2); }
  else if (m.k === 'end') finishOnline(m);
}
function finishOnline(m) {
  const won = m.won, n = m.n;
  endWorld(); state = 'menu';
  if (won) { award('team'); play('creak', 0.8); } else play('laugh', 1);
  Object.values(net.players).forEach(p => p.ready = false);
  state = 'lobby'; show('lobby'); netMsg(won ? `Victory! ${n} escaped.` : 'He got all of you.');
  if (net.host) pushLobby(); else drawLobby();
}

// ---------- local player ----------
let kick = 0, red = 0, faceTime = 0;
const muzzle = new THREE.PointLight(0xffd080, 0, 14); scene.add(muzzle);
const gunModel = new THREE.Group();
gunModel.add(box(0.035, 0.035, 0.42, mat(0x3a3d42), -0.02, 0, -0.2), box(0.035, 0.035, 0.42, mat(0x3a3d42), 0.022, 0, -0.2), box(0.09, 0.07, 0.2, mat(0x5a3018), 0, -0.035, 0.05));
gunModel.position.set(0.22, -0.2, -0.38); gunModel.visible = false; camera.add(gunModel);
function fire() {
  if (state !== 'online' || !G || P.down || P.spec || P.hidden || P.cool > 0 || pad) return;
  if (G.hunt && G.seeker === net.me) return;
  if (P.weapon || G.hunt) return sillyFire();
  if (!P.clip) return reload();
  P.clip--; P.cool = 0.7;
  if (net.host) hostShot(net.me, P.yaw); else send({ t: 'shot', yaw: P.yaw });
}
function reload() {
  if (!G || P.cool > 0 || P.clip === 2 || !P.ammo || P.down) return;
  const n = Math.min(2 - P.clip, P.ammo); P.clip += n; P.ammo -= n; P.cool = 1.4; tone(200, 0.08, 0.4, 'square', 90); setTimeout(() => tone(320, 0.08, 0.4, 'square', 150), 500);
}
function act(m) { if (net.host) hostAction(net.me, m); else send(m); }
function ping() {
  if (state !== 'online' || !G || P.down) return;
  let d = 0; while (d < 30 && !wall(toCell(P.x - Math.sin(P.yaw) * (d + 0.5)), toCell(P.z - Math.cos(P.yaw) * (d + 0.5)))) d += 0.5;
  act({ t: 'ping', x: P.x - Math.sin(P.yaw) * d, z: P.z - Math.cos(P.yaw) * d });
}
function heal() {
  if (state !== 'online' || !G || P.down || !P.meds) return;
  const me = G.p[net.me]; if (me.hp >= 100) return say('You are not hurt.');
  P.meds--; if (net.host) fx({ k: 'heal', id: net.me }); else { send({ t: 'heal' }); me.hp = Math.min(100, me.hp + 50); }
}
const baseAction = hostAction;
hostAction = function (id, m) { if (m.t === 'heal') { if (G.p[id] && !G.p[id].down && !G.p[id].dead) fx({ k: 'heal', id }); return; } baseAction(id, m); };
function onlineNearby() {
  if (P.down || P.spec) return null;
  if (P.hidden) return { text: 'Leave locker', run: () => { P.hidden = null; $('locker').style.display = 'none'; } };
  const d = o => Math.hypot(o.position.x - P.x, o.position.z - P.z);
  const friend = Object.entries(G.p).find(([id, p]) => id !== net.me && (p.down || p.dead) && !p.out && Math.hypot(p.x - P.x, p.z - P.z) < 2);
  if (friend) return { text: `Hold to ${friend[1].dead ? 'wake' : 'revive'} ${nameOf(friend[0])}`, revive: friend[0], need: friend[1].dead ? 5 : 3 };
  for (const [kind, list, label] of [['sheet', sheets, 'Take score sheet'], ['fake', fakes, 'Take score sheet'], ['battery', batteries, 'Take battery'], ['pickup', pickups, null]]) {
    const i = list.findIndex(o => o.visible && d(o) < 1.7);
    if (i >= 0) return { text: label || (list[i].userData.kind === 'ammo' ? 'Take shells' : 'Take med kit'), run: () => act({ t: 'take', kind, i }) };
  }
  const li = locks.findIndex(l => !l.userData.done && d(l) < 1.9);
  if (li >= 0) return { text: 'Fix the lock', run: () => openLock(li) };
  if (d(door) < 2.4 && !door.userData.open) return { text: 'Locked: sheets, locks and plates first', run: () => {} };
  const l = lockers.find(o => d(o) < 1.6);
  if (l) return { text: 'Hide in locker', run: () => { P.hidden = { seen: false, noise: 0 }; l.userData.swing = 1; play('creak', 0.35, 1.5); $('locker').style.display = 'block'; } };
  return null;
}
function onlineUse() { if (state !== 'online' || !G || pad || puzzle) return; const a = onlineNearby(); if (a && a.run) a.run(); }

// ---------- three kinds of lock puzzles ----------
let pad = null;
function closePad() { pad = null; $('pad').style.display = 'none'; }
function lockSolved(i) { closePad(); closePuzzle(); act({ t: 'solved', i }); tone(440, 0.6, 0.4, 'triangle', 880); lock(); }
function lockFailed() { closePad(); closePuzzle(); tone(120, 0.6, 0.6, 'square', 60); say('Wrong! He heard the buzzer.'); act({ t: 'noise' }); lock(); }
function openPad(title) {
  clearInput(); if (document.pointerLockElement) document.exitPointerLock();
  $('padtitle').textContent = title; $('pad').style.display = 'flex'; $('padgrid').innerHTML = '';
}
function openLock(i) {
  const type = locks[i].userData.type;
  if (type === 'chess') { onlineLock = i; openPuzzle(); return; }
  if (type === 'memory') {  // repeat the order the pieces light up
    const seq = Array.from({ length: 5 }, () => Math.random() * 4 | 0); pad = { i, seq, at: 0, showing: true };
    openPad('Watch the pieces, then repeat the order.');
    $('padgrid').className = 'memory';
    const keys4 = ['♜', '♞', '♝', '♛'].map((g, k) => { const b = document.createElement('button'); b.textContent = g + '\uFE0E'; b.dataset.k = k; $('padgrid').appendChild(b); return b; });
    const mine = pad;
    const flash = k => { keys4[k].classList.add('lit'); tone(300 + k * 150, 0.25, 0.35, 'triangle'); setTimeout(() => keys4[k].classList.remove('lit'), 300); };
    seq.forEach((k, n) => setTimeout(() => { if (pad === mine) flash(k); }, 600 + n * 550));
    setTimeout(() => { if (pad === mine) mine.showing = false; }, 600 + seq.length * 550);
    keys4.forEach((b, k) => b.onpointerdown = () => { if (pad !== mine || mine.showing) return; flash(k); if (k !== mine.seq[mine.at]) return lockFailed(); if (++mine.at === mine.seq.length) lockSolved(i); });
    return;
  }
  // knight path: reach the star in exactly three knight moves on a 5x5 board
  const jumps = s => [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]].map(([a, b]) => [s % 5 + a, (s / 5 | 0) + b]).filter(([x, y]) => x >= 0 && x < 5 && y >= 0 && y < 5).map(([x, y]) => y * 5 + x);
  let start, goal;
  do { start = Math.random() * 25 | 0; goal = start; for (let k = 0; k < 3; k++) { const j = jumps(goal); goal = j[Math.random() * j.length | 0]; } } while (goal === start || jumps(start).includes(goal));
  pad = { i, at: start, goal, left: 3, jumps };
  openPad('Jump the knight to the star in 3 moves.'); $('padgrid').className = 'knight';
  const draw = () => {
    $('padgrid').innerHTML = '';
    for (let s = 0; s < 25; s++) {
      const cell = document.createElement('div'); cell.dataset.s = s;
      paintSquare(cell, { light: (s % 5 + (s / 5 | 0)) % 2 === 0, piece: s === pad.at ? 'n' : '', white: true, dot: jumps(pad.at).includes(s) });
      if (s === pad.goal && s !== pad.at) { const star = document.createElement('b'); star.textContent = '★'; cell.appendChild(star); }
      cell.onpointerdown = () => {
        if (!pad || !jumps(pad.at).includes(s)) return;
        pad.at = s; pad.left--; tone(500, 0.08, 0.3, 'square');
        if (s === pad.goal) return lockSolved(i);
        if (!pad.left) return lockFailed();
        draw();
      };
      $('padgrid').appendChild(cell);
    }
  };
  draw();
}
// the mate-in-one lock reuses the game's puzzle board
let onlineLock = -1;
const basePick = pick;
pick = function (c, ch, black) {
  if (state !== 'online') return basePick(c, ch, black);
  if (!puzzle) return;
  if (ch && (ch === ch.toLowerCase()) === black) { document.querySelectorAll('#board .sq').forEach(e => paintSquare(e, { ...e.art, picked: e === c })); puzzle.from = c.dataset.sq; return; }
  if (!puzzle.from) return;
  if (puzzle.mates.includes(puzzle.from + c.dataset.sq)) lockSolved(onlineLock); else lockFailed();
};

// ---------- the online frame ----------
function onlineFrame(dt) {
  P.time += 0; const me = G.p[net.me];
  P.cool -= dt; kick = Math.max(0, kick - dt * 5); red = Math.max(0, red - dt); muzzle.intensity = Math.max(0, muzzle.intensity - dt * 25);
  if (faceTime > 0 && (faceTime -= dt) <= 0) $('face').style.display = 'none';
  P.down = me.down > 0 || me.dead; P.spec = me.dead || me.out ? 1 : 0;
  const busy = !!(pad || puzzle || $('omenu').style.display === 'flex');
  if (!P.down && !me.out && !busy) updatePlayer(dt); else { P.time += dt; P.running = false; }
  if (busy) P.running = false;
  Object.assign(me, { x: P.x, z: P.z, yaw: P.yaw, hidden: !!P.hidden, light: P.light && P.bat > 0, run: !!P.running });
  if (!net.host && (P.posT = (P.posT || 0) - dt) <= 0) { P.posT = 0.07; send({ t: 'pos', x: me.x, z: me.z, yaw: me.yaw, hidden: me.hidden, light: me.light, run: me.run, life: P.life }); }
  if (net.host) hostTick(dt);
  if (!G) return;
  // monster on screen
  const c = caster.position;
  if (!net.host && G.mt) { const k = Math.min(1, dt * 12); c.x += (G.mt[0] - c.x) * k; c.z += (G.mt[1] - c.z) * k; caster.rotation.y = G.mt[2]; }
  caster.visible = M.mode !== 'gone';
  const moved = Math.hypot(c.x - (G.lx || c.x), c.z - (G.lz || c.z)) > 0.005; G.lx = c.x; G.lz = c.z;
  if (moved) M.step += dt * 9;
  const u = caster.userData;
  animateCaster(dt, moved, M.mode === 'chase');
  u.body.rotation.x += ((M.mode === 'chase' ? 0.95 : 0) - u.body.rotation.x) * Math.min(1, dt * 5);
  u.head.rotation.x = -u.body.rotation.x * 0.8;
  u.jaw.scale.set(M.mode === 'chase' ? 1.5 : 1, M.mode === 'chase' ? 1.3 : 1, 1);
  if (M.mode === 'stunned') u.head.rotation.z = Math.sin(P.time * 40) * 0.5;
  u.smoke.forEach(s => { const v = s.userData; v.y = (v.y + dt * 0.5) % 2; v.a += dt; s.position.set(Math.cos(v.a) * v.r, v.y, Math.sin(v.a) * v.r); });
  // friends
  for (const [id, r] of Object.entries(remotes)) {
    const p = G.p[id]; if (!p) continue;
    const k = Math.min(1, dt * 12), ox = r.x, oz = r.z; r.x += (p.x - r.x) * k; r.z += (p.z - r.z) * k;
    if (Math.hypot(r.x - ox, r.z - oz) > 0.01) r.step += dt * 10; else r.step = 0;
    r.a.visible = !p.out && !p.hidden;
    const lying = p.down > 0 || p.dead; r.a.position.set(r.x, lying ? 0.35 : 0, r.z); r.a.rotation.set(lying ? -1.45 : 0, p.yaw + Math.PI, 0, 'YXZ');
    const ud = r.a.userData; ud.legs.forEach((l, i) => l.rotation.x = Math.sin(r.step + i * Math.PI) * 0.6); ud.arms.forEach(a => a.rotation.x = -0.9);
    r.flash = Math.max(0, (r.flash || 0) - dt); ud.gun.position.z = 0.22 - r.flash * 1.5;
  }
  markers = markers.filter(mk => { mk.t -= dt; mk.o.rotation.y += dt * 3; if (mk.t <= 0) level.remove(mk.o); return mk.t > 0; });
  plates.forEach(pl => { pl.position.y = pl.userData.on || G.plateDone ? 0.01 : 0.05; pl.material.emissive.set(G.plateDone ? 0x116622 : pl.userData.on ? 0x665511 : 0x101828); });
  lockers.forEach(l => { const s = l.userData; s.swing = Math.max(0, s.swing - dt * 1.5); s.door.rotation.y = -Math.sin(s.swing * Math.PI) * 1.4; });
  door.userData.hinges.forEach((h, i) => { if (door.userData.open) h.rotation.y += ((i ? 1.5 : -1.5) - h.rotation.y) * Math.min(1, dt * 1.2); });
  const dist = M.mode === 'gone' ? 99 : Math.hypot(P.x - c.x, P.z - c.z);
  updateSounds(dt, dist);
  updateScares(dt);
  // revive by holding USE
  const near = onlineNearby();
  if (near && near.revive && (useHeld || keys.KeyE)) { if ((P.revive += dt) > near.need) { act({ t: 'revive', id: near.revive }); P.revive = 0; } } else P.revive = 0;
  drawOnlineHud(dt, near, dist);
}
function drawOnlineHud(dt, near, dist) {
  const me = G.p[net.me];
  $('goal').textContent = `Sheets ${sheets.filter(s => !s.visible).length}/${sheets.length}  Locks ${locks.filter(l => l.userData.done).length}/3  Plates ${G.plateDone ? '✓' : '✗'}`;
  $('rooks').textContent = `♥ ${me.hp}   ● ${P.clip}/${P.ammo}   + ${P.meds || 0}`;
  $('bat').style.width = P.bat * 100 + '%'; $('sta').style.width = P.sta * 100 + '%';
  $('team').innerHTML = Object.entries(G.p).filter(([id]) => id !== net.me).map(([id, p]) => `<div>${esc(nameOf(id))} <i>${p.out ? 'escaped' : p.dead ? '☠' : p.down ? `DOWN ${Math.ceil(p.down)}` : '♥ ' + p.hp}</i></div>`).join('');
  $('prompt').textContent = P.revive ? `Reviving ${Math.round(P.revive / (near && near.need || 3) * 100)}%` : me.dead ? 'Watching your friends...' : me.down ? `Down! ${Math.ceil(me.down)}s` : me.out ? 'Watching your friends...' : near ? (isTouch ? '' : '[E] ') + near.text : '';
  $('oUse').classList.toggle('ready', !!near);
  msgTime -= dt; if (msgTime <= 0) $('msg').textContent = '';
  $('fear').style.opacity = Math.max(red, me.down ? 0.7 : M.mode === 'chase' && dist < 14 ? 0.35 : Math.max(0, 1 - dist / 14) * 0.25);
  const found = door.userData.open && !me.out;
  $('arrow').style.display = found ? 'block' : 'none';
  if (found) $('arrow').style.transform = `rotate(${P.yaw - Math.atan2(P.x - door.position.x, P.z - door.position.z)}rad)`;
  gunModel.visible = !P.down && !P.spec && !P.hidden; gunModel.position.z = -0.38 + kick * 0.12; gunModel.rotation.x = kick * 0.35;
}
function onlineCamera() {
  const me = G.p[net.me];
  if (me.dead || me.out) {
    const living = Object.entries(G.p).filter(([id, p]) => id !== net.me && !p.dead && !p.out);
    const t = living[0] && remotes[living[0][0]];
    if (t) { camera.position.set(t.x, 1.65, t.z); camera.rotation.set(0, G.p[living[0][0]].yaw, 0); return; }
  }
  camera.position.set(P.x, me.down ? 0.45 : P.hidden ? 1.5 : 1.65 + Math.sin(P.bob) * 0.05, P.z);
  camera.rotation.set(P.pitch, P.yaw, me.down ? 0.5 : 0);
}

// ---------- wiring ----------
Object.assign(AR, {"Online": "أونلاين", "Your name": "اسمك", "My Character": "شخصيتي", "Create Room": "اعمل أوضة", "Room code": "كود الأوضة", "Join Room": "ادخل الأوضة", "Lobby": "اللوبي", "Send this code to your friends.": "ابعت الكود ده لصحابك.", "Friendly fire": "ضرب الصحاب", "Ready": "جاهز", "Not ready": "مش جاهز", "READY": "جاهز", "Start": "ابدأ", "Copy code": "انسخ الكود", "Leave": "خروج", "Leave Room": "اخرج من الأوضة", "Sound": "الصوت", "Hoodie": "الهودي", "Skin": "البشرة", "Eyes": "العين", "Hat": "الطاقية", "Mouth": "البق", "Normal": "عادي", "Cross-eyed": "أحول", "Up and down": "عين فوق وعين تحت", "Huge": "كبيرة", "Angry": "غضبان", "One eye": "عين واحدة", "Sleepy": "نعسان", "None": "من غير", "Cap": "كاب", "Crown": "تاج", "Headphones": "سماعة", "Horns": "قرون", "Rook": "طابية", "Smile": "ضحكة", "Scared": "مخضوض", "Tongue": "لسان", "Mustache": "شنب", "fire": "اضرب", "load": "عمّر", "ping": "علامة", "heal": "عالج", "Jump scares": "المخضّات", "A lot": "كتير", "Game music": "موسيقى اللعب", "Silent halls": "ممرات ساكتة", "Broken lullaby": "تهويدة مكسورة", "Heartbeat": "دقات قلب", "Connecting...": "بيتصل...", "No room with that code.": "مفيش أوضة بالكود ده.", "Type the 4-letter room code.": "اكتب كود الأوضة (4 حروف).", "Connection problem. Check your internet and try again.": "في مشكلة في الاتصال. اتأكد من النت وجرب تاني.", "The host left the room.": "صاحب الأوضة خرج.", "That room is full or already playing.": "الأوضة مليانة أو اللعب بدأ.", "Could not reach that room. Check the code, or try the same Wi-Fi.": "مش عارف أوصل للأوضة. اتأكد من الكود، أو جربوا على نفس الواي فاي.", "Code copied.": "الكود اتنسخ.", "He got all of you.": "مسككم كلكم.", "Fix the lock": "صلّح القفل", "Take shells": "خد الخرطوش", "Take med kit": "خد الإسعافات", "Locked: sheets, locks and plates first": "مقفول: الورق والأقفال والبلاطتين الأول", "Watch the pieces, then repeat the order.": "ركز في القطع وكرر الترتيب.", "Jump the knight to the star in 3 moves.": "وصّل الحصان للنجمة في 3 نقلات.", "Wrong! He heard the buzzer.": "غلط! سمع الجرس.", "You are down. Wait for a friend.": "وقعت. استنى صاحبك يقومك.", "You are back up.": "قمت تاني.", "Watching your friends...": "بتتفرج على صحابك...", "You escaped! Watch your friends.": "هربت! اتفرج على صحابك.", "The exit is open. Everyone RUN to it!": "الباب فتح. اجروا كلكم عليه!", "The plates click. Something unlocks.": "البلاطتين اشتغلوا.", "He screams and vanishes... for now.": "صرخ واختفى... مؤقتا.", "He is back.": "رجع.", "You are not hurt.": "إنت مش متعور.", "Shells +4": "خرطوش +4", "Med kit. Tap HEAL to use it.": "إسعافات. دوس عالج عشان تستخدمها.", "A FAKE! He knows where you are.": "ورقة مزيفة! عرف مكانك.", "Team Player": "لاعب فريق", "Win an online match": "اكسب ماتش أونلاين", "escaped": "هرب", "Find 10 sheets, fix 3 locks, stand on both plates. Do not trust the dark.": "لاقوا 10 ورقات، صلّحوا 3 أقفال، وقفوا على البلاطتين. ماتثقوش في الضلمة."});
AR_RULES.push(
  [/^Sheets (\S+)  Locks (\S+)  Plates (\S)$/, m => `ورق ${m[1]}  أقفال ${m[2]}  بلاط ${m[3]}`],
  [/^(\d+) sheets left\.$/, m => `فاضل ${m[1]} ورقة.`], [/^(\d)\/3 locks fixed\.$/, m => `اتصلح ${m[1]}/3 أقفال.`],
  [/^Hold to revive (.*)$/, m => `دوس مطول تقوّم ${m[1]}`], [/^Reviving (\d+)%$/, m => `بتقوّمه ${m[1]}%`], [/^Down! (\d+)s$/, m => `واقع! ${m[1]} ث`],
  [/^He is after (.*)!$/, m => `بيجري ورا ${m[1]}!`], [/^(.*) was shot down by a friend!$/, m => `${m[1]} اتضرب من صاحبه!`], [/^(.*) is down\. Go help!$/, m => `${m[1]} وقع. الحقوه!`],
  [/^(.*) escaped\.$/, m => `${m[1]} هرب.`], [/^(.*): look here!$/, m => `${m[1]}: بص هنا!`], [/^Victory! (\d+) escaped\.$/, m => `كسبتوا! ${m[1]} هربوا.`]);

let useHeld = false;
TROPHIES.team = ['Team Player', 'Win an online match'];
$('onlineBtn').onclick = () => { audioInit(); $('pname').value = skin.name; netMsg(typeof Peer === 'undefined' ? 'Online is not available here.' : ''); show('online'); };
$('hostBtn').onclick = createRoom; $('joinBtn').onclick = joinRoom; $('readyBtn').onclick = toggleReady; $('goBtn').onclick = () => hostStart();
$('skinBtn').onclick = () => { myName(); openSkin(); }; $('lobbySkin').onclick = openSkin; $('skinDone').onclick = closeSkin;
$('leaveBtn').onclick = () => { leaveRoom(); netMsg(''); };
$('onlineBack').onclick = () => { if (net) leaveRoom(); state = 'menu'; show('menu'); showBest(); };
$('copyBtn').onclick = () => { if (net && navigator.clipboard) navigator.clipboard.writeText(net.code).then(() => netMsg('Code copied.')).catch(() => {}); };
const toggleOmenu = () => { if (!G) return; const m = $('omenu'), open = m.style.display !== 'flex'; m.style.display = open ? 'flex' : 'none'; clearInput(); if (open) { if (document.pointerLockElement) document.exitPointerLock(); } else lock(); };
$('oResume').onclick = toggleOmenu; $('oLeave').onclick = () => { leaveRoom(); netMsg(''); };
$('oSound').onclick = () => toggleMute();
$('padClose').onclick = () => { closePad(); lock(); };
tap('oFire', () => fire()); tap('oReload', () => reload()); tap('oPing', ping); tap('oHeal', heal); tap('oMenu', toggleOmenu);
tap('oUse', () => { useHeld = true; onlineUse(); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => $('oUse').addEventListener(n, () => useHeld = false));
tap('oRun', () => { running = !running; $('oRun').classList.toggle('held', running); });
tap('oLight', () => { if (G && !P.down) { P.light = !P.light; tone(300, 0.05, 0.3, 'square'); } });
addEventListener('keydown', e => {
  if (state === 'skin' && e.code === 'Escape') return closeSkin();
  if (state !== 'online' || e.repeat) return;
  if (e.code === 'Escape') { if (pad) { closePad(); lock(); } else if (puzzle) { closePuzzle(); lock(); } else toggleOmenu(); return; }
  if (e.code === 'KeyP') toggleOmenu();
  if (e.code === 'KeyE') onlineUse();
  if (e.code === 'KeyF' && G && !P.down) P.light = !P.light;
  if (e.code === 'KeyR') reload();
  if (e.code === 'KeyG') ping();
  if (e.code === 'KeyH') heal();
  if (e.code === 'Space') fire();
});
renderer.domElement.addEventListener('mousedown', () => { if (isTouch || state !== 'online' || pad || puzzle) return; if (document.pointerLockElement) fire(); else lock(); });
const offlineBack = back;
back = function () {
  if (state === 'skin') return closeSkin();
  if (state === 'online') return pad ? closePad() : puzzle ? closePuzzle() : toggleOmenu();
  if (state === 'lobby') { leaveRoom(); return; }
  if ($('online').classList.contains('on')) { state = 'menu'; return show('menu'); }
  offlineBack();
};
addEventListener('pagehide', () => { if (net && net.peer) net.peer.destroy(); });
