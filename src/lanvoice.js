// ========== voice on a local room / hotspot: sent through the host's phone (never leaves your network) ==========
// Direct voice links often cannot see a phone's own hotspot, so this uses the same path as the game.
const STEPS = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767];
const MOVE = [-1, -1, -1, -1, 2, 4, 6, 8];
function adpcmStep(s, code) {  // IMA ADPCM, 4 bits per sample
  const step = STEPS[s.i];
  let d = step >> 3; if (code & 4) d += step; if (code & 2) d += step >> 1; if (code & 1) d += step >> 2;
  s.p = Math.max(-32768, Math.min(32767, s.p + (code & 8 ? -d : d)));
  s.i = Math.max(0, Math.min(88, s.i + MOVE[code & 7]));
}
function packVoice(samples, s) {
  const head = [s.p, s.i], out = new Uint8Array(samples.length >> 1);
  for (let n = 0; n < out.length * 2; n++) {
    const step = STEPS[s.i];
    let diff = Math.max(-1, Math.min(1, samples[n])) * 32767 - s.p, code = 0;
    if (diff < 0) { code = 8; diff = -diff; }
    if (diff >= step) { code |= 4; diff -= step; } if (diff >= step >> 1) { code |= 2; diff -= step >> 1; } if (diff >= step >> 2) code |= 1;
    adpcmStep(s, code); out[n >> 1] |= n & 1 ? code << 4 : code;
  }
  return [head[0], head[1], btoa(String.fromCharCode(...out))];
}
function unpackVoice([p, i, text]) {
  const bytes = atob(String(text).slice(0, 4000)), out = new Float32Array(bytes.length * 2), s = { p: +p || 0, i: Math.max(0, Math.min(88, i | 0)) };
  for (let n = 0; n < out.length; n++) { const b = bytes.charCodeAt(n >> 1); adpcmStep(s, n & 1 ? b >> 4 : b & 15); out[n] = s.p / 32768; }
  return out;
}
function lanLink(id) {
  const link = V.links[id] = { at: 0, call: { close() {} }, el: {} };
  link.src = ac.createGain(); link.filter = ac.createBiquadFilter(); link.gain = ac.createGain(); link.wet = ac.createGain();
  link.pan = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); link.meter = ac.createAnalyser(); link.meter.fftSize = 512;
  link.filter.frequency.value = 12000; link.wet.gain.value = 0;
  link.src.connect(link.meter); link.src.connect(link.filter); link.filter.connect(link.gain); link.gain.connect(link.pan);
  link.pan.connect(V.out); link.pan.connect(link.wet); link.wet.connect(V.reverb);
  return link;
}
function hearVoice(peerId, data) {
  if (!net || !net.lan || !voiceStart() || !Array.isArray(data)) return;
  const id = pidOf(peerId);
  if (!net.players[id] || id === net.me) return;
  const link = V.links[id] || lanLink(id), samples = unpackVoice(data);
  if (!samples.length) return;
  const buffer = ac.createBuffer(1, samples.length, 8000); buffer.getChannelData(0).set(samples);
  const node = ac.createBufferSource(); node.buffer = buffer; node.connect(link.src);
  if (link.at < ac.currentTime + 0.02 || link.at > ac.currentTime + 0.8) link.at = ac.currentTime + 0.12;
  node.start(link.at); link.at += buffer.duration;
  V.heard = (V.heard || 0) + 1;
}
function captureVoice(v) {
  const src = ac.createMediaStreamSource(v.stream), proc = ac.createScriptProcessor(2048, 1, 1), mute = ac.createGain();
  mute.gain.value = 0; src.connect(proc); proc.connect(mute); mute.connect(ac.destination);
  const ratio = ac.sampleRate / 8000, state = { p: 0, i: 0 };
  let rest = 0, sum = 0, count = 0, chunk = [], hang = 0;
  proc.onaudioprocess = e => {
    if (V !== v) { proc.onaudioprocess = null; proc.disconnect(); return; }
    for (const x of e.inputBuffer.getChannelData(0)) {
      sum += x; count++;
      if (++rest >= ratio) { rest -= ratio; chunk.push(sum / count); sum = 0; count = 0; }
    }
    while (chunk.length >= 960) {  // 120 ms
      const part = chunk.splice(0, 960), rms = Math.sqrt(part.reduce((a, x) => a + x * x, 0) / part.length);
      if (rms > 0.004) hang = 5;
      if (!micOn || !net || !net.lan || !net.peer.socket || hang-- <= 0) continue;
      const voice = packVoice(part, state);
      for (const id of Object.keys(net.players)) if (id !== net.me && !net.players[id].bot) net.peer.socket.send({ type: 'DATA', dst: peerOf(id), payload: { voice } });
    }
  };
  v.proc = proc;
}
setInterval(() => { if (V && V.real && net && net.lan && !V.proc) captureVoice(V); }, 300);
const directSync = voiceSync;
voiceSync = function () {
  if (!net || !net.lan) return directSync();
  if (!net.players[net.me] || !voiceStart()) return;
  for (const id of Object.keys(V.links)) if (!net.players[id]) unwire(id);
};
const directRetry = retryMic;
retryMic = async function (v) {
  if (!net || !net.lan) return directRetry(v);
  try {
    const s = await openMic();
    if (V !== v) return s.getTracks().forEach(t => t.stop());
    Object.assign(v, { real: true, stream: s, error: '', ready: Promise.resolve(s), meter: ac.createAnalyser() });
    v.meter.fftSize = 512; ac.createMediaStreamSource(s).connect(v.meter); micOn = true; netMsg(''); drawMic();
  } catch (e) { netMsg(`Microphone problem: ${micError(e)}. Tap the mic button to try again.`); }
};
