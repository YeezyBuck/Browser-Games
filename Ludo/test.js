'use strict';
// Test integracyjny serwera Chińczyka (Ludo): uruchamia serwer na wolnym porcie i gra "graczami" przez HTTP.
// Kostką steruje hooks.dice (ustalone wyniki), a "namysł" komputera skraca hooks.delayScale.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const E = require('./public/engine');
const Bot = require('./bot');
const { server, hooks, rooms, maybeAuto, CODE_LEN, LIMITS, tunnel } = require('./server');

let base, n = 0;
const ok = m => console.log('  ok', ++n, m);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const post = async (p, body, headers) => { const r = await fetch(base + p, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, headers), body: JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };
const get = async p => { const r = await fetch(base + p); return { status: r.status, body: await r.json() }; };
const until = async (fn, ms = 6000) => { const t0 = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t0 > ms) return false; await sleep(15); } };

// Ustalone wyniki kostki są per stół (inne stoły z komputerami toczą się w tle i nie mogą ich zjadać).
const REAL_DICE = hooks.dice, queues = new Map();
hooks.dice = room => { const q = queues.get(room.code); return q && q.length ? q.shift() : REAL_DICE(room); };

// Stół: opts = { players, humans, level, capture }. Zwraca uchwyty do wszystkich ludzi (indeks = numer gracza).
async function table(opts) {
  opts = Object.assign({ players: 4, humans: 1 }, opts);
  const a = await post('/api/create', opts); assert.strictEqual(a.status, 200, JSON.stringify(a.body));
  const P = [{ code: a.body.code, token: a.body.token }];
  for (let i = 1; i < opts.humans; i++) { const j = await post('/api/join', { code: a.body.code }); assert.strictEqual(j.status, 200); P.push({ code: j.body.code, token: j.body.token }); assert.strictEqual(j.body.you, i); }
  const room = rooms.get(a.body.code);
  const T = {
    P, room, code: a.body.code,
    st: async pi => (await get(`/api/state?code=${P[pi].code}&token=${P[pi].token}`)).body,
    roll: pi => post('/api/roll', P[pi]),
    mv: (pi, pawn) => post('/api/move', Object.assign({ pawn }, P[pi])),
    // Zatrzymuje automaty i oddaje kolej miejscu `seat` ze świeżym rzutem (żeby test sam prowadził partię).
    give(seat) { clearTimeout(room.timer); room.timer = null; const g = room.game; g.turn = seat; g.roll = null; g.legal = []; g.tries = E.triesFor(g, seat); },
    set(seat, pawns) { room.game.pawns[seat] = pawns.slice(); },
    stop() { clearTimeout(room.timer); room.timer = null; },
    dice(...values) { queues.set(a.body.code, values.slice()); },
  };
  return T;
}

async function main() {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = 'http://127.0.0.1:' + server.address().port;
  const ORIG = { create: LIMITS.createPer10Min, join: LIMITS.joinPerMin, act: LIMITS.actsPerSec, afk: LIMITS.afkMs, presence: LIMITS.presenceMs };
  LIMITS.requestsPerMin = 1e9;                    // pełna partia przez HTTP to tysiące zapytań z jednego adresu
  LIMITS.actsPerSec = 1000;                       // test wysyła akcje z prędkością, jakiej człowiek nie osiągnie
  LIMITS.createPer10Min = 1000; LIMITS.joinPerMin = 1000;   // test zakłada wiele pokoi z jednego adresu; limity sprawdzamy osobno niżej
  hooks.delayScale = 0.02;                        // komputer "myśli" ok. 20 ms zamiast ok. 1 s

  // ---------- statyki, nagłówki ----------
  let r = await fetch(base + '/'); assert.strictEqual(r.status, 200); assert.ok((await r.text()).includes('Chińczyk')); ok('strona główna serwowana');
  assert.ok(/script-src 'self'/.test(r.headers.get('content-security-policy')) && r.headers.get('x-frame-options') === 'DENY'); ok('nagłówki bezpieczeństwa (CSP, DENY)');
  r = await fetch(base + '/..%2fserver.js'); assert.notStrictEqual(r.status, 200); ok('brak wyjścia poza katalog public');
  for (const f of ['/bot.js', '/server.js', '/test.js']) assert.notStrictEqual((await fetch(base + f)).status, 200);
  assert.strictEqual((await fetch(base + '/engine.js')).status, 200); ok('silnik (engine.js) jest serwowany klientowi (współrzędne planszy), ale komputer (bot.js) i serwer nie');
  const info = (await get('/api/info')).body; assert.strictEqual(info.game, 'ludo'); assert.strictEqual(info.codeLen, CODE_LEN); ok('/api/info: game = ludo');

  // ---------- tworzenie gry ----------
  const badBodies = [{ players: 1 }, { players: 5 }, { players: '4' }, { players: 2.5 }, { players: null }, { humans: 0 }, { players: 2, humans: 3 }, { humans: 'x' }, { humans: 1.5 },
    { level: 'zz' }, { level: 7 }, { level: '__proto__' }, { level: null }, { capture: 'yes' }, { capture: 1 }, { capture: null }];
  for (const b of badBodies) assert.strictEqual((await post('/api/create', b)).status, 400, JSON.stringify(b));
  ok('nieprawidłowa liczba graczy, ludzi, poziom lub opcja bicia odrzucone (także __proto__)');
  const def = await table({}); let s = await def.st(0);
  assert.strictEqual(s.nPlayers, 4); assert.strictEqual(s.nHumans, 1); assert.strictEqual(s.level, 'hard'); assert.strictEqual(s.captureMandatory, false); ok('domyślnie: 4 graczy, 1 człowiek, komputery na poziomie trudnym, bicie dobrowolne');
  for (const [players, seats] of [[2, [0, 2]], [3, [0, 1, 2]], [4, [0, 1, 2, 3]]]) {
    const t = await table({ players, humans: 1, level: 'easy' }); s = await t.st(0);
    assert.strictEqual(s.phase, 'playing'); assert.deepStrictEqual(s.seats, seats); assert.strictEqual(s.players.length, players); assert.strictEqual(s.players.filter(p => p.bot).length, players - 1);
    assert.strictEqual(s.mySeat, 0); assert.strictEqual(s.you, 0); assert.ok(s.players[0].you && !s.players[0].bot); assert.ok(s.vsBot); assert.strictEqual(s.waitingFor, 0);
    assert.deepStrictEqual(seats.map(x => s.pawns[x]), seats.map(() => [-1, -1, -1, -1])); assert.ok(seats.includes(s.turn)); assert.strictEqual(s.level, 'easy');
    t.stop();
  }
  ok('gra z samymi komputerami startuje od razu: 2 graczy siedzi naprzeciw siebie, 3 i 4 zajmują kolejne miejsca, pionki w bazach');
  const tok = await table({ players: 3, humans: 1 }); const stJson = JSON.stringify(await tok.st(0));
  for (const p of tok.room.players) if (p.bot) assert.ok(!stJson.includes(p.token)); tok.stop();
  assert.strictEqual((await post('/api/join', { code: tok.code })).body.code, 'room_full'); ok('tokeny komputerów nigdy nie trafiają do gracza, a do pełnego stołu nikt nie dołączy');

  // ---------- stół sieciowy: dołączanie ----------
  const w = await post('/api/create', { players: 3, humans: 2 }); const ws = (await get(`/api/state?code=${w.body.code}&token=${w.body.token}`)).body;
  assert.strictEqual(ws.phase, 'waiting'); assert.strictEqual(ws.waitingFor, 1); assert.strictEqual(ws.players.length, 1); assert.strictEqual(ws.pawns, null); ok('stół dla dwóch ludzi czeka, aż dołączy drugi (pionków jeszcze nie ma)');
  const j2 = await post('/api/join', { code: w.body.code }); assert.strictEqual(j2.status, 200); assert.strictEqual(j2.body.you, 1);
  const ws2 = (await get(`/api/state?code=${w.body.code}&token=${w.body.token}`)).body;
  assert.strictEqual(ws2.phase, 'playing'); assert.strictEqual(ws2.players.length, 3); assert.deepStrictEqual(ws2.players.map(p => p.seat), [0, 1, 2]); assert.deepStrictEqual(ws2.players.map(p => p.bot), [false, false, true]);
  const my2 = (await get(`/api/state?code=${w.body.code}&token=${j2.body.token}`)).body; assert.strictEqual(my2.mySeat, 1); assert.strictEqual(my2.you, 1);
  ok('po dołączeniu drugiego człowieka komputer zajmuje ostatnie miejsce, a gra startuje; każdy widzi swoje miejsce przy stole');
  assert.strictEqual((await post('/api/join', { code: w.body.code })).body.code, 'room_full'); assert.strictEqual((await post('/api/join', { code: 'QQQQQQ' })).body.code, 'no_room'); assert.strictEqual((await post('/api/join', { code: 5 })).status, 404); ok('trzeci człowiek nie dołączy; zły kod daje no_room');
  clearTimeout(rooms.get(w.body.code).timer);

  // ---------- rzut i ruch przez API ----------
  const D = await table({ players: 2, humans: 2 });
  assert.strictEqual((await post('/api/roll', { code: D.code, token: 'zly' })).status, 404); assert.strictEqual((await post('/api/move', { pawn: 0 })).status, 404); ok('akcje bez poprawnego tokenu: 404');
  D.give(0); D.dice(6, 3, 4, 6);
  assert.strictEqual((await D.roll(1)).body.code, 'not_your_turn'); assert.strictEqual((await D.mv(0, 0)).body.code, 'not_rolled'); ok('rzut poza kolejką i ruch przed rzutem dostają czytelny błąd');
  let rr = await D.roll(0); assert.strictEqual(rr.status, 200); assert.strictEqual(rr.body.value, 6);
  assert.strictEqual((await D.roll(0)).body.code, 'already_rolled'); ok('drugi rzut przed ruchem odrzucony (already_rolled)');
  s = await D.st(0); assert.strictEqual(s.roll, 6); assert.deepStrictEqual(s.legal, [0, 1, 2, 3]); assert.deepStrictEqual((await D.st(1)).legal, []); ok('wynik rzutu widzą obaj, a listę dozwolonych pionków tylko gracz, który ma ruch');
  for (const bad of [-1, 4, 1.5, '1', null, undefined, {}]) assert.strictEqual((await D.mv(0, bad)).body.code, 'bad_pawn', String(bad));
  ok('numer pionka spoza 0..3 albo nie-liczba odrzucony');
  assert.strictEqual((await D.mv(1, 0)).body.code, 'not_your_turn');
  let mr = await D.mv(0, 2); assert.strictEqual(mr.status, 200); assert.strictEqual(mr.body.extra, true);
  s = await D.st(0); assert.strictEqual(s.pawns[0][2], 0); assert.strictEqual(s.turn, 0); assert.strictEqual(s.roll, null); ok('szóstka wyprowadza pionek z bazy na pole startowe i daje dodatkowy rzut tego samego gracza');
  assert.strictEqual((await D.roll(0)).body.value, 3); s = await D.st(0); assert.deepStrictEqual(s.legal, [2]);
  assert.strictEqual((await D.mv(0, 1)).body.code, 'illegal_move'); ok('ruch pionkiem z bazy bez szóstki odrzucony (illegal_move)');
  mr = await D.mv(0, 2); assert.strictEqual(mr.body.extra, false); s = await D.st(1); assert.strictEqual(s.pawns[0][2], 3); assert.strictEqual(s.turn, 2); ok('zwykły ruch przesuwa pionek, a kolej przechodzi na miejsce przeciwległe (2)');
  const kinds = s.events.map(e => e.type), seqs = s.events.map(e => e.seq);
  assert.deepStrictEqual(kinds, ['roll', 'move', 'roll', 'move']); assert.ok(seqs.every((x, i) => i === 0 || x > seqs[i - 1]));
  assert.deepStrictEqual(s.events[3], Object.assign({ seq: s.events[3].seq }, { type: 'move', seat: 0, pawn: 2, from: 0, to: 3, roll: 3, captured: [], extra: false, won: false })); ok('zdarzenia (rzut, ruch) mają rosnące numery i pełny opis ruchu do animacji');
  D.stop();

  // ---------- bicie przez API ----------
  const C = await table({ players: 2, humans: 2 });
  C.give(0); C.set(0, [3, -1, -1, -1]); C.set(2, [E.START[0] + 6 > 0 ? (6 - E.START[2] + 40) % 40 : 0, -1, -1, 12]);    // pionek miejsca 2 stoi na polu toru nr 6
  C.dice(3); await C.roll(0); mr = await C.mv(0, 0); assert.strictEqual(mr.body.captured, 1);
  s = await C.st(1); assert.strictEqual(s.pawns[2][0], -1); assert.strictEqual(s.pawns[0][0], 6); assert.strictEqual(s.events[s.events.length - 1].captured[0].seat, 2); ok('bicie: pionek rywala wraca do bazy, a zdarzenie opisuje, kogo i skąd zbito');
  C.stop();
  const M = await table({ players: 2, humans: 2, capture: true }); assert.strictEqual((await M.st(0)).captureMandatory, true);
  M.give(0); M.set(0, [3, 8, -1, -1]); M.set(2, [(6 - E.START[2] + 40) % 40, -1, -1, -1]); M.dice(3); await M.roll(0);
  assert.deepStrictEqual((await M.st(0)).legal, [0]); assert.strictEqual((await M.mv(0, 1)).body.code, 'illegal_move'); ok('bicie obowiązkowe: gdy jest bicie, inne pionki nie mogą się ruszyć');
  M.stop();

  // ---------- brak ruchu: pominięcie i trzy rzuty ----------
  const N = await table({ players: 2, humans: 2 });
  N.give(0); N.dice(2, 4, 5);
  await N.roll(0); s = await N.st(0); assert.strictEqual(s.roll, 2); assert.deepStrictEqual(s.legal, []);
  assert.ok(await until(async () => (await N.st(0)).roll === null)); s = await N.st(0);
  assert.strictEqual(s.turn, 0); assert.strictEqual(s.tries, 2); assert.strictEqual(s.events[s.events.length - 1].type, 'pass'); assert.strictEqual(s.events[s.events.length - 1].again, true); ok('nieudany rzut z bazy: po chwili serwer sam go pomija, a gracz rzuca ponownie (z trzech prób została druga)');
  await N.roll(0); assert.ok(await until(async () => (await N.st(0)).tries === 1)); await N.roll(0);
  assert.ok(await until(async () => (await N.st(0)).turn === 2)); s = await N.st(0); assert.strictEqual(s.tries, 3); ok('po trzech nieudanych rzutach kolej przechodzi dalej');
  const O = await table({ players: 2, humans: 2 }); O.give(0); O.set(0, [10, -1, -1, -1]); O.dice(2); await O.roll(0); await O.mv(0, 0);
  assert.strictEqual((await O.st(0)).turn, 2); O.give(0); O.dice(1); O.set(0, [10, -1, -1, -1]); await O.roll(0); await O.mv(0, 0); O.dice(5); O.give(2); O.set(2, [10, 11, 12, 13]);
  ok('gracz z pionkiem na torze ma jeden rzut na turę (bez trzech prób)'); O.stop(); N.stop();

  // ---------- wygrana i rewanż ----------
  const W = await table({ players: 3, humans: 2 });
  W.give(0); W.set(0, [43, 42, 41, 38]); W.dice(2); await W.roll(0); mr = await W.mv(0, 3);
  s = await W.st(1); assert.strictEqual(s.phase, 'over'); assert.strictEqual(s.winner, 0); assert.strictEqual(s.reason, 'home'); assert.strictEqual(s.turn, null); assert.ok(s.events[s.events.length - 1].won); ok('wprowadzenie czwartego pionka do domku kończy grę: wygrywa miejsce 0');
  assert.strictEqual((await W.roll(0)).body.code, 'not_playing'); assert.strictEqual((await W.mv(0, 0)).body.code, 'not_playing'); ok('po końcu gry rzuty i ruchy są odrzucane');
  W.room.starter = 0;                                       // test: zaczynało miejsce 0 (w prawdziwej grze pierwszy gracz jest losowy)
  assert.strictEqual((await post('/api/rematch', W.P[0])).status, 200); s = await W.st(0); assert.strictEqual(s.phase, 'over'); assert.strictEqual(s.youWantRematch, true); assert.strictEqual((await W.st(1)).youWantRematch, false); ok('rewanż startuje dopiero, gdy zgodzą się wszyscy ludzie (komputer zgadza się zawsze)');
  assert.strictEqual((await post('/api/rematch', W.P[1])).status, 200); s = await W.st(0);
  assert.strictEqual(s.phase, 'playing'); assert.deepStrictEqual(s.pawns[0], [-1, -1, -1, -1]); assert.strictEqual(s.turn, 1); assert.strictEqual(s.winner, null); ok('rewanż: nowa gra, zaczyna następne miejsce przy stole (po poprzednim starcie miejsca 0 teraz miejsce 1)');
  W.stop();
  assert.strictEqual((await post('/api/rematch', W.P[0])).body.code, 'not_over'); ok('rewanż w trakcie gry odrzucony');

  // ---------- poddanie się ----------
  const R2 = await table({ players: 2, humans: 2 });
  assert.strictEqual((await post('/api/resign', R2.P[1])).status, 200); s = await R2.st(0); assert.strictEqual(s.phase, 'over'); assert.strictEqual(s.winner, R2.room.game.seats.find(x => x !== R2.room.players[1].seat)); assert.strictEqual(s.reason, 'resign'); ok('dwóch graczy: poddanie się oznacza wygraną przeciwnika');
  const R3 = await table({ players: 3, humans: 2 }); R3.give(1);
  assert.strictEqual((await post('/api/resign', R3.P[1])).status, 200); s = await R3.st(0);
  assert.strictEqual(s.phase, 'playing'); assert.ok(s.players[1].out); assert.notStrictEqual(s.turn, 1); assert.strictEqual(s.youOut, false); assert.strictEqual((await R3.st(1)).youOut, true); ok('trzech graczy: poddający się wypada ze stołu, gra toczy się dalej');
  assert.strictEqual((await R3.roll(1)).body.code, 'not_your_turn'); assert.strictEqual((await post('/api/resign', R3.P[1])).body.code, 'not_playing'); ok('gracz, który się poddał, nie gra i nie może poddać się drugi raz');
  R3.stop(); assert.strictEqual((await post('/api/resign', R3.P[0])).status, 200); s = await R3.st(0); assert.strictEqual(s.phase, 'over'); assert.strictEqual(s.reason, 'resign'); assert.strictEqual(s.winner, 2); ok('gdy poddadzą się wszyscy ludzie, a zostaje jeden komputer, to on wygrywa');
  const R4 = await table({ players: 4, humans: 1 }); R4.stop(); assert.strictEqual((await post('/api/resign', R4.P[0])).status, 200); s = await R4.st(0);
  assert.strictEqual(s.phase, 'over'); assert.strictEqual(s.reason, 'abandoned'); assert.strictEqual(s.winner, null); ok('gdy poddaje się jedyny człowiek, a zostaje kilka komputerów, gra kończy się bez zwycięzcy');
  R3.stop(); R2.stop();

  // ---------- komputery grają same ----------
  const B = await table({ players: 4, humans: 1, level: 'hard' });
  B.give(0); B.set(0, [10, -1, -1, -1]); B.dice(2); await B.roll(0); await B.mv(0, 0);
  assert.ok(await until(async () => { const x = await B.st(0); return x.events.some(e => e.type === 'roll' && e.seat === 1); }, 8000)); ok('po człowieku rzuca komputer (sam, bez żadnego żądania), zdarzenia trafiają do gracza');
  const seatsSeen = new Set();
  assert.ok(await until(async () => { const x = await B.st(0); x.events.forEach(e => seatsSeen.add(e.seat)); return x.turn === 0 && x.roll === null; }, 20000));
  assert.ok(seatsSeen.has(1) && seatsSeen.has(2) && seatsSeen.has(3)); ok('kolej wraca do człowieka po rzutach wszystkich trzech komputerów (miejsca 1, 2, 3)');
  B.stop();

  // pełna partia: człowiek (zawsze pierwszy z dozwolonych pionków) kontra trzy komputery
  hooks.delayScale = 0.005;
  const G = await table({ players: 4, humans: 1, level: 'hard' });
  let guard = 0, human = 0;
  while (guard++ < 40000) {
    const x = await G.st(0);
    if (x.phase === 'over') break;
    if (x.turn === x.mySeat) {
      if (x.roll === null) { const q = await G.roll(0); assert.ok(q.status === 200 || q.body.code === 'already_rolled', JSON.stringify(q.body)); }
      else if (x.legal.length) { const q = await G.mv(0, Bot.chooseMove(G.room.game, 0, 'easy') ?? x.legal[0]); assert.strictEqual(q.status, 200, JSON.stringify(q.body)); human++; }
      else await sleep(5);
    } else await sleep(2);
  }
  s = await G.st(0); assert.strictEqual(s.phase, 'over'); assert.strictEqual(s.reason, 'home'); assert.ok(s.winner !== null && s.pawns[s.winner].every(p => p >= 40));
  const ev = s.events; assert.ok(ev.length > 0 && ev.length <= LIMITS.eventsKept);
  ok(`cała partia: człowiek i trzy komputery grają do końca (${G.room.game.moves} ruchów, w tym ${human} człowieka); wygrywa miejsce ${s.winner} z czterema pionkami w domku`);
  hooks.delayScale = 0.02;

  // ---------- człowiek, który zniknął: jego ruchy robi komputer ----------
  LIMITS.afkMs = 150; LIMITS.presenceMs = 100;
  const A = await table({ players: 2, humans: 2 });
  A.give(2); const pl1 = A.room.players[1]; pl1.seen = Date.now() - 5000;
  assert.strictEqual(A.room.players[1].seat, 2);
  maybeAuto(A.room);
  assert.ok(await until(async () => (await A.st(0)).events.some(e => e.seat === 2 && e.type === 'roll'), 4000)); ok('rozłączony gracz w swojej turze: komputer rzuca za niego po chwili');
  assert.ok(await until(async () => (await A.st(0)).turn === 0 || (await A.st(0)).events.some(e => e.seat === 2 && e.type === 'move'), 4000)); ok('i rusza pionkiem za niego (albo pomija rzut), więc stół nie stoi');
  A.stop(); A.give(2); A.room.players[1].seen = Date.now(); // wrócił
  maybeAuto(A.room); await sleep(500); s = await A.st(0); assert.strictEqual(s.turn, 2); assert.strictEqual(s.roll, null); ok('gdy gracz wróci (aktywność), komputer przestaje grać za niego');
  A.stop(); LIMITS.afkMs = ORIG.afk; LIMITS.presenceMs = ORIG.presence;

  // ---------- long-poll ----------
  LIMITS.pollMs = 400;
  const L = await table({ players: 2, humans: 2 }); L.give(0); L.dice(4);
  const v0 = (await L.st(0)).v;
  const poll = async (P, v) => { const t0 = Date.now(); const rr2 = await get(`/api/poll?code=${P.code}&token=${P.token}&v=${v}`); return { ...rr2, ms: Date.now() - t0 }; };
  let p1 = await poll(L.P[0], v0 - 1); assert.ok(p1.ms < 300); ok('long-poll: starsza wersja -> odpowiedź od razu');
  let p2 = await poll(L.P[0], v0); assert.strictEqual(p2.body.v, v0); assert.ok(p2.ms >= 350); ok('long-poll: bez zmian czeka i po limicie czasu odpowiada');
  const waiter = poll(L.P[1], v0); await sleep(100); await L.roll(0);
  const woke = await waiter; assert.ok(woke.ms < 350 && woke.body.v > v0 && woke.body.roll === 4); ok('long-poll: rzut drugiego gracza budzi oczekujące żądanie od razu');
  LIMITS.pollMs = 20000; L.stop();

  // ---------- czat ----------
  const S1 = await table({ players: 3, humans: 1 });
  assert.strictEqual((await post('/api/chat', Object.assign({ text: 'hej' }, S1.P[0]))).body.code, 'no_opponent'); S1.stop(); ok('z samymi komputerami nie ma czatu');
  const CH = await table({ players: 4, humans: 3 });
  const say = (pi, text) => post('/api/chat', Object.assign({ text }, CH.P[pi]));
  assert.strictEqual((await say(0, 'Cześć <b>x</b>')).status, 200);
  let cs = await CH.st(2); assert.strictEqual(cs.chat[0].text, 'Cześć <b>x</b>'); assert.strictEqual(cs.chat[0].by, 0); ok('czat: wiadomość dociera do wszystkich ludzi przy stole');
  assert.strictEqual((await say(1, 'a\u0000b‮c   d')).status, 200); assert.strictEqual((await CH.st(0)).chat[1].text, 'a b c d'); ok('czat: znaki sterujące usuwane, spacje zwijane');
  assert.strictEqual((await say(0, 'Ahoj 🏴‍☠️ 👨‍👩‍👧')).status, 200); assert.strictEqual((await CH.st(1)).chat[2].text, 'Ahoj 🏴‍☠️ 👨‍👩‍👧'); ok('czat: złożone emoji zachowane');
  for (const bad of ['', '  ', 'x'.repeat(201), 5, null]) assert.strictEqual((await say(0, bad)).body.code, 'chat_invalid');
  ok('czat: puste/za długie/nie-tekstowe odrzucone');
  let rl = 0; for (let i = 0; i < 10; i++) if ((await say(1, 'm' + i)).status === 429) rl++;
  assert.ok(rl >= 3); ok('czat: limit wiadomości (429)'); CH.stop();

  // ---------- ochrona przed zalewaniem ----------
  const F = await table({ players: 2, humans: 2 }); F.give(0);
  F.set(0, [10, -1, -1, -1]); F.dice(2); await F.roll(0); LIMITS.actsPerSec = ORIG.act;
  const flood = []; for (let i = 0; i < ORIG.act + 4; i++) flood.push((await F.mv(0, 1)).status);       // pionek z bazy bez szóstki: zawsze illegal_move
  assert.ok(flood.slice(0, ORIG.act - 1).every(c => c === 400) && flood.slice(ORIG.act - 1).every(c => c === 429));      // jedna akcja z limitu poszła na rzut ok(`limit ${ORIG.act} akcji/s na gracza: nadmiar dostaje 429`);
  LIMITS.actsPerSec = 1000; F.stop();

  // ---------- limity i zabezpieczenia ----------
  LIMITS.createPer10Min = ORIG.create; LIMITS.joinPerMin = ORIG.join;
  const asIp = ip => ({ 'CF-Connecting-IP': ip });
  let last; for (let i = 0; i < LIMITS.joinPerMin + 2; i++) last = (await post('/api/join', { code: 'AAAAAA' }, asIp('203.0.113.7'))).status;
  assert.strictEqual(last, 429); ok('limit prób dołączenia (zgadywanie kodów) – 429');
  assert.strictEqual((await post('/api/join', { code: 'AAAAAA' }, asIp('203.0.113.99'))).status, 404); ok('limit jest per adres IP');
  let created = 0, c429 = 0;
  for (let i = 0; i < LIMITS.createPer10Min + 3; i++) { const x = await post('/api/create', { players: 2, humans: 2 }, asIp('203.0.113.8')); if (x.status === 200) created++; else if (x.status === 429) c429++; }
  assert.strictEqual(created, LIMITS.createPer10Min); assert.ok(c429 >= 3); ok('limit zakładania pokoi na IP');
  for (const room of rooms.values()) clearTimeout(room.timer);

  // ---------- tłumaczenia i samouczek ----------
  const vm = require('vm');
  const sandbox = { navigator: { language: 'pl' }, localStorage: { getItem: () => null, setItem() {} }, document: { documentElement: {}, querySelectorAll: () => [] } };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'public', 'i18n.js'), 'utf8') + ';this.I18N = I18N;', sandbox);
  const { pl, en } = sandbox.I18N;
  assert.deepStrictEqual([Object.keys(pl).filter(k => !(k in en)), Object.keys(en).filter(k => !(k in pl))], [[], []]); ok('tłumaczenia: te same klucze po polsku i angielsku');
  const tutSrc = fs.readFileSync(path.join(__dirname, 'public', 'tutorial.js'), 'utf8');
  const tutIds = [...tutSrc.matchAll(/\{ id: '(\w+)', scene:/g)].map(m => m[1]);
  assert.ok(tutIds.length >= 6, 'za mało kroków samouczka');
  for (const id of tutIds) for (const part of ['title', 'text']) for (const L2 of [pl, en]) assert.ok(typeof L2[`tut.${id}.${part}`] === 'string' && L2[`tut.${id}.${part}`].length > (part === 'title' ? 2 : 10), `brak tut.${id}.${part}`);
  for (const k of ['tut.btn', 'tut.btnTitle', 'tut.step', 'tut.goto', 'tut.prev', 'tut.next', 'tut.done', 'tut.close']) assert.ok(pl[k] && en[k], 'brak ' + k);
  assert.strictEqual(pl['tut.step'](2, 6), 'Krok 2 z 6'); assert.strictEqual(en['tut.step'](2, 6), 'Step 2 of 6');
  ok(`samouczek: ${tutIds.length} kroków ma tytuły i teksty po polsku i angielsku`);
  for (const L2 of [pl, en]) for (const k of Object.keys(L2)) if (/^tut\..+\.text$/.test(k)) assert.ok(!/<[a-z]/i.test(L2[k]), 'HTML w tekście samouczka: ' + k);
  ok('samouczek: teksty bez znaczników HTML (wstawiane jako zwykły tekst)');
  const pageHtml = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
  assert.ok(pageHtml.includes('id="tutorial"') && pageHtml.includes('id="tutBtn"') && pageHtml.indexOf('tutorial.js') > 0 && pageHtml.indexOf('tutorial.js') < pageHtml.indexOf('app.js'));
  ok('index.html: okno i przycisk samouczka, tutorial.js ładowany przed app.js');
  for (const f of ['tutorial.js', 'app.js', 'board.js', 'scene.js', 'music.js', 'engine.js']) assert.strictEqual((await fetch(base + '/' + f)).status, 200, f);
  ok('skrypty klienta są serwowane z własnego serwera (zgodnie z CSP)');
  for (const m of pageHtml.matchAll(/<script src="([^"]+)"/g)) assert.ok(fs.existsSync(path.join(__dirname, 'public', m[1])), 'brak pliku ' + m[1]);
  ok('index.html: każdy wskazany skrypt istnieje');

  // ---------- zamykanie ----------
  LIMITS.createPer10Min = 1000; LIMITS.joinPerMin = 1000;
  const infoLocal = (await get('/api/info')).body;
  assert.ok(/^[0-9a-f]{32}$/.test(infoLocal.adminToken)); ok('/api/info: lokalna przeglądarka dostaje token administratora');
  const remote = await (await fetch(base + '/api/info', { headers: { 'CF-Connecting-IP': '198.51.100.5' } })).json();
  assert.strictEqual(remote.adminToken, null); assert.deepStrictEqual(remote.lan, []); ok('/api/info: klient z internetu nie dostaje tokenu ani adresów sieci domowej');
  let exitCode = null; hooks.exit = c => { exitCode = c; };
  const quit = headers => fetch(base + '/api/shutdown', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, headers), body: '{}' });
  assert.strictEqual((await quit({})).status, 403);
  assert.strictEqual((await quit({ 'X-Admin-Token': 'zly' })).status, 403);
  assert.strictEqual((await quit({ 'X-Admin-Token': infoLocal.adminToken, 'CF-Connecting-IP': '198.51.100.5' })).status, 403);
  assert.strictEqual((await quit({ 'X-Admin-Token': infoLocal.adminToken, Origin: 'http://zlosliwa.example' })).status, 403);
  assert.strictEqual(exitCode, null); ok('zamykanie: bez tokenu, zły token, przez tunel i z obcej strony -> 403');
  const Z = await table({ players: 2, humans: 2 }); const zv = (await Z.st(0)).v;
  LIMITS.pollMs = 5000;
  const zw = get(`/api/poll?code=${Z.P[1].code}&token=${Z.P[1].token}&v=${zv}`); await sleep(100);
  const qr = await quit({ 'X-Admin-Token': infoLocal.adminToken, Origin: base });
  assert.strictEqual(qr.status, 200);
  const zr = await zw;
  assert.strictEqual(zr.body.closed, true); ok('zamykanie: poprawny token -> 200, gracze dostają stan "closed"');
  await sleep(1000); assert.strictEqual(exitCode, 0); ok('zamykanie: serwer kończy proces (kod 0)');

  console.log('\nWszystkie testy przeszły (' + n + ').');
  server.close(); process.exit(0);
}

main().catch(e => { console.error('\nBŁĄD TESTU:', e); process.exit(1); });
