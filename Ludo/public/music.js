'use strict';
// Muzyka w tle: wesoła, "egzotyczna" melodia w pentatonice D-dur grana szarpanymi strunami (jak guzheng/pipa) z fletem na końcach fraz,
// z lekkim bębnem taiko, drewnianym klekotem i gongiem na początku każdej pętli. Generowana na bieżąco (Web Audio, bez plików).
// Wyciszenie przyciskiem 🎵 jest zapamiętywane. Muzyka startuje po pierwszym kliknięciu (wymóg przeglądarek).
const Music = (function () {
  const KEY = 'ludo-music-muted';
  let muted = false;
  try { muted = localStorage.getItem(KEY) === '1'; } catch (e) {}

  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const BPM = 126, STEP = 60 / BPM / 2;                       // osemka
  // Frazy po 16 osemek (2 takty), nuty MIDI z pentatoniki D E F# A B; null = pauza.
  const P = [
    [74, null, 78, 76, 74, null, 71, null, 69, 71, 74, null, 76, 78, 76, null],
    [81, null, 78, 81, 83, null, 81, 78, 76, null, 74, 76, 78, null, null, null],
    [83, 81, 78, null, 81, 78, 76, null, 74, 76, 78, 81, 83, null, 86, null],
    [86, 83, 81, null, 78, 76, 74, null, 76, 78, 76, 74, 71, null, 74, null],
  ];
  const SEQ = [0, 0, 1, 2, 0, 1, 3, 3];                        // kolejność fraz w jednej pętli (ok. 30 s)
  const BASS = [[50, 57], [50, 57], [47, 54], [50, 57]];       // D A | D A | B F# | D A: dwa dźwięki w takcie
  let ac, master, bus, started = false, onChange = null, timer = null, nextT = 0, step = 0;

  function build() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.connect(ac.destination); master.connect(comp);
    bus = ac.createGain(); bus.connect(master);
    const d = ac.createDelay(1); d.delayTime.value = STEP * 3;                     // lekkie echo w rytmie
    const fb = ac.createGain(); fb.gain.value = 0.28;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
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
  function flute(f, t, dur, vol) {
    const o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
    o.type = 'sine'; o.frequency.value = f; lfo.frequency.value = 5.4; lg.gain.value = f * 0.007; lfo.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.08); g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus); o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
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
      const bar = Math.floor(step / 8) % 2 === 0 ? 0 : 1, pi = Math.floor(step / 16) % SEQ.length, ph = P[SEQ[pi]], s = step % 16;
      const note = ph[s], t = nextT;
      if (note) { const last = s >= 13 || ph[(s + 1) % 16] === null && s % 4 === 2; pluck(hz(note), t, last ? 0.95 : 0.55, s % 4 === 0 ? 0.13 : 0.1); if (s === 12 || s === 14) flute(hz(note), t, STEP * 2.6, 0.045); }
      if (s % 8 === 0) { taiko(t, 0.12); const b = BASS[(pi * 2 + bar) % BASS.length]; pluck(hz(b[0]), t, 0.5, 0.12); pluck(hz(b[1]), t + STEP * 4, 0.45, 0.1); }
      if (s % 2 === 1) wood(t, s % 4 === 3 ? 0.05 : 0.03);
      if (s === 0 && pi === 0) gong(t, 0.09);
      if (s === 8) pluck(hz(86), t + STEP * 0.5, 0.35, 0.03);                                // nutka-dzwoneczek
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
    master.gain.linearRampToValueAtTime(muted ? 0 : 0.5, t + (muted ? 0.3 : 1.2));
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
