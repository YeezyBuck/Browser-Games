'use strict';
// Komputer jako przeciwnik w Chińczyku. Kostką rzuca serwer, więc bot wybiera tylko pionek do ruszenia z dozwolonych ruchów
// (chooseMove), a widzi to samo co człowiek: pozycje wszystkich pionków. Poziom "trudny" ocenia każdy ruch (bicie, domek, wyjście z bazy,
// ucieczka przed biciem, ryzyko na polu docelowym); "łatwy" bierze bicie albo wyjście z bazy, gdy trafi się okazja, ale często
// gra losowo i nie patrzy na zagrożenie.
const E = require('./public/engine');

// Prawdopodobieństwo (0..1), że któryś pionek rywala zbije pionek stojący na torze w polu o postępie p miejsca `seat`: liczymy
// różne wyniki kostki 1..6, którymi rywal tam trafia (pionek z bazy trafia na własne pole startowe tylko szóstką).
function threat(g, seat, p) {
  if (p < 0 || p >= E.TRACK_LEN) return 0;
  const a = E.absCell(seat, p), hits = new Set();
  for (const s of g.seats) {
    if (s === seat || g.out[s]) continue;
    for (const q of g.pawns[s]) {
      if (q === -1) { if (E.START[s] === a) hits.add(6); continue; }
      if (q >= E.TRACK_LEN) continue;
      const d = (a - E.absCell(s, q) + E.TRACK_LEN) % E.TRACK_LEN;
      if (d >= 1 && d <= 6 && q + d < E.TRACK_LEN) hits.add(d);          // rywal musi jeszcze iść po torze, nie do domku
    }
  }
  return hits.size / 6;
}

// Wartość pionka w "oczkach": postęp plus ok. 25 za to, że po zbiciu trzeba znów czekać na szóstkę.
const worth = p => Math.max(p, 0) + 25;

// Ocena ruchu w jednostkach "oczek": zysk z postępu i bicia minus oczekiwana strata z powodu zagrożenia własnych pionków.
function scoreMove(g, seat, m) {
  const after = E.clone(g);
  after.pawns[seat][m.pawn] = m.to;
  for (const c of m.captures) after.pawns[c.seat][c.pawn] = -1;
  let s = 0;
  for (const c of m.captures) s += 1.15 * worth(g.pawns[c.seat][c.pawn]);                // bicie
  if (m.from === -1) s += 24;                                                              // wyjście z bazy (jak szóstka warta oczekiwania)
  else if (m.to >= E.HOME_FROM && m.from < E.HOME_FROM) s += (m.to - m.from) + 6;          // wejście do domku: bezpiecznie
  else if (m.to >= E.HOME_FROM) s += 0.5 * (m.to - m.from);                                // ruch w domku: mało pilne
  else s += (m.to - m.from) + 0.05 * m.to;                                                  // zwykły postęp, lekko dla czołowego pionka
  after.pawns[seat].forEach(p => { s -= threat(after, seat, p) * worth(p); });              // oczekiwana strata po ruchu (też pionków, których nie ruszamy)
  g.pawns[seat].forEach(p => { s += threat(g, seat, p) * worth(p); });                      // ta sama wielkość przed ruchem, żeby wyniki ruchów były porównywalne
  // zagrożenie dla rywali: stajemy kilka pól za ich pionkiem
  if (m.to < E.TRACK_LEN) {
    const a = E.absCell(seat, m.to);
    for (const o of after.seats) {
      if (o === seat || after.out[o]) continue;
      after.pawns[o].forEach(q => {
        if (q < 0 || q >= E.TRACK_LEN) return;
        const d = (E.absCell(o, q) - a + E.TRACK_LEN) % E.TRACK_LEN;
        if (d >= 1 && d <= 6) s += worth(q) / 6 * 0.45;
      });
    }
  }
  return s;
}

// Zwraca numer pionka, którym bot rusza (albo null, gdy nie ma ruchu).
function chooseMove(g, seat, level, rng) {
  rng = rng || Math.random;
  const moves = E.legalMoves(g, seat, g.roll);
  if (!moves.length) return null;
  if (moves.length === 1) return moves[0].pawn;
  if (level === 'easy') {
    if (rng() < 0.4) return moves[Math.floor(rng() * moves.length)].pawn;
    const cap = moves.filter(m => m.captures.length), home = moves.filter(m => m.to >= E.HOME_FROM && m.from < E.HOME_FROM), out = moves.filter(m => m.from === -1);
    const pool = cap.length ? cap : home.length ? home : out.length ? out : moves;
    return pool[Math.floor(rng() * pool.length)].pawn;
  }
  let best = null, bestScore = -Infinity;
  for (const m of moves) {
    const sc = scoreMove(g, seat, m) + rng() * 0.5;
    if (sc > bestScore) { bestScore = sc; best = m; }
  }
  return best.pawn;
}

module.exports = { chooseMove, threat, scoreMove };
