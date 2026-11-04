# 🎮 Browser Games

🇵🇱 **Po polsku** · 🇬🇧 [English below](#english)

## Po polsku

Zbiór małych gier, w które grasz w przeglądarce, napisanych od zera, **bez zewnętrznych bibliotek** (jedyny dołączony cudzy kod to generator kodów QR, zobacz [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)). Każdą z gier sieciowych można zagrać **z komputerem** (poziom łatwy lub trudny) albo ze znajomym (Ludo nawet w czwórkę): w sieci domowej **albo przez internet** dzięki tunelowi Cloudflare, mają czat, kod QR do dołączania z telefonu, interfejs po polsku i angielsku, **samouczek w grze (przycisk ❓ Jak grać)**, dźwięki i muzykę generowane w przeglądarce oraz animacje na canvasie.

| Gra | Opis | Folder | Port | Instrukcja |
|---|---|---|---|---|
| ⚓ **WarShips** (statki) | klasyczna gra w statki dla dwóch osób; wybuchy na statkach, fajerwerki dla zwycięzcy, piracka scena w tle | [`WarShips/`](WarShips/) | 3000 | [PL](WarShips/README.pl.md) · [EN](WarShips/README.md) |
| ● **Dots** (kropki) | polskie „kropki” (otaczanie): pętla z własnych kropek przejmuje kropki przeciwnika; nocne niebo z konstelacjami | [`Dots/`](Dots/) | 3100 | [PL](Dots/README.pl.md) · [EN](Dots/README.md) |
| 🏁 **CapRace** (wyścig kapsli) | wyścig kapsli po losowym torze narysowanym kredą: pstrykasz myszką, miejsce uderzenia daje rotację, odciągnięcie siłę; fizykę liczy serwer | [`CapRace/`](CapRace/) | 3200 | [PL](CapRace/README.pl.md) · [EN](CapRace/README.md) |
| 🧲 **Magnets** (magnesy) | każdy ma 10 nieregularnych magnesów i stawia je na zmianę na małym polu; magnesy się przyciągają, a połączone wracają do gracza, który to wywołał; wygrywa ten, kto pierwszy pozbędzie się wszystkich | [`Magnets/`](Magnets/) | 3300 | [PL](Magnets/README.pl.md) · [EN](Magnets/README.md) |
| 🐉 **Ludo** (Chińczyk) | dla 1–4 osób: samemu z komputerami albo do czterech osób przez sieć; kostkę rzuca serwer; azjatycka sceneria ze smokami, pagodami i wesoła muzyka w chińskim stylu | [`Ludo/`](Ludo/) | 3500 | [PL](Ludo/README.pl.md) · [EN](Ludo/README.md) |
| ✕ ○ **TicTacToe** (kółko i krzyżyk) | z komputerem (minimax): wystarczy otworzyć `index.html`; **albo przez sieć ze znajomym** (serwer, znaki zamieniają się co grę, czat, QR, tunel Cloudflare) | [`TicTacToe/`](TicTacToe/) | 3400 (tylko tryb sieciowy) | [README](TicTacToe/README.md) |

<p align="center">
  <img src="docs/screenshots/warships-battle.jpg" width="48%" alt="WarShips: wybuch na trafionym statku">
  <img src="docs/screenshots/dots-capture.jpg" width="48%" alt="Dots: przejęcie kropki przeciwnika">
</p>
<p align="center">
  <img src="docs/screenshots/warships-fireworks.jpg" width="48%" alt="WarShips: fajerwerki zwycięzcy">
  <img src="docs/screenshots/dots-fireworks.jpg" width="48%" alt="Dots: fajerwerki zwycięzcy">
</p>
<p align="center">
  <img src="docs/screenshots/warships-tutorial.jpg" width="48%" alt="WarShips: samouczek w grze">
  <img src="docs/screenshots/dots-tutorial.jpg" width="48%" alt="Dots: samouczek w grze">
</p>
<p align="center">
  <img src="docs/screenshots/caprace-aim.jpg" width="48%" alt="CapRace: celowanie z podglądem toru lotu">
  <img src="docs/screenshots/caprace-finish.jpg" width="48%" alt="CapRace: meta i fajerwerki zwycięzcy">
</p>
<p align="center">
  <img src="docs/screenshots/magnets-aim.jpg" width="48%" alt="Magnets: stawianie magnesu z liniami sił i ostrzeżeniem">
  <img src="docs/screenshots/magnets-win.jpg" width="48%" alt="Magnets: zwycięzca z pustą ręką i fajerwerki">
</p>
<p align="center">
  <img src="docs/screenshots/tictactoe-net.jpg" width="48%" alt="TicTacToe przez sieć: wygrana partia i wynik serii">
  <img src="docs/screenshots/tictactoe-tutorial.jpg" width="48%" alt="TicTacToe: samouczek, krok o grze przez sieć">
</p>
<p align="center">
  <img src="docs/screenshots/ludo-play.jpg" width="48%" alt="Ludo (Chińczyk): pionki, które mogą się ruszyć, podskakują, cele są zaznaczone">
  <img src="docs/screenshots/ludo-tutorial.jpg" width="48%" alt="Ludo: samouczek, krok o biciu">
</p>

### Szybki start (Windows)
1. Zainstaluj **Node.js** 18 lub nowszy (LTS) z <https://nodejs.org>.
2. Pobierz repozytorium: `git clone https://github.com/YeezyBuck/Browser-Games.git` (albo ZIP z GitHuba).
3. Wejdź do folderu wybranej gry i kliknij dwukrotnie **`uruchom.bat`**. Sprawdzi on program `cloudflared` (w razie potrzeby zaproponuje instalację), uruchomi tunel, a potem grę i przeglądarkę. Wariant bez internetu: `uruchom-bez-tunelu.bat`.
4. Utwórz grę, a przeciwnikowi wyślij link albo pokaż kod QR. Na koniec kliknij **⏻ Zamknij grę**.

Na innych systemach: `cd WarShips` (albo `cd Dots`, `cd CapRace`, `cd Magnets`, `cd Ludo`, `cd TicTacToe`), potem `node server.js --tunnel --open`. Kółko i krzyżyk z komputerem nie wymaga serwera (serwer jest potrzebny tylko do gry przez sieć). Wszystkie gry sieciowe mogą działać jednocześnie (różne porty). Szczegóły i rozwiązywanie problemów są w instrukcjach poszczególnych gier.

### Jak to jest zbudowane
- Serwery to czysty Node.js (bez `npm install`): statyczne pliki, stan na żywo przez SSE z zapasowym long-pollingiem (działa przez tunel), ruchy przez POST. **Serwer jest sędzią**: sprawdza każdy ruch, a przeciwnik nigdy nie dostaje danych, których nie powinien znać.
- Zabezpieczenia: 6-literowe kody pokoi z limitem prób, limity żądań na adres IP, Content-Security-Policy, czat tylko jako zwykły tekst, wyłączanie serwera tylko z lokalnego komputera z tajnym tokenem. Zobacz [SECURITY.md](SECURITY.md).
- Każda gra ma testy: `npm test` w jej folderze (WarShips: 10 testów przeciwnika komputerowego i 85 testów serwera, Dots: 11 testów silnika, 10 testów przeciwnika i 64 testy serwera, CapRace: 31 testów silnika, 7 testów przeciwnika i 70 testów serwera, Magnets: 29 testów silnika, 7 testów przeciwnika i 71 testów serwera, Ludo: 31 testów silnika, 17 testów przeciwnika i 65 testów serwera, TicTacToe: 12 testów strony i 46 testów serwera).

### Ważne
Gry są przeznaczone do grania ze znajomymi: serwer działa na Twoim komputerze, a tunel Cloudflare „quick” jest tymczasowy i przeznaczony do testów. **Nie są przygotowane do stałego hostowania publicznego** (nie ma kont; każdy, kto zna kod pokoju, może dołączyć jako drugi gracz).

### Licencja
[MIT](LICENSE), Copyright (c) 2026 YeezyBuck. Dołączona biblioteka kodów QR (`qrcode-generator`) ma własną licencję MIT: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Zgłoszenia błędów i propozycje są mile widziane w zakładce Issues; zasady współtworzenia: [CONTRIBUTING.md](CONTRIBUTING.md), [Kodeks postępowania](CODE_OF_CONDUCT.md), zgłaszanie luk: [SECURITY.md](SECURITY.md).

## English

A small collection of games you play in the browser, written from scratch with **no external libraries** (the only bundled third-party code is a QR code generator, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)). Every network game can be played **against the computer** (easy or hard level) or with a friend (Ludo even with four people): on your home network **or over the internet** through a Cloudflare tunnel, and have a chat, a QR code for joining from a phone, a Polish and English interface, an **in-game tutorial (the ❓ How to play button)**, sounds and music synthesized in the browser, and canvas animations.

| Game | Description | Folder | Port | Instructions |
|---|---|---|---|---|
| ⚓ **WarShips** (Battleships) | the classic two-player Battleships; explosions on the ships, fireworks for the winner, a pirate scene in the background | [`WarShips/`](WarShips/) | 3000 | [PL](WarShips/README.pl.md) · [EN](WarShips/README.md) |
| ● **Dots** | the Polish "Dots" game (surround and capture): a loop of your own dots captures your opponent's dots; night sky with constellations | [`Dots/`](Dots/) | 3100 | [PL](Dots/README.pl.md) · [EN](Dots/README.md) |
| 🏁 **CapRace** (bottle-cap racing) | bottle-cap racing along a random chalk-drawn track: flick with the mouse, the hit spot gives spin, the pull gives power; the server computes the physics | [`CapRace/`](CapRace/) | 3200 | [PL](CapRace/README.pl.md) · [EN](CapRace/README.md) |
| 🧲 **Magnets** | each player has 10 irregular magnets and places them in turns on a small field; magnets attract, and joined ones return to the player who caused it; whoever gets rid of all of them first wins | [`Magnets/`](Magnets/) | 3300 | [PL](Magnets/README.pl.md) · [EN](Magnets/README.md) |
| 🐉 **Ludo** (Chińczyk) | for 1–4 players: alone against computers or up to four people over the network; the server rolls the dice; an Asian setting with dragons and pagodas and cheerful Chinese-style music | [`Ludo/`](Ludo/) | 3500 | [PL](Ludo/README.pl.md) · [EN](Ludo/README.md) |
| ✕ ○ **TicTacToe** | against the computer (minimax): just open `index.html`; **or over the network with a friend** (server, marks swap every game, chat, QR, Cloudflare tunnel) | [`TicTacToe/`](TicTacToe/) | 3400 (network mode only) | [README](TicTacToe/README.md) |

<p align="center">
  <img src="docs/screenshots/warships-sunk.jpg" width="48%" alt="WarShips: a ship is sunk">
  <img src="docs/screenshots/warships-share.jpg" width="48%" alt="WarShips: sharing the game link and QR code">
</p>
<p align="center">
  <img src="docs/screenshots/dots-tutorial.jpg" width="48%" alt="Dots: the in-game tutorial">
  <img src="docs/screenshots/warships-tutorial.jpg" width="48%" alt="WarShips: the in-game tutorial">
</p>
<p align="center">
  <img src="docs/screenshots/caprace-aim.jpg" width="48%" alt="CapRace: aiming a flick, with the flight preview">
  <img src="docs/screenshots/caprace-tutorial.jpg" width="48%" alt="CapRace: the in-game tutorial">
</p>
<p align="center">
  <img src="docs/screenshots/magnets-tutorial.jpg" width="48%" alt="Magnets: the in-game tutorial with the map of safe spots">
  <img src="docs/screenshots/magnets-mobile.jpg" width="22%" alt="Magnets on a phone">
</p>

### Quick start (Windows)
1. Install **Node.js** 18 or newer (LTS) from <https://nodejs.org>.
2. Get the repository: `git clone https://github.com/YeezyBuck/Browser-Games.git` (or the ZIP from GitHub).
3. Open the folder of the game you want and double-click **`uruchom.bat`**. It checks for `cloudflared` (offering to install it if needed), starts the tunnel, then the game and the browser. Without the internet: `uruchom-bez-tunelu.bat`.
4. Create a game and send your opponent the link or show the QR code. When you are done, click **⏻ Quit game**.

On other systems: `cd WarShips` (or `cd Dots`, `cd CapRace`, `cd Magnets`, `cd Ludo`, `cd TicTacToe`), then `node server.js --tunnel --open`. Tic-tac-toe against the computer needs no server (the server is only for playing over the network). All the multiplayer games can run at the same time (different ports). Details and troubleshooting are in each game's instructions.

### How it is built
- The servers are plain Node.js (no `npm install`): static files, live state over SSE with a long-polling fallback (works through the tunnel), moves over POST. **The server is the referee**: it validates every move, and your opponent never receives data they should not know.
- Protections: 6-letter room codes with rate limits, per-IP request limits, a Content-Security-Policy, plain-text-only chat, and a shutdown endpoint reachable only from the local machine with a secret token. See [SECURITY.md](SECURITY.md).
- Every game has tests: `npm test` in its folder (WarShips: 10 computer-opponent tests and 85 server tests, Dots: 11 engine tests, 10 computer-opponent tests and 64 server tests, CapRace: 31 engine tests, 7 computer-opponent tests and 70 server tests, Magnets: 29 engine tests, 7 computer-opponent tests and 71 server tests, Ludo: 31 engine tests, 17 computer-opponent tests and 65 server tests, TicTacToe: 12 page tests and 46 server tests).

### Important
The games are meant for playing with friends: the server runs on your computer, and the "quick" Cloudflare tunnel is temporary and intended for testing. **They are not hardened for permanent public hosting** (there are no accounts; anyone who knows a room code can join as the second player).

### License
[MIT](LICENSE), Copyright (c) 2026 YeezyBuck. The bundled QR code library (`qrcode-generator`) has its own MIT license: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Bug reports and suggestions are welcome in the Issues tab; see [CONTRIBUTING.md](CONTRIBUTING.md), the [Code of Conduct](CODE_OF_CONDUCT.md) and [SECURITY.md](SECURITY.md) for reporting vulnerabilities.
