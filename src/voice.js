// ========== built-in voice chat that obeys the building ==========
let V = null, micOn = true;
const peerOf = id => id === 'h' ? 'rooksac-' + net.code : id;
const pidOf = peerId => peerId === 'rooksac-' + net.code ? 'h' : peerId;
function impulse(sec) {
  const n = ac.sampleRate * sec | 0, b = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.5); }
  return b;
}
const micError = e => e.name === 'Error' ? e.message : e.name;
async function openMic() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('NoMicAPI');
  try { return await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
  catch (e) { if (e.name === 'NotAllowedError') throw e; return navigator.mediaDevices.getUserMedia({ audio: true }); }
}
// try the microphone again without leaving the room
async function retryMic(v) {
  if (v.asking) return;
  v.asking = true;
  try {
    const s = await openMic();
    if (V !== v) return s.getTracks().forEach(t => t.stop());
    micOn = true; v.real = true; v.stream = s; v.error = ''; v.ready = Promise.resolve(s);
    v.meter = ac.createAnalyser(); v.meter.fftSize = 512; ac.createMediaStreamSource(s).connect(v.meter);
    Object.keys(v.links).forEach(unwire); netMsg(''); drawMic(); voiceSync();
    // the side that normally waits for the call has to call now, to replace its silent stream
    for (const id of Object.keys(net.players)) if (id !== net.me && !net.players[id].bot && net.me < id) wire(net.peer.call(peerOf(id), s));
  } catch (e) { netMsg(`Microphone problem: ${micError(e)}. Tap the mic button to try again.`); }
  finally { v.asking = false; }
}
// phones keep audio asleep until a touch
addEventListener('pointerdown', () => { if (ac && ac.state === 'suspended' && state !== 'pause') ac.resume(); }, true);
function voiceStart() {
  if (V || !ac) return V;
  const v = V = { links: {}, level: 0, sent: 0, real: false, reverb: ac.createConvolver(), out: ac.createGain() };
  v.reverb.buffer = impulse(1.8); v.reverb.connect(v.out); v.out.connect(ac.destination);
  const silent = () => ac.createMediaStreamDestination().stream;
  v.ready = openMic().then(s => {
    if (V !== v) { s.getTracks().forEach(t => t.stop()); return s; }
    v.real = true; v.stream = s; v.meter = ac.createAnalyser(); v.meter.fftSize = 512; ac.createMediaStreamSource(s).connect(v.meter);
    s.getAudioTracks().forEach(t => t.enabled = micOn); drawMic(); return s;
  }).catch(e => { v.stream = silent(); v.error = micError(e); netMsg(`Microphone problem: ${v.error}. Tap the mic button to try again.`); drawMic(); return v.stream; });
  return v;
}
function wire(call) {
  const id = pidOf(call.peer), link = { call };
  if (V.links[id]) unwire(id);
  V.links[id] = link;
  call.on('stream', s => {
    if (!V || V.links[id] !== link || link.gain) return;
    // Chrome only feeds WebAudio from a remote stream that is also attached to an element
    link.el = new Audio(); link.el.muted = true; link.el.srcObject = s; link.el.play().catch(() => {});
    link.src = ac.createMediaStreamSource(s); link.filter = ac.createBiquadFilter(); link.gain = ac.createGain(); link.wet = ac.createGain();
    link.pan = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); link.meter = ac.createAnalyser(); link.meter.fftSize = 512;
    link.filter.frequency.value = 12000; link.wet.gain.value = 0;
    link.src.connect(link.meter); link.src.connect(link.filter); link.filter.connect(link.gain); link.gain.connect(link.pan);
    link.pan.connect(V.out); link.pan.connect(link.wet); link.wet.connect(V.reverb);
  });
  const gone = () => { if (V && V.links[id] === link) unwire(id); };
  call.on('close', gone); call.on('error', gone);
}
function unwire(id) {
  const l = V.links[id]; delete V.links[id];
  if (!l) return;
  if (l.gain) { l.src.disconnect(); l.pan.disconnect(); l.wet.disconnect(); l.el.srcObject = null; }
  l.call.close();
}
function voiceSync() {
  if (!net || net.solo || !net.players[net.me] || !voiceStart()) return;
  const v = V;
  v.ready.then(stream => {
    if (V !== v || !net) return;
    for (const id of Object.keys(v.links)) if (!net.players[id]) unwire(id);
    for (const id of Object.keys(net.players)) if (id !== net.me && !net.players[id].bot && !v.links[id] && net.me > id) wire(net.peer.call(peerOf(id), stream));  // one side calls
  });
}
function voiceStop() {
  if (!V) return;
  Object.keys(V.links).forEach(unwire);
  if (V.real) V.stream.getTracks().forEach(t => t.stop());
  V.out.disconnect(); V = null;
}
const vpeerBase = newPeer;
newPeer = function (id) {
  const peer = vpeerBase(id);
  peer.on('call', call => { const v = voiceStart(); if (!v) return; v.ready.then(s => { if (V === v) { wire(call); call.answer(s); } }); });
  return peer;
};
const vlobbyBase = drawLobby; drawLobby = function () { vlobbyBase(); voiceSync(); if (!G) voiceClean(); };
const vleaveBase = leaveRoom; leaveRoom = function () { voiceStop(); vleaveBase(); };

const loudness = meter => {
  if (!meter) return 0;
  const d = new Uint8Array(meter.fftSize); meter.getByteTimeDomainData(d);
  let sum = 0; for (const x of d) sum += (x - 128) ** 2; return Math.sqrt(sum / d.length) / 128;
};
function setVoice(l, gain, freq, wet, pan) {
  if (!l.gain) return;
  const t = ac.currentTime;
  l.gain.gain.setTargetAtTime(gain, t, 0.08); l.filter.frequency.setTargetAtTime(freq, t, 0.08); l.wet.gain.setTargetAtTime(wet, t, 0.2);
  if (l.pan.pan) l.pan.pan.setTargetAtTime(pan, t, 0.08);
  l.now = { gain, freq, wet, pan };
}
function voiceClean() { if (V) Object.values(V.links).forEach(l => setVoice(l, 1, 12000, 0, 0)); }
// how much room there is around a spot: big spaces echo more
function openness(x, z) {
  let n = 0; const cx = toCell(x), cz = toCell(z);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = 1; k <= 4 && !wall(cx + dx * k, cz + dz * k); k++) n++;
  return n / 16;
}
function updateVoice(dt) {
  if (!V || !G) return;
  const me = G.p[net.me], iAmGhost = me.dead || me.out;
  const ear = { x: camera.position.x, z: camera.position.z }, yaw = camera.rotation.y;
  for (const [id, l] of Object.entries(V.links)) {
    const p = G.p[id]; if (!p) continue;
    l.talking = loudness(l.meter) > 0.04;
    if (p.dead || p.out) { setVoice(l, iAmGhost ? 0.9 : 0, 6000, 0.5, 0); continue; }  // the living cannot hear those who are gone
    const dx = p.x - ear.x, dz = p.z - ear.z, dist = Math.hypot(dx, dz);
    const clear = dist < 1.5 || canSee(ear.x, ear.z, p.x, p.z);
    let gain = Math.pow(Math.max(0, 1 - dist / 34), 1.6) * 1.4, freq = clear ? 9000 - dist * 180 : 650, wet = 0.08 + openness(p.x, p.z) * 0.7 + Math.min(0.3, dist / 60);
    if (!clear) gain *= 0.45;
    if (p.hidden || P.hidden) { freq = Math.min(freq, 900); gain *= 0.75; }
    if (p.down) { freq = Math.min(freq, 1800); gain *= 0.7; }
    // his presence breaks up the voice
    if (M.mode !== 'gone' && Math.hypot(p.x - caster.position.x, p.z - caster.position.z) < 9 && Math.random() < 0.3) { gain *= 0.15; freq = 500; }
    const side = dist > 0.1 ? (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / dist : 0;
    setVoice(l, gain, Math.max(400, freq), wet, Math.max(-1, Math.min(1, side)) * 0.85);
  }
  // your own voice makes noise in his world
  V.level = micOn && V.real ? loudness(V.meter) : 0;
  if ((V.sent -= dt) <= 0 && V.level > 0.09 && !me.dead && !me.out && !me.down) { V.sent = 0.6; act({ t: 'voice', v: Math.min(1, V.level * 3) }); }
}
const vframeBase = onlineFrame;
onlineFrame = function (dt) {
  vframeBase(dt); updateVoice(dt);
  if (!G || !V) return;
  const rows = $('team').children;
  Object.keys(G.p).filter(id => id !== net.me).forEach((id, i) => rows[i] && rows[i].classList.toggle('talk', !!(V.links[id] && V.links[id].talking)));
  $('oMic').classList.toggle('talk', V.level > 0.04);
};
const vactionBase = hostAction;
hostAction = function (id, m) {
  if (m.t !== 'voice') return vactionBase(id, m);
  const p = G.p[id];
  if (!p || p.dead || p.down || p.out || G.over || G.monsterGrace > 0 || G.banish > 0 || G.stun > 0 || M.mode === 'chase') return;
  const loud = Math.max(0, Math.min(1, +m.v || 0)), dist = Math.hypot(p.x - caster.position.x, p.z - caster.position.z);
  if (p.hidden && dist < 4 && loud > 0.45) { p.hidden = false; fx({ k: 'heard', id }); M.mode = 'chase'; M.lost = 4; M.prey = id; M.path = []; M.repath = 0; return; }
  if (dist > (p.hidden ? 6 : 8 + loud * 20)) return;
  M.mode = 'search'; M.searches = 3; M.last = [toCell(p.x), toCell(p.z)]; M.path = path(mCell(), M.last);
  fx({ k: 'listen', id });
};
const veffectBase = effect; let toldAt = 0;
effect = function (m) {
  if (m.k === 'heard') { if (m.id === net.me) { P.hidden = null; $('locker').style.display = 'none'; play('shriek', 1); say('He heard you inside the locker!', 3); } return; }
  if (m.k === 'listen') { if (m.id === net.me && P.time - toldAt > 8) { toldAt = P.time; play('growl', 0.5); say('He heard your voice...', 2); } return; }
  veffectBase(m);
};

function drawMic() {
  const off = !micOn || (V && !V.real && V.stream);
  $('oMic').classList.toggle('off', !!off);
  $('lobbyMic').textContent = off ? 'Mic: off' : 'Mic: on';
}
function toggleMic() {
  if (V && !V.real && V.error) return retryMic(V);
  micOn = !micOn;
  if (V && V.real) V.stream.getAudioTracks().forEach(t => t.enabled = micOn);
  drawMic();
}
tap('oMic', toggleMic); $('lobbyMic').onclick = toggleMic;
addEventListener('keydown', e => { if (e.code === 'KeyV' && !e.repeat && net && document.activeElement.tagName !== 'INPUT') toggleMic(); });
Object.assign(AR, { 'Mic: on': 'المايك: شغال', 'Mic: off': 'المايك: مقفول', 'mic': 'مايك', 'He heard your voice...': 'سمع صوتك...', 'He heard you inside the locker!': 'سمعك وإنت جوه الدولاب!', });
AR_RULES.push([/^Microphone problem: (.*)\. Tap the mic button to try again\.$/, m => `مشكلة في المايك (${m[1]}). اتأكد إن إذن المايك مفعّل للتطبيق، ودوس على زرار المايك تاني.`]);
window.__voice = () => V;
