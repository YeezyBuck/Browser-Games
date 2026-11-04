'use strict';
// Plansza Chińczyka na <canvas> (siatka 11×11, współrzędne z engine.js), pionki-figurki, animacje ruchu i bicia, kostka.
// Plansza leży na ciemnoczerwonej lakierowanej ramie ze złotem; w czterech rogach smoki zwijają się wokół baz.
// Statyczne elementy rysujemy do bufora raz (po zmianie rozmiaru lub układu miejsc), a co klatkę tylko to, co się rusza.
const Board = (function () {
  const E = LudoEngine;
  const cv = document.getElementById('board'), ctx = cv.getContext('2d');
  const COLORS = ['#e0423b', '#2f7de1', '#f2b705', '#2fa66a'];
  const DARK = ['#8c1f1a', '#173f7a', '#8a6700', '#14603a'];
  const still = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let dpr = 1, px = 560, S = 48, M = 14, bg = null, bgKey = '';
  let st = null, onPickFn = null, onStepFn = null, legal = [], hover = null, running = false;
  const shownP = [null, null, null, null];            // postęp pionków, który widać na ekranie (może być za stanem serwera w trakcie animacji)
  const anim = [[], [], [], []];                      // animacja pojedynczego pionka: { t0, segs, total }
  let sparks = [];

  const X = u => M + u * S, Y = v => M + v * S;
  const cellC = (c, r) => [c + 0.5, r + 0.5];         // środek pola (jednostki siatki)
  const posOf = (seat, p, slot) => { const c = E.cellXY(seat, p, slot); return cellC(c[0], c[1]); };
  const seatList = () => (st ? st.seats : [0, 1, 2, 3]);
  const plateCenter = seat => { const b = E.BASE[seat]; return [(b[0][0] + b[3][0]) / 2 + 0.5, (b[0][1] + b[3][1]) / 2 + 0.5]; };

  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  const mix = (hex, k) => Dragon.shade(hex, k);

  // ---------- bufor statyczny ----------
  function buildBg() {
    bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height;
    const g = bg.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // rama z lakierowanego drewna i złote wykończenie
    const fr = g.createLinearGradient(0, 0, px, px); fr.addColorStop(0, '#6d1224'); fr.addColorStop(0.5, '#4a0b17'); fr.addColorStop(1, '#6d1224');
    g.fillStyle = fr; rr(g, 1, 1, px - 2, px - 2, S * 0.5); g.fill();
    g.strokeStyle = '#e8b23a'; g.lineWidth = 2.5; rr(g, 3, 3, px - 6, px - 6, S * 0.48); g.stroke();
    g.strokeStyle = 'rgba(232,178,58,0.55)'; g.lineWidth = 1; rr(g, M * 0.55, M * 0.55, px - M * 1.1, px - M * 1.1, S * 0.3); g.stroke();
    // powierzchnia planszy: pergamin
    const sf = g.createRadialGradient(px / 2, px / 2, S, px / 2, px / 2, px * 0.75); sf.addColorStop(0, '#fbefd3'); sf.addColorStop(1, '#ecd5a6');
    g.fillStyle = sf; rr(g, X(0), Y(0), 11 * S, 11 * S, S * 0.2); g.fill();
    // wzór: delikatne okręgi (fale) na pergaminie
    g.strokeStyle = 'rgba(160,110,40,0.10)'; g.lineWidth = 1;
    for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) { if (((x >= 4 && x <= 6) || (y >= 4 && y <= 6))) { g.beginPath(); g.arc(X(x + 0.5), Y(y + 0.5), S * 0.5, 0, 6.3); g.stroke(); g.beginPath(); g.arc(X(x + 0.5), Y(y + 0.5), S * 0.3, 0, 6.3); g.stroke(); } }
    const act = seatList();
    // bazy
    for (let s = 0; s < 4; s++) {
      const b = E.BASE[s], x0 = Math.min(b[0][0], b[3][0]) > 5 ? 7 : 0, y0 = Math.min(b[0][1], b[3][1]) > 5 ? 7 : 0, on = act.includes(s);
      const plate = g.createLinearGradient(X(x0), Y(y0), X(x0 + 4), Y(y0 + 4));
      plate.addColorStop(0, on ? mix(DARK[s], 0.1) : '#4d4640'); plate.addColorStop(1, on ? mix(DARK[s], -0.25) : '#2b2622');
      g.fillStyle = plate; rr(g, X(x0) + 3, Y(y0) + 3, 4 * S - 6, 4 * S - 6, S * 0.35); g.fill();
      g.strokeStyle = on ? COLORS[s] : '#6b625a'; g.lineWidth = 2.5; rr(g, X(x0) + 3, Y(y0) + 3, 4 * S - 6, 4 * S - 6, S * 0.35); g.stroke();
      g.strokeStyle = 'rgba(232,178,58,0.5)'; g.lineWidth = 1; rr(g, X(x0) + 8, Y(y0) + 8, 4 * S - 16, 4 * S - 16, S * 0.3); g.stroke();
      // zagłębienia na pionki
      for (const c of E.BASE[s]) { const cx = X(c[0] + 0.5), cy = Y(c[1] + 0.5); g.fillStyle = 'rgba(0,0,0,0.38)'; g.beginPath(); g.arc(cx, cy, S * 0.4, 0, 6.3); g.fill(); g.strokeStyle = on ? 'rgba(255,230,160,0.55)' : 'rgba(255,255,255,0.15)'; g.lineWidth = 1.5; g.stroke(); }
    }
    // tor
    for (let i = 0; i < 40; i++) {
      const c = E.TRACK[i], cx = X(c[0] + 0.5), cy = Y(c[1] + 0.5), owner = E.START.indexOf(i), mine = owner >= 0 && act.includes(owner);
      g.fillStyle = mine ? COLORS[owner] : '#fffaf0'; g.strokeStyle = mine ? DARK[owner] : '#a9792a'; g.lineWidth = 2;
      g.beginPath(); g.arc(cx, cy, S * 0.43, 0, 6.3); g.fill(); g.stroke();
      g.strokeStyle = mine ? 'rgba(255,255,255,0.55)' : 'rgba(169,121,42,0.35)'; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, S * 0.31, 0, 6.3); g.stroke();
      if (owner >= 0) {                                                                                 // strzałka wejścia na tor
        const nx = E.TRACK[(i + 1) % 40], dx = nx[0] - c[0], dy = nx[1] - c[1];
        g.fillStyle = mine ? '#fff' : 'rgba(120,90,40,0.55)'; g.beginPath();
        g.moveTo(cx + dx * S * 0.2, cy + dy * S * 0.2); g.lineTo(cx - dx * S * 0.12 - dy * S * 0.17, cy - dy * S * 0.12 + dx * S * 0.17); g.lineTo(cx - dx * S * 0.12 + dy * S * 0.17, cy - dy * S * 0.12 - dx * S * 0.17); g.closePath(); g.fill();
      }
    }
    // domki
    for (const s of act) for (let k = 0; k < 4; k++) {
      const c = E.HOME[s][k], cx = X(c[0] + 0.5), cy = Y(c[1] + 0.5);
      g.fillStyle = mix(COLORS[s], 0.38); g.strokeStyle = DARK[s]; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, S * 0.4, 0, 6.3); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.font = `bold ${Math.round(S * 0.3)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(['福', '寿', '喜', '財'][k], cx, cy + 1);
    }
    // środek: cztery trójkąty w kolorach miejsc i złoty pierścień
    const cx = X(5.5), cy = Y(5.5), R = S * 0.6;
    for (let s = 0; s < 4; s++) {
      const start = [Math.PI * 0.75, Math.PI * 1.25, -Math.PI * 0.25, Math.PI * 0.25][s];            // wycinki: lewy, górny, prawy, dolny
      g.fillStyle = act.includes(s) ? COLORS[s] : '#8b8279'; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, start, start + Math.PI * 0.5); g.closePath(); g.fill();
    }
    g.strokeStyle = '#e8b23a'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, R, 0, 6.3); g.stroke();
    g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(cx, cy, R * 0.28, 0, 6.3); g.fill(); g.strokeStyle = '#a9792a'; g.lineWidth = 1.5; g.stroke();
    // narożne ozdoby ramy
    g.fillStyle = '#e8b23a'; for (const [ax, ay] of [[0.4, 0.4], [px - 0.4 * M * 2.5, 0.4], [0.4, px - 0.4 * M * 2.5], [px - 0.4 * M * 2.5, px - 0.4 * M * 2.5]]) { g.beginPath(); g.arc(ax + M * 0.5, ay + M * 0.5, M * 0.28, 0, 6.3); g.fill(); }
  }

  // ---------- rysowanie ----------
  function pawnShape(g, x, y, r, color, lift, glow) {
    const dark = mix(color, -0.5);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(x, y + r * 0.55, r * 0.95 * (1 - lift * 0.12), r * 0.32, 0, 0, 6.3); g.fill();
    y -= lift * r * 0.8;
    g.save();
    if (glow) { g.shadowColor = '#ffe08a'; g.shadowBlur = glow; }
    const bd = g.createLinearGradient(x - r, y, x + r, y); bd.addColorStop(0, mix(color, 0.35)); bd.addColorStop(0.45, color); bd.addColorStop(1, dark);
    g.fillStyle = bd; g.strokeStyle = dark; g.lineWidth = Math.max(1, r * 0.1);
    g.beginPath(); g.moveTo(x - r * 0.95, y + r * 0.5); g.quadraticCurveTo(x - r * 0.95, y + r * 0.15, x - r * 0.3, y - r * 0.2);
    g.lineTo(x + r * 0.3, y - r * 0.2); g.quadraticCurveTo(x + r * 0.95, y + r * 0.15, x + r * 0.95, y + r * 0.5); g.quadraticCurveTo(x, y + r * 0.72, x - r * 0.95, y + r * 0.5); g.closePath(); g.fill(); g.stroke();
    g.restore();
    const hd = g.createRadialGradient(x - r * 0.18, y - r * 0.85, r * 0.05, x, y - r * 0.6, r * 0.62); hd.addColorStop(0, mix(color, 0.55)); hd.addColorStop(1, color);
    g.fillStyle = hd; g.strokeStyle = dark; g.beginPath(); g.arc(x, y - r * 0.55, r * 0.5, 0, 6.3); g.fill(); g.stroke();
    g.fillStyle = '#e8b23a'; g.beginPath(); g.arc(x, y - r * 1.12, r * 0.14, 0, 6.3); g.fill();            // złoty guziczek jak na czapce
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(x - r * 0.18, y - r * 0.72, r * 0.14, r * 0.09, -0.6, 0, 6.3); g.fill();
  }

  function curPos(seat, i, now) {
    const a = anim[seat][i];
    if (a) {
      const t = now - a.t0;
      if (t >= a.total) { anim[seat][i] = null; }
      else {
        let acc = 0;
        for (const sg of a.segs) {
          if (t < acc + sg.dur) { const k = Math.max(0, (t - acc) / sg.dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; return { x: sg.x0 + (sg.x1 - sg.x0) * (sg.lin ? k : e), y: sg.y0 + (sg.y1 - sg.y0) * (sg.lin ? k : e), lift: sg.h * Math.sin(Math.PI * k) }; }
          acc += sg.dur;
        }
      }
    }
    const p = shownP[seat] ? shownP[seat][i] : -1, q = posOf(seat, p, i);
    return { x: q[0], y: q[1], lift: 0 };
  }

  function frame(now) {
    if (!running) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, px, px);
    if (bg) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bg, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    const t = now / 1000, act = seatList();
    // smoki zwinięte wokół baz; miejsce z kolejką ma świecącą ramę
    for (const s of act) {
      const c = plateCenter(s), cx = X(c[0]), cy = Y(c[1]), R = S * 1.5, dir = s % 2 ? -1 : 1, still0 = still();
      const Hf = u => ({ x: cx + R * Math.cos(dir * u * 0.75 + s * 1.7), y: cy + R * Math.sin(dir * u * 0.75 + s * 1.7) });
      Dragon.draw(ctx, Dragon.trail(Hf, still0 ? 3 : t, 30, 0.12), { w: S * 0.17, t: still0 ? 0 : t, body: COLORS[s], belly: '#ffe9b0', fin: '#ffd54a', alpha: 0.9 });
      if (st && st.phase === 'playing' && st.turn === s) {
        const b = E.BASE[s], x0 = b[0][0] > 5 ? 7 : 0, y0 = b[0][1] > 5 ? 7 : 0, k = 0.5 + 0.5 * Math.sin(t * 4);
        ctx.save(); ctx.shadowColor = '#fff2a8'; ctx.shadowBlur = 14 + 12 * k; ctx.strokeStyle = `rgba(255,240,170,${0.65 + 0.35 * k})`; ctx.lineWidth = 3.5;
        rr(ctx, X(x0) + 3, Y(y0) + 3, 4 * S - 6, 4 * S - 6, S * 0.35); ctx.stroke(); ctx.restore();
      }
    }
    // znaczniki celu dla pionków, które mogą się ruszyć
    if (st && legal.length && st.roll !== null) {
      const me = st.mySeat, k = 0.5 + 0.5 * Math.sin(t * 5);
      for (const i of legal) {
        const p = st.pawns[me][i], to = p === -1 ? 0 : p + st.roll; if (to > E.LAST) continue;
        const q = posOf(me, to, i), isH = hover === i;
        ctx.strokeStyle = COLORS[me]; ctx.globalAlpha = isH ? 1 : 0.55 + 0.3 * k; ctx.lineWidth = isH ? 4 : 2.5; ctx.setLineDash([S * 0.12, S * 0.1]);
        ctx.beginPath(); ctx.arc(X(q[0]), Y(q[1]), S * (isH ? 0.5 : 0.46), 0, 6.3); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      }
    }
    // pionki (od góry do dołu, żeby dolne zasłaniały górne)
    const list = [];
    for (const s of act) if (shownP[s]) for (let i = 0; i < 4; i++) { const c = curPos(s, i, now); list.push({ s, i, x: c.x, y: c.y, lift: c.lift }); }
    list.sort((a, b) => a.y - b.y);
    const r = S * 0.34;
    for (const o of list) {
      const can = st && st.mySeat === o.s && legal.includes(o.i) && st.roll !== null && !anim[o.s][o.i];
      const bob = can && !still() ? 0.18 + 0.18 * Math.abs(Math.sin(t * 6 + o.i)) : 0;
      if (can) { ctx.fillStyle = `rgba(255,240,150,${0.28 + 0.22 * Math.sin(t * 6)})`; ctx.beginPath(); ctx.arc(X(o.x), Y(o.y), S * 0.55, 0, 6.3); ctx.fill(); }
      pawnShape(ctx, X(o.x), Y(o.y), r, COLORS[o.s], Math.max(o.lift * 1.6, bob), can ? 14 : 0);
    }
    // iskry
    sparks = sparks.filter(p => now - p.t0 < p.life);
    for (const p of sparks) {
      const k = (now - p.t0) / p.life, x = X(p.x) + p.vx * k * S, y = Y(p.y) + p.vy * k * S + 0.5 * 2.2 * k * k * S;
      ctx.globalAlpha = 1 - k; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(x, y, p.r * (1 - 0.5 * k), 0, 6.3); ctx.fill();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }

  function burst(x, y, kind) {
    const n = kind === 'home' ? 18 : 26, now = performance.now();
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.3, v = 0.7 + Math.random() * (kind === 'home' ? 1.2 : 1.9);
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.9, r: 1.6 + Math.random() * 2.6, life: 520 + Math.random() * 400, t0: now, c: kind === 'home' ? ['#ffe08a', '#fff6c8', '#ffb300'][i % 3] : ['#ff4d3a', '#ffd24a', '#ff9a2e', '#fff1b0'][i % 4] });
    }
  }

  // ---------- rozmiar ----------
  function fit() {
    const w = Math.floor(Math.min(innerWidth - 24, innerHeight - 220, 700)), size = Math.max(300, w);
    const d = Math.min(window.devicePixelRatio || 1, 2), key = size + '|' + d + '|' + seatList().join('');
    if (key === bgKey) return;
    bgKey = key; dpr = d; px = size; S = px / 11.6; M = S * 0.3;
    cv.style.width = px + 'px'; cv.style.height = px + 'px'; cv.width = Math.round(px * dpr); cv.height = Math.round(px * dpr);
    buildBg();
  }
  addEventListener('resize', () => { if (st) fit(); });

  // ---------- publiczne ----------
  function setState(s) {
    st = s; fit();
    if (!running) { running = true; requestAnimationFrame(frame); }
    if (!shownP[0] && !shownP[1] && !shownP[2] && !shownP[3]) snap(s.pawns);
  }
  function snap(pawns) {
    for (let s = 0; s < 4; s++) { shownP[s] = pawns && pawns[s] ? pawns[s].slice() : null; anim[s] = [null, null, null, null]; }
  }
  function setLegal(list) { legal = list || []; cv.style.cursor = legal.length ? 'pointer' : 'default'; if (!legal.includes(hover)) hover = null; }

  // Animacja ruchu z zdarzenia { seat, pawn, from, to, captured:[{seat,pawn,from}], won }. Zwraca obietnicę, która kończy się po animacji.
  function animateMove(ev) {
    return new Promise(resolve => {
      const fast = still(), steps = ev.from === -1 ? 1 : ev.to - ev.from, per = fast ? 1 : Math.max(60, Math.min(150, 1100 / Math.max(1, steps)));
      const segs = [];
      if (ev.from === -1) { const a = posOf(ev.seat, -1, ev.pawn), b = posOf(ev.seat, 0, ev.pawn); segs.push({ x0: a[0], y0: a[1], x1: b[0], y1: b[1], dur: fast ? 1 : 380, h: 0.9 }); }
      else for (let p = ev.from; p < ev.to; p++) { const a = posOf(ev.seat, p, ev.pawn), b = posOf(ev.seat, p + 1, ev.pawn); segs.push({ x0: a[0], y0: a[1], x1: b[0], y1: b[1], dur: per, h: 0.55 }); }
      const total = segs.reduce((a, b) => a + b.dur, 0), now = performance.now();
      let acc = 0; segs.forEach((sg, k) => { acc += sg.dur; const at = acc - sg.dur * 0.12; setTimeout(() => { if (onStepFn) onStepFn(k); }, at); });
      anim[ev.seat][ev.pawn] = { t0: now, segs, total };
      setTimeout(() => {
        if (!shownP[ev.seat]) return resolve();
        shownP[ev.seat][ev.pawn] = ev.to; anim[ev.seat][ev.pawn] = null;
        const end = posOf(ev.seat, ev.to, ev.pawn);
        if (ev.captured && ev.captured.length) {
          burst(end[0], end[1], 'capture');
          for (const c of ev.captured) {
            const a = posOf(c.seat, c.from, c.pawn), b = posOf(c.seat, -1, c.pawn);
            anim[c.seat][c.pawn] = { t0: performance.now(), segs: [{ x0: a[0], y0: a[1], x1: b[0], y1: b[1], dur: fast ? 1 : 520, h: 1.6, lin: true }], total: fast ? 1 : 520 };
            shownP[c.seat][c.pawn] = -1;
          }
          setTimeout(resolve, fast ? 1 : 560);
        } else { if (ev.to >= E.HOME_FROM) burst(end[0], end[1], 'home'); resolve(); }
      }, total + 10);
    });
  }

  function toGrid(e) { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) * (px / r.width) - M) / S, ((e.clientY - r.top) * (px / r.height) - M) / S]; }
  function pawnAt(g) {
    if (!st || !legal.length || st.roll === null) return null;
    const me = st.mySeat; let best = null, bd = 0.62;
    for (const i of legal) {
      const c = curPos(me, i, performance.now()), d = Math.hypot(c.x - g[0], c.y - 0.2 - g[1]);
      if (d < bd) { bd = d; best = i; }
      const p = st.pawns[me][i], to = p === -1 ? 0 : p + st.roll, q = posOf(me, to, i), d2 = Math.hypot(q[0] - g[0], q[1] - g[1]);
      if (d2 < 0.5 && d2 < bd) { bd = d2; best = i; }
    }
    return best;
  }
  cv.addEventListener('pointermove', e => { const h = pawnAt(toGrid(e)); if (h !== hover) hover = h; cv.style.cursor = h !== null ? 'pointer' : 'default'; });
  cv.addEventListener('pointerleave', () => { hover = null; });
  cv.addEventListener('pointerdown', e => { const h = pawnAt(toGrid(e)); if (h !== null && onPickFn) onPickFn(h); });

  return { setState, snap, setLegal, animateMove, burst, drawPawn: pawnShape, onPick(fn) { onPickFn = fn; }, onStep(fn) { onStepFn = fn; }, COLORS, DARK, get busy() { return anim.some(a => a.some(Boolean)); } };
})();

// Kostka: osobne płótno. roll(value, seat) kręci kostką ok. 0,7 s i pokazuje wynik; show() ustawia wynik bez animacji.
const Dice = (function () {
  const cv = document.getElementById('dice'), ctx = cv.getContext('2d');
  const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
  let value = 0, seat = 0, rolling = null, dpr = 1;
  function size() { dpr = Math.min(window.devicePixelRatio || 1, 2); const c = cv.clientWidth || 88; cv.width = Math.round(c * dpr); cv.height = Math.round(c * dpr); draw(performance.now()); }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function draw(now) {
    const w = cv.width, g = ctx; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, w);
    let v = value, rot = 0, sc = 1, ox = 0, oy = 0;
    if (rolling) {
      const k = Math.min(1, (now - rolling.t0) / rolling.dur);
      v = k < 0.85 ? 1 + (Math.floor((now - rolling.t0) / 70) % 6) : rolling.value;
      rot = (1 - k) * 4.2 * Math.sin(k * 14); sc = 1 + 0.18 * Math.sin(Math.PI * k); ox = (1 - k) * Math.sin(k * 25) * w * 0.05; oy = -Math.sin(Math.PI * k) * w * 0.12;
    }
    g.translate(w / 2 + ox, w / 2 + oy); g.rotate(rot * 0.25); g.scale(sc, sc);
    const s = w * 0.7, col = Board.COLORS[seat] || '#c0392b';
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = w * 0.1; g.shadowOffsetY = w * 0.04;
    const grd = g.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2); grd.addColorStop(0, '#fffdf4'); grd.addColorStop(1, '#ecd9ab');
    g.fillStyle = grd; rr(g, -s / 2, -s / 2, s, s, s * 0.2); g.fill(); g.shadowColor = 'transparent';
    g.strokeStyle = col; g.lineWidth = w * 0.035; rr(g, -s / 2, -s / 2, s, s, s * 0.2); g.stroke();
    if (v) for (const [px, py] of PIPS[v]) {
      g.fillStyle = v === 1 ? '#c8202a' : '#2b1418'; g.beginPath(); g.arc(px * s * 0.27, py * s * 0.27, s * (v === 1 ? 0.15 : 0.09), 0, 6.3); g.fill();
    } else { g.fillStyle = 'rgba(60,30,30,0.35)'; g.font = `bold ${Math.round(s * 0.5)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, 2); }
  }
  function loop(now) { draw(now); if (rolling) requestAnimationFrame(loop); }
  addEventListener('resize', size);
  size();
  return {
    show(v, s) { value = v || 0; if (s !== undefined) seat = s; rolling = null; draw(performance.now()); },
    roll(v, s) {
      seat = s; const dur = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 720;
      rolling = { t0: performance.now(), dur, value: v }; requestAnimationFrame(loop);
      return new Promise(res => setTimeout(() => { value = v; rolling = null; draw(performance.now()); res(); }, dur + 20));
    },
  };
})();
