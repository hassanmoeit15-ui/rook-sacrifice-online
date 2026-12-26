// ---------- detailed models (all original, built in code) ----------
const skinTex = tex((g, w, h) => {
  g.fillStyle = '#8f8880'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { g.fillStyle = ['rgba(70,30,40,.25)', 'rgba(40,45,55,.2)', 'rgba(190,180,160,.2)'][i % 3]; g.beginPath(); g.arc(rnd(w), rnd(h), 2 + rnd(14), 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(70,0,10,.55)';
  for (let i = 0; i < 24; i++) { let x = rnd(w), y = rnd(h); g.lineWidth = 1 + rnd(1.5); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += rnd(20) - 10; y += rnd(18); g.lineTo(x, y); } g.stroke(); }
}, 256, 256);
const clothTex = tex((g, w, h) => { g.fillStyle = '#19131a'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 4) { g.fillStyle = `rgba(90,70,90,${rnd(0.25)})`; g.fillRect(x, 0, 1, h); } grime(g, w, h, 900, 0.7, 6); }, 256, 256);
const woodTex = smooth(tex((g, w, h) => { g.fillStyle = '#4b2517'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(${rnd(1) < .5 ? '15,6,3' : '120,70,40'},${.2 + rnd(.3)})`; g.lineWidth = 1 + rnd(3); const x = rnd(w); g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rnd(30) - 15, h * .3, x + rnd(30) - 15, h * .7, x + rnd(20) - 10, h); g.stroke(); } grime(g, w, h, 900, .5, 5); }, 256, 256));
const rustTex = smooth(tex((g, w, h) => { g.fillStyle = '#35545f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${110 + rnd(50)},${45 + rnd(25)},15,${rnd(.45)})`; g.beginPath(); g.arc(rnd(w), rnd(1) < .6 ? h - rnd(rnd(h)) : rnd(h), 1 + rnd(9), 0, 7); g.fill(); } g.strokeStyle = 'rgba(200,210,210,.25)'; for (let i = 0; i < 25; i++) { const x = rnd(w), y = rnd(h); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(40) - 20, y + rnd(12)); g.stroke(); } }, 256, 256));

// a smooth tapered bone-and-muscle segment hanging down from its joint
function segment(parent, len, r0, r1, m) {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, len, 10), m); o.position.y = -len / 2; parent.add(o);
  for (const [r, y] of [[r0 * 1.12, 0], [r1 * 1.15, -len]]) { const j = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), m); j.position.y = y; parent.add(j); }
  return o;
}
const group = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
const spike = (parent, r, len, m, x, y, z) => { const o = new THREE.Mesh(new THREE.ConeGeometry(r, len, 7), m); o.position.set(x, y, z); parent.add(o); return o; };

function skullGeometry() {
  const geo = new THREE.SphereGeometry(0.31, 40, 32), p = geo.attributes.position, v = new THREE.Vector3();
  const dent = (cx, cy, rad, depth) => { const d = Math.hypot(v.x - cx, v.y - cy); if (v.z > 0 && d < rad) v.z -= depth * (1 - (d / rad) ** 2); };
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.y *= 1.12;
    if (v.y < -0.05) { const k = 1 + (v.y + 0.05) * 1.5; v.x *= Math.max(0.55, k); v.z *= Math.max(0.75, k); }  // gaunt jaw
    dent(-0.11, 0.05, 0.11, 0.13); dent(0.11, 0.05, 0.11, 0.13); dent(0, -0.05, 0.05, 0.05);
    dent(-0.19, -0.1, 0.1, 0.07); dent(0.19, -0.1, 0.1, 0.07);
    if (v.z > 0.1 && v.y > 0.1 && v.y < 0.17) v.z += 0.03;  // brow
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeCaster() {
  const g = new THREE.Group();
  const skin = new THREE.MeshPhongMaterial({ map: skinTex, shininess: 14, specular: 0x332222, emissive: 0x0d0708 });
  const cloth = new THREE.MeshPhongMaterial({ map: clothTex, shininess: 3, side: THREE.DoubleSide });
  const bone = new THREE.MeshPhongMaterial({ color: 0xa79d8a, emissive: 0x150c08, shininess: 30 });
  const flat = c => new THREE.MeshBasicMaterial({ color: c, fog: false });
  const red = flat(0xff1a10), dark = flat(0x050000);

  // torso: a torn hoodie over a starved frame
  const profile = [[0.2, 0], [0.19, 0.18], [0.16, 0.34], [0.26, 0.6], [0.34, 0.86], [0.3, 1.0], [0.1, 1.08]].map(([r, y]) => new THREE.Vector2(r, y));
  const torso = new THREE.Mesh(new THREE.LatheGeometry(profile, 22), cloth); torso.position.y = 0.95; torso.scale.z = 0.62; g.add(torso);
  for (let i = 0; i < 5; i++) for (const side of [-1, 1]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.19 - i * 0.008, 0.016, 6, 14, 1.9), bone);
    rib.position.set(side * 0.02, 1.72 - i * 0.11, 0.06 + i * 0.006); rib.rotation.set(Math.PI / 2 - 0.25, 0, side > 0 ? -0.35 : Math.PI - 1.55); g.add(rib);
  }
  for (let i = 0; i < 9; i++) { const s = spike(g, 0.045, 0.24 - Math.abs(4 - i) * 0.02, bone, 0, 1.05 + i * 0.11, -0.22); s.rotation.x = -1.9; }
  for (let i = 0; i < 14; i++) {  // ragged hem
    const a = i / 14 * Math.PI * 2, rag = spike(g, 0.07, 0.3 + (i % 3) * 0.14, cloth, Math.sin(a) * 0.19, 0.9 - (i % 3) * 0.05, Math.cos(a) * 0.13); rag.rotation.x = Math.PI; rag.scale.z = 0.2; rag.rotation.y = a;
  }
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.38, 20, 14, 0, Math.PI * 2, 0, 1.9), cloth); hood.position.set(0, 2.17, -0.03); hood.rotation.x = -0.95; g.add(hood);
  const neck = group(g, 0, 2.14, 0.02); segment(neck, 0.18, 0.07, 0.1, skin);

  // head
  const head = group(g, 0, 2.25, 0.1);
  head.add(new THREE.Mesh(skullGeometry(), skin));
  for (const x of [-0.11, 0.11]) {
    const hole = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10), dark); hole.position.set(x, 0.05, 0.17); head.add(hole);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 6), red); iris.position.set(x * 0.92, 0.048, 0.232); head.add(iris);
  }
  [[0.01, 0.3, 0.19, 0.5], [0.06, 0.23, 0.25, -0.7], [0.02, 0.17, 0.285, 0.35], [-0.19, -0.06, 0.23, 0.9]].forEach(([x, y, z, r]) => { const c = box(0.012, 0.09, 0.012, red, x, y, z); c.rotation.z = r; head.add(c); });
  const jaw = group(head, 0, -0.15, 0.17);
  const maw = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 10), dark); maw.scale.set(1.15, 0.55, 0.6); maw.position.set(0, -0.04, 0.03); jaw.add(maw);
  for (let i = 0; i < 9; i++) {
    const x = -0.1 + i * 0.025, z = 0.11 - Math.abs(4 - i) * 0.008;
    spike(jaw, 0.011, 0.05 + (i % 2) * 0.03, bone, x, -0.01, z).rotation.x = Math.PI;
    spike(jaw, 0.01, 0.035 + ((i + 1) % 2) * 0.025, bone, x, -0.075, z - 0.005);
  }
  for (const side of [-1, 1]) {  // curved horns
    let p = group(head, side * 0.22, 0.22, -0.02); p.rotation.z = -side * 0.8;
    for (let i = 0; i < 4; i++) { const r = 0.055 - i * 0.012; const s = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.011, r, 0.16, 8), bone); s.position.y = 0.08; p.add(s); p = group(p, 0, 0.15, 0); p.rotation.z = side * 0.32; }
  }
  const crown = makeRook(0x3a2f36, 0x2a0608); crown.scale.set(0.72, 0.62, 0.72); crown.position.set(0.05, 0.28, -0.02); crown.rotation.z = -0.3; head.add(crown);

  // jointed arms and legs
  const fingers = [], arms = [], elbows = [], knees = [];
  const arm = (x, y, scale, lean) => {
    const shoulder = group(g, x, y, 0); shoulder.scale.setScalar(scale); shoulder.rotation.z = lean;
    segment(shoulder, 0.66, 0.085, 0.052, cloth);
    const elbow = group(shoulder, 0, -0.66, 0); segment(elbow, 0.62, 0.05, 0.032, skin);
    const hand = group(elbow, 0, -0.66, 0); const palm = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), skin); palm.scale.set(1, 1.2, 0.5); hand.add(palm);
    for (let i = -1; i <= 2; i++) {
      const f = group(hand, i * 0.035 - 0.015, -0.05, 0); f.rotation.z = i * 0.09; segment(f, 0.2, 0.017, 0.012, skin);
      const tip = group(f, 0, -0.2, 0); tip.rotation.x = -0.45; segment(tip, 0.17, 0.012, 0.008, skin); spike(tip, 0.012, 0.13, bone, 0, -0.23, 0).rotation.x = Math.PI;
      fingers.push(f);
    }
    arms.push(shoulder); elbows.push(elbow);
  };
  arm(-0.4, 1.9, 1, 0); arm(0.4, 1.9, 1, 0);
  if (floor > 0) { arm(-0.3, 1.58, 0.82, -0.9); arm(0.3, 1.58, 0.82, 0.9); }
  const legs = [-0.15, 0.15].map(x => {
    const hip = group(g, x, 1.0, 0); segment(hip, 0.5, 0.11, 0.072, cloth);
    const knee = group(hip, 0, -0.5, 0); segment(knee, 0.46, 0.066, 0.045, skin);
    const foot = box(0.13, 0.07, 0.3, skin, 0, -0.47, 0.08); knee.add(foot);
    for (let i = -1; i <= 1; i++) spike(knee, 0.014, 0.1, bone, i * 0.035, -0.48, 0.27).rotation.x = Math.PI / 2;
    knees.push(knee); return hip;
  });

  const eye = new THREE.PointLight(0xff1010, 1.1, 6); eye.position.set(0, 2.25, 0.6); g.add(eye);
  g.scale.setScalar(1.1);
  const body = new THREE.Group(), inner = new THREE.Group(); body.position.y = 1; inner.position.y = -1;
  g.children.filter(o => !legs.includes(o)).forEach(o => inner.add(o));
  body.add(inner); g.add(body);
  const soot = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false });
  const smoke = Array.from({ length: 18 }, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 1), soot); m.userData = { a: rnd(6.3), r: 0.3 + rnd(0.45), y: rnd(2.4) }; g.add(m); return m; });
  g.userData = { head, jaw, fingers, arms, elbows, legs, knees, body, smoke };
  return g;
}

function animateCaster(dt, moved, chasing) {
  const u = caster.userData, sw = moved ? Math.sin(M.step) : 0;
  u.legs.forEach((l, i) => l.rotation.x = (i ? -sw : sw) * 0.6);
  u.knees.forEach((k, i) => k.rotation.x = moved ? Math.max(0, Math.cos(M.step + i * Math.PI)) * 0.9 : 0.05);
  u.arms.forEach((a, i) => a.rotation.x = chasing ? -1.3 + Math.sin(M.step + i * 2) * 0.35 : (i % 2 ? sw : -sw) * 0.4 + Math.sin(P.time * 1.3 + i) * 0.05);
  u.elbows.forEach((e, i) => e.rotation.x = chasing ? -0.5 + Math.sin(M.step * 1.3 + i) * 0.3 : -0.25);
}

function makeLocker() {
  const g = new THREE.Group();
  const steel = new THREE.MeshPhongMaterial({ map: rustTex, shininess: 12, specular: 0x111111, color: 0x8899a0 });
  const dark = mat(0x070a0b), chrome = new THREE.MeshPhongMaterial({ color: 0x99a0a5, shininess: 80 });
  g.add(box(0.05, 2.3, 0.6, steel, -0.49, 1.15, 0), box(0.05, 2.3, 0.6, steel, 0.49, 1.15, 0), box(1.03, 0.07, 0.64, steel, 0, 2.33, 0), box(1.03, 0.1, 0.62, steel, 0, 0.05, 0), box(0.94, 2.2, 0.04, dark, 0, 1.18, -0.27));
  const door = group(g, -0.47, 0, 0.3);
  door.add(box(0.93, 2.19, 0.04, steel, 0.47, 1.2, 0), box(0.8, 2.0, 0.015, steel, 0.47, 1.2, 0.025));
  for (const y0 of [1.78, 0.34]) for (let i = 0; i < 5; i++) { const slat = box(0.56, 0.035, 0.03, dark, 0.47, y0 + i * 0.075, 0.035); slat.rotation.x = 0.5; door.add(slat); }
  door.add(box(0.05, 0.24, 0.06, chrome, 0.82, 1.2, 0.06), box(0.18, 0.1, 0.01, mat(0xd8cfa8), 0.47, 1.62, 0.038));
  for (const y of [0.4, 1.2, 2.0]) g.add(box(0.05, 0.14, 0.07, chrome, -0.48, y, 0.31));
  g.userData = { uses: 0, door, swing: 0 };
  return g;
}

function makeDoor([cx, cz]) {
  const g = new THREE.Group();
  const wood = new THREE.MeshPhongMaterial({ map: woodTex, shininess: 25, emissive: 0x0d0503 });
  const frame = new THREE.MeshPhongMaterial({ map: woodTex, color: 0x776660, shininess: 10 });
  const brass = new THREE.MeshPhongMaterial({ color: 0xc9a44c, emissive: 0x2a1e06, shininess: 90 });
  const iron = new THREE.MeshPhongMaterial({ color: 0x45484c, shininess: 50 });
  g.add(box(0.22, 2.95, 0.4, frame, -1.06, 1.47, 0), box(0.22, 2.95, 0.4, frame, 1.06, 1.47, 0), box(2.45, 0.24, 0.44, frame, 0, 2.92, 0), box(2.55, 0.08, 0.5, frame, 0, 3.07, 0), box(2.2, 0.06, 0.55, iron, 0, 0.03, 0));
  g.add(box(1.9, 2.8, 0.02, new THREE.MeshBasicMaterial({ color: 0x000000 }), 0, 1.4, -0.14));
  const hinges = [-1, 1].map(side => {
    const h = group(g, side * 0.95, 0, 0), mid = -side * 0.475;
    h.add(box(0.93, 2.76, 0.1, wood, mid, 1.4, 0));
    for (const [y, tall] of [[0.6, 0.7], [1.72, 1.2]]) {  // raised panels with mouldings
      h.add(box(0.54, tall - 0.14, 0.14, wood, mid, y, 0));
      for (const dx of [-0.31, 0.31]) h.add(box(0.05, tall, 0.13, frame, mid + dx, y, 0));
      for (const dy of [-tall / 2, tall / 2]) h.add(box(0.67, 0.05, 0.13, frame, mid, y + dy, 0));
    }
    for (const y of [0.35, 1.4, 2.45]) { const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 10), iron); hinge.position.set(0, y, 0.08); h.add(hinge); }
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 10), brass); knob.position.set(-side * 0.82, 1.22, 0.14); h.add(knob, box(0.08, 0.3, 0.02, brass, -side * 0.82, 1.2, 0.06));
    return h;
  });
  const bar = box(1.75, 0.09, 0.07, iron, 0, 1.55, 0.17), lock = new THREE.Group();
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 8, 16, Math.PI), iron); shackle.position.y = 0.12;
  lock.add(box(0.24, 0.24, 0.1, brass), shackle, box(0.04, 0.08, 0.02, iron, 0, -0.02, 0.055)); lock.position.set(0, 1.36, 0.23);
  const sign = box(0.9, 0.3, 0.1, new THREE.MeshBasicMaterial({ map: tex((c, w, h) => { c.fillStyle = '#111'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = 'bold 44px sans-serif'; c.textAlign = 'center'; c.fillText(tr('EXIT'), w / 2, 47); }, 128, 64), color: 0xaa1111 }), 0, 3.3, 0.1);
  g.add(bar, lock, sign);
  g.userData = { hinges, bar, lock, sign, open: false };
  g.position.set(center(cx), 0, center(cz));
  const [dx, dz] = DIRS.find(([x, z]) => !wall(cx + x, cz + z));
  g.rotation.y = Math.atan2(dx, dz);
  return g;
}
