'use strict';
// Tło strony: zmierzch nad górami z pagodami, wielki księżyc, płynące chmury ze złotymi zawijasami, unoszące się czerwone lampiony,
// opadające płatki wiśni i smok, który co jakiś czas przelatuje przez niebo. Statyczne warstwy rysujemy raz (bufor), a co klatkę
// tylko to, co się rusza. Przy "ogranicz ruch" w systemie jest to jeden nieruchomy obraz.
(function () {
  const cv = document.getElementById('sky'), ctx = cv.getContext('2d');
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, dpr = 1, back = null, clouds = [], lanterns = [], petals = [], dragonAt = 0, dragonDur = 0, dragonY = 0, dragonDir = 1;
  const rnd = (a, b) => a + Math.random() * (b - a);

  function mountains(g, y0, amp, color, seed, step) {
    g.fillStyle = color; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W + step; x += step) g.lineTo(x, y0 - amp * (0.55 * Math.sin(x * 0.006 + seed) + 0.3 * Math.sin(x * 0.017 + seed * 2.3) + 0.15 * Math.sin(x * 0.043 + seed * 5)) - amp * 0.6);
    g.lineTo(W, H); g.closePath(); g.fill();
  }

  // Pagoda: kilka pięter z zakrzywionymi dachami, wieńczy ją iglica. (x, y) = środek podstawy, s = skala.
  function pagoda(g, x, y, s, color) {
    g.fillStyle = color;
    const tiers = 5;
    g.fillRect(x - 34 * s, y - 10 * s, 68 * s, 10 * s);
    let cy = y - 10 * s;
    for (let k = 0; k < tiers; k++) {
      const w = (46 - k * 6.5) * s, h = 17 * s;
      g.fillRect(x - w * 0.55, cy - h, w * 1.1, h);                                                // korpus piętra
      const rw = w * 1.25;                                                                       // dach z uniesionymi rogami
      g.beginPath(); g.moveTo(x - rw - 7 * s, cy - h - 6 * s);
      g.quadraticCurveTo(x - rw * 0.55, cy - h + 2 * s, x - rw * 0.35, cy - h);
      g.lineTo(x + rw * 0.35, cy - h); g.quadraticCurveTo(x + rw * 0.55, cy - h + 2 * s, x + rw + 7 * s, cy - h - 6 * s);
      g.quadraticCurveTo(x + rw * 0.5, cy - h - 8 * s, x, cy - h - 11 * s); g.quadraticCurveTo(x - rw * 0.5, cy - h - 8 * s, x - rw - 7 * s, cy - h - 6 * s);
      g.fill();
      cy -= h + 8 * s;
    }
    g.fillRect(x - 1.2 * s, cy - 12 * s, 2.4 * s, 18 * s);
    g.beginPath(); g.arc(x, cy - 14 * s, 3 * s, 0, 6.3); g.fill();
  }

  function buildBack() {
    back = document.createElement('canvas'); back.width = W * dpr; back.height = H * dpr;
    const g = back.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#150a2c'); sky.addColorStop(0.35, '#3b1250'); sky.addColorStop(0.62, '#8c2a52'); sky.addColorStop(0.82, '#d4603f'); sky.addColorStop(1, '#f0a35a');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    for (let i = 0; i < Math.round(W * H / 9000); i++) {                                           // gwiazdy w górnej części
      const y = Math.random() * H * 0.5; g.fillStyle = `rgba(255,240,220,${rnd(0.15, 0.7) * (1 - y / (H * 0.55))})`;
      g.beginPath(); g.arc(Math.random() * W, y, rnd(0.4, 1.3), 0, 6.3); g.fill();
    }
    const mx = W * 0.74, my = H * 0.27, mr = Math.min(W, H) * 0.12;                                // księżyc z poświatą
    const halo = g.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 3.2);
    halo.addColorStop(0, 'rgba(255,236,190,0.35)'); halo.addColorStop(1, 'rgba(255,236,190,0)');
    g.fillStyle = halo; g.fillRect(mx - mr * 3.5, my - mr * 3.5, mr * 7, mr * 7);
    const mg = g.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
    mg.addColorStop(0, '#fff8e0'); mg.addColorStop(1, '#f7d98a');
    g.fillStyle = mg; g.beginPath(); g.arc(mx, my, mr, 0, 6.3); g.fill();
    mountains(g, H * 0.72, H * 0.16, '#5a2650', 1.1, 8);
    mountains(g, H * 0.8, H * 0.14, '#3c1a47', 4.2, 8);
    const px = [0.12, 0.31, 0.86].map(f => W * f);                                                  // pagody na dalszych wzgórzach
    pagoda(g, px[0], H * 0.84, Math.max(0.7, H / 900), '#2a1038'); pagoda(g, px[2], H * 0.83, Math.max(0.55, H / 1200), '#2a1038');
    mountains(g, H * 0.9, H * 0.1, '#240d30', 7.7, 8);
    pagoda(g, px[1], H * 0.94, Math.max(0.5, H / 1500), '#1b0a24');
    const mist = g.createLinearGradient(0, H * 0.7, 0, H); mist.addColorStop(0, 'rgba(255,190,140,0)'); mist.addColorStop(1, 'rgba(20,6,26,0.55)');
    g.fillStyle = mist; g.fillRect(0, H * 0.7, W, H * 0.3);
  }

  function setup() {
    dpr = Math.min(window.devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildBack();
    clouds = Array.from({ length: Math.max(4, Math.round(W / 260)) }, () => ({ x: rnd(-100, W), y: rnd(H * 0.06, H * 0.55), s: rnd(0.7, 1.7), v: rnd(5, 14) }));
    lanterns = Array.from({ length: Math.max(5, Math.round(W / 170)) }, () => newLantern(true));
    petals = Array.from({ length: Math.max(14, Math.round(W / 60)) }, () => ({ x: rnd(0, W), y: rnd(-H, H), s: rnd(2.5, 5.5), vy: rnd(14, 30), vx: rnd(-8, 12), p: rnd(0, 6.3), a: rnd(0.35, 0.8) }));
    dragonAt = performance.now() / 1000 + 4; dragonDur = 38; dragonY = rnd(H * 0.12, H * 0.4); dragonDir = Math.random() < 0.5 ? 1 : -1;
  }
  function newLantern(anywhere) { return { x: rnd(0, W), y: anywhere ? rnd(H * 0.1, H) : H + 40, s: rnd(0.55, 1.2), v: rnd(10, 22), p: rnd(0, 6.3) }; }

  function cloud(c, t) {
    const s = c.s * 34;
    ctx.fillStyle = 'rgba(255,225,200,0.13)';
    for (const [dx, dy, r] of [[0, 0, 1], [1.1, 0.25, 0.8], [-1.1, 0.3, 0.75], [0.5, -0.45, 0.7], [-0.45, -0.4, 0.62]]) { ctx.beginPath(); ctx.arc(c.x + dx * s, c.y + dy * s, r * s, 0, 6.3); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255,205,110,0.4)'; ctx.lineWidth = 1.4;                                   // złote zawijasy
    for (const [dx, dy, r] of [[0, 0.05, 0.55], [1.1, 0.3, 0.42], [-1.05, 0.35, 0.4]]) { ctx.beginPath(); ctx.arc(c.x + dx * s, c.y + dy * s, r * s, 3.4, 6.2); ctx.arc(c.x + dx * s + r * s * 0.35, c.y + dy * s - r * s * 0.15, r * s * 0.45, 3.2, 6.0); ctx.stroke(); }
  }

  function lantern(l, t) {
    const x = l.x + Math.sin(t * 0.6 + l.p) * 14, y = l.y, s = l.s * 16;
    ctx.save(); ctx.shadowColor = 'rgba(255,150,60,0.85)'; ctx.shadowBlur = 18;
    const g = ctx.createRadialGradient(x, y - s * 0.2, s * 0.1, x, y, s * 1.3);
    g.addColorStop(0, '#ffb347'); g.addColorStop(0.55, '#e23b2e'); g.addColorStop(1, '#8e1420');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, s * 0.95, s * 1.15, 0, 0, 6.3); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#e8b23a'; ctx.fillRect(x - s * 0.45, y - s * 1.2, s * 0.9, s * 0.2); ctx.fillRect(x - s * 0.45, y + s * 1.02, s * 0.9, s * 0.2);
    ctx.strokeStyle = 'rgba(120,20,20,0.55)'; ctx.lineWidth = 1;
    for (const k of [-0.45, 0, 0.45]) { ctx.beginPath(); ctx.ellipse(x, y, s * (0.95 - Math.abs(k) * 0.3) * (k ? 0.55 : 1) * 0.9, s * 1.12, 0, -1.57, 1.57); ctx.stroke(); }
    ctx.strokeStyle = '#e8b23a'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x, y + s * 1.22); ctx.lineTo(x + Math.sin(t * 2 + l.p) * 2, y + s * 2.1); ctx.stroke();
  }

  function flyingDragon(t) {
    if (t < dragonAt) return;
    const k = (t - dragonAt) / dragonDur;
    if (k > 1) { dragonAt = t + rnd(8, 22); dragonDir = Math.random() < 0.5 ? 1 : -1; dragonY = rnd(H * 0.12, H * 0.4); return; }
    const sc = Math.min(1.25, Math.max(0.6, Math.min(W, H) / 700)), dir = dragonDir, len = W + 700 * sc;
    const Hf = u => { const prog = (u - dragonAt) / dragonDur; const x = dir > 0 ? -350 * sc + prog * len : W + 350 * sc - prog * len; return { x, y: dragonY + Math.sin(prog * 15 + 1) * 55 * sc + prog * 40 }; };
    const pts = Dragon.trail(Hf, t, 52, 0.42);
    Dragon.draw(ctx, pts, { w: 13 * sc, t, alpha: 0.5, pearl: true });
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.1); last = now; const t = now / 1000;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(back, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const c of clouds) { if (!still) { c.x += c.v * dt; if (c.x > W + 150) { c.x = -150; c.y = rnd(H * 0.06, H * 0.55); } } cloud(c, t); }
    flyingDragon(t);
    for (const l of lanterns) { if (!still) { l.y -= l.v * dt; if (l.y < -60) Object.assign(l, newLantern(false)); } lantern(l, t); }
    for (const p of petals) {
      if (!still) { p.y += p.vy * dt; p.x += (p.vx + Math.sin(t + p.p) * 12) * dt; if (p.y > H + 10) { p.y = -10; p.x = rnd(0, W); } }
      ctx.fillStyle = `rgba(255,190,205,${p.a})`; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.s, p.s * 0.55, p.p + t * 0.8, 0, 6.3); ctx.fill();
    }
    if (!still) requestAnimationFrame(frame);
  }

  setup(); requestAnimationFrame(frame);
  addEventListener('resize', () => { setup(); if (still) requestAnimationFrame(frame); });
})();
