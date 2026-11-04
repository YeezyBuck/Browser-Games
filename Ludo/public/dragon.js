'use strict';
// Smok chiński rysowany krzywymi na <canvas> (bez plików graficznych): wężowe ciało z łuskami i grzebieniem, głowa z rogami,
// wąsami, brodą i okiem, opcjonalnie perła przed pyskiem. Smoka tworzy ścieżka H(u) (położenie głowy w chwili u):
// ciało to ta sama ścieżka opóźniona w czasie, dzięki czemu ogon wiernie podąża za głową.
const Dragon = (function () {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function shade(hex, k) {                                  // #rrggbb -> rozjaśnienie (k>0) lub przyciemnienie (k<0)
    const n = parseInt(hex.slice(1), 16), f = c => Math.round(clamp(k >= 0 ? c + (255 - c) * k : c * (1 + k), 0, 255));
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
  }

  // Punkty ciała od głowy (0) do ogona: H(t - k*dt).
  function trail(H, t, n, dt) {
    const pts = [];
    for (let k = 0; k < n; k++) pts.push(H(t - k * dt));
    return pts;
  }

  // Grubość ciała w punkcie i (0 = głowa): szyja, pełne ciało, cienki ogon.
  function radius(i, n, w) {
    const u = i / (n - 1), neck = Math.min(1, 0.55 + u * 3.6), tail = 1 - Math.pow(Math.max(0, (u - 0.42) / 0.58), 1.35) * 0.88;
    return w * neck * tail;
  }

  // o: { w (połowa grubości), body, belly, fin, alpha, t (czas w s), pearl (bool), legs (bool) }
  function draw(ctx, pts, o) {
    const n = pts.length, w = o.w, body = o.body || '#d6362b', belly = o.belly || '#ffd27a', fin = o.fin || '#ffb300', t = o.t || 0;
    ctx.save();
    ctx.globalAlpha = o.alpha === undefined ? 1 : o.alpha;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const dirAt = i => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; const dx = a.x - b.x, dy = a.y - b.y, l = Math.hypot(dx, dy) || 1; return { x: dx / l, y: dy / l }; };

    // grzebień grzbietowy (za ciałem)
    for (let i = n - 2; i >= 2; i -= 2) {
      const d = dirAt(i), nx = d.y, ny = -d.x, r = radius(i, n, w), p = pts[i], h = r * (0.9 + 0.35 * Math.sin(i * 0.9));
      ctx.fillStyle = fin; ctx.beginPath();
      ctx.moveTo(p.x + nx * r * 0.7 - d.x * r * 0.45, p.y + ny * r * 0.7 - d.y * r * 0.45);
      ctx.lineTo(p.x + nx * (r + h) - d.x * r * 1.0, p.y + ny * (r + h) - d.y * r * 1.0);
      ctx.lineTo(p.x + nx * r * 0.7 + d.x * r * 0.45, p.y + ny * r * 0.7 + d.y * r * 0.45);
      ctx.closePath(); ctx.fill();
    }
    // nogi z pazurami (dwie pary)
    if (o.legs !== false) for (const f of [0.26, 0.6]) {
      const i = Math.round((n - 1) * f), d = dirAt(i), p = pts[i], r = radius(i, n, w), sw = Math.sin(t * 2 + f * 9) * 0.25;
      for (const side of [-1, 1]) {
        const nx = -d.y * side, ny = d.x * side, kx = p.x + nx * r * 1.5 + d.x * r * 0.2, ky = p.y + ny * r * 1.5 + d.y * r * 0.2;
        const fx = kx + (nx * 0.9 - d.x * 0.6 + sw) * r, fy = ky + (ny * 0.9 - d.y * 0.6) * r;
        ctx.strokeStyle = shade(body, -0.25); ctx.lineWidth = r * 0.55;
        ctx.beginPath(); ctx.moveTo(p.x + nx * r * 0.5, p.y + ny * r * 0.5); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
        ctx.strokeStyle = belly; ctx.lineWidth = Math.max(1, r * 0.13);
        for (const a of [-0.7, 0, 0.7]) { ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + (nx * 0.55 + Math.cos(a) * d.x * 0.5 - Math.sin(a) * d.y * 0.5) * r * 0.9, fy + (ny * 0.55 + Math.cos(a) * d.y * 0.5 + Math.sin(a) * d.x * 0.5) * r * 0.9); ctx.stroke(); }
      }
    }
    // ciało: nakładające się kółka od ogona do głowy
    for (let i = n - 1; i >= 1; i--) {
      const p = pts[i], r = radius(i, n, w), d = dirAt(i);
      ctx.fillStyle = shade(body, (i % 2 ? 0.05 : -0.08));
      ctx.strokeStyle = shade(body, -0.5); ctx.lineWidth = Math.max(1, r * 0.12);
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.2832); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = shade(body, 0.38); ctx.lineWidth = Math.max(1, r * 0.1);                       // łuski: łuki "szewronu"
      for (const k of [0.45, 0.8]) { const a = Math.atan2(d.y, d.x); ctx.beginPath(); ctx.arc(p.x - d.x * r * (k - 0.5), p.y - d.y * r * (k - 0.5), r * k, a - 2.3, a - 0.85); ctx.stroke(); }
    }
    // brzuch: jasny pas wzdłuż osi, przesunięty na jedną stronę
    ctx.strokeStyle = belly; ctx.globalAlpha = (o.alpha === undefined ? 1 : o.alpha) * 0.85; ctx.lineCap = 'butt';
    for (let i = 1; i < n - 1; i++) {
      const d = dirAt(i), r = radius(i, n, w), nx = -d.y, ny = d.x, off = r * 0.5;
      ctx.lineWidth = Math.max(1, r * 0.55);
      ctx.beginPath(); ctx.moveTo(pts[i].x + nx * off, pts[i].y + ny * off); ctx.lineTo(pts[i + 1].x + nx * radius(i + 1, n, w) * 0.5, pts[i + 1].y + ny * radius(i + 1, n, w) * 0.5); ctx.stroke();
    }
    ctx.globalAlpha = o.alpha === undefined ? 1 : o.alpha; ctx.lineCap = 'round';

    head(ctx, pts[0], dirAt(0), w, body, belly, fin, t, o.pearl);
    ctx.restore();
  }

  function head(ctx, p, d, w, body, belly, fin, t, pearl) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(d.y, d.x));
    const W = w * 1.7;
    // wąsy (za głową, falujące)
    ctx.strokeStyle = belly; ctx.lineWidth = Math.max(1, W * 0.1);
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(W * 1.5, s * W * 0.15);
      ctx.bezierCurveTo(W * 2.3, s * W * (0.9 + 0.2 * Math.sin(t * 3)), W * 0.2, s * W * (1.6 + 0.3 * Math.sin(t * 3 + 1)), -W * 1.3, s * W * (1.3 + 0.5 * Math.sin(t * 3 + 2)));
      ctx.stroke();
    }
    // rogi i poroże
    ctx.strokeStyle = shade(belly, -0.15); ctx.lineWidth = Math.max(1.5, W * 0.16);
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(W * 0.35, s * W * 0.55); ctx.quadraticCurveTo(-W * 0.4, s * W * 1.2, -W * 1.3, s * W * 1.0); ctx.stroke();
      ctx.lineWidth = Math.max(1, W * 0.09); ctx.beginPath(); ctx.moveTo(-W * 0.35, s * W * 0.95); ctx.lineTo(-W * 0.2, s * W * 1.6); ctx.stroke(); ctx.lineWidth = Math.max(1.5, W * 0.16);
    }
    // grzywa (płomienie na karku)
    ctx.fillStyle = fin;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath(); ctx.moveTo(-W * 0.2 - k * W * 0.32, -W * 0.5); ctx.quadraticCurveTo(-W * 0.5 - k * W * 0.32, -W * (1.5 + 0.2 * Math.sin(t * 4 + k)), -W * 0.9 - k * W * 0.32, -W * 0.6); ctx.fill();
    }
    // czaszka i górna szczęka
    ctx.fillStyle = body; ctx.strokeStyle = shade(body, -0.55); ctx.lineWidth = Math.max(1, W * 0.1);
    ctx.beginPath(); ctx.moveTo(-W * 0.2, -W * 0.8);
    ctx.bezierCurveTo(W * 0.5, -W * 1.05, W * 1.2, -W * 0.85, W * 1.75, -W * 0.5);          // czoło -> pysk
    ctx.bezierCurveTo(W * 2.1, -W * 0.4, W * 2.25, -W * 0.1, W * 2.0, W * 0.05);              // nos
    ctx.lineTo(W * 0.3, W * 0.1); ctx.bezierCurveTo(-W * 0.3, W * 0.4, -W * 0.5, W * 0.0, -W * 0.2, -W * 0.8); ctx.closePath(); ctx.fill(); ctx.stroke();
    // dolna szczęka lekko otwarta, z kłem
    const open = 0.1 + 0.08 * Math.sin(t * 2.2);
    ctx.fillStyle = shade(body, -0.2);
    ctx.beginPath(); ctx.moveTo(W * 0.1, W * 0.1); ctx.lineTo(W * 1.9, W * (0.12 + open)); ctx.lineTo(W * 1.5, W * (0.5 + open)); ctx.lineTo(W * 0.2, W * 0.45); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff6df'; ctx.beginPath(); ctx.moveTo(W * 1.5, W * 0.08); ctx.lineTo(W * 1.62, W * (0.32 + open)); ctx.lineTo(W * 1.72, W * 0.1); ctx.closePath(); ctx.fill();
    // broda
    ctx.strokeStyle = belly; ctx.lineWidth = Math.max(1, W * 0.08);
    ctx.beginPath(); ctx.moveTo(W * 0.9, W * (0.45 + open)); ctx.quadraticCurveTo(W * 0.7, W * 1.2, W * (0.2 + 0.1 * Math.sin(t * 3)), W * 1.4); ctx.stroke();
    // nozdrze, oko, brew
    ctx.fillStyle = shade(body, -0.6); ctx.beginPath(); ctx.arc(W * 1.95, -W * 0.22, W * 0.07, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.ellipse(W * 1.0, -W * 0.42, W * 0.2, W * 0.16, -0.2, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#220808'; ctx.beginPath(); ctx.ellipse(W * 1.03, -W * 0.42, W * 0.06, W * 0.14, -0.2, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = shade(body, -0.6); ctx.lineWidth = Math.max(1, W * 0.1);
    ctx.beginPath(); ctx.moveTo(W * 0.7, -W * 0.72); ctx.quadraticCurveTo(W * 1.1, -W * 0.78, W * 1.35, -W * 0.55); ctx.stroke();
    if (pearl) {                                                                              // płonąca perła przed pyskiem
      const px = W * (2.9 + 0.15 * Math.sin(t * 2)), g = ctx.createRadialGradient(px, -W * 0.1, 0, px, -W * 0.1, W * 0.9);
      g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(0.35, 'rgba(255,220,110,0.95)'); g.addColorStop(1, 'rgba(255,170,40,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, -W * 0.1, W * 0.9, 0, 6.2832); ctx.fill();
    }
    ctx.restore();
  }

  return { draw, trail, shade };
})();
