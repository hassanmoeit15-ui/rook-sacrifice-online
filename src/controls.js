// ---------- one-tap mute and movable touch buttons ----------
let muted = false, layout = {}, editing = false, editFrom = 'menu', drag = null;
try { muted = localStorage.getItem('rs_mute') === '1'; layout = JSON.parse(localStorage.getItem('rs_layout')) || {}; } catch (e) {}
const store = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const movable = () => [$('stick'), ...document.querySelectorAll('#touch .t:not(#bPause):not(#bMute):not(#bMap)')];

function applyVolume() {
  if (master) master.gain.value = muted ? 0 : cfg.vol;
  document.querySelectorAll('.soundbtn').forEach(b => b.textContent = muted ? 'Sound: Off' : 'Sound: On');
  $('bMute').classList.toggle('muted', muted);
}
function toggleMute() { audioInit(); muted = !muted; store('rs_mute', muted ? '1' : '0'); applyVolume(); }

// positions are saved as fractions of the screen (center of each control)
function applyLayout() {
  for (const el of movable()) {
    const p = layout[el.id], half = el.id === 'stick' ? '60px' : 'var(--b) / 2';
    el.style.left = p ? `clamp(0px, calc(${p[0] * 100}% - ${half}), calc(100% - 2 * ${half}))` : '';
    el.style.top = p ? `clamp(0px, calc(${p[1] * 100}% - ${half}), calc(100% - 2 * ${half}))` : '';
    el.style.right = el.style.bottom = p ? 'auto' : '';
  }
}
function editControls() {
  editFrom = state === 'pause' ? 'pause' : 'menu'; editing = true;
  show(null); $('touch').style.display = 'block'; $('bBreath').style.display = 'flex';
  document.body.classList.add('editing');
}
function doneControls() {
  editing = false; drag = null; document.body.classList.remove('editing');
  $('touch').style.display = 'none'; $('bBreath').style.display = 'none';
  show('settings'); returnTo = editFrom;
}
// while editing, touches move the controls instead of pressing them
$('touch').addEventListener('pointerdown', e => {
  if (!editing) return;
  e.stopPropagation(); e.preventDefault();
  const el = movable().find(m => m.contains(e.target));
  if (el) { drag = { el, id: e.pointerId }; el.setPointerCapture(e.pointerId); }
}, true);
addEventListener('pointermove', e => {
  if (!editing || !drag || e.pointerId !== drag.id) return;
  layout[drag.el.id] = [Math.min(1, Math.max(0, e.clientX / innerWidth)), Math.min(1, Math.max(0, e.clientY / innerHeight))];
  applyLayout();
});
const drop = () => { if (drag) store('rs_layout', JSON.stringify(layout)); drag = null; };
addEventListener('pointerup', drop); addEventListener('pointercancel', drop);

$('editControls').onclick = editControls;
$('editDone').onclick = doneControls;
$('editReset').onclick = () => { layout = {}; store('rs_layout', '{}'); applyLayout(); };
document.querySelectorAll('.soundbtn').forEach(b => b.onclick = toggleMute);
tap('bMute', toggleMute);
addEventListener('keydown', e => { if (e.code === 'KeyM' && !e.repeat) toggleMute(); });
if (!isTouch) $('editControls').style.display = 'none';
