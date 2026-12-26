// ---------- sound files and music (made by tools/make_audio.py) ----------
const buffers = {}, music = {};
let tapeSource = null;
function loadAudio() {
  for (const [name, b64] of Object.entries(AUDIO)) {
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    ac.decodeAudioData(bytes.buffer, buf => { buffers[name] = buf; }, () => {});
  }
}
function play(name, vol = 1, rate = 1) {
  if (!ac || !buffers[name] || vol <= 0.002) return null;
  const src = ac.createBufferSource(), g = ac.createGain();
  src.buffer = buffers[name]; src.playbackRate.value = rate; g.gain.value = vol; src.connect(g); g.connect(master); src.start();
  return src;
}
function updateMusic() {
  if (!ac) return;
  const want = state === 'play' ? (M.mode === 'chase' && !tut ? 'chase' : 'ambient') : state === 'tape' || state === 'scare' || state === 'pause' ? null : 'theme';
  for (const name of ['theme', 'ambient', 'chase']) {
    if (!music[name]) {
      if (!buffers[name]) continue;
      const src = ac.createBufferSource(), g = ac.createGain();
      src.buffer = buffers[name]; src.loop = true; g.gain.value = 0; src.connect(g); g.connect(master); src.start(); music[name] = g;
    }
    music[name].gain.setTargetAtTime(name === want ? cfg.music : 0, ac.currentTime, name === 'chase' ? 0.15 : 0.6);
  }
  if (tapeSource && state !== 'tape' && state !== 'pause') { tapeSource.stop(); tapeSource = null; }
}
addEventListener('pointerdown', () => audioInit());
addEventListener('keydown', () => audioInit());
