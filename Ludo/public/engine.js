'use strict';
// Silnik Chińczyka (Ludo): plansza, ruchy, bicie i kolejność rzutów. Ten sam plik działa w Node.js (serwer jest sędzią i sam losuje
// kostkę) oraz w przeglądarce (współrzędne pól do rysowania planszy), więc obie strony liczą identycznie.
//
// Pionek ma "postęp" p: -1 = w bazie, 0..39 = na torze (0 to pole startowe gracza), 40..43 = w domku (43 to pole najgłębsze).
// Tor ma 40 pól; gracz wchodzi na nie z bazy szóstką i okrąża planszę, a po 39. polu skręca do swojego domku.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LudoEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const TRACK_LEN = 40, LAST = 43, HOME_FROM = 40, PAWNS = 4;
  const START = [0, 10, 20, 30];                         // pole startowe każdego z 4 miejsc przy stole (indeks na torze)

  // Siatka 11x11 (x w prawo, y w dół). Tor zgodnie z ruchem wskazówek zegara, indeks 0 = pole startowe miejsca 0.
  const TRACK = (function () {
    const t = [];
    for (let x = 0; x <= 4; x++) t.push([x, 4]);        // lewe ramię: w prawo
    for (let y = 3; y >= 0; y--) t.push([4, y]);        // górne ramię: w górę lewą krawędzią
    t.push([5, 0], [6, 0]);                              // górą
    for (let y = 1; y <= 4; y++) t.push([6, y]);        // w dół prawą krawędzią górnego ramienia
    for (let x = 7; x <= 10; x++) t.push([x, 4]);       // prawe ramię: w prawo
    t.push([10, 5], [10, 6]);
    for (let x = 9; x >= 6; x--) t.push([x, 6]);        // z powrotem
    for (let y = 7; y <= 10; y++) t.push([6, y]);       // dolne ramię: w dół
    t.push([5, 10], [4, 10]);
    for (let y = 9; y >= 6; y--) t.push([4, y]);        // w górę lewą krawędzią
    for (let x = 3; x >= 0; x--) t.push([x, 6]);        // lewe ramię: w lewo
    t.push([0, 5]);
    return t;
  })();
  // Domki (p = 40..43): cztery pola od toru do środka planszy.
  const HOME = [
    [[1, 5], [2, 5], [3, 5], [4, 5]],
    [[5, 1], [5, 2], [5, 3], [5, 4]],
    [[9, 5], [8, 5], [7, 5], [6, 5]],
    [[5, 9], [5, 8], [5, 7], [5, 6]],
  ];
  // Bazy (p = -1): cztery pola w rogu planszy.
  const BASE = [
    [[1, 1], [2, 1], [1, 2], [2, 2]],
    [[8, 1], [9, 1], [8, 2], [9, 2]],
    [[8, 8], [9, 8], [8, 9], [9, 9]],
    [[1, 8], [2, 8], [1, 9], [2, 9]],
  ];
  const BASE_CENTER = [[1.5, 1.5], [8.5, 1.5], [8.5, 8.5], [1.5, 8.5]];

  // Które miejsca przy stole zajmują gracze: dwóch siedzi naprzeciw siebie.
  function seatsFor(n) {
    if (n === 2) return [0, 2];
    if (n === 3) return [0, 1, 2];
    if (n === 4) return [0, 1, 2, 3];
    return null;
  }

  const absCell = (seat, p) => (p >= 0 && p < TRACK_LEN ? (START[seat] + p) % TRACK_LEN : null);
  // Współrzędne pola na planszy dla pionka o postępie p (slot = numer pionka, ważny w bazie).
  function cellXY(seat, p, slot) {
    if (p < 0) return BASE[seat][slot || 0];
    if (p < TRACK_LEN) return TRACK[absCell(seat, p)];
    return HOME[seat][p - HOME_FROM];
  }

  function createGame(seats, opts) {
    opts = opts || {};
    const pawns = [null, null, null, null];
    for (const s of seats) pawns[s] = [-1, -1, -1, -1];
    const first = seats.includes(opts.first) ? opts.first : seats[0];
    const g = {
      seats: seats.slice(), pawns, out: [false, false, false, false],
      rules: { captureMandatory: !!opts.captureMandatory },
      turn: first, roll: null, legal: [], tries: 1, winner: null, moves: 0, sixes: 0,
    };
    g.tries = triesFor(g, first);
    return g;
  }

  const clone = g => JSON.parse(JSON.stringify(g));

  // Pionek jest "zamknięty" w domku, gdy wszystkie dalsze pola domku zajmują już jego pionki (nie ma dokąd iść).
  function settled(g, seat, p) {
    if (p < HOME_FROM) return false;
    for (let q = p + 1; q <= LAST; q++) if (!g.pawns[seat].includes(q)) return false;
    return true;
  }
  // Trzy rzuty na wyjście z bazy mają gracze, którzy nie mają nic do ruszania poza bazą (wszystko w bazie albo zamknięte w domku).
  function triesFor(g, seat) {
    const ps = g.pawns[seat];
    if (!ps || !ps.some(p => p === -1)) return 1;
    return ps.every(p => p === -1 || settled(g, seat, p)) ? 3 : 1;
  }

  // Wszyscy rywale (żywi) stojący na polu toru o indeksie abs.
  function onTrack(g, abs, exceptSeat) {
    const out = [];
    for (const s of g.seats) {
      if (s === exceptSeat || g.out[s]) continue;
      g.pawns[s].forEach((p, i) => { if (absCell(s, p) === abs) out.push({ seat: s, pawn: i }); });
    }
    return out;
  }

  // Dozwolone ruchy gracza `seat` przy wyniku `roll`: [{ pawn, from, to, captures:[{seat,pawn}] }].
  function legalMoves(g, seat, roll) {
    const ps = g.pawns[seat], moves = [];
    if (!ps) return moves;
    ps.forEach((p, pawn) => {
      let to;
      if (p === -1) { if (roll !== 6) return; to = 0; }
      else { to = p + roll; if (to > LAST) return; }
      if (ps.includes(to) && to !== p) return;                  // na własnym pionku się nie staje
      const captures = to < TRACK_LEN ? onTrack(g, absCell(seat, to), seat) : [];
      moves.push({ pawn, from: p, to, captures });
    });
    if (g.rules.captureMandatory && moves.some(m => m.captures.length)) return moves.filter(m => m.captures.length);
    return moves;
  }

  // Rzut kostką (wartość podaje serwer). Zwraca listę dozwolonych ruchów; gdy jest pusta, trzeba wywołać pass().
  function rollDice(g, value) {
    if (g.winner !== null || g.roll !== null) return null;
    g.roll = value;
    const moves = legalMoves(g, g.turn, value);
    g.legal = moves.map(m => m.pawn);
    return moves;
  }

  function advance(g) {
    const order = g.seats.filter(s => !g.out[s]);
    let next = g.turn;
    if (order.length) { const after = order.filter(s => s > g.turn); next = after.length ? after[0] : order[0]; }
    g.turn = next; g.roll = null; g.legal = [];
    g.tries = triesFor(g, next);
  }

  // Brak ruchu po rzucie: gracz z "trzema rzutami" rzuca ponownie, pozostali tracą kolejkę. Zwraca 'again' albo 'next'.
  function pass(g) {
    if (g.winner !== null || g.roll === null) return null;
    g.roll = null; g.legal = [];
    if (g.tries > 1) { g.tries--; return 'again'; }
    advance(g);
    return 'next';
  }

  // Wykonuje ruch pionkiem `pawn` bieżącego gracza. Zwraca { ok, move, captured:[{seat,pawn,from}], extra, won } albo { ok:false, error }.
  function applyMove(g, pawn) {
    if (g.winner !== null) return { ok: false, error: 'not_playing' };
    if (g.roll === null) return { ok: false, error: 'not_rolled' };
    const seat = g.turn, move = legalMoves(g, seat, g.roll).find(m => m.pawn === pawn);
    if (!move) return { ok: false, error: 'illegal_move' };
    g.pawns[seat][pawn] = move.to;
    const captured = move.captures.map(c => ({ seat: c.seat, pawn: c.pawn, from: g.pawns[c.seat][c.pawn] }));
    for (const c of move.captures) g.pawns[c.seat][c.pawn] = -1;
    g.moves++;
    const roll = g.roll, won = g.pawns[seat].every(p => p >= HOME_FROM);
    g.roll = null; g.legal = [];
    if (won) { g.winner = seat; g.turn = null; return { ok: true, move, captured, extra: false, won: true, roll }; }
    const extra = roll === 6;
    if (extra) { g.sixes++; g.tries = triesFor(g, seat); } else advance(g);
    return { ok: true, move, captured, extra, won: false, roll };
  }

  // Poddanie się: pionki gracza znikają z planszy, a on wypada z kolejki. Zwraca true, jeśli to był jego ruch.
  function resign(g, seat) {
    if (g.winner !== null || g.out[seat] || !g.pawns[seat]) return false;
    const wasTurn = g.turn === seat;
    g.out[seat] = true;
    g.pawns[seat] = [-1, -1, -1, -1];
    const alive = g.seats.filter(s => !g.out[s]);
    if (alive.length === 1) { g.winner = alive[0]; g.turn = null; g.roll = null; g.legal = []; return wasTurn; }
    if (wasTurn) advance(g);
    return wasTurn;
  }
  // Suma postępu pionków (do oceny, kto prowadzi): baza = 0, pole startowe = 1 ... domek 43 = 44.
  const progress = (g, seat) => g.pawns[seat].reduce((a, p) => a + p + 1, 0);
  const homeCount = (g, seat) => g.pawns[seat].filter(p => p >= HOME_FROM).length;
  const baseCount = (g, seat) => g.pawns[seat].filter(p => p === -1).length;

  function mulberry32(a) {
    return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  return { TRACK_LEN, LAST, HOME_FROM, PAWNS, START, TRACK, HOME, BASE, BASE_CENTER, seatsFor, absCell, cellXY, createGame, clone, triesFor, settled, legalMoves, rollDice, pass, applyMove, resign, advance, progress, homeCount, baseCount, mulberry32 };
});
