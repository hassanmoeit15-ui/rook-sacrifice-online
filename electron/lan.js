// same protocol as android-extra/LanServer.java
const http = require('http'), crypto = require('crypto'), os = require('os');
const PORT = 8765;
let server = null;
const clients = new Map();

function frame(sock, op, data) {
  const n = data.length;
  const head = n < 126 ? Buffer.from([128 | op, n]) : n < 65536 ? Buffer.from([128 | op, 126, n >> 8, n & 255]) : Buffer.from([128 | op, 127, 0, 0, 0, 0, n >>> 24, n >> 16 & 255, n >> 8 & 255, n & 255]);
  if (!sock.destroyed) sock.write(Buffer.concat([head, data]));
}
const send = (sock, text) => frame(sock, 1, Buffer.from(text));

function relay(sock, id, text) {
  const m = text.match(/"dst":"([A-Za-z0-9 _-]{1,64})"/);
  if (!text.startsWith('{') || !m) return;
  const to = clients.get(m[1]);
  if (to) send(to, `{"src":"${id}",` + text.slice(1));
  else send(sock, `{"type":"EXPIRE","src":"${m[1]}"}`);
}

function upgrade(req, sock) {
  const id = new URL(req.url, 'http://x').searchParams.get('id') || '', key = req.headers['sec-websocket-key'];
  sock.on('error', () => sock.destroy());
  if (!key || !/^[A-Za-z0-9 _-]{1,64}$/.test(id)) return sock.destroy();
  sock.setNoDelay(true);
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  if (clients.size >= 12 || clients.has(id)) { send(sock, '{"type":"ID-TAKEN"}'); return sock.end(); }
  clients.set(id, sock);
  send(sock, '{"type":"OPEN"}');
  let buf = Buffer.alloc(0), parts = [], size = 0;
  sock.on('data', chunk => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      let len = buf[1] & 127, at = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); at = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); at = 10; }
      if (len > 1 << 20 || !(buf[1] & 128)) return sock.destroy();
      if (buf.length < at + 4 + len) return;
      const mask = buf.subarray(at, at + 4), data = Buffer.from(buf.subarray(at + 4, at + 4 + len)), fin = buf[0] & 128, op = buf[0] & 15;
      buf = buf.subarray(at + 4 + len);
      for (let i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
      if (op === 8) return sock.end();
      if (op === 9) { frame(sock, 10, data); continue; }
      if (op === 10) continue;
      parts.push(data); size += data.length;
      if (size > 1 << 20) return sock.destroy();
      if (!fin) continue;
      relay(sock, id, Buffer.concat(parts).toString()); parts = []; size = 0;
    }
  });
  sock.on('close', () => {
    if (clients.get(id) !== sock) return;
    clients.delete(id);
    for (const other of clients.values()) send(other, `{"type":"DROP","src":"${id}"}`);
  });
}

const ips = () => Object.values(os.networkInterfaces()).flat().filter(a => a.family === 'IPv4' && !a.internal && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)).map(a => a.address).sort((a, b) => b.startsWith('192.168.') - a.startsWith('192.168.'));

function start() {
  return new Promise((ok, fail) => {
    if (server) return ok({ ips: ips() });
    const s = http.createServer((q, r) => r.end());
    s.on('upgrade', upgrade);
    s.once('error', fail);
    s.listen(PORT, () => { server = s; ok({ ips: ips() }); });
  });
}
function stop() {
  for (const c of clients.values()) c.destroy();
  clients.clear();
  if (server) server.close();
  server = null;
}
module.exports = { start, stop };
