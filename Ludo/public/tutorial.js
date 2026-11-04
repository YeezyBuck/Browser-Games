'use strict';
// Samouczek: okno z krokami (tekst + krótka animacja na canvasie), otwierane przyciskiem "Jak grać" oraz automatycznie
// przy pierwszej wizycie. Teksty pochodzą z i18n (klucze tut.<id>.title i tut.<id>.text), więc działa po polsku i angielsku.
// Nawigacja: przyciski, kropki kroków, strzałki lewo/prawo, Esc zamyka.
const Tutorial = (function () {
  const SEEN_KEY = 'ludo-tutorial-seen';
  const W = 320, H = 220;
  const root = document.getElementById('tutorial');
  const els = {
    title: document.getElementById('tutTitle'), step: document.getElementById('tutStep'), text: document.getElementById('tutText'),
    canvas: document.getElementById('tutCanvas'), dots: document.getElementById('tutDots'),
    prev: document.getElementById('tutPrev'), next: document.getElementById('tutNext'), close: document.getElementById('tutClose'),
  };
  const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = k => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
  let idx = 0, raf = 0, opener = null;

    // ---------- strony i animacje (Chińczyk) ----------
  const COL = ['#e0423b', '#2f7de1', '#f2b705', '#2fa66a'], GOLD = '#e8b23a', INK = '#fdf1d8', PAPER = '#fffaf0', RIM = '#a9792a';
  const lerp = (a, b, k) => a + (b - a) * k;
  function circ(ctx, x, y, r, color, glow) {
    if (glow) { ctx.shadowColor = color; ctx.shadowBlur = glow; }
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); ctx.shadowBlur = 0;
  }
  function rr(ctx, x, y, w, h, r, fill) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); fill ? ctx.fill() : ctx.stroke();
  }
  const pawn = (ctx, x, y, color, lift) => Board.drawPawn(ctx, x, y, 11, color, lift || 0);
  function cell(ctx, x, y, color, r) {
    ctx.fillStyle = color || PAPER; ctx.strokeStyle = RIM; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r || 14, 0, 6.283); ctx.fill(); ctx.stroke();
  }
  const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
  function die(ctx, x, y, s, v, color, shake) {
    ctx.save(); ctx.translate(x, y); if (shake) ctx.rotate(Math.sin(shake * 0.03) * 0.25);
    ctx.fillStyle = '#fff7e2'; ctx.strokeStyle = color || GOLD; ctx.lineWidth = 3; rr(ctx, -s / 2, -s / 2, s, s, s * 0.2, true); rr(ctx, -s / 2, -s / 2, s, s, s * 0.2, false);
    if (v) for (const [px, py] of PIPS[v]) { ctx.fillStyle = v === 1 ? '#c8202a' : '#2b1418'; ctx.beginPath(); ctx.arc(px * s * 0.27, py * s * 0.27, s * 0.09, 0, 6.283); ctx.fill(); }
    else { ctx.fillStyle = 'rgba(60,30,30,0.4)'; ctx.font = `bold ${Math.round(s * 0.5)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, 1); }
    ctx.restore();
  }
  const label = (ctx, text, x, y, color, size) => { ctx.fillStyle = color || INK; ctx.font = `bold ${size || 14}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y); };
  const sparks = (ctx, x, y, t, color) => { for (let i = 0; i < 12; i++) { const a = i * 0.52, d = t * 0.05; ctx.globalAlpha = Math.max(0, 1 - t / 600); circ(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d + t * 0.01, 2.4, i % 2 ? color : GOLD); } ctx.globalAlpha = 1; };
  // Skok po polach: pozycja i wysokość podskoku dla ruchu o `steps` pól w czasie [t0, t1].
  const hop = (t, t0, t1, steps, x0, dx) => { const k = ease((t - t0) / (t1 - t0)), f = clamp((t - t0) / (t1 - t0), 0, 1) * steps, frac = f - Math.floor(f); return { x: x0 + dx * steps * k, lift: f > 0 && f < steps ? Math.sin(Math.PI * frac) * 0.9 : 0 }; };

  // 1) cel: cztery pionki okrążają tor i wchodzą do środka
  function sceneGoal(ctx, t, w, h) {
    const cx = w / 2, cy = h / 2 + 4, R = 78, n = 20;
    for (let i = 0; i < n; i++) cell(ctx, cx + R * Math.cos(i / n * 6.283), cy + R * Math.sin(i / n * 6.283), i % 5 === 0 ? COL[(i / 5) | 0] : PAPER, 9);
    for (let s = 0; s < 4; s++) { ctx.fillStyle = COL[s]; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, 30, s * 1.5708 + 0.05, (s + 1) * 1.5708 - 0.05); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(cx, cy, 30, 0, 6.283); ctx.stroke();
    const k = (t % 5800) / 5800;
    for (let s = 0; s < 4; s++) {
      const a = s * 1.5708 + k * 6.283 * 0.75, rad = k > 0.78 ? lerp(R, 40, ease((k - 0.78) / 0.22)) : R;
      pawn(ctx, cx + rad * Math.cos(a), cy + rad * Math.sin(a), COL[s], 0);
    }
    label(ctx, '🏁', cx, cy, INK, 20);
  }

  // 2) wyjście z bazy: rzuty 3, 5, 6 -> pionek staje na polu startowym
  function sceneStart(ctx, t, w, h) {
    ctx.fillStyle = 'rgba(224,66,59,0.28)'; rr(ctx, 14, 62, 96, 96, 14, true); ctx.strokeStyle = COL[0]; ctx.lineWidth = 2; rr(ctx, 14, 62, 96, 96, 14, false);
    label(ctx, '🏠', 62, 48, INK, 16);
    [[38, 92], [86, 92], [38, 132], [86, 132]].forEach(([x, y], i) => { circ(ctx, x, y, 14, 'rgba(0,0,0,0.35)'); if (!(i === 0 && t > 2900)) pawn(ctx, x, y, COL[0], 0); });
    const seq = [[0, 3], [900, 5], [1800, 6]]; let v = 0, since = 0;
    for (const [at, val] of seq) if (t >= at) { v = val; since = t - at; }
    const shake = since < 450 ? since : 0;
    die(ctx, 168, 56, 54, t < 80 ? 0 : v, v === 6 && t > 2250 ? '#3fd07a' : GOLD, shake);
    cell(ctx, 250, 130, COL[0], 17); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(262, 130); ctx.lineTo(244, 122); ctx.lineTo(244, 138); ctx.closePath(); ctx.fill();
    if (t > 2900) { const k = clamp((t - 2900) / 600, 0, 1); pawn(ctx, lerp(38, 250, ease(k)), lerp(92, 130, ease(k)), COL[0], Math.sin(Math.PI * k) * 1.1); }
    if (t > 3600) label(ctx, '+ 🎲', 168, 108, '#ffd66b', 20);
  }

  // 3) ruch: rzut 4, pionek skacze po czterech polach, cel oznaczony kółkiem
  function sceneMove(ctx, t, w, h) {
    const y = 130, x0 = 32, gap = 36;
    for (let i = 0; i < 8; i++) cell(ctx, x0 + i * gap, y, i === 0 ? COL[0] : PAPER, 14);
    die(ctx, 160, 50, 50, t > 300 ? 4 : 0, GOLD, t < 700 ? t : 0);
    if (t > 800 && t < 1500) { ctx.strokeStyle = COL[0]; ctx.setLineDash([5, 4]); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x0 + 4 * gap, y, 17, 0, 6.283); ctx.stroke(); ctx.setLineDash([]); }
    const m = hop(t, 1500, 3000, 4, x0, gap);
    pawn(ctx, m.x, y - 3, COL[0], m.lift);
    if (t > 3000) { for (let i = 1; i <= 4; i++) label(ctx, String(i), x0 + i * gap, y + 28, '#ffd66b', 12); }
    label(ctx, '↻', 298, 130, INK, 18);
  }

  // 4) bicie: czerwony staje na polu niebieskiego, który wraca do bazy
  function sceneCapture(ctx, t, w, h) {
    const y = 110, x0 = 34, gap = 42;
    for (let i = 0; i < 7; i++) cell(ctx, x0 + i * gap, y, PAPER, 15);
    ctx.fillStyle = 'rgba(47,125,225,0.25)'; rr(ctx, 232, 150, 78, 56, 12, true); ctx.strokeStyle = COL[1]; ctx.lineWidth = 2; rr(ctx, 232, 150, 78, 56, 12, false); label(ctx, '🏠', 271, 140, INK, 14);
    die(ctx, 160, 44, 46, t > 300 ? 4 : 0, GOLD, t < 700 ? t : 0);
    const m = hop(t, 1200, 2600, 4, x0 + gap, gap);
    if (t < 2700) pawn(ctx, x0 + 5 * gap, y - 3, COL[1], 0);
    else { const k = clamp((t - 2700) / 800, 0, 1); pawn(ctx, lerp(x0 + 5 * gap, 271, k), lerp(y - 3, 180, k) - Math.sin(Math.PI * k) * 40, COL[1], 0); }
    pawn(ctx, t < 1200 ? x0 + gap : m.x, y - 3, COL[0], m.lift);
    if (t > 2600 && t < 3300) sparks(ctx, x0 + 5 * gap, y, t - 2600, '#ff5c3a');
  }

  // 5) domek: po okrążeniu pionek skręca do domku w swoim kolorze
  function sceneHome(ctx, t, w, h) {
    const y = 110, x0 = 22, gap = 38;
    for (let i = 0; i < 4; i++) cell(ctx, x0 + i * gap, y, PAPER, 14);
    for (let i = 0; i < 4; i++) { cell(ctx, x0 + (4 + i) * gap, y, 'rgba(224,66,59,0.55)', 14); label(ctx, ['福', '寿', '喜', '財'][i], x0 + (4 + i) * gap, y + 1, '#fff', 13); }
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; rr(ctx, x0 + 4 * gap - 20, y - 22, 4 * gap + 4, 44, 16, false);
    label(ctx, '🏡', x0 + 5.5 * gap, y - 40, INK, 20);
    die(ctx, 160, 168, 40, t > 300 ? 3 : 0, GOLD, t < 700 ? t : 0);
    const m = hop(t, 1200, 2600, 3, x0 + 2 * gap, gap);
    pawn(ctx, m.x, y - 3, COL[0], m.lift);
    if (t > 2600) sparks(ctx, x0 + 5 * gap, y, t - 2600, '#ffd24a');
  }

  // 6) zasady: szóstka = dodatkowy rzut, trzy próby na szóstkę
  function sceneRules(ctx, t, w, h) {
    label(ctx, '6  →  +🎲', 90, 36, '#ffd66b', 20);
    die(ctx, 60, 90, 44, 6, '#3fd07a', 0); die(ctx, 124, 90, 44, t > 1500 ? 2 : 0, GOLD, t > 1000 && t < 1500 ? t : 0); label(ctx, '+', 92, 90, INK, 22);
    label(ctx, '3 ×  🎲', 244, 36, '#ffd66b', 20);
    const vals = [4, 1, 6];
    for (let i = 0; i < 3; i++) { const on = t > 900 + i * 900; die(ctx, 190 + i * 52, 90, 40, on ? vals[i] : 0, i === 2 && on ? '#3fd07a' : GOLD, !on && t > 600 + i * 900 ? t : 0); }
    pawn(ctx, 160, 170, COL[0], t > 3600 ? Math.abs(Math.sin(t * 0.008)) : 0); label(ctx, t > 3600 ? '✔' : '', 190, 170, '#3fd07a', 22);
  }

  // 7) granie: ludzie i komputery przy jednym stole
  function scenePlay(ctx, t, w, h) {
    const cx = w / 2, cy = h / 2 + 4;
    ctx.fillStyle = 'rgba(120,30,40,0.7)'; ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, 52, 0, 6.283); ctx.fill(); ctx.stroke();
    label(ctx, '🎲', cx, cy, INK, 28);
    const icons = ['👤', '👤', '🤖', '🤖'];
    for (let s = 0; s < 4; s++) {
      const a = s * 1.5708 - 2.35, x = cx + 92 * Math.cos(a), y = cy + 76 * Math.sin(a), on = Math.floor(t / 900) % 4 === s;
      circ(ctx, x, y, on ? 25 : 21, COL[s], on ? 14 : 0); label(ctx, icons[s], x, y + 1, '#fff', 20);
    }
    label(ctx, '💬', 28, 24, INK, 18); label(ctx, '📱', w - 28, 24, INK, 18);
  }

  const PAGES = [
    { id: 'goal', scene: sceneGoal, loop: 5800, still: 4800 },
    { id: 'start', scene: sceneStart, loop: 6400, still: 3700 },
    { id: 'move', scene: sceneMove, loop: 5000, still: 3200 },
    { id: 'capture', scene: sceneCapture, loop: 5400, still: 2700 },
    { id: 'home', scene: sceneHome, loop: 4800, still: 2700 },
    { id: 'rules', scene: sceneRules, loop: 4600, still: 4000 },
    { id: 'play', scene: scenePlay, loop: 3600, still: 100 },
  ];


  // ---------- tekst: akapity, punktory ("• ") i pogrubienia (**tekst**), wszystko jako węzły DOM (bez innerHTML) ----------
  function inline(node, s) {
    s.split('**').forEach((part, i) => {
      if (!part) return;
      if (i % 2) { const b = document.createElement('strong'); b.textContent = part; node.appendChild(b); }
      else node.appendChild(document.createTextNode(part));
    });
  }
  function fillText(el, text) {
    el.textContent = '';
    let list = null;
    text.split('\n').forEach(line => {
      const bullet = line.startsWith('• ');
      const node = document.createElement(bullet ? 'li' : 'p');
      inline(node, bullet ? line.slice(2) : line);
      if (bullet) { if (!list) { list = document.createElement('ul'); el.appendChild(list); } list.appendChild(node); }
      else { list = null; el.appendChild(node); }
    });
  }

  // ---------- animacja ----------
  function stopAnim() { cancelAnimationFrame(raf); raf = 0; }
  function startAnim() {
    stopAnim();
    const page = PAGES[idx], cv = els.canvas;
    cv.hidden = !page.scene;
    if (!page.scene) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = W * dpr; cv.height = H * dpr;
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const t0 = performance.now();
    const frame = now => {
      const t = reduced() ? page.still : Math.max(0, now - t0) % page.loop;
      ctx.clearRect(0, 0, W, H);
      page.scene(ctx, t, W, H);
      raf = reduced() ? 0 : requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }

  // ---------- okno ----------
  function render() {
    const page = PAGES[idx];
    els.title.textContent = t('tut.' + page.id + '.title');
    els.step.textContent = t('tut.step', idx + 1, PAGES.length);
    fillText(els.text, t('tut.' + page.id + '.text'));
    els.dots.textContent = '';
    PAGES.forEach((p, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'tut-dot' + (i === idx ? ' active' : '');
      b.setAttribute('aria-label', t('tut.goto', i + 1));
      if (i === idx) b.setAttribute('aria-current', 'step');
      b.addEventListener('click', () => go(i));
      els.dots.appendChild(b);
    });
    els.prev.disabled = idx === 0;
    els.next.textContent = t(idx === PAGES.length - 1 ? 'tut.done' : 'tut.next');
    startAnim();
  }
  function go(i) { idx = clamp(i, 0, PAGES.length - 1); render(); }
  function open(start) {
    opener = document.activeElement;
    idx = clamp(start || 0, 0, PAGES.length - 1);
    root.hidden = false;
    render();
    els.next.focus();
  }
  function close() {
    root.hidden = true;
    stopAnim();
    try { localStorage.setItem(SEEN_KEY, '1'); } catch (e) {}
    if (opener && opener.focus) opener.focus();
  }
  const isOpen = () => !root.hidden;

  els.next.addEventListener('click', () => { if (idx >= PAGES.length - 1) close(); else go(idx + 1); });
  els.prev.addEventListener('click', () => go(idx - 1));
  els.close.addEventListener('click', close);
  root.addEventListener('click', e => { if (e.target === root) close(); });          // kliknięcie w tło zamyka
  addEventListener('keydown', e => {
    if (!isOpen()) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); if (idx < PAGES.length - 1) go(idx + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(idx - 1); }
    else if (e.key === 'Tab') {                                                      // fokus zostaje wewnątrz okna
      const f = [...root.querySelectorAll('button:not([disabled])')];
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  const btn = document.getElementById('tutBtn');
  if (btn) btn.addEventListener('click', () => open(0));

  return {
    open, close, isOpen,
    refresh() { if (isOpen()) render(); },                                           // po zmianie języka
    // Pierwsza wizyta: pokazujemy samouczek raz. Bez dostępu do pamięci przeglądarki nie otwieramy go sami (żeby nie męczyć).
    autoOpen() {
      let seen = true;
      try { seen = localStorage.getItem(SEEN_KEY) === '1'; } catch (e) { seen = true; }
      if (!seen) setTimeout(() => { if (!isOpen()) open(0); }, 500);
    },
    get page() { return idx; }, get pages() { return PAGES.length; },
  };
})();
