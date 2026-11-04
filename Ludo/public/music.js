'use strict';
// Muzyka w tle: melodyjny, wesoły motyw w chińskiej pentatonice D-dur (D E F# A B), grany jak na erhu (smyczek ze ślizgami i vibrato)
// i flecie, z arpeggiami "guzheng" (szarpane struny z glissandem na końcach fraz), basem, bębnem taiko, drewnianym klekotem i gongiem.
// Pętla ma 32 takty (ok. 70 s): temat A (8 taktów) – temat B (8) – A na flecie z gęstszym akompaniamentem – B na erhu z wyższym
// vibrato. Wszystko jest generowane na bieżąco (Web Audio, bez plików). Wyciszenie przyciskiem 🎵 jest zapamiętywane.
// Muzyka startuje po pierwszym kliknięciu (wymóg przeglądarek).
const Music = (function () {
  const KEY = 'ludo-music-muted';
  let muted = false;
  try { muted = localStorage.getItem(KEY) === '1'; } catch (e) {}

  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const BPM = 112, STEP = 60 / BPM / 2;                       // osemka; takt = 8 osemek
  const R = null;                                             // pauza

  // Melodia: [nuta MIDI, długość w osemkach]; każdy takt ma razem 8 osemek.
  const THEME_A = [
    [78, 1], [78, 1], [81, 2], [83, 2], [81, 1], [78, 1],                       // 1
    [76, 3], [74, 1], [76, 2], [78, 2],                                         // 2
    [81, 2], [81, 1], [83, 1], [86, 2], [83, 2],                                // 3
    [81, 4], [78, 2], [R, 2],                                                   // 4: pytanie (kończy się na F#)
    [78, 1], [78, 1], [81, 2], [83, 2], [81, 1], [78, 1],                       // 5
    [76, 2], [78, 1], [76, 1], [74, 2], [71, 2],                                // 6
    [74, 2], [76, 2], [78, 2], [76, 2],                                         // 7
    [74, 6], [R, 2],                                                            // 8: odpowiedź (kończy się na D)
  ];
  const THEME_B = [
    [86, 2], [86, 1], [83, 1], [81, 2], [83, 2],                                // 1
    [86, 2], [83, 2], [81, 2], [78, 2],                                         // 2
    [81, 1], [83, 1], [86, 2], [88, 2], [86, 2],                                // 3
    [83, 4], [81, 2], [R, 2],                                                   // 4
    [86, 2], [86, 1], [83, 1], [81, 2], [83, 2],                                // 5
    [81, 2], [78, 2], [76, 2], [78, 2],                                         // 6
    [76, 2], [74, 2], [71, 2], [74, 2],                                         // 7
    [74, 6], [R, 2],                                                            // 8
  ];
  // Akordy (tylko dźwięki pentatoniki): D, h-moll, A (kwinta).
  const CH = { D: [50, 57, 62, 66], Bm: [47, 54, 59, 62], A: [45, 52, 57, 64] };
  const PROG_A = ['D', 'Bm', 'D', 'A', 'D', 'Bm', 'A', 'D'];
  const PROG_B = ['Bm', 'D', 'A', 'D', 'Bm', 'D', 'A', 'D'];
  const RUN = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83];       // glissando po pentatonice
  const SECTIONS = [                                          // [melodia, progresja, instrument, gęstość arpeggio]
    { theme: THEME_A, prog: PROG_A, lead: 'erhu', dense: false, gliss: false },
    { theme: THEME_B, prog: PROG_B, lead: 'erhu', dense: false, gliss: false },
    { theme: THEME_A, prog: PROG_A, lead: 'flute', dense: true, gliss: true },
    { theme: THEME_B, prog: PROG_B, lead: 'erhu', dense: true, gliss: true },
  ];
  // Rozwinięcie melodii do osi czasu: lead[krok w pętli] = { note, len, inst, ornament }
  const BARS = 8, LOOP = SECTIONS.length * BARS * 8;
  const lead = new Array(LOOP).fill(null);
  SECTIONS.forEach((sec, si) => {
    let step = si * BARS * 8;
    for (const [note, len] of sec.theme) { if (note !== R) lead[step] = { note, len, inst: sec.lead, lift: si === 3 }; step += len; }
  });

  let ac, master, bus, started = false, onChange = null, timer = null, nextT = 0, step = 0, prevF = 0;

  function build() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.connect(ac.destination); master.connect(comp);
    bus = ac.createGain(); bus.connect(master);
    const d = ac.createDelay(1); d.delayTime.value = STEP * 3;                     // lekkie echo w rytmie
    const fb = ac.createGain(); fb.gain.value = 0.26;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    bus.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(master);
  }

  function env(g, t, a, dur, vol) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  function pluck(f, t, dur, vol) {
    const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), fl = ac.createBiquadFilter();
    o.type = 'triangle'; o2.type = 'sine';
    o.frequency.setValueAtTime(f * 1.012, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05); o2.frequency.value = f * 2;
    fl.type = 'lowpass'; fl.frequency.setValueAtTime(4200, t); fl.frequency.exponentialRampToValueAtTime(1100, t + dur);
    env(g, t, 0.004, dur, vol);
    const g2 = ac.createGain(); g2.gain.value = 0.28; o2.connect(g2); g2.connect(g); o.connect(g); g.connect(fl); fl.connect(bus);
    o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }
  // Erhu: piła + sinus przez filtr, ślizg od poprzedniej nuty i vibrato, które narasta po chwili.
  function erhu(f, t, dur, vol, from, vib) {
    const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter(), lfo = ac.createOscillator(), lg = ac.createGain();
    const gs = ac.createGain(), gn = ac.createGain();
    o.type = 'sawtooth'; o2.type = 'sine'; gs.gain.value = 0.38; gn.gain.value = 0.7;
    const f0 = from && Math.abs(from - f) < f * 0.5 ? from : f;
    for (const x of [o, o2]) { x.frequency.setValueAtTime(f0, t); x.frequency.exponentialRampToValueAtTime(f, t + 0.075); }
    lfo.frequency.value = 5.7; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * (vib || 0.011), t + Math.min(0.4, dur * 0.8));
    lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
    lp.type = 'lowpass'; lp.frequency.value = 2300; lp.Q.value = 1.6;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.05); g.gain.setValueAtTime(vol * 0.9, t + Math.max(0.06, dur - 0.1)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
    o.connect(gs); gs.connect(lp); o2.connect(gn); gn.connect(lp); lp.connect(g); g.connect(bus);
    o.start(t); o2.start(t); lfo.start(t); const end = t + dur + 0.15; o.stop(end); o2.stop(end); lfo.stop(end);
  }
  function flute(f, t, dur, vol) {
    const o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
    o.type = 'sine'; o.frequency.value = f; lfo.frequency.value = 5.2; lg.gain.value = f * 0.006; lfo.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.06); g.gain.setValueAtTime(vol, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.06);
    const o3 = ac.createOscillator(), g3 = ac.createGain(); o3.type = 'sine'; o3.frequency.value = f * 2; g3.gain.value = 0.18; o3.connect(g3); g3.connect(g);
    o.connect(g); g.connect(bus); o.start(t); o3.start(t); lfo.start(t); o.stop(t + dur + 0.15); o3.stop(t + dur + 0.15); lfo.stop(t + dur + 0.15);
  }
  function wood(t, vol) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(1500, t); o.frequency.exponentialRampToValueAtTime(820, t + 0.05);
    env(g, t, 0.002, 0.07, vol); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.1);
  }
  function taiko(t, vol) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.22);
    env(g, t, 0.003, 0.34, vol); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.4);
  }
  function gong(t, vol) {
    [[98, 1], [147, 0.6], [233, 0.4], [311, 0.25]].forEach(([f, k]) => {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f; env(g, t, 0.01, 4.2, vol * k); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 4.4);
    });
  }

  function schedule() {
    while (nextT < ac.currentTime + 1.6) {
      const s = step % LOOP, bar = Math.floor(s / 8), si = Math.floor(bar / BARS), sec = SECTIONS[si], b = bar % BARS, k = s % 8, t = nextT;
      const chord = CH[sec.prog[b]];
      // melodia
      const L = lead[s];
      if (L) {
        const dur = L.len * STEP * 0.97, f = hz(L.note);
        if (L.inst === 'flute') flute(f, t, dur, 0.1); else erhu(f, t, dur, L.lift ? 0.12 : 0.105, prevF, L.lift ? 0.016 : 0.011);
        prevF = f;
      }
      // pauza w melodii kończy "ślizg" (następna nuta nie jedzie od starej)
      if (k === 6 && b % 4 === 3) prevF = 0;
      // arpeggio guzheng: co ćwierćnutę, a w drugiej połowie pętli co osemkę
      const arpIdx = [0, 1, 2, 3, 2, 1, 2, 3][k];
      if (sec.dense || k % 2 === 0) pluck(hz(chord[arpIdx] + 12), t, sec.dense ? 0.45 : 0.6, sec.dense ? 0.035 : 0.045);
      // bas
      if (k === 0) pluck(hz(chord[0]), t, 0.7, 0.11);
      if (k === 4) pluck(hz(chord[1]), t, 0.55, 0.085);
      // glissando guzheng w pauzach melodii (koniec taktów 4 i 8 każdej części)
      if (k === 6 && b % 4 === 3) {
        const n = b === 7 ? 9 : 5;
        for (let i = 0; i < n; i++) pluck(hz(RUN[i + (b === 7 ? 0 : 2)]), t + i * (STEP * 2 / n), 0.5, 0.05);
      }
      // perkusja
      if (k === 0) taiko(t, b % 2 === 0 ? 0.12 : 0.08);
      if (k === 4 && sec.dense) taiko(t, 0.05);
      if (k === 3 || k === 7) wood(t, 0.032);
      if (b === 0 && k === 0) gong(t, 0.08);
      nextT += STEP; step++;
    }
  }

  function start() {
    if (started) return;
    started = true; build();
    nextT = ac.currentTime + 0.15; schedule(); timer = setInterval(schedule, 400);
  }
  function apply() {
    if (onChange) onChange(muted);
    if (!ac) return;
    const t = ac.currentTime;
    master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(muted ? 0 : 0.55, t + (muted ? 0.3 : 1.2));
    if (!muted && ac.state === 'suspended') ac.resume();
  }
  function firstGesture() {
    removeEventListener('pointerdown', firstGesture); removeEventListener('keydown', firstGesture);
    if (!muted) { start(); apply(); }
  }
  addEventListener('pointerdown', firstGesture); addEventListener('keydown', firstGesture);
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else if (!muted) ac.resume(); });

  return {
    get muted() { return muted; },
    toggle() { muted = !muted; try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch (e) {} if (!muted) start(); apply(); },
    onChange(fn) { onChange = fn; fn(muted); },
  };
})();
