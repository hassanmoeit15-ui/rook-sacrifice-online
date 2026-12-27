// ========== internet play: your own TURN relay, for networks that block direct links ==========
const readJson = k => { try { return JSON.parse(localStorage.getItem(k)) || null; } catch (e) { return null; } };
$('onlineBack').insertAdjacentHTML('beforebegin', `<button id="turnBtn">Internet setup (TURN)</button>
<div id="turnBox" style="display:none;flex-direction:column;gap:6px;align-items:center;flex:0 0 100%">
<p>Type the details from your own TURN account. Do the same on every phone.</p>
<label>Server<input id="turnUrl" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="host:port" style="direction:ltr"></label>
<label>Username<input id="turnUser" autocomplete="off" autocapitalize="off" spellcheck="false" style="direction:ltr"></label>
<label>Password<input id="turnPass" autocomplete="off" autocapitalize="off" spellcheck="false" style="direction:ltr"></label>
<button id="turnSave">Save and test</button><p id="turnOut"></p></div>`);
function turnServers({ url, user, pass }) {
  const bare = url.replace(/^turns?:/, ''), secure = /^turns:/.test(url), scheme = secure ? 'turns:' : 'turn:';
  const urls = bare.includes('?') || secure ? [scheme + bare] : [scheme + bare, scheme + bare + '?transport=tcp'];
  return { urls, username: user, credential: pass };
}
// true when the relay really hands out an address with these details
function testTurn(server) {
  return new Promise(done => {
    let pc;
    const finish = ok => { done(ok); if (pc) pc.close(); pc = null; };
    try {
      pc = new RTCPeerConnection({ iceServers: [server], iceTransportPolicy: 'relay' });
      pc.onicecandidate = e => { if (e.candidate && / typ relay/.test(e.candidate.candidate)) finish(true); };
      pc.createDataChannel('t');
      pc.createOffer().then(o => pc.setLocalDescription(o)).catch(() => finish(false));
    } catch (e) { finish(false); }
    setTimeout(() => finish(false), 9000);
  });
}
$('turnBtn').onclick = () => { $('turnBox').style.display = $('turnBox').style.display === 'none' ? 'flex' : 'none'; };
$('turnSave').onclick = async () => {
  const turn = { url: $('turnUrl').value.trim(), user: $('turnUser').value.trim(), pass: $('turnPass').value.trim() };
  const peer = readJson('rs_peer') || {};
  if (!turn.url) {
    delete peer.config; store('rs_peer', JSON.stringify(peer)); store('rs_turn', 'null');
    return $('turnOut').textContent = 'TURN removed.';
  }
  const server = turnServers(turn);
  peer.config = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, server] };
  store('rs_peer', JSON.stringify(peer)); store('rs_turn', JSON.stringify(turn));
  $('turnOut').textContent = 'Testing...';
  $('turnOut').textContent = await testTurn(server) ? 'TURN works. You can now play over the internet.' : 'TURN did not answer. Check the server, username and password.';
};
// the owner's free account, so phones need no typing; a saved (or removed) setting wins
const builtIn = { url: 'free.expressturn.com:3478', user: '000000002113840192', pass: 'b13TQieufXE/sGUibYH+lFYkyOo=' };
let untouched = false;
try { untouched = localStorage.getItem('rs_turn') === null; } catch (e) {}
if (untouched) {
  const peer = readJson('rs_peer') || {};
  if (!peer.config) { peer.config = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, turnServers(builtIn)] }; store('rs_peer', JSON.stringify(peer)); }
}
const saved = untouched ? builtIn : readJson('rs_turn');
if (saved) { $('turnUrl').value = saved.url; $('turnUser').value = saved.user; $('turnPass').value = saved.pass; }
Object.assign(AR, { 'Internet setup (TURN)': 'إعداد الأونلاين (TURN)', 'Type the details from your own TURN account. Do the same on every phone.': 'اكتب بيانات حسابك في سيرفر TURN. اعمل كده على كل موبايل.', 'Server': 'السيرفر', 'Username': 'اسم المستخدم', 'Password': 'الباسورد', 'Save and test': 'احفظ وجرّب', 'TURN removed.': 'اتمسحت بيانات TURN.', 'TURN works. You can now play over the internet.': 'السيرفر شغال. تقدروا تلعبوا أونلاين دلوقتي.', 'TURN did not answer. Check the server, username and password.': 'السيرفر ماردش. راجع العنوان والاسم والباسورد.' });
translateNode(document.body);
