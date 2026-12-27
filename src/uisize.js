// ========== small screens: give the whole page a taller virtual screen, so everything shrinks together ==========
const UI_HEIGHTS = [520, 460, 0];  // small (default), medium, the phone's own size
document.querySelector('#settings .opts').insertAdjacentHTML('afterbegin', '<label>Screen size<select id="uisize"><option value="0">Small</option><option value="1">Medium</option><option value="2">Large</option></select></label>');
let uiSize = 0;
try { uiSize = +localStorage.getItem('rs_ui') || 0; } catch (e) {}
function applyUiSize() {
  if (!isTouch) return;
  const short = Math.min(screen.width, screen.height), want = UI_HEIGHTS[uiSize] || 0;
  const s = want > short ? Math.max(0.7, short / want).toFixed(3) : 1;
  document.querySelector('meta[name=viewport]').content = `${s === 1 ? 'width=device-width,' : ''}initial-scale=${s},minimum-scale=${s},maximum-scale=${s},user-scalable=no,viewport-fit=cover`;
  setTimeout(() => dispatchEvent(new Event('resize')), 300);
}
$('uisize').value = uiSize;
$('uisize').onchange = () => { uiSize = +$('uisize').value; store('rs_ui', String(uiSize)); applyUiSize(); };
if (!isTouch) $('uisize').parentElement.style.display = 'none';
document.head.insertAdjacentHTML('beforeend', `<style>@media(max-height:560px){body.touch.online #msg{top:100px;padding:0 160px;font-size:14px}}</style>`);
applyUiSize();
Object.assign(AR, { 'Screen size': 'حجم الشاشة', 'Small': 'صغير', 'Medium': 'وسط', 'Large': 'كبير' });
translateNode(document.body);
