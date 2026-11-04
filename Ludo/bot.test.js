'use strict';
// Testy komputera-przeciwnika (bot.js): legalność wyborów, szybkość, bicie, domek, ucieczka przed biciem, siła (trudny kontra łatwy)
// i determinizm. Uruchom: node bot.test.js. Partie bot kontra bot mają ustalone ziarno losowości.
const assert = require('assert');
const E = require('./public/engine');
const Bot = require('./bot');

let n = 0;
const ok = m => console.log('  ok', ++n, m);

// Ustawia pozycję: pawns = { miejsce: [p,p,p,p] }, kolej ma `turn`, rzut `roll` już wykonany.
function position(seats, pawns, turn, roll, opts) {
  const g = E.createGame(seats, opts || {});
  for (const s of Object.keys(pawns)) g.pawns[s] = pawns[s].slice();
  g.turn = turn; g.tries = E.triesFor(g, turn);
  E.rollDice(g, roll);
  return g;
}
const absP = (seat, abs) => (abs - E.START[seat] + 40) % 40;      // postęp pionka miejsca `seat`, który stoi na polu toru `abs`

// Partia bot kontra bot: levels[miejsce]; zwraca stan końcowy, liczbę wyborów i najdłuższy czas decyzji.
function play(levels, seats, seed, cap) {
  const rng = E.mulberry32(seed), g = E.createGame(seats);
  let steps = 0, maxMs = 0, decisions = 0, bad = 0;
  while (g.winner === null && steps++ < (cap || 20000)) {
    const moves = E.rollDice(g, 1 + Math.floor(rng() * 6));
    if (!moves.length) { assert.strictEqual(Bot.chooseMove(g, g.turn, levels[g.turn], rng), null); E.pass(g); continue; }
    const t0 = Date.now(), pawn = Bot.chooseMove(g, g.turn, levels[g.turn], rng); maxMs = Math.max(maxMs, Date.now() - t0); decisions++;
    if (!moves.some(m => m.pawn === pawn)) { bad++; break; }
    E.applyMove(g, pawn);
  }
  return { g, maxMs, decisions, bad };
}

// ---------- legalność i szybkość ----------
{
  let bad = 0, maxMs = 0, decisions = 0, unfinished = 0;
  for (const level of ['easy', 'hard']) for (let k = 0; k < 6; k++) {
    const seats = E.seatsFor(2 + (k % 3)), levels = {}; seats.forEach(s => { levels[s] = level; });
    const r = play(levels, seats, 40 + k);
    bad += r.bad; maxMs = Math.max(maxMs, r.maxMs); decisions += r.decisions; if (r.g.winner === null) unfinished++;
  }
  assert.strictEqual(bad, 0); assert.strictEqual(unfinished, 0); ok(`bot zawsze wybiera dozwolony ruch i kończy partie: ${decisions} decyzji w 12 partiach (łatwy i trudny, 2–4 graczy)`);
  assert.ok(maxMs < 50); ok(`szybkość: najdłuższa decyzja ${maxMs} ms`);
  const g = position([0, 2], { 0: [-1, -1, -1, -1] }, 0, 3);
  assert.strictEqual(Bot.chooseMove(g, 0, 'hard'), null); assert.strictEqual(Bot.chooseMove(g, 0, 'easy'), null); ok('gdy nie ma żadnego ruchu, bot zwraca null');
  const one = position([0, 2], { 0: [7, -1, -1, -1] }, 0, 4);
  assert.strictEqual(Bot.chooseMove(one, 0, 'hard'), 0); assert.strictEqual(Bot.chooseMove(one, 0, 'easy'), 0); ok('jedyny dozwolony ruch jest wykonywany');
  const before = JSON.stringify(one); Bot.chooseMove(one, 0, 'hard'); assert.strictEqual(JSON.stringify(one), before); ok('bot niczego nie zmienia w stanie gry (tylko wybiera)');
}

// ---------- decyzje trudnego ----------
{
  // bicie: miejsce 0 ma pionki na 3 i 20, rywal (miejsce 2) stoi na polu toru 6; rzut 3 zbija pionkiem 0
  const g1 = position([0, 2], { 0: [3, 20, -1, -1], 2: [absP(2, 6), -1, -1, -1] }, 0, 3);
  assert.strictEqual(Bot.chooseMove(g1, 0, 'hard', E.mulberry32(1)), 0); ok('trudny bije pionek rywala, gdy może');
  // domek: pionek na 38 wchodzi do domku (41), drugi tylko się przesunie
  const g2 = position([0, 2], { 0: [38, 10, -1, -1] }, 0, 3);
  assert.strictEqual(Bot.chooseMove(g2, 0, 'hard', E.mulberry32(1)), 0); ok('trudny wprowadza pionek do domku, zamiast przesuwać inny');
  // szóstka z pionkiem w bazie i pionkiem na torze, nikt nie zagraża: wyjście z bazy
  const g3 = position([0, 2], { 0: [12, -1, -1, -1] }, 0, 6);
  assert.ok(Bot.chooseMove(g3, 0, 'hard', E.mulberry32(1)) !== 0); ok('na szóstce trudny wyprowadza pionek z bazy (gdy nic pilniejszego nie ma)');
  // ucieczka: rywal 3 pola za pionkiem 0 (na 10); pionek 1 (na 25) jest daleko od zagrożenia; rzut 4 -> ucieczka na 14 nie pomaga w 6 polach?
  // rywal na abs 7 (d=3 do abs 10). Ruch pionka 0 o 6 -> abs 16 (d=9): bezpiecznie. Rzut 6, ale bez pionków w bazie, żeby nie wygrało wyjście z bazy.
  const g4 = position([0, 2], { 0: [10, 25, 30, 33], 2: [absP(2, 7), -1, -1, -1] }, 0, 6);
  assert.strictEqual(Bot.chooseMove(g4, 0, 'hard', E.mulberry32(1)), 0); ok('trudny ucieka pionkiem, który stoi o 1–6 pól przed pionkiem rywala');
  // nie wchodzi pod bicie: rywal na abs 20; pionek 0 (na 10) może pójść o 6 na abs 16 (rywal stoi dalej, nie za nim) albo pionek 1 (na 5) na abs 11...
  // rywal na abs 13 stoi PRZED naszymi pionkami (my go gonimy). Pionek 0 (abs 10) o 5 -> abs 15 (2 pola przed rywalem: ryzyko), pionek 1 (abs 2) o 5 -> abs 7 (6 pól za rywalem: bezpiecznie).
  const g5 = position([0, 2], { 0: [10, 2, -1, -1], 2: [absP(2, 13), -1, -1, -1] }, 0, 5);
  assert.strictEqual(Bot.chooseMove(g5, 0, 'hard', E.mulberry32(1)), 1); ok('trudny nie wchodzi tuż przed pionek rywala, jeśli ma bezpieczniejszy ruch');
  // bicie wygrywa z ucieczką, gdy zbijany pionek jest wart więcej
  const g6 = position([0, 2], { 0: [3, 20, 30, 33], 2: [absP(2, 6), absP(2, 17), -1, -1] }, 0, 3);
  assert.strictEqual(Bot.chooseMove(g6, 0, 'hard', E.mulberry32(1)), 0); ok('przy wyborze między biciem a ucieczką trudny zbija (rywal traci więcej)');
  // bicie obowiązkowe: lista dozwolonych ruchów jest już zawężona, bot wybiera z niej
  const g7 = position([0, 2], { 0: [3, 8, -1, -1], 2: [absP(2, 6), -1, -1, -1] }, 0, 3, { captureMandatory: true });
  assert.strictEqual(Bot.chooseMove(g7, 0, 'easy', E.mulberry32(5)), 0); ok('przy biciu obowiązkowym bot (też łatwy) wybiera tylko bicie');
}

// ---------- łatwy ----------
{
  const g = position([0, 2], { 0: [3, 20, 30, -1], 2: [absP(2, 6), -1, -1, -1] }, 0, 3);
  let took = 0; for (let i = 0; i < 300; i++) if (Bot.chooseMove(g, 0, 'easy', E.mulberry32(500 + i)) === 0) took++;
  assert.ok(took >= 170 && took <= 285); ok(`łatwy zwykle bierze bicie (${took}/300), ale nie zawsze: często gra losowo`);
  const h = position([0, 2], { 0: [10, 25, 30, 33], 2: [absP(2, 7), -1, -1, -1] }, 0, 6);
  let fled = 0; for (let i = 0; i < 300; i++) if (Bot.chooseMove(h, 0, 'easy', E.mulberry32(900 + i)) === 0) fled++;
  assert.ok(fled < 150); ok(`łatwy nie broni się przed biciem (ucieka pionkiem ${fled}/300, czyli losowo)`);
}

// ---------- siła ----------
{
  const s2 = [0, 2], s4 = [0, 1, 2, 3], N = 300;
  let duelWins = 0;
  for (let i = 0; i < N; i++) {
    const hardSeat = s2[i % 2], levels = { [hardSeat]: 'hard', [s2[(i + 1) % 2]]: 'easy' };
    if (play(levels, s2, 1000 + i).g.winner === hardSeat) duelWins++;
  }
  assert.ok(duelWins >= 0.62 * N, 'trudny wygrał ' + duelWins + '/' + N); ok(`pojedynek: trudny wygrywa z łatwym ${duelWins}/${N} partii (${Math.round(100 * duelWins / N)}%; sama kostka dałaby 50%)`);
  let table = 0;
  for (let i = 0; i < N; i++) {
    const hardSeat = s4[i % 4], levels = {}; s4.forEach(s => { levels[s] = s === hardSeat ? 'hard' : 'easy'; });
    if (play(levels, s4, 2000 + i).g.winner === hardSeat) table++;
  }
  assert.ok(table >= 0.32 * N, 'trudny wygrał ' + table + '/' + N); ok(`przy stole czterech: jeden trudny przeciw trzem łatwym wygrywa ${table}/${N} partii (${Math.round(100 * table / N)}%; przy równych szansach byłoby 25%)`);
  const a = play({ 0: 'hard', 2: 'easy' }, s2, 77), b = play({ 0: 'hard', 2: 'easy' }, s2, 77);
  assert.deepStrictEqual(a.g, b.g); ok('te same ziarna dają tę samą partię (decyzje bota są deterministyczne)');
}

console.log('\nWszystkie testy bota przeszły (' + n + ').');
