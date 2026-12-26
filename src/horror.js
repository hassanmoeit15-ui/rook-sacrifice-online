// ========== the new monster, jump scares and extra music ==========
const paleTex = tex((g, w, h) => {
  g.fillStyle = '#b9b4ad'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 420; i++) { g.fillStyle = ['rgba(60,55,70,.18)', 'rgba(90,20,25,.14)', 'rgba(30,40,35,.14)', 'rgba(230,225,215,.2)'][i % 4]; g.beginPath(); g.arc(rnd(w), rnd(h), 1 + rnd(16), 0, 7); g.fill(); }
  for (let i = 0; i < 60; i++) { let x = rnd(w), y = rnd(h); g.strokeStyle = `rgba(35,20,45,${0.25 + rnd(0.3)})`; g.lineWidth = 0.5 + rnd(1.4); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { x += rnd(14) - 7; y += rnd(14); g.lineTo(x, y); } g.stroke(); }
}, 512, 512);

function longHead() {
  const geo = new THREE.SphereGeometry(0.24, 48, 40), p = geo.attributes.position, v = new THREE.Vector3();
  const dent = (cx, cy, rx, ry, depth) => { const d = Math.hypot((v.x - cx) / rx, (v.y - cy) / ry); if (v.z > 0 && d < 1) v.z -= depth * (1 - d * d); };
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.y *= 1.55; if (v.y < 0) v.x *= 1 + v.y * 1.1;
    dent(-0.09, 0.1, 0.085, 0.07, 0.17); dent(0.09, 0.08, 0.07, 0.1, 0.17);  // uneven sockets
    dent(0, -0.14, 0.055, 0.24, 0.2);                                         // the split mouth
    dent(-0.14, -0.06, 0.08, 0.13, 0.08); dent(0.14, -0.04, 0.08, 0.13, 0.08);
    v.x += Math.sin(v.y * 31) * 0.004; v.z += Math.sin(v.x * 47 + v.y * 23) * 0.004;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals(); return geo;
}

// taller, starved, wrong proportions; same joints as before so it still walks and crawls
makeCaster = function () {
  const g = new THREE.Group();
  const skin = new THREE.MeshPhongMaterial({ map: paleTex, color: 0xa9a29c, shininess: 55, specular: 0x555560, emissive: 0x070505 });
  const gum = new THREE.MeshPhongMaterial({ color: 0x2a0306, shininess: 90, specular: 0x772222 });
  const tooth = new THREE.MeshPhongMaterial({ color: 0xb3a47e, emissive: 0x17120a, shininess: 60 });
  const hair = new THREE.MeshBasicMaterial({ color: 0x040303 });
  const black = new THREE.MeshBasicMaterial({ color: 0x000000 }), glint = new THREE.MeshBasicMaterial({ color: 0xfff2e0, fog: false });
  const ball = (parent, r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); parent.add(o); return o; };

  // a thin twisted torso with visible ribs and vertebrae
  const profile = [[0.13, 0], [0.09, 0.2], [0.085, 0.36], [0.2, 0.62], [0.25, 0.84], [0.19, 1.02], [0.06, 1.1]].map(([r, y]) => new THREE.Vector2(r, y));
  const torso = new THREE.Mesh(new THREE.LatheGeometry(profile, 26), skin); torso.position.y = 0.98; torso.scale.z = 0.6; g.add(torso);
  ball(g, 0.14, skin, 0, 1.02, 0, 1.2, 0.7, 0.8);
  for (let i = 0; i < 6; i++) for (const side of [-1, 1]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.17 - i * 0.008, 0.011, 6, 18, 1.8), skin);
    rib.position.set(side * 0.015, 1.83 - i * 0.075, 0.015); rib.rotation.set(Math.PI / 2 - 0.3, 0, side > 0 ? -0.3 : Math.PI - 1.5); g.add(rib);
  }
  for (let i = 0; i < 12; i++) ball(g, 0.035, skin, Math.sin(i * 0.7) * 0.015, 1.04 + i * 0.085, -0.13 - Math.sin(i / 11 * Math.PI) * 0.03, 1, 0.8, 1.2);
  const neck = group(g, 0, 2.06, 0); segment(group(neck, 0, 0.26, 0.05), 0.28, 0.045, 0.075, skin);

  const head = group(g, 0, 2.25, 0.1);
  head.add(new THREE.Mesh(longHead(), skin));
  for (const [x, y, r] of [[-0.085, 0.1, 0.052], [0.085, 0.08, 0.06]]) { ball(head, r, black, x, y, 0.135, 1, 1.15, 0.6); ball(head, 0.008, glint, x * 0.95, y - 0.008, 0.172); }
  for (const [x, y] of [[0.03, 0.25], [-0.15, 0.17]]) { ball(head, 0.024, black, x, y, x < -0.1 ? 0.12 : 0.17, 1, 0.7, 0.5); ball(head, 0.005, glint, x, y, x < -0.1 ? 0.135 : 0.183); }  // eyes where no eyes should be
  const jaw = group(head, 0, -0.04, 0.12);
  ball(jaw, 0.07, black, 0, -0.14, -0.005, 0.7, 2.3, 0.45);
  for (let i = 0; i < 13; i++) for (const side of [-1, 1]) {  // teeth down both edges of the vertical mouth
    const y = -0.01 - i * 0.022, w = 0.012 + Math.sin(i / 12 * Math.PI) * 0.04;
    ball(jaw, 0.011, gum, side * (w + 0.008), y, 0.035);
    spike(jaw, 0.006, 0.03 + rnd(0.03), tooth, side * w * 0.75, y, 0.052).rotation.z = side * (1.45 + rnd(0.4));
  }
  for (let i = 0; i < 90; i++) {  // wet strings of hair
    const a = 0.75 + rnd(4.8), len = 0.35 + rnd(0.75), s = group(head, Math.sin(a) * 0.2, 0.3 - rnd(0.08), Math.cos(a) * 0.17 - 0.02);
    s.rotation.set(rnd(0.2) - 0.1 - Math.cos(a) * 0.1, 0, Math.sin(a) * 0.12);
    const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.001, len, 3), hair); strand.position.y = -len / 2; s.add(strand);
  }
  const rook = makeRook(0x17100f, 0x100202); rook.scale.set(0.34, 0.42, 0.34); rook.position.set(0.07, 0.29, -0.03); rook.rotation.z = -0.45; head.add(rook);  // driven into the skull

  const fingers = [], arms = [], elbows = [], knees = [];
  const arm = (x, y, scale, lean) => {
    const shoulder = group(g, x, y, 0); shoulder.scale.setScalar(scale); shoulder.rotation.z = lean;
    segment(shoulder, 0.8, 0.052, 0.028, skin);
    const elbow = group(shoulder, 0, -0.8, 0); segment(elbow, 0.82, 0.032, 0.022, skin);
    const hand = group(elbow, 0, -0.84, 0); ball(hand, 0.045, skin, 0, 0, 0, 1, 1.4, 0.5);
    for (let i = -2; i <= 2; i++) {
      const f = group(hand, i * 0.022, -0.04, 0); f.rotation.z = i * 0.11; segment(f, 0.24, 0.012, 0.008, skin);
      const tip = group(f, 0, -0.24, 0); tip.rotation.x = -0.5; segment(tip, 0.22, 0.008, 0.005, skin); spike(tip, 0.008, 0.11, black, 0, -0.27, 0).rotation.x = Math.PI;
      fingers.push(f);
    }
    arms.push(shoulder); elbows.push(elbow);
  };
  arm(-0.26, 1.98, 1, 0.04); arm(0.26, 1.93, 1.08, -0.04);
  if (floor > 0) { arm(-0.18, 1.6, 0.66, -1); arm(0.18, 1.55, 0.6, 1.05); }
  const legs = [-0.11, 0.11].map(x => {
    const hip = group(g, x, 1.02, 0); segment(hip, 0.52, 0.07, 0.04, skin);
    const knee = group(hip, 0, -0.52, 0); segment(knee, 0.48, 0.042, 0.026, skin);
    ball(knee, 0.05, skin, 0, -0.48, 0.07, 0.9, 0.5, 2.4);
    for (let i = -1; i <= 1; i++) spike(knee, 0.01, 0.09, black, i * 0.03, -0.49, 0.22).rotation.x = Math.PI / 2;
    knees.push(knee); return hip;
  });
  const under = new THREE.PointLight(0xb02020, 0.55, 3.2); under.position.set(0, 1.75, 0.55); g.add(under);
  g.scale.setScalar(1.14);
  const body = new THREE.Group(), inner = new THREE.Group(); body.position.y = 1; inner.position.y = -1;
  g.children.filter(o => !legs.includes(o)).forEach(o => inner.add(o));
  body.add(inner); g.add(body);
  const soot = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false });
  const smoke = Array.from({ length: 16 }, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 1), soot); m.userData = { a: rnd(6.3), r: 0.25 + rnd(0.4), y: rnd(1.6) }; g.add(m); return m; });
  g.userData = { head, jaw, fingers, arms, elbows, legs, knees, body, smoke };
  return g;
};
// jerky, broken movement
const smoothAnimate = animateCaster;
animateCaster = function (dt, moved, chasing) {
  smoothAnimate(dt, moved, chasing);
  const u = caster.userData, twitch = Math.sin(P.time * 3.1) * Math.sin(P.time * 7.7);
  if (Math.random() < 0.04) u.head.rotation.z = (Math.random() - 0.5) * 1.6;
  u.body.rotation.z = twitch * (chasing ? 0.16 : 0.06);
  u.arms.forEach((a, i) => a.rotation.z += 0);
};

// ---------- jump scares ----------
cfg.scares = 1; cfg.track = 0;
try { const c = JSON.parse(localStorage.getItem('rs_cfg2') || '{}'); if (c.scares !== undefined) cfg.scares = c.scares; if (c.track !== undefined) cfg.track = c.track; } catch (e) {}
let scareIn = 18, event = null, ghost = null, lastScare = '';
function scareFace(img) {
  if (!ghost) { ghost = makeCaster(); ghost.traverse(o => { if (o.isLight) o.visible = false; }); }
  return ghost;
}
function endEvent() {
  if (event && event.obj && event.obj.parent) event.obj.parent.remove(event.obj);
  event = null; $('hands').style.display = 'none';
}
const ahead = d => [P.x - Math.sin(P.yaw) * d, P.z - Math.cos(P.yaw) * d];
const SCARES = {
  face() {  // the head lunges out of the dark right in front of you
    const obj = scareFace(); obj.userData.jaw.scale.set(1.5, 1.35, 1); level.add(obj);
    play('sting', 0.95); if (cfg.vib && navigator.vibrate) navigator.vibrate(150);
    return { obj, t: 0.65, step(dt, k) {
      const [x, z] = ahead(1.5 - k * 0.75), j = () => (Math.random() - 0.5) * 0.07;
      obj.position.set(x + j(), camera.position.y - 2.25 * 1.14 + j(), z + j()); obj.rotation.y = P.yaw;
      obj.userData.head.rotation.z = j() * 5; obj.userData.body.rotation.x = 0;
    } };
  },
  figure() {  // someone stands at the end of the corridor, then is gone
    let d = 0;
    for (let i = 4; i <= 44; i++) { const [x, z] = ahead(i * 0.4); if (wall(toCell(x), toCell(z))) break; d = i * 0.4; }
    if (d < 7) return null;
    const obj = scareFace(); const [x, z] = ahead(d - 0.5); obj.position.set(x, 0, z); obj.rotation.y = P.yaw; obj.userData.head.rotation.set(0, 0, 0.7); obj.userData.jaw.scale.set(1, 1, 1); level.add(obj);
    play('whisper', 0.8);
    return { obj, t: 3.5, step() { if (Math.hypot(P.x - x, P.z - z) < 5) { this.t = 0; play('shriek', 0.6); } } };
  },
  bang() {
    const near = lockers.slice().sort((a, b) => Math.hypot(a.position.x - P.x, a.position.z - P.z) - Math.hypot(b.position.x - P.x, b.position.z - P.z))[0];
    if (near) near.userData.swing = 1;
    play('bang', near && Math.hypot(near.position.x - P.x, near.position.z - P.z) < 12 ? 1 : 0.6); return { t: 0.3, step() {} };
  },
  hands() {
    $('hands').style.display = 'block'; play('shriek', 0.7);
    return { t: 0.5, step() {} };
  },
  dark() {  // the light dies, something breathes, the light comes back
    play('whisper', 1); let done = false;
    return { t: 2.2, step(dt, k) { torch.intensity = 0; if (k > 0.75 && !done) { done = true; play('bang', 0.8); } } };
  }
};
function startScare(name) { endEvent(); const s = SCARES[name](); if (s) { s.len = s.t; event = s; lastScare = name; } return !!s; }
function updateScares(dt) {
  if (event) { event.t -= dt; event.step(dt, 1 - event.t / event.len); if (event.t <= 0) endEvent(); return; }
  if (!cfg.scares || (typeof tut !== 'undefined' && tut) || P.hidden || P.down || M.mode === 'chase') return;
  if ((scareIn -= dt) > 0) return;
  const names = Object.keys(SCARES).filter(n => n !== lastScare);
  if (startScare(names[Math.random() * names.length | 0])) scareIn = cfg.scares === 2 ? 12 + rnd(16) : 30 + rnd(35);
  else scareIn = 3;
}
const scareWorld = updateWorld;
updateWorld = function (dt) { scareWorld(dt); updateScares(dt); };
const scareBase = jumpscare;
jumpscare = function () { endEvent(); scareBase(); play('shriek', 1); play('sting', 0.8); };
const buildBase = buildLevel;
buildLevel = function () { event = null; ghost = null; $('hands').style.display = 'none'; buildBase(); };

// ---------- choice of background music ----------
updateMusic = function () {
  if (!ac) return;
  const inGame = state === 'play' || state === 'online';
  const calm = ['ambient', 'lullaby', 'dread'][cfg.track] || 'ambient';
  const want = inGame ? (M && M.mode === 'chase' && !(typeof tut !== 'undefined' && tut) ? 'chase' : calm) : state === 'tape' || state === 'scare' || state === 'pause' ? null : 'theme';
  for (const name of ['theme', 'ambient', 'lullaby', 'dread', 'chase']) {
    if (!music[name]) {
      if (name !== want || !buffers[name]) continue;
      const src = ac.createBufferSource(), gain = ac.createGain();
      src.buffer = buffers[name]; src.loop = true; gain.gain.value = 0; src.connect(gain); gain.connect(master); src.start(); music[name] = gain;
    }
    music[name].gain.setTargetAtTime(name === want ? cfg.music : 0, ac.currentTime, name === 'chase' ? 0.15 : 0.6);
  }
  if (tapeSource && state !== 'tape' && state !== 'pause') { tapeSource.stop(); tapeSource = null; }
};
for (const k of ['scares', 'track']) { $(k).value = cfg[k]; $(k).oninput = () => { cfg[k] = +$(k).value; try { localStorage.setItem('rs_cfg2', JSON.stringify(cfg)); } catch (e) {} }; }
