'use strict';
// Testy silnika Chińczyka: geometria planszy, wyjście z bazy, ruchy, bicie, domek, kolejność rzutów i całe losowe partie.
// Uruchom: node engine.test.js
const assert = require('assert');
const E = require('./public/engine');

let n = 0;
const ok = m => console.log('  ok', ++n, m);
const key = c => c[0] + ',' + c[1];

// ---------- geometria ----------
{
  assert.strictEqual(E.TRACK.length, 40); assert.strictEqual(new Set(E.TRACK.map(key)).size, 40); ok('tor ma 40 różnych pól');
  for (let i = 0; i < 40; i++) {
    const a = E.TRACK[i], b = E.TRACK[(i + 1) % 40];
    assert.strictEqual(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]), 1, 'pola ' + i + ' i ' + ((i + 1) % 40) + ' nie sąsiadują');
  }
  ok('kolejne pola toru (także ostatnie z pierwszym) są sąsiadami, więc tor jest zamkniętą pętlą');
  const all = new Set(E.TRACK.map(key));
  for (let s = 0; s < 4; s++) { for (const c of [...E.HOME[s], ...E.BASE[s]]) { assert.ok(!all.has(key(c)), 'pole ' + key(c) + ' zajęte'); all.add(key(c)); assert.ok(c[0] >= 0 && c[0] <= 10 && c[1] >= 0 && c[1] <= 10); } }
  assert.strictEqual(all.size, 40 + 16 + 16); ok('domki i bazy mieszczą się na planszy 11×11 i nie nakładają się na tor ani na siebie');
  for (let s = 0; s < 4; s++) {
    const before = E.TRACK[E.absCell(s, 39)], first = E.HOME[s][0];
    assert.strictEqual(Math.abs(before[0] - first[0]) + Math.abs(before[1] - first[1]), 1, 'miejsce ' + s + ': 39. pole nie sąsiaduje z domkiem');
    for (let k = 0; k < 3; k++) assert.strictEqual(Math.abs(E.HOME[s][k][0] - E.HOME[s][k + 1][0]) + Math.abs(E.HOME[s][k][1] - E.HOME[s][k + 1][1]), 1);
    const last = E.HOME[s][3], center = [5, 5]; assert.strictEqual(Math.abs(last[0] - center[0]) + Math.abs(last[1] - center[1]), 1);
  }
  ok('domek każdego miejsca zaczyna się obok jego ostatniego pola toru i kończy przy środku planszy');
  assert.deepStrictEqual([0, 1, 2, 3].map(s => E.cellXY(s, 0)), [[0, 4], [6, 0], [10, 6], [4, 10]]);
  assert.deepStrictEqual(E.cellXY(1, 40), [5, 1]); assert.deepStrictEqual(E.cellXY(2, -1, 3), [9, 9]); ok('pola startowe i współrzędne pionków w bazie i domku');
  assert.deepStrictEqual(E.seatsFor(2), [0, 2]); assert.deepStrictEqual(E.seatsFor(3), [0, 1, 2]); assert.deepStrictEqual(E.seatsFor(4), [0, 1, 2, 3]); assert.strictEqual(E.seatsFor(1), null); assert.strictEqual(E.seatsFor(5), null);
  ok('układ miejsc: dwóch graczy siedzi naprzeciw siebie, 1 i 5 graczy odrzucane');
}

// ---------- wyjście z bazy i ruch ----------
{
  const g = E.createGame([0, 1, 2, 3]);
  for (let r = 1; r <= 5; r++) assert.deepStrictEqual(E.legalMoves(g, 0, r), []);
  const six = E.legalMoves(g, 0, 6); assert.strictEqual(six.length, 4); assert.ok(six.every(m => m.from === -1 && m.to === 0)); ok('z bazy wychodzi się tylko szóstką (każdy z czterech pionków może wyjść)');
  g.pawns[0] = [0, -1, -1, -1];
  assert.deepStrictEqual(E.legalMoves(g, 0, 6).map(m => m.pawn), [0]); ok('szóstka nie wyprowadzi pionka z bazy, gdy własny pionek stoi na polu startowym (pionek na starcie musi ruszyć)');
  g.pawns[0] = [5, 10, 12, 41];
  assert.deepStrictEqual(E.legalMoves(g, 0, 4).map(m => m.pawn), [0, 1, 2]); ok('zwykły ruch: pionek przesuwa się o oczka, ale nie wyjdzie poza pole 43 (41 + 4 odpada)');
  g.pawns[0] = [10, 14, 20, 30];
  assert.ok(!E.legalMoves(g, 0, 4).some(m => m.pawn === 0), 'pionek nie może stanąć na własnym');
  assert.ok(E.legalMoves(g, 0, 4).some(m => m.pawn === 2)); ok('nie wolno stanąć na własnym pionku (ale wolno go przeskoczyć)');
  g.pawns[0] = [38, -1, -1, -1];
  const m = E.legalMoves(g, 0, 3)[0]; assert.strictEqual(m.to, 41); assert.deepStrictEqual(E.cellXY(0, m.to), E.HOME[0][1]); ok('po 39. polu pionek skręca do domku (38 + 3 = 41)');
}

// ---------- bicie ----------
{
  const g = E.createGame([0, 1, 2, 3]);
  // miejsce 0: p=3 -> abs 3; miejsce 1 stoi na abs 6 => p=(6-10+40)%40=36
  g.pawns[0] = [3, -1, -1, -1]; g.pawns[1] = [36, -1, -1, -1];
  let mv = E.legalMoves(g, 0, 3)[0]; assert.strictEqual(mv.captures.length, 1); assert.deepStrictEqual(mv.captures[0], { seat: 1, pawn: 0 });
  g.turn = 0; E.rollDice(g, 3); const r = E.applyMove(g, 0);
  assert.ok(r.ok); assert.strictEqual(g.pawns[0][0], 6); assert.strictEqual(g.pawns[1][0], -1); assert.strictEqual(r.captured[0].from, 36); ok('lądowanie na pionku przeciwnika bije go z powrotem do bazy');
  g.pawns[0] = [-1, -1, -1, -1]; g.pawns[2] = [30, -1, -1, -1];            // abs 0 = pole startowe miejsca 0, miejsce 2 ma p=30 => abs 20; ustawmy p=20 -> abs 0
  g.pawns[2] = [20, -1, -1, -1]; g.turn = 0; E.rollDice(g, 6);
  assert.strictEqual(E.legalMoves(g, 0, 6)[0].captures.length, 1); E.applyMove(g, 0); assert.strictEqual(g.pawns[2][0], -1); ok('wyjście z bazy na pole startowe bije stojącego tam przeciwnika');
  g.pawns[0] = [37, -1, -1, -1]; g.pawns[1] = [-1, -1, -1, -1]; g.pawns[2] = [-1, -1, -1, -1]; g.turn = 0;
  g.pawns[3] = [-1, -1, -1, -1];
  g.pawns[0] = [38, -1, -1, -1]; g.pawns[1] = [30, -1, -1, -1];          // p=30 miejsca 1 = abs 0; pionek 0 miejsca 0 na 38 nie jest tam
  assert.ok(E.legalMoves(g, 0, 2)[0].captures.length === 0); ok('pionek w domku jest bezpieczny: w domku nie ma bicia');
  const g2 = E.createGame([0, 1]); g2.pawns[0] = [3, 8, -1, -1]; g2.pawns[1] = [36, -1, -1, -1];
  assert.strictEqual(E.legalMoves(g2, 0, 3).length, 2);
  const g3 = E.createGame([0, 1], { captureMandatory: true }); g3.pawns[0] = [3, 8, -1, -1]; g3.pawns[1] = [36, -1, -1, -1];
  const only = E.legalMoves(g3, 0, 3); assert.strictEqual(only.length, 1); assert.strictEqual(only[0].pawn, 0); ok('opcja "bicie obowiązkowe": gdy jest bicie, tylko ono jest dozwolone');
  const g4 = E.createGame([0, 1], { captureMandatory: true }); g4.pawns[0] = [3, 8, -1, -1];
  assert.strictEqual(E.legalMoves(g4, 0, 3).length, 2); ok('bicie obowiązkowe nie ogranicza ruchów, gdy nic nie można zbić');
  const g5 = E.createGame([0, 2]); g5.pawns[0] = [18, -1, -1, -1]; g5.pawns[2] = [-1, -1, -1, -1]; g5.pawns[0][0] = 18;
  assert.deepStrictEqual(E.legalMoves(g5, 0, 2)[0].captures, []); ok('pole startowe pustego miejsca przy stole nie jest niczym szczególnym');
}

// ---------- kolejność rzutów ----------
{
  const g = E.createGame([0, 1, 2, 3]);
  assert.strictEqual(g.turn, 0); assert.strictEqual(g.tries, 3); ok('na początku wszyscy są w bazie, więc gracz ma trzy rzuty na szóstkę');
  assert.deepStrictEqual(E.rollDice(g, 4), []); assert.strictEqual(E.pass(g), 'again'); assert.strictEqual(g.turn, 0); assert.strictEqual(g.tries, 2); assert.strictEqual(g.roll, null);
  E.rollDice(g, 2); assert.strictEqual(E.pass(g), 'again'); assert.strictEqual(g.tries, 1);
  E.rollDice(g, 5); assert.strictEqual(E.pass(g), 'next'); assert.strictEqual(g.turn, 1); assert.strictEqual(g.tries, 3); ok('trzy nieudane rzuty: potem kolej przechodzi dalej');
  E.rollDice(g, 6); assert.strictEqual(g.legal.length, 4); const res = E.applyMove(g, 2);
  assert.ok(res.ok && res.extra); assert.strictEqual(g.turn, 1); assert.strictEqual(g.roll, null); assert.strictEqual(g.pawns[1][2], 0); assert.strictEqual(g.tries, 1); ok('szóstka daje dodatkowy rzut tego samego gracza (a z pionkiem na torze ma już tylko jeden rzut)');
  E.rollDice(g, 3); assert.strictEqual(g.legal.length, 1); const r2 = E.applyMove(g, 2); assert.ok(r2.ok && !r2.extra); assert.strictEqual(g.turn, 2); ok('po zwykłym ruchu kolej przechodzi na następnego gracza (zgodnie z ruchem wskazówek)');
  assert.strictEqual(E.applyMove(g, 0).error, 'not_rolled'); E.rollDice(g, 3); assert.strictEqual(E.rollDice(g, 4), null); ok('ruch bez rzutu i drugi rzut przed ruchem są odrzucane');
  g.turn = 3; g.roll = null; g.pawns[3] = [-1, 5, -1, -1]; g.legal = []; E.rollDice(g, 4); assert.strictEqual(E.applyMove(g, 0).error, 'illegal_move'); ok('ruch nielegalnym pionkiem (z bazy bez szóstki) jest odrzucany');
  const g2 = E.createGame([0, 2]); g2.pawns[0] = [10, -1, -1, -1]; g2.tries = E.triesFor(g2, 0); assert.strictEqual(g2.tries, 1);
  g2.pawns[0] = [43, 42, 41, -1]; assert.strictEqual(E.triesFor(g2, 0), 3);
  g2.pawns[0] = [43, 41, -1, -1]; assert.strictEqual(E.triesFor(g2, 0), 1); ok('trzy rzuty mają też gracze, którym zostały tylko pionki w bazie i zamknięte w domku (43, 42, 41...)');
  const g3 = E.createGame([0, 2]); g3.turn = 2; E.advance(g3); assert.strictEqual(g3.turn, 0); ok('przy dwóch graczach kolej wraca do pierwszego (miejsca 0 i 2)');
}

// ---------- wygrana i poddanie ----------
{
  const g = E.createGame([0, 1, 2]);
  g.pawns[0] = [43, 42, 41, 38]; g.turn = 0; E.rollDice(g, 2);
  const r = E.applyMove(g, 3); assert.ok(r.ok && r.won); assert.strictEqual(g.winner, 0); assert.strictEqual(g.turn, null); assert.strictEqual(E.rollDice(g, 3), null); assert.strictEqual(E.applyMove(g, 0).error, 'not_playing'); ok('wygrywa ten, kto pierwszy wprowadzi wszystkie cztery pionki do domku; potem gra się nie toczy');
  const h = E.createGame([0, 1, 2]); h.turn = 1; h.pawns[1] = [5, 6, 7, 8]; E.rollDice(h, 3);
  assert.strictEqual(E.resign(h, 1), true); assert.strictEqual(h.turn, 2); assert.strictEqual(h.roll, null); assert.ok(h.out[1]); assert.deepStrictEqual(h.pawns[1], [-1, -1, -1, -1]);
  E.advance(h); assert.strictEqual(h.turn, 0); E.advance(h); assert.strictEqual(h.turn, 2); ok('poddanie się: pionki znikają, gracz wypada z kolejki, a gra toczy się dalej');
  E.resign(h, 0); assert.strictEqual(h.winner, 2); ok('gdy zostaje jeden gracz, wygrywa on');
  const k = E.createGame([0, 2]); k.pawns[2] = [20, -1, -1, -1]; E.resign(k, 2); assert.strictEqual(k.winner, 0);
  const o = E.createGame([0, 1, 2]); o.out[1] = true; o.pawns[1] = [-1, -1, -1, -1]; o.pawns[0] = [3, -1, -1, -1]; o.pawns[2] = [-1, -1, -1, -1];
  assert.strictEqual(E.legalMoves(o, 0, 3)[0].captures.length, 0); ok('pionki gracza, który się poddał, niczego nie blokują ani nie biją');
}

// ---------- całe losowe partie ----------
{
  const rng = E.mulberry32(77);
  let games = 0, totalMoves = 0, captures = 0, maxMoves = 0, longestStuck = 0;
  for (let k = 0; k < 120; k++) {
    const players = 2 + (k % 3), g = E.createGame(E.seatsFor(players), { captureMandatory: k % 4 === 0 });
    let steps = 0;
    while (g.winner === null && steps < 20000) {
      steps++;
      const value = 1 + Math.floor(rng() * 6), moves = E.rollDice(g, value);
      assert.ok(moves, 'rzut powinien się udać');
      if (!moves.length) { E.pass(g); continue; }
      const pick = moves[Math.floor(rng() * moves.length)], res = E.applyMove(g, pick.pawn);
      assert.ok(res.ok, res.error); captures += res.captured.length;
      // niezmienniki: żadne dwa pionki jednego gracza nie stoją na tym samym polu toru lub domku
      for (const s of g.seats) { const ps = g.pawns[s].filter(p => p >= 0); assert.strictEqual(new Set(ps).size, ps.length, 'dwa pionki na jednym polu'); }
      const pos = new Map(); for (const s of g.seats) g.pawns[s].forEach(p => { if (p >= 0 && p < 40) { const a = E.absCell(s, p); assert.ok(!pos.has(a), 'dwa pionki różnych graczy na jednym polu toru'); pos.set(a, 1); } });
    }
    assert.notStrictEqual(g.winner, null, 'partia ' + k + ' nie skończyła się');
    assert.ok(g.pawns[g.winner].every(p => p >= 40));
    games++; totalMoves += g.moves; maxMoves = Math.max(maxMoves, g.moves);
  }
  ok(`${games} losowych partii (2–4 graczy, także z biciem obowiązkowym) kończy się wygraną, bez naruszenia zasad; średnio ${Math.round(totalMoves / games)} ruchów, najdłuższa ${maxMoves}, ${captures} bić`);
  assert.ok(captures > 100); ok('w losowych partiach bicia faktycznie się zdarzają');
}

console.log('\nWszystkie testy silnika przeszły (' + n + ').');
