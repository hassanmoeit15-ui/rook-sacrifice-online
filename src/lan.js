// ========== local network / hotspot: the host's own device is the server, no internet ==========
const LAN_PORT = 8765;
const native = () => window.lanHost || (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Lan) || null;

// Same face as a PeerJS Peer: game data goes through the host's relay, voice still goes direct.
function lanPeer(id, ip) {
  const peer = new Peer(id, { host: ip, port: LAN_PORT, path: '/', secure: false, config: { iceServers: [] } });
  const conns = {};
  const make = other => {
    const on = {};
    const conn = conns[other] = {
      peer: other, open: false,
      on: (name, fn) => on[name] = fn,
      emit: (name, x) => on[name] && on[name](x),
      send: d => peer.socket.send({ type: 'DATA', dst: other, payload: d })
    };
    return conn;
  };
  peer.socket.on('message', m => {
    if (m.type === 'DATA') {
      const p = m.payload; let c = conns[m.src];
      if (p && p.voice) return hearVoice(m.src, p.voice);
      if (p && p.lan === 'connect') { c = make(m.src); c.open = true; peer.emit('connection', c); c.send({ lan: 'ok' }); }
      else if (c && p && p.lan === 'ok') { c.open = true; c.emit('open'); }
      else if (c) c.emit('data', p);
    } else if (m.type === 'DROP' && conns[m.src]) { const c = conns[m.src]; delete conns[m.src]; c.open = false; c.emit('close'); }
  });
  peer.connect = other => { const c = make(other); c.send({ lan: 'connect' }); return c; };
  return peer;
}
const netPeer = newPeer;
let lanTarget = null;
newPeer = function (id) {
  if (!lanTarget) return netPeer(id);
  const peer = lanPeer(id, lanTarget);
  peer.on('call', call => { const v = voiceStart(); if (!v) return; v.ready.then(s => { if (V === v) { wire(call); call.answer(s); } }); });
  return peer;
};

// ask for the microphone first, so the phones can find each other for voice
const micFirst = () => { audioInit(); const v = voiceStart(); return v ? v.ready : Promise.resolve(); };

async function lanCreate() {
  if (net) return;
  const server = native();
  if (!server) return netMsg('Hosting a local room needs the app (APK or Windows).');
  myName(); netMsg('Connecting...');
  let ips;
  try { await micFirst(); ips = (await server.start()).ips; } catch (e) { return netMsg('Could not start the local server.'); }
  if (net) return;
  net = { host: true, lan: true, code: 'LAN', ips, conns: {}, players: {}, me: 'h' };
  lanTarget = '127.0.0.1';
  net.peer = newPeer('rooksac-LAN');
  lanTarget = null;
  net.peer.on('open', () => { net.players.h = { id: 'h', name: skin.name, skin: { ...skin }, ready: false }; netMsg(''); state = 'lobby'; show('lobby'); drawLobby(); });
  net.peer.on('error', e => { if (net && !net.players.h) peerError(e); });
  net.peer.on('connection', conn => { conn.on('data', m => hostReceive(conn, m)); conn.on('close', () => dropPlayer(conn.peer)); });
}
async function lanJoin() {
  if (net) return;
  const ip = $('lanip').value.trim().replace(/,/g, '.');
  if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(ip)) return netMsg('Type the address shown on the host screen.');
  myName(); netMsg('Connecting...');
  await micFirst();
  if (net) return;
  store('rs_lanip', ip);
  const mine = net = { host: false, lan: true, code: 'LAN', players: {} };
  lanTarget = ip;
  net.peer = newPeer('rs-' + Math.random().toString(36).slice(2, 12));
  lanTarget = null;
  net.peer.on('error', peerError);
  net.peer.on('open', () => {
    net.me = net.peer.id;
    net.conn = net.peer.connect('rooksac-LAN');
    net.conn.on('open', () => send({ t: 'hello', name: skin.name, skin }));
    net.conn.on('data', clientReceive);
    net.conn.on('close', () => { leaveRoom(); netMsg('The host left the room.'); });
  });
  setTimeout(() => { if (net === mine && !net.players[net.me]) { leaveRoom(); netMsg('Cannot reach the host. Same Wi-Fi or hotspot? Check the address.'); } }, 10000);
}
const lanLobby = drawLobby;
drawLobby = function () {
  lanLobby();
  if (!net) return;
  const hosting = net.lan && net.host;
  if (net.lan) $('roomcode').textContent = hosting ? net.ips[0] || '?' : '';
  $('sendHint').textContent = !net.lan ? 'Send this code to your friends.' : hosting ? (net.ips.length ? 'Friends on your Wi-Fi or hotspot type this address:' : 'Turn on your hotspot or Wi-Fi, then make the room again.') : 'Local room';
  $('otherips').textContent = hosting && net.ips.length > 1 ? 'Other addresses: ' + net.ips.slice(1).join('  ') : '';
  $('copyBtn').style.display = net.lan ? 'none' : '';
};
const lanLeave = leaveRoom;
leaveRoom = function () {
  const hosting = net && net.lan && net.host;
  if (hosting && G) Object.values(net.conns).forEach(c => c.open && c.send({ t: 'bye' }));
  lanLeave();
  if (hosting && native()) setTimeout(() => { if (!net) native().stop(); }, 400);
};
$('lanHostBtn').onclick = lanCreate; $('lanJoinBtn').onclick = lanJoin;
try { $('lanip').value = localStorage.getItem('rs_lanip') || ''; } catch (e) {}
Object.assign(AR, { 'Not ready (host)': 'مش جاهز (صاحب الأوضة)', 'READY (host)': 'جاهز (صاحب الأوضة)', 'Local network / Hotspot (no internet)': 'شبكة محلية / هوتسبوت (من غير نت)', 'Host local room': 'اعمل أوضة محلية', 'Host address': 'عنوان صاحب الأوضة', 'Join local room': 'ادخل أوضة محلية', 'Local room': 'أوضة محلية',
  'Friends on your Wi-Fi or hotspot type this address:': 'صحابك اللي على الواي فاي أو الهوتسبوت بتاعك يكتبوا العنوان ده:', 'Turn on your hotspot or Wi-Fi, then make the room again.': 'افتح الهوتسبوت أو الواي فاي واعمل الأوضة تاني.', 'Cannot reach the host. Same Wi-Fi or hotspot? Check the address.': 'مش عارف أوصل لصاحب الأوضة. انتوا على نفس الشبكة؟ راجع العنوان.', 'Type the address shown on the host screen.': 'اكتب العنوان اللي ظاهر عند صاحب الأوضة.', 'Hosting a local room needs the app (APK or Windows).': 'عمل أوضة محلية محتاج التطبيق (APK أو ويندوز).', 'Could not start the local server.': 'مش عارف أشغل السيرفر المحلي.' });
