/* Chińczyk (Ludo) – klient. Infrastruktura (sesja, transport z awaryjnym long-pollingiem, czat, panel adresów z QR, zamykanie)
   pochodzi z pozostałych gier; kostką i regułami zarządza serwer (engine.js), tu jest tylko interfejs i animacje:
   zdarzenia z serwera (rzut, ruch, pominięcie) odtwarzamy po kolei w kolejce, a po jej opróżnieniu pokazujemy stan z serwera. */
'use strict';

const CODE_LEN = 6;
const $ = s => document.querySelector(s);

let session = loadSession();     // { code, token } – per karta przeglądarki, by dało się grać z kilku kart
let state = null;
let source = null;
let pollId = 0;                  // numer aktywnej pętli long-poll (0 = brak)
let ver = -1;                    // ostatnia znana wersja stanu z serwera
let sseWatchdog = null;
let lastSeq = null;              // ostatnio zakolejkowane zdarzenie (żeby dźwięk i animacje zagrały raz)
let busy = false;
let info = null;                 // { publicUrl, tunnel, lan, local, adminToken } z /api/info
let fxBusy = false;              // trwa odtwarzanie zdarzeń: sterowanie czeka
const fxQueue = [];
let note = null;                 // chwilowy komunikat w pasku (np. "brak ruchu"): { text, until }
let lastRoll = { value: 0, seat: 0 };
let turnAnnounced = false;       // czy dźwięk "Twoja kolej" już zagrał dla bieżącego rzutu

// ---------- sesja ----------
function loadSession() {
  try { return JSON.parse(sessionStorage.getItem('ludo-session')); } catch (e) { return null; }
}
function saveSession(s) {
  session = s;
  try { s ? sessionStorage.setItem('ludo-session', JSON.stringify(s)) : sessionStorage.removeItem('ludo-session'); } catch (e) {}
}

// ---------- komunikaty ----------
function toast(msg) {
  const t0 = document.createElement('div');
  t0.className = 'toast'; t0.textContent = msg;
  document.body.appendChild(t0);
  setTimeout(() => t0.remove(), 3500);
}
function banner(text, cls) {
  const b = $('#banner');
  b.textContent = text || '';
  b.className = cls || '';
}

async function api(path, body) {
  const r = await fetch(path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.assign({}, session || {}, body || {})),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { const err = new Error(data.error || ''); err.code = data.code; throw err; }
  return data;
}

// ---------- dźwięk (syntezowany, bez plików): drewno, struny, gong ----------
let ac = null;
let muted = false;
try { muted = localStorage.getItem('ludo-muted') === '1'; } catch (e) {}

function audio() {
  if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (C) ac = new C(); }
  if (ac && ac.state === 'suspended') ac.resume();
  return ac;
}
// Limiter: ogranicza szczyty głośności, żeby mocne dźwięki nie trzeszczały.
function limiter() {
  const c = ac.createDynamicsCompressor();
  c.threshold.value = -8; c.knee.value = 4; c.ratio.value = 14; c.attack.value = 0.002; c.release.value = 0.18;
  c.connect(ac.destination);
  return c;
}
function noiseBuffer(sec, power) {
  const n = Math.floor(ac.sampleRate * sec), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, power);
  return buf;
}
function blip(freq, t0, dur, vol, type, dest, bend) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
  if (bend) o.frequency.exponentialRampToValueAtTime(bend, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(dest); o.start(t0); o.stop(t0 + dur + 0.05);
}
function click(t0, freq, vol, dest) {                                      // krótki stuk drewna: szum przepuszczony przez filtr pasmowy
  const src = ac.createBufferSource(); src.buffer = noiseBuffer(0.06, 3);
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 3;
  const g = ac.createGain(); g.gain.value = vol; src.connect(bp); bp.connect(g); g.connect(dest); src.start(t0);
}
const PENTA = [587, 659, 740, 880, 988, 1175, 1319, 1480];                 // D E F# A B D E F# (pentatonika D-dur)

function diceSound() {                                                      // grzechot kości: seria stuknięć, które rzedną
  if (muted || !audio()) return;
  const t0 = ac.currentTime, lim = limiter();
  for (let i = 0; i < 9; i++) click(t0 + i * 0.075 + Math.random() * 0.02, 900 + Math.random() * 1500, 0.5 * (1 - i / 11), lim);
  blip(330, t0 + 0.7, 0.12, 0.12, 'triangle', lim, 220);
}
function hopSound(k) {                                                      // krok pionka: drewniany "tok"
  if (muted || !audio()) return;
  const t0 = ac.currentTime, lim = limiter();
  blip(520 + (k % 3) * 40, t0, 0.09, 0.2, 'triangle', lim, 300); click(t0, 1800, 0.25, lim);
}
function captureSound(mine) {                                               // bicie: gong i opadające dźwięki (moje: jasno, cudze: ciemno)
  if (muted || !audio()) return;
  const t0 = ac.currentTime, lim = limiter();
  blip(mine ? 196 : 147, t0, 1.6, 0.28, 'sine', lim); blip(mine ? 392 : 294, t0, 1.0, 0.1, 'triangle', lim);
  (mine ? [1175, 988, 880, 740] : [740, 587, 494, 392]).forEach((f, i) => blip(f, t0 + 0.05 + i * 0.07, 0.35, 0.14, 'triangle', lim));
  const src = ac.createBufferSource(); src.buffer = noiseBuffer(0.4, 2);
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1; bp.frequency.setValueAtTime(2400, t0); bp.frequency.exponentialRampToValueAtTime(400, t0 + 0.35);
  const g = ac.createGain(); g.gain.setValueAtTime(0.2, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.4); src.connect(bp); bp.connect(g); g.connect(lim); src.start(t0);
}
function homeSound() {                                                      // pionek w domku: wznoszące arpeggio na strunach
  if (muted || !audio()) return;
  const t0 = ac.currentTime, lim = limiter();
  [0, 1, 2, 3, 5].forEach((k, i) => { blip(PENTA[k], t0 + i * 0.08, 0.55, 0.16, 'triangle', lim); blip(PENTA[k] * 2, t0 + i * 0.08, 0.3, 0.04, 'sine', lim); });
}
function turnSound() {                                                      // Twoja kolej: dwa miękkie dzwonki
  if (muted || !audio()) return;
  const t0 = ac.currentTime, lim = limiter();
  blip(PENTA[3], t0, 0.5, 0.13, 'sine', lim); blip(PENTA[5], t0 + 0.11, 0.6, 0.11, 'sine', lim);
}
function endSound(kind) {
  if (muted || !audio()) return;
  const t0 = ac.currentTime, lim = limiter();
  if (kind === 'win') {
    [0, 1, 2, 3, 4, 5, 7].forEach((k, i) => { blip(PENTA[k], t0 + i * 0.12, 0.8, 0.17, 'triangle', lim); blip(PENTA[k] / 2, t0 + i * 0.12, 0.5, 0.05, 'sine', lim); });
    blip(98, t0 + 0.9, 2.2, 0.2, 'sine', lim);
  } else { [3, 2, 1, 0].forEach((k, i) => blip(PENTA[k] / 2, t0 + i * 0.3, 0.9, 0.16, 'sine', lim)); blip(98, t0, 2.0, 0.18, 'sine', lim); }
}
function ping() {
  if (muted || !audio()) return;
  const t0 = ac.currentTime;
  [[880, 0], [1320, 0.09]].forEach(([f, dt]) => {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0 + dt); g.gain.linearRampToValueAtTime(0.18, t0 + dt + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.22);
    o.connect(g); g.connect(ac.destination); o.start(t0 + dt); o.stop(t0 + dt + 0.25);
  });
}
function updateMuteBtn() {
  const b = $('#mute');
  b.textContent = muted ? '🔇' : '🔊';
  b.setAttribute('aria-pressed', String(muted));
  b.title = t(muted ? 'sound.off' : 'sound.on');
  b.classList.toggle('off', muted);
}
$('#mute').addEventListener('click', () => {
  muted = !muted;
  try { localStorage.setItem('ludo-muted', muted ? '1' : '0'); } catch (e) {}
  updateMuteBtn();
});
addEventListener('pointerdown', () => audio(), { once: true });
updateMuteBtn();

// ---------- muzyka i język ----------
function updateMusicBtn() {
  const b = $('#musicBtn');
  b.classList.toggle('off', Music.muted);
  b.setAttribute('aria-pressed', String(Music.muted));
  b.title = t(Music.muted ? 'music.off' : 'music.on');
}
Music.onChange(updateMusicBtn);
$('#musicBtn').addEventListener('click', () => Music.toggle());
document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));
function onLangChange() { Tutorial.refresh(); updateMuteBtn(); updateMusicBtn(); buildHumans(); shareSig = ''; render(); chatRendered = ''; if (state) renderChat(); }

// ---------- nazwy graczy ----------
// Człowiek: "Ty" albo "Gracz N" (N = kolejność dołączenia); komputer: "Komputer" (z numerem, gdy jest ich kilka).
function whoLabel(s, i) {
  const p = s.players[i];
  if (p.you) return t('who.you');
  if (!p.bot) return `${t('who.human')} ${s.players.slice(0, i).filter(q => !q.bot).length + 1}`;
  const bots = s.players.filter(q => q.bot);
  return bots.length > 1 ? `${t('who.bot')} ${bots.indexOf(p) + 1}` : t('who.bot');
}
const bySeat = (s, seat) => s.players.findIndex(p => p.seat === seat);
const seatName = (s, seat) => { const i = bySeat(s, seat); return i < 0 ? t('color.' + seat) : `${t('color.' + seat)} (${whoLabel(s, i)})`; };

// ---------- czat ----------
let chatOpen = false;
let chatSeen = null;                // id ostatniej przeczytanej wiadomości (null = jeszcze nie ustalone)
let chatRendered = '';              // sygnatura ostatnio narysowanej listy
const chatInput = $('#chatInput');

function setChatOpen(open) {
  chatOpen = open;
  $('#chatPanel').hidden = !open;
  $('#chatToggle').setAttribute('aria-expanded', String(open));
  if (open) { markChatRead(); setTimeout(() => chatInput.focus(), 0); scrollChat(true); }
}
function scrollChat(force) {
  const log = $('#chatLog');
  if (force || log.scrollHeight - log.scrollTop - log.clientHeight < 80) log.scrollTop = log.scrollHeight;
}
function markChatRead() {
  const msgs = (state && state.chat) || [];
  chatSeen = msgs.length ? msgs[msgs.length - 1].id : 0;
  updateBadge();
}
function updateBadge() {
  const msgs = (state && state.chat) || [];
  const unread = chatOpen ? 0 : msgs.filter(m => m.by !== state.you && m.id > (chatSeen || 0)).length;
  const b = $('#chatBadge');
  b.hidden = unread === 0; b.textContent = unread > 9 ? '9+' : String(unread);
}
function renderChat(prevLastId) {
  const box = $('#chat');
  const show = !!state && state.phase !== 'waiting' && state.players.filter(p => !p.bot).length >= 2;     // czat tylko między ludźmi
  box.hidden = !show;
  if (!show) { if (chatOpen) setChatOpen(false); return; }
  const msgs = state.chat || [];
  if (chatSeen === null) chatSeen = msgs.length ? msgs[msgs.length - 1].id : 0;       // po wejściu/odświeżeniu nie liczymy starych jako nieprzeczytanych
  const sig = lang + '|' + state.you + '|' + msgs.map(m => m.id).join(',');
  if (sig !== chatRendered) {
    chatRendered = sig;
    const log = $('#chatLog'); log.innerHTML = '';
    if (!msgs.length) { const e = document.createElement('div'); e.className = 'chat-empty'; e.textContent = t('chat.empty'); log.appendChild(e); }
    msgs.forEach(m => {
      const d = document.createElement('div'); d.className = 'msg ' + (m.by === state.you ? 'mine' : 'theirs');
      const meta = document.createElement('span'); meta.className = 'meta';
      const time = new Date(m.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const author = m.by === state.you ? t('chat.you') : (state.players[m.by] ? t('color.' + state.players[m.by].seat) : '');
      meta.textContent = `${author} · ${time}`;
      const text = document.createElement('span'); text.textContent = m.text;          // textContent: treść nigdy nie jest HTML-em
      d.append(meta, text); log.appendChild(d);
    });
    scrollChat(chatOpen);
  }
  const lastId = msgs.length ? msgs[msgs.length - 1].id : 0;
  if (chatOpen) markChatRead(); else updateBadge();
  if (prevLastId !== undefined && lastId > prevLastId && msgs[msgs.length - 1].by !== state.you) ping();
}
$('#chatToggle').addEventListener('click', () => setChatOpen(!chatOpen));
$('#chatClose').addEventListener('click', () => setChatOpen(false));
addEventListener('keydown', e => { if (e.key === 'Escape' && chatOpen) setChatOpen(false); });
$('#chatForm').addEventListener('submit', async ev => {
  ev.preventDefault();
  const text = chatInput.value.trim();
  if (!text) return;
  chatInput.value = '';
  try { await api('/api/chat', { text }); } catch (e) { chatInput.value = text; toast(errorText(e)); }
});

// ---------- ekrany ----------
function show(id) {
  ['lobby', 'waiting', 'game', 'closedScreen'].forEach(n => { $('#' + n).hidden = n !== id; });
}

// ---------- adresy do przekazania znajomym ----------
async function loadInfo() {
  try { info = await (await fetch('/api/info', { cache: 'no-store' })).json(); } catch (e) {}
  $('#quitBtn').hidden = closed || !(info && info.adminToken);                 // przycisk tylko dla przeglądarki na komputerze z serwerem
}

// Ekran końcowy po zamknięciu gry (przez gospodarza): zatrzymuje wszystko, czyści sesję.
let closed = false;
function showClosed() {
  closed = true;
  Fireworks.stop();
  stopTransport();
  saveSession(null); state = null;
  $('#roomInfo').hidden = true; $('#chat').hidden = true; $('#quitBtn').hidden = true;
  banner('');
  show('closedScreen');
}
$('#quitBtn').addEventListener('click', async () => {
  if (!info || !info.adminToken || !confirm(t('quit.confirm'))) return;
  try {
    const r = await fetch('/api/shutdown', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Admin-Token': info.adminToken }, body: '{}' });
    if (!r.ok) throw Object.assign(new Error(''), { code: 'forbidden' });
    showClosed();
    closeTabSoon();
  } catch (e) { toast(errorText(e)); }
});

// Po zamknięciu serwera próbujemy zamknąć też kartę. Przeglądarki zwykle pozwalają na to tylko dla kart otwartych
// przez skrypt albo bez historii nawigacji (np. otwartych z pliku .bat w Chrome/Edge/Brave); gdy zablokują, zostaje komunikat.
function closeTabSoon() {
  const note2 = $('#closedAuto');
  note2.hidden = false; note2.dataset.i18n = 'closed.auto'; applyStatic();
  setTimeout(() => {
    window.close();
    setTimeout(() => { note2.dataset.i18n = 'closed.manual'; applyStatic(); }, 700);    // jeśli kod nadal działa, karta się nie zamknęła
  }, 1500);
}
function roomUrl(base) { return base.replace(/\/$/, '') + '/?room=' + session.code; }
// Najlepszy link do skopiowania: internet (tunel) jeśli jest, w przeciwnym razie adres, pod którym działa strona.
function roomLink() { return roomUrl(info && info.publicUrl ? info.publicUrl : location.origin); }

// Rysuje kod QR (ciemny na białym, z ciszą dookoła – tak skanuje się najpewniej).
function drawQr(canvas, text) {
  const qr = qrcode(0, 'M');
  qr.addData(text); qr.make();
  const n = qr.getModuleCount(), quiet = 4;
  const scale = Math.max(3, Math.floor(220 / (n + quiet * 2)));
  const size = (n + quiet * 2) * scale;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++)
    if (qr.isDark(r, c)) ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
}

let shareSig = '';
function renderShare() {
  const box = $('#shareBox');
  if (!box || !session) return;
  const groups = [];
  if (info && info.publicUrl) groups.push(['share.internet', [roomUrl(info.publicUrl)]]);
  if (info && info.lan && info.lan.length) groups.push(['share.lan', info.lan.map(roomUrl)]);
  if (!groups.length) groups.push(['share.here', [roomUrl(location.origin)]]);
  const sig = lang + '|' + JSON.stringify(groups) + '|' + (info ? info.tunnel + info.local : '');
  if (sig === shareSig) return;                                    // nic się nie zmieniło – nie ruszamy pól (zaznaczenie, fokus)
  shareSig = sig;
  box.innerHTML = '';
  groups.forEach(([labelKey, urls]) => {
    const g = document.createElement('div'); g.className = 'share-group';
    const l = document.createElement('p'); l.className = 'label'; l.textContent = t(labelKey); g.appendChild(l);
    urls.forEach(u => {
      const line = document.createElement('div'); line.className = 'link-line';
      const inp = document.createElement('input'); inp.readOnly = true; inp.value = u;
      inp.addEventListener('focus', () => inp.select());
      const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = t('share.copy');
      btn.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(u); toast(t('toast.copied')); } catch (e) { inp.select(); }
      });
      line.append(inp, btn); g.appendChild(line);
    });
    if (labelKey === 'share.internet' && typeof qrcode === 'function') {        // QR tylko dla linku przez internet
      try {
        const qb = document.createElement('div'); qb.className = 'qr-box';
        const cv = document.createElement('canvas'); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', t('share.qrAlt')); cv.title = urls[0];
        drawQr(cv, urls[0]);
        const hint = document.createElement('p'); hint.className = 'qr-hint'; hint.textContent = t('share.qr');
        qb.append(cv, hint); g.appendChild(qb);
      } catch (e) { /* zbyt długi adres albo błąd biblioteki – panel działa bez QR */ }
    }
    box.appendChild(g);
  });
  // wskazówka o tunelu – tylko dla gospodarza (z komputera/sieci domowej)
  if (info && info.local) {
    const noteKey = { starting: 'share.tunnelStarting', install_prompt: 'share.tunnelPrompt', installing: 'share.tunnelInstalling', not_installed: 'share.tunnelMissing', error: 'share.tunnelError', off: 'share.tunnelOff' }[info.tunnel];
    if (noteKey) { const n = document.createElement('p'); n.className = 'share-note'; n.textContent = t(noteKey); box.appendChild(n); }
  }
}
setInterval(async () => {                  // tunel potrafi wstać dopiero po chwili – odświeżamy, dopóki czekamy na graczy
  if (state && state.phase === 'waiting') { await loadInfo(); renderShare(); }
}, 3000);

// ---------- lobby ----------
function buildHumans() {
  const sel = $('#humansSelect'), n = Number($('#playersSelect').value), keep = Number(sel.value) || 1;
  sel.innerHTML = '';
  for (let h = 1; h <= n; h++) { const o = document.createElement('option'); o.value = String(h); o.textContent = h === 1 ? t('humans.1') : t('humans.n', h); sel.appendChild(o); }
  sel.value = String(Math.min(keep, n));
  updateLobbyForm();
}
function updateLobbyForm() {
  const n = Number($('#playersSelect').value), h = Number($('#humansSelect').value) || 1;
  $('#levelRow').hidden = h >= n;                                     // poziom komputerów tylko, gdy jakiś komputer gra
  $('#createBtn').dataset.i18n = h === 1 ? 'lobby.play' : 'lobby.create';
  $('#createBtn').textContent = t($('#createBtn').dataset.i18n);
}
$('#playersSelect').addEventListener('change', buildHumans);
$('#humansSelect').addEventListener('change', updateLobbyForm);

// ---------- ekran gry ----------
function playerCards(s) {
  const box = $('#players'), sig = JSON.stringify([lang, s.you, s.turn, s.phase, s.players.map(p => [p.seat, p.out, p.online]), s.pawns.map(p => p && p.filter(x => x >= 40).length)]);
  if (box.dataset.sig === sig) return;
  box.dataset.sig = sig; box.innerHTML = '';
  s.players.forEach((p, i) => {
    const d = document.createElement('div');
    d.className = 'pcard' + (s.phase === 'playing' && s.turn === p.seat ? ' turn' : '') + (p.out ? ' out' : '') + (!p.online && !p.out && s.phase === 'playing' ? ' away' : '');
    const sw = document.createElement('span'); sw.className = 'swatch'; sw.style.background = Board.COLORS[p.seat]; sw.style.color = Board.COLORS[p.seat];
    const nm = document.createElement('span'); nm.className = 'names';
    const b = document.createElement('b'); b.textContent = t('color.' + p.seat);
    const sm = document.createElement('small'); sm.textContent = p.out ? `${whoLabel(s, i)} · ${t('who.out')}` : whoLabel(s, i);
    nm.append(b, sm);
    const home = document.createElement('span'); home.className = 'home'; home.title = t('pawns.home', s.pawns[p.seat].filter(x => x >= 40).length);
    const done = s.pawns[p.seat].filter(x => x >= 40).length;
    for (let k = 0; k < 4; k++) { const dot = document.createElement('i'); if (k < done) { dot.className = 'on'; dot.style.background = Board.COLORS[p.seat]; } home.appendChild(dot); }
    d.append(sw, nm, home); box.appendChild(d);
  });
}

function resultBanner(s) {
  if (s.winner === null) return [t('banner.abandoned'), ''];
  if (s.winner === s.mySeat) return [t('banner.youWin'), 'win'];
  return [t('banner.win', seatName(s, s.winner)), 'lose'];
}

function myTurn(s) { return s.phase === 'playing' && s.turn === s.mySeat && !s.youOut; }

function renderGame(s) {
  playerCards(s);
  Board.setState(s);
  if (!fxBusy) {
    Board.snap(s.pawns);
    if (s.roll !== null) { Dice.show(s.roll, s.turn); lastRoll = { value: s.roll, seat: s.turn }; } else Dice.show(lastRoll.value, lastRoll.seat);
  }
  const canRoll = myTurn(s) && s.roll === null && !fxBusy;
  Board.setLegal(!fxBusy && myTurn(s) && s.roll !== null ? s.legal : []);
  const rb = $('#rollBtn');
  rb.hidden = s.phase !== 'playing' || s.youOut;
  rb.disabled = !canRoll;
  $('#actions').hidden = s.phase !== 'playing' || s.youOut;
  const over = s.phase === 'over';
  $('#overBox').hidden = !over;
  $('#fireworksBtn').hidden = !(over && s.winner === s.mySeat);
  if (over) {
    const rb2 = $('#rematchBtn'), anyWants = s.players.some(p => !p.bot && p.rematch && !p.you);
    rb2.disabled = s.youWantRematch;
    rb2.textContent = t(s.youWantRematch ? 'rematch.wait' : (anyWants ? 'rematch.join' : 'rematch'));
  }
}

function render() {
  if (closed) { show('closedScreen'); return; }
  const roomInfo = $('#roomInfo');
  if (!session || !state) {
    roomInfo.hidden = true;
    show('lobby');
    banner('');
    $('#chat').hidden = true; setChatOpen(false); chatSeen = null; chatRendered = '';
    return;
  }
  const s = state;
  roomInfo.hidden = s.nHumans < 2;                                   // sam z komputerami nie ma kogo zapraszać
  $('#roomCode').textContent = s.code;
  if (s.phase === 'waiting') {
    show('waiting');
    $('#waitCode').textContent = s.code;
    $('#waitLeft').textContent = t('wait.left', s.waitingFor);
    renderShare();
    banner(t('banner.waiting'));
    return;
  }
  show('game');
  renderGame(s);
  if (s.phase === 'over') { const [text, cls] = resultBanner(s); banner(text, cls); return; }
  if (s.youOut) { banner(t('banner.youOut'), 'warn'); return; }
  if (note && note.until > Date.now()) { banner(note.text); return; }
  const cur = bySeat(s, s.turn), p = s.players[cur];
  if (p && !p.bot && !p.you && !p.online) { banner(t('banner.away', seatName(s, s.turn)), 'warn'); return; }
  if (myTurn(s)) {
    if (s.roll === null) banner(s.tries > 1 ? t('banner.yourRollTry', 4 - s.tries, 3) : t('banner.yourRoll'));
    else banner(t(s.legal.length === 1 ? 'banner.yourMoveOne' : 'banner.yourMove', s.roll));
  } else if (p && p.bot) banner(t('banner.botThinks', seatName(s, s.turn)));
  else banner(t('banner.waitsFor', seatName(s, s.turn)));
}

// ---------- odtwarzanie zdarzeń z serwera ----------
const sleep = ms => new Promise(r => setTimeout(r, ms));
function flash(text, ms) { note = { text, until: Date.now() + ms }; render(); setTimeout(render, ms + 20); }

async function playEvent(ev) {
  const s = state;
  if (!s) return;
  if (ev.type === 'roll') {
    lastRoll = { value: ev.value, seat: ev.seat };
    diceSound();
    await Dice.roll(ev.value, ev.seat);
    if (ev.moves === 0) { flash(t('banner.noMove', ev.value), 1100); await sleep(500); }
  } else if (ev.type === 'move') {
    const mine = s.mySeat === ev.seat;
    await Board.animateMove(ev);
    if (ev.captured && ev.captured.length) {
      captureSound(ev.captured.every(c => c.seat !== s.mySeat));
      if (mine) toast(t('toast.captured')); else if (ev.captured.some(c => c.seat === s.mySeat)) toast(t('toast.lost'));
    } else if (ev.to >= 40 && ev.from < 40) { homeSound(); if (mine) toast(t('toast.home')); }
    if (ev.extra && !ev.won && mine) flash(t('banner.extra'), 1200);
  }
}

async function runQueue() {
  if (fxBusy) return;
  fxBusy = true; render();
  while (fxQueue.length) {
    const ev = fxQueue.shift();
    try { await playEvent(ev); } catch (e) { /* błąd animacji nie może zablokować gry */ }
  }
  fxBusy = false;
  render();
  maybeTurnSound(true);
  if (state && state.phase === 'over' && !overHandled) finishGame();
}

let overHandled = false;
function finishGame() {
  overHandled = true;
  const s = state;
  if (s.winner === s.mySeat) { Fireworks.start(); endSound('win'); }
  else if (s.winner !== null || s.youOut) endSound('lose');
}

// ---------- stan z serwera ----------
function onState(s) {
  if (s.closed) return showClosed();
  const prev = state;
  const prevChat = state && state.chat && state.chat.length ? state.chat[state.chat.length - 1].id : (state ? 0 : undefined);
  state = s;
  const evs = s.events || [], tail = evs.length ? evs[evs.length - 1].seq : 0;
  if (lastSeq === null || s.phase === 'waiting') lastSeq = tail;                  // pierwszy stan po wejściu/odświeżeniu: bez animacji i dźwięku
  else {
    const fresh = evs.filter(e => e.seq > lastSeq);
    if (fresh.length) { lastSeq = fresh[fresh.length - 1].seq; fxQueue.push(...fresh); }
  }
  if (prev && prev.phase === 'over' && s.phase === 'playing') { overHandled = false; Fireworks.stop(); }     // rewanż
  if (!prev && s.phase === 'over') overHandled = true;                                                       // odświeżona karta po końcu gry: bez fanfar
  if (s.phase === 'playing') { Fireworks.stop(); overHandled = false; }
  render();
  renderChat(prevChat);
  if (fxQueue.length) runQueue();
  else if (!fxBusy) { maybeTurnSound(!!prev); if (s.phase === 'over' && !overHandled) finishGame(); }
}

// Dźwięk "Twoja kolej" raz na rzut; po odświeżeniu karty (brak poprzedniego stanu) milczymy.
function maybeTurnSound(announce) {
  const s = state;
  if (!(s && myTurn(s) && s.roll === null)) { turnAnnounced = false; return; }
  if (!turnAnnounced) { turnAnnounced = true; if (announce) turnSound(); }
}

function gameGone() {                                               // serwer nie zna tej gry (np. restart)
  stopTransport();
  saveSession(null); state = null;
  render(); toast(t('toast.gone'));
}
function stopTransport() {
  if (source) { source.close(); source = null; }
  clearTimeout(sseWatchdog); pollId = 0;
}

// Transport: najpierw strumień na żywo (SSE). Jeśli nic nie dociera w 3 s (np. tunel Cloudflare go nie przepuszcza),
// przechodzimy na long-poll – zwykłe żądania, które serwer wstrzymuje do zmiany stanu.
function connect() {
  stopTransport();
  if (!session) return;
  const q = `code=${encodeURIComponent(session.code)}&token=${encodeURIComponent(session.token)}`;
  let got = false;
  source = new EventSource(`/api/events?${q}`);
  source.onmessage = e => { got = true; clearTimeout(sseWatchdog); const s = JSON.parse(e.data); ver = s.v; onState(s); };
  source.onerror = () => { if (!unloading && source && source.readyState === EventSource.CLOSED) verifyGame(q); };
  sseWatchdog = setTimeout(() => { if (!got) { stopTransport(); startPolling(q); } }, 3000);
  refreshOnce(q);                                                      // pokaż ekran od razu, nie czekając na strumień
}

async function refreshOnce(q) {
  try {
    const r = await fetch(`/api/state?${q}`, { cache: 'no-store' });
    if (r.status === 404) return gameGone();
    if (r.ok) { const s = await r.json(); if (!state || s.v >= ver) { ver = s.v; onState(s); } }
  } catch (e) {}
}

// Zerwany strumień nie oznacza, że gry nie ma (przeglądarka zrywa go też przy odświeżeniu i zamknięciu karty, a sieć bywa zawodna).
// Pytamy serwer: tylko odpowiedź "nie ma takiej gry" kończy sesję, w pozostałych przypadkach przechodzimy na zapasowy transport.
let unloading = false;
addEventListener('pagehide', () => { unloading = true; });
addEventListener('beforeunload', () => { unloading = true; });
async function verifyGame(q) {
  try {
    const r = await fetch(`/api/state?${q}`, { cache: 'no-store' });
    if (r.status === 404) return gameGone();
  } catch (e) { /* brak sieci: spróbujemy zapasowego transportu */ }
  if (session && !closed) { stopTransport(); startPolling(q); }
}

async function startPolling(q) {
  const mine = ++pollId;
  while (pollId === mine && session) {
    try {
      const r = await fetch(`/api/poll?${q}&v=${ver}`, { cache: 'no-store' });
      if (pollId !== mine) return;
      if (r.status === 404) return gameGone();
      if (!r.ok) { await sleep(r.status === 429 ? 4000 : 2000); continue; }
      const s = await r.json();
      ver = s.v; onState(s);
    } catch (e) { await sleep(2000); }
  }
}

function enter(sess) {
  shareSig = '';
  saveSession(sess);
  state = null; lastSeq = null; fxQueue.length = 0; overHandled = false; turnAnnounced = false; lastRoll = { value: 0, seat: 0 };
  history.replaceState(null, '', location.pathname);
  connect();
}

// ---------- sterowanie ----------
async function rollDice() {
  if (busy || !state || !myTurn(state) || state.roll !== null || fxBusy) return;
  busy = true; audio();
  try { await api('/api/roll'); } catch (e) { toast(errorText(e)); }
  busy = false;
}
async function movePawn(pawn) {
  if (busy || fxBusy) return;
  busy = true;
  try { await api('/api/move', { pawn }); } catch (e) { toast(errorText(e)); }
  busy = false;
}
Board.onPick(movePawn);
Board.onStep(k => hopSound(k));
$('#rollBtn').addEventListener('click', rollDice);
addEventListener('keydown', e => {
  if ((e.key === ' ' || e.key === 'Enter') && state && state.phase === 'playing' && !Tutorial.isOpen() && !chatOpen && !/^(INPUT|TEXTAREA|BUTTON|SELECT)$/.test((document.activeElement || {}).tagName || '')) { e.preventDefault(); rollDice(); }
});
const act = (path, body) => async () => { try { await api(path, body); } catch (e) { toast(errorText(e)); } };
$('#resignBtn').addEventListener('click', () => { if (confirm(t('resign.confirm'))) act('/api/resign')(); });
$('#rematchBtn').addEventListener('click', act('/api/rematch'));
$('#fireworksBtn').addEventListener('click', () => Fireworks.start());

$('#createBtn').addEventListener('click', async () => {
  audio();
  const body = { players: Number($('#playersSelect').value), humans: Number($('#humansSelect').value), level: $('#levelSelect').value, capture: $('#captureCheck').checked };
  try { enter(await api('/api/create', body)); } catch (e) { toast(errorText(e)); }
});
$('#joinForm').addEventListener('submit', async ev => {
  ev.preventDefault();
  audio();
  const code = $('#joinCode').value.trim().toUpperCase();
  if (code.length !== CODE_LEN) return toast(t('toast.codeLen', CODE_LEN));
  try { enter(await api('/api/join', { code })); } catch (e) { toast(errorText(e)); }
});
$('#copyLink').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(roomLink()); toast(t('toast.copied')); } catch (e) { toast(roomLink()); }
});

// start
applyStatic();
buildHumans();
updateMuteBtn();
updateMusicBtn();
const params = new URLSearchParams(location.search);
if (params.get('room')) $('#joinCode').value = params.get('room').toUpperCase().slice(0, CODE_LEN);
loadInfo().then(() => { if (state && state.phase === 'waiting') renderShare(); });
render();
if (session) connect();
Tutorial.autoOpen();
