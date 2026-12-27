// ========== phones: fewer, smaller buttons, only the ones the mode needs ==========
$('otouch').insertAdjacentHTML('beforeend', '<button class="t" id="oWeapon"><span>swap</span></button><button class="t" id="oNade"><span>bomb</span></button>');
tap('oWeapon', () => nextGun()); tap('oNade', () => nade());
document.head.insertAdjacentHTML('beforeend', `<style>
#otouch{--k:min(var(--b),21vh)}
#otouch .t{width:var(--k);height:var(--k);right:calc(14px + var(--x)*var(--k) + env(safe-area-inset-right));bottom:calc(14px + var(--y)*var(--k))}
body.lefty #otouch .t{right:auto;left:calc(14px + var(--x)*var(--k))}
#otouch .t span{font-size:calc(var(--k)*.17)}
body #otouch #oMenu,body #otouch #oMic,body #otouch #oPing{width:44px;height:44px;top:10px;bottom:auto;left:auto}
body #otouch #oMenu{right:calc(10px + env(safe-area-inset-right))}
body #otouch #oMic{right:calc(62px + env(safe-area-inset-right))}
body #otouch #oPing{right:calc(114px + env(safe-area-inset-right))}
body #otouch #oMic span,body #otouch #oPing span{font-size:10px}
body.touch #ohud{right:10px;top:60px;font-size:11px;max-height:34vh;overflow:hidden}
body.touch.online #msg{top:100px;padding:0 160px;font-size:14px}
body.touch.online #funbar.arena{display:none!important}
body.touch #funbar{top:auto;bottom:6px;gap:2px}body.touch #funbar button{padding:6px 4px;font-size:10px;min-width:44px}
body.touch #radar{top:6px;bottom:auto;width:86px;height:86px}
body.touch.online #info{font-size:11px;line-height:1.5;padding:4px 16px 6px 8px}
body.touch.online .bar{width:110px;height:6px}
body.touch #stick{width:min(120px,32vh);height:min(120px,32vh)}
body.touch #knob{left:calc(50% - 23px);top:calc(50% - 23px)}
@media(max-height:560px) and (orientation:landscape){
 #skinbox{width:52vw;justify-content:safe center;gap:4px;padding:4px 0}
 #skinRows{display:grid;grid-template-columns:1fr 1fr;gap:4px}
 #skinRows>*{grid-column:auto;margin:0!important}#skinRows>button{grid-column:1/-1}
 #skinRows div{grid-template-columns:30px 1fr 1fr 30px;margin:0;font-size:11px}
 #skinbox button{padding:6px 4px;font-size:14px;flex:none}
 #skinDone{position:sticky;bottom:0;background:#4a0d12}
}
@media(max-height:420px){
 .screen{gap:4px 10px;padding:6px 10px}
 .screen h1{font-size:11vh}.screen h2{font-size:7vh}
 .screen button,#menu button{min-width:170px;padding:5px 10px;font-size:13px;letter-spacing:1px}
 .screen label{font-size:12px}.screen p{font-size:11px}
 .cards div{padding:3px 8px;font-size:11px}
}
</style>`);
if (isTouch) document.body.classList.add('touch');
const BUTTONS = ['oUse', 'oRun', 'oFire', 'oLight', 'oReload', 'oHeal', 'oPing', 'oMic', 'oWeapon', 'oNade'];
function layoutFor() {
  const mode = G && G.arena, mic = { oMic: [0, 0, 'mic'] };
  if (!mode) return { ...mic, oPing: [0, 0, 'ping'], oRun: [0, 0, 'run'], oUse: [0, 1.12, 'use'], oFire: [1.12, 0, 'fire'], oLight: [1.12, 1.12, 'light'], oReload: [2.24, 0, 'load'], oHeal: [2.24, 1.12, 'heal'] };
  if (mode === RACE) return { ...mic, oRun: [0, 0, 'nitro'] };
  if (mode === BALL) return { ...mic, oFire: [0, 0, 'kick'], oRun: [1.12, 0, 'run'] };
  if (mode === BOMB || zombie(net.me)) return { ...mic, oRun: [0, 0, 'run'] };
  return { ...mic, oFire: [0, 0.2, 'fire'], oRun: [1.12, 0, 'run'], oReload: [0, 1.32, 'load'], oNade: [1.12, 1.12, 'bomb'], ...(mode === 7 ? {} : { oWeapon: [2.24, 0, 'swap'] }) };
}
let shownLayout = '';
function placeButtons() {
  const layout = layoutFor(), key = JSON.stringify(layout);
  $('funbar').classList.toggle('arena', !!(G && G.arena));
  if (key === shownLayout) return;
  shownLayout = key;
  for (const id of BUTTONS) {
    const el = $(id), spot = layout[id];
    el.style.display = spot ? '' : 'none';
    if (!spot) continue;
    el.style.setProperty('--x', spot[0]); el.style.setProperty('--y', spot[1]); el.querySelector('span').textContent = spot[2];
    translateNode(el);
  }
}
const phoneHud = drawOnlineHud;
drawOnlineHud = function (dt, near, dist) { phoneHud(dt, near, dist); placeButtons(); };
// the two modes that need other players are not offered in a bots room
const phoneLobby = drawLobby;
drawLobby = function () {
  if (net) for (const o of $('omode').options) o.hidden = o.disabled = !!net.solo && (o.value === '0' || o.value === '1');
  phoneLobby();
};
Object.assign(AR, { 'swap': 'سلاح', 'bomb': 'قنبلة', 'kick': 'شوط', 'nitro': 'نيترو' });
