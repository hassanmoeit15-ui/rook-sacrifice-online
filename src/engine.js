// ---------- chess engine (written for this game). Self-contained so it can run in a worker ----------
function chessEngine() {
  const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  const N = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  const B = [[1, 1], [1, -1], [-1, 1], [-1, -1]], R = [[1, 0], [-1, 0], [0, 1], [0, -1]], K = B.concat(R);
  const white = p => p !== '' && p === p.toUpperCase();
  const at = (x, y) => y * 8 + x, on = (x, y) => x >= 0 && x < 8 && y >= 0 && y < 8;
  function fromFen(fen) {
    const [rows, turn, castle, ep, half] = fen.split(' '), b = [];
    for (const row of rows.split('/')) for (const c of row) { if (+c) for (let i = 0; i < +c; i++) b.push(''); else b.push(c); }
    return { b, w: turn === 'w', c: castle === '-' ? '' : castle, ep: ep === '-' ? -1 : at('abcdefgh'.indexOf(ep[0]), 8 - ep[1]), half: +half || 0 };
  }
  const start = () => fromFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  function attacked(b, sq, byWhite) {
    const x = sq % 8, y = sq >> 3, is = (X, Y, t) => on(X, Y) && b[at(X, Y)] === (byWhite ? t.toUpperCase() : t);
    const py = byWhite ? y + 1 : y - 1;
    if (is(x - 1, py, 'p') || is(x + 1, py, 'p')) return true;
    if (N.some(([a, c]) => is(x + a, y + c, 'n')) || K.some(([a, c]) => is(x + a, y + c, 'k'))) return true;
    for (const [dirs, t] of [[B, 'b'], [R, 'r']]) for (const [a, c] of dirs) {
      for (let X = x + a, Y = y + c; on(X, Y); X += a, Y += c) {
        const p = b[at(X, Y)];
        if (p) { const l = p.toLowerCase(); if (white(p) === byWhite && (l === t || l === 'q')) return true; break; }
      }
    }
    return false;
  }
  const inCheck = (s, w = s.w) => attacked(s.b, s.b.indexOf(w ? 'K' : 'k'), !w);
  function pseudo(s) {
    const out = [], b = s.b, w = s.w;
    for (let from = 0; from < 64; from++) {
      const p = b[from]; if (!p || white(p) !== w) continue;
      const t = p.toLowerCase(), x = from % 8, y = from >> 3;
      const add = (to, extra) => out.push(Object.assign({ from, to }, extra));
      if (t === 'p') {
        const d = w ? -1 : 1, Y = y + d, last = Y === 0 || Y === 7;
        const push = (to, extra) => { if (last) for (const pr of 'qrbn') add(to, { promo: pr }); else add(to, extra); };
        if (on(x, Y) && !b[at(x, Y)]) { push(at(x, Y)); if (y === (w ? 6 : 1) && !b[at(x, Y + d)]) add(at(x, Y + d), { double: true }); }
        for (const X of [x - 1, x + 1]) if (on(X, Y)) { const to = at(X, Y); if (b[to] && white(b[to]) !== w) push(to); else if (to === s.ep) add(to, { ep: true }); }
      } else if (t === 'n' || t === 'k') {
        for (const [a, c] of t === 'n' ? N : K) if (on(x + a, y + c)) { const q = b[at(x + a, y + c)]; if (!q || white(q) !== w) add(at(x + a, y + c)); }
        const home = w ? 60 : 4;
        if (t === 'k' && from === home && !attacked(b, home, !w)) {
          const rook = w ? 'R' : 'r';
          if (s.c.includes(w ? 'K' : 'k') && b[home + 3] === rook && !b[home + 1] && !b[home + 2] && !attacked(b, home + 1, !w)) add(home + 2, { castle: 1 });
          if (s.c.includes(w ? 'Q' : 'q') && b[home - 4] === rook && !b[home - 1] && !b[home - 2] && !b[home - 3] && !attacked(b, home - 1, !w)) add(home - 2, { castle: -1 });
        }
      } else {
        for (const [a, c] of t === 'b' ? B : t === 'r' ? R : K)
          for (let X = x + a, Y = y + c; on(X, Y); X += a, Y += c) { const q = b[at(X, Y)]; if (!q) add(at(X, Y)); else { if (white(q) !== w) add(at(X, Y)); break; } }
      }
    }
    return out;
  }
  const LOSE = { 60: 'KQ', 4: 'kq', 63: 'K', 56: 'Q', 7: 'k', 0: 'q' };
  function make(s, m) {
    const b = s.b.slice(), p = b[m.from], cap = b[m.to];
    b[m.to] = m.promo ? (s.w ? m.promo.toUpperCase() : m.promo) : p; b[m.from] = '';
    if (m.ep) b[m.to + (s.w ? 8 : -8)] = '';
    if (m.castle) { const rf = m.castle > 0 ? m.from + 3 : m.from - 4; b[m.from + m.castle] = b[rf]; b[rf] = ''; }
    let c = s.c;
    for (const sq of [m.from, m.to]) if (LOSE[sq]) for (const ch of LOSE[sq]) c = c.replace(ch, '');
    return { b, w: !s.w, c, ep: m.double ? (m.from + m.to) / 2 : -1, half: cap || p.toLowerCase() === 'p' ? 0 : s.half + 1 };
  }
  const legal = s => pseudo(s).filter(m => !inCheck(make(s, m), s.w));
  const key = s => s.b.map(p => p || '.').join('') + (s.w ? 'w' : 'b') + s.c + s.ep;
  function result(s, history) {
    if (!legal(s).length) return inCheck(s) ? 'mate' : 'stalemate';
    if (s.half >= 100) return 'fifty';
    const rest = s.b.filter(p => p && p.toLowerCase() !== 'k').join('').toLowerCase();
    if (rest === '' || rest === 'n' || rest === 'b') return 'material';
    if (history && history.filter(k => k === key(s)).length >= 3) return 'repeat';
    return null;
  }
  // ---- search ----
  function score(s) {
    let v = 0, heavy = 0;
    for (const p of s.b) if (p && 'qr'.includes(p.toLowerCase())) heavy++;
    for (let i = 0; i < 64; i++) {
      const p = s.b[i]; if (!p) continue;
      const t = p.toLowerCase(), w = white(p), x = i % 8, rank = w ? 7 - (i >> 3) : i >> 3;
      const mid = 3.5 - Math.max(Math.abs(x - 3.5), Math.abs((i >> 3) - 3.5));
      let e = VAL[t];
      if (t === 'p') e += rank * rank * 2 + (x > 1 && x < 6 ? rank * 3 : 0);
      else if (t === 'n') e += mid * 14 - 20;
      else if (t === 'b') e += mid * 8 - (rank === 0 ? 12 : 0);
      else if (t === 'q') e += mid * 3;
      else if (t === 'r') e += rank === 6 ? 20 : 0;
      else e += heavy > 1 ? -rank * 18 + (x < 3 || x > 5 ? 20 : 0) : mid * 15;
      v += w ? e : -e;
    }
    return s.w ? v : -v;
  }
  let deadline = 0, nodes = 0;
  const order = (s, ms) => ms.map(m => [m, (s.b[m.to] ? 10 * VAL[s.b[m.to].toLowerCase()] - VAL[s.b[m.from].toLowerCase()] + 10000 : 0) + (m.promo === 'q' ? 9000 : 0)]).sort((a, b) => b[1] - a[1]).map(a => a[0]);
  function search(s, depth, a, b, ply) {
    if ((++nodes & 1023) === 0 && Date.now() > deadline) throw 'time';
    const check = inCheck(s);
    const quiet = depth <= 0 && !check;
    if (quiet) { const v = score(s); if (v >= b || ply > 12) return v; if (v > a) a = v; }
    let moves = pseudo(s), any = false;
    if (quiet) moves = moves.filter(m => s.b[m.to] || m.promo === 'q');
    for (const m of order(s, moves)) {
      const n = make(s, m);
      if (inCheck(n, s.w)) continue;
      any = true;
      const v = -search(n, ply > 10 ? 0 : depth - 1, -b, -a, ply + 1);
      if (v >= b) return v;
      if (v > a) a = v;
    }
    if (!any && !quiet) return check ? -100000 + ply : 0;
    return a;
  }
  // level: 0 easy, 1 normal, 2 nightmare
  function best(s, level, history) {
    const [maxDepth, ms, blur] = [[1, 600, 140], [3, 1500, 25], [6, 2500, 0]][level];
    let moves = order(s, legal(s)), choice = moves[0];
    deadline = Date.now() + ms;
    try {
      for (let d = 1; d <= maxDepth; d++) {
        const scored = moves.map(m => {
          const n = make(s, m);
          let v = -search(n, d - 1, -Infinity, Infinity, 1);
          if (history && history.includes(key(n)) && v > 0) v -= 80;  // do not repeat while winning
          return [m, v, v + Math.random() * blur];
        });
        choice = scored.reduce((a, c) => c[2] > a[2] ? c : a)[0];
        moves = scored.sort((a, c) => c[1] - a[1]).map(x => x[0]);
      }
    } catch (e) { if (e !== 'time') throw e; }
    return choice;
  }
  return { fromFen, start, legal, make, inCheck, result, key, best };
}
