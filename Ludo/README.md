# 🐉 Ludo (Chińczyk) – a game for 1–4 players in the browser

🇵🇱 [Wersja polska](README.pl.md)

The classic **Ludo** (called *Chińczyk*, “the Chinese”, in Polish) for **2 to 4 players**: on your home network or **over the internet**, with friends, against **computers**, or in a mix. 2, 3 or 4 players sit at the table; each one is a person or a computer, so **a single person can play alone against computers**, and in a network game **up to four people** can sit down together (empty seats are taken by computers). The game has a built-in chat, a QR code for joining from a phone, Polish and English interface, an Asian setting with dragons, lanterns and pagodas, cheerful Chinese-style music, sound effects and fireworks for the winner.

No libraries to install: all you need is **Node.js**. The server is the game's “referee”: it **rolls the dice itself** and enforces every rule, so nobody can cheat. The game shares its infrastructure with the other games in this repository (rooms, Cloudflare tunnel, chat, safeguards).

<p align="center">
  <img src="../docs/screenshots/ludo-play.jpg" width="42%" alt="Ludo: pawns that can move bounce, and their targets are marked with circles">
  <img src="../docs/screenshots/ludo-tutorial.jpg" width="42%" alt="Ludo: the in-game tutorial, the capturing step">
  <img src="../docs/screenshots/ludo-mobile.jpg" width="20%" alt="Ludo on a phone: the board fits the window">
</p>

---

## Contents
1. [Rules](#1-rules)
2. [Requirements and installation](#2-requirements-and-installation)
3. [Starting the server](#3-starting-the-server)
4. [How to play, step by step](#4-how-to-play-step-by-step)
5. [Playing over the internet (Cloudflare tunnel and QR code)](#5-playing-over-the-internet-cloudflare-tunnel-and-qr-code)
6. [Controls and features](#6-controls-and-features)
7. [Stopping the server](#7-stopping-the-server)
8. [Troubleshooting](#8-troubleshooting)
9. [Settings and security](#9-settings-and-security)
10. [Tests](#10-tests)
11. [Project structure (for developers)](#11-project-structure-for-developers)

---

## 1. Rules

- The board is a cross: a **track of 40 squares** around the edge, four **bases** in the corners and four **home stretches** leading to the middle. Every player has **four pawns** in their colour (**red, blue, yellow, green**).
- **Seats.** A 2-player game seats the players opposite each other; 3 and 4 players take consecutive corners. Turns go **clockwise**; the server picks who starts at random, and in a rematch the next seat starts.
- **Rolling.** A player rolls the dice (the server rolls them). A **six** lets you bring a pawn out of the base onto your start square and always gives an **extra roll**.
- **Three tries.** When none of your pawns is on the track (all in the base or locked in the home stretch), you get **three rolls** per turn to throw a six.
- **Moving.** The chosen pawn moves as many squares as the dice shows. You may not **land on your own pawn**, but you may **jump over** it. If no pawn can move, the turn passes on (the server skips such a roll by itself after a moment).
- **Capturing.** If you land **exactly** on an opponent's pawn, it goes back to its base and needs a six again. Start squares can be captured on too; pawns in the home stretch are safe. When creating a game you can turn on **compulsory capture** (if you can capture, you must).
- **Home.** After going around the board (39 squares from the start square) a pawn turns into its home stretch (4 squares). You cannot go beyond the last home square, so the final pips must be thrown **exactly**; you cannot land on your own occupied home square either.
- **The winner** is the first player to bring **all four** pawns home.
- **Resigning.** Your pawns leave the table and the others play on (with one player left, they win). If all people resign and several computers remain, the game ends without a winner.
- **Disconnecting.** If a person is gone for more than about 20 s, a computer plays their moves until they return.
- After a game you can play a **rematch** (all people must agree; computers always do).

## 2. Requirements and installation

| Item | Used for | Required? |
|---|---|---|
| **Node.js 18 or newer** | runs the game server | yes |
| A modern browser (Chrome, Edge, Firefox, Safari, Brave) | the game runs in the browser, for every player | yes |
| **cloudflared** (Cloudflare's program) | the tunnel for internet play | only for internet play; **installation is automatic** (see section 5) |

No accounts (Cloudflare, GitHub, etc.) are needed. The game works on Windows, macOS and Linux; the included `.bat` files are for Windows.

**Step by step:**
1. Install Node.js: download the LTS version from <https://nodejs.org> and install it with the default settings.
2. Check in a terminal: `node --version` (you should see e.g. `v22.11.0`). If you get “command not recognised”, close and reopen the terminal or restart the computer.
3. Get the repository: `git clone https://github.com/YeezyBuck/Browser-Games.git` (the game is in the `Ludo` folder: `Browser-Games/Ludo`) or download the ZIP from GitHub and unpack it.

There is nothing to install or build for the game itself: no `npm install`.

## 3. Starting the server

Choose one way. After it starts, the console prints the game address. The default port is **3500** (the other games use 3000–3400, so they can all run at the same time).

### Windows – double-click (easiest)
- **`uruchom.bat`** (main): checks cloudflared (offers to install it if needed), starts the tunnel, then the game and the browser. The game works on your home network **and over the internet**.
- **`uruchom-bez-tunelu.bat`**: home network only (no cloudflared, no link or QR code for internet play). The tunnel is not needed for playing alone against computers.

A console window opens: **do not close it while playing**. The game page opens in your browser by itself (`http://localhost:3500`). When you are done use the **⏻ Quit game** button (see [section 7](#7-stopping-the-server)).

### Terminal (Windows, macOS, Linux)
```
cd Ludo
node server.js            # home network only
node server.js --tunnel   # with the Cloudflare tunnel (internet play)
node server.js --open     # also open the game in the browser
```
`npm` shortcuts: `npm start` (with tunnel and browser, like `uruchom.bat`) and `npm run local` (no tunnel). Another port: `PORT=3600 node server.js` (PowerShell: `$env:PORT=3600; node server.js`).

## 4. How to play, step by step

### Alone against computers
1. Open the game page (`http://localhost:3500`) and, if you like, pick a language with the **Polski / English** buttons.
2. In the **New game** panel choose the **number of players at the table** (2, 3 or 4), keep **Of them people: Only me**, choose the **computer level** (easy or hard) and click **Play**. The game starts at once: no code, link, QR code or chat.

### With friends over the network
1. In the **New game** panel set the **number of players** and **how many of them are people** (e.g. 4 players of whom 3 are people: a computer takes the fourth seat). Click **Create game**.
2. A **6-letter game code** and ready-made links appear (🌐 over the internet, with a QR code; 🏠 on the home network). Send your friends the right link (**Copy**) and wait for everyone to join; the game starts when the last person sits down.
3. Friends open the link (the code fills in by itself) or type the code into **Join a game**. With a phone you can scan the QR code.

### Playing
1. The cards at the top show the players (colour, who it is: **You**, **Player N** or **Computer N**, pawns at home); the glowing card shows **whose turn** it is.
2. On your turn click **🎲 Roll the dice** (or press **Space**). The dice tumble and the server picks the result.
3. Pawns you can move **bounce and glow**, and their target squares are marked with circles. **Click a pawn** (or its target square).
4. The pawn hops along the squares. A capture shows sparks and sounds a gong, and the enemy pawn flies back to its base. A six gives an extra roll.
5. The first player with all four pawns at home wins. The winner gets **fireworks** (the 🎆 button repeats the show). **Play again** starts a rematch.

## 5. Playing over the internet (Cloudflare tunnel and QR code)

When your friends are outside your home network, use the tunnel. No account or router setup is needed.

**Automatic cloudflared installation.** When started with the tunnel (`uruchom.bat`, `npm start`) the server checks whether cloudflared is installed. If not, it offers to install it (Windows: `winget`, macOS: `brew`) and asks in the console (Enter = yes). With the `--yes` flag (or `CLOUDFLARED_AUTO_INSTALL=1`) it installs without asking. Without an interactive console (server in the background) it never installs anything by itself. Manually: `winget install Cloudflare.cloudflared`, `brew install cloudflared`, or the instructions at <https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/>.

**Start order:** `[1/3]` cloudflared check, `[2/3]` tunnel and its address, `[3/3]` the game and the browser. If the tunnel fails to start, the game starts on the home network and the console shows why.

While waiting for players, the game shows **which address to give to whom**: 🌐 the tunnel address (`https://….trycloudflare.com/?room=CODE`) together with a **QR code** to scan with a phone, and 🏠 the home-network address.

Good to know: the tunnel address is **temporary** (it changes with every start) and the computer with the server must be **switched on**. The free tunnel does not let the live stream (SSE) through, so after about 3 s the game **switches to a fallback transport** (long polling) by itself, which players do not notice. Anyone who knows the link **and** the code can join as long as a seat for a person is free.

## 6. Controls and features

| Feature | How |
|---|---|
| Rolling the dice | the **🎲 Roll the dice** button or Space, on your turn |
| Moving a pawn | click (or tap) a bouncing pawn or its target square |
| Resigning | **Resign** (with confirmation) |
| Rematch | **Play again** after the game ends |
| Language | **Polski / English** buttons at the top (remembered) |
| Tutorial | the **❓ How to play** button at the top; it also opens by itself on the first visit. Seven short animated steps (goal, leaving the base, moving, capturing, home, sixes and three tries, how to play), in Polish and English; arrow keys and Esc work |
| Computers | **Of them people** lower than the number of players; **Easy** or **Hard** level; a computer “thinks” for a moment before each roll and move |
| Compulsory capture | a checkbox when creating a game |
| Chat | the 💬 button bottom left, when at least two people sit at the table; Enter sends, Esc closes; up to 200 characters |
| Music / effects | the 🎵 / 🔊 buttons (remembered); sounds: dice, steps, capture (gong), home, your turn, end of game |
| Copying the link | **Copy** in the waiting panel or **Copy link** at the top |
| Quitting | **⏻ Quit game** (only in the browser on the computer running the server) |
| Reloading the page | does not drop you from the game: the session is remembered in the tab |

Animations (background, dragons, effects, fireworks) are reduced if your system has “reduce motion” enabled. The board fits the window width and height, on a phone as well.

## 7. Stopping the server

- **Easiest:** click **⏻ Quit game** at the top of the page (on the computer running the server) and confirm. The server and tunnel shut down, the console window closes by itself, the browser tab also tries to close (Chrome/Edge/Brave usually manage it for tabs opened by the `.bat`, Firefox and Safari usually do not), and the other players see “The game has been closed”.
- Alternatively press **Ctrl+C** in the console window.
- Stopping the server **ends all games in progress** (rooms live only in memory).

## 8. Troubleshooting

| Problem | Fix |
|---|---|
| `node` is not recognised | Install Node.js, open a **new** terminal or restart the computer. |
| `Port 3500 is in use` (`EADDRINUSE`) | The game is already running or another program holds the port. Close it (**⏻ Quit game**) or use another port: `PORT=3600 node server.js`. |
| A friend at home cannot open the address | Use the “same network” address, not `localhost`; both devices on the same network; when the Windows firewall asks, allow Node.js on private networks. |
| No “internet” address or QR code | The server runs without a tunnel: quit the game and start **`uruchom.bat`** / `npm start`. The panel tells you what to do. |
| “cloudflared was not found” | Agree to the installation at start-up or install it manually (section 5). |
| I cannot move any pawn | After a roll with no move the server skips the turn by itself. You leave the base only on a six; you may not land on your own pawn; in the home stretch the last pips must be exact. |
| “That game no longer exists” | The server was restarted (rooms live in memory) or the room expired after 3 h of inactivity. Create a new game. |
| No sound/music | Click anywhere on the page (browsers block audio until the first interaction) and check 🎵 and 🔊. |
| The page looks old after an update | Reload without cache: **Ctrl+F5**. |
| “Too many requests” | A safeguard limit kicked in. Wait a moment. |

## 9. Settings and security

| Setting | Effect |
|---|---|
| `PORT` | server port (default 3500) |
| `--tunnel` / `TUNNEL=1` | start the Cloudflare tunnel |
| `--open` / `OPEN_BROWSER=1` | open the game in the browser after start |
| `--yes` / `CLOUDFLARED_AUTO_INSTALL=1` | install cloudflared without asking |
| `CLOUDFLARED` | full path to the `cloudflared` program |

You can change the limits in the `LIMITS` object in `server.js`.

- **The server rolls the dice and decides everything:** the dice result is drawn by the server (`crypto.randomInt`) and every move is checked by the game engine; a client cannot cheat (it can neither choose the result nor make an illegal move).
- **The computer plays by the same rules:** it runs on the server, rolls and moves through the same functions as a human and sees only the pawn positions. Its token never reaches the browser.
- **6-letter room code**, a limit on join attempts (12/min per IP), on creating rooms (10 per 10 min per IP), max 300 rooms, a request limit (600/min per IP), a limit on rolls and moves (8/s per player), a limit on live connections; rooms expire after 3 h of inactivity.
- **Chat:** up to 200 characters, 6 messages per 10 s, plain text only (no HTML), control and invisible characters stripped.
- **Security headers:** Content-Security-Policy (own scripts only), `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`.
- **Behind the tunnel** the real client address is taken from the Cloudflare header only for connections from this computer; home-network addresses are shown only to the host.
- **The quit button:** a shutdown request is accepted only from the computer running the server, with a secret token visible only to the local browser, and only from the game's own page.
- **No accounts or passwords:** whoever knows the room code can take a free seat for a person. Do not expose the game to the internet other than through the tunnel (HTTPS).

## 10. Tests

```
cd Ludo
npm test                 # = node engine.test.js && node bot.test.js && node test.js
```
- `engine.test.js` (31 tests): board geometry (closed track, home stretches and bases), leaving the base only on a six, moving, capturing (also on a start square), compulsory capture, home and exact pips, three tries, the extra roll after a six, winning, resigning, and 120 random games (2–4 players) with invariant checks.
- `bot.test.js` (17 tests): the computer opponent: every choice is a legal move, speed, hard captures, brings pawns home, flees from capture and does not step into capture, easy plays partly at random, hard beats easy in 74% of games (dice alone would give 50%), with four players one hard against three easy wins 36% of games (25% if equal), determinism.
- `test.js` (65 tests): the server over HTTP: creating tables for 2–4 players (also with computers only), people joining, rolling and moving with validation, capturing, no move (skipping and three tries), winning, rematch, resigning, computers playing by themselves (including a full game of a human with three computers), a computer taking over a disconnected person's moves, long polling, chat, limits, safeguards, shutdown, plus translations and tutorial.

## 11. Project structure (for developers)

```
Ludo/
├── bot.js                 the computer opponent (server side): moves scored in "pips" (capture, home, leaving the base, risk)
├── bot.test.js            computer opponent tests
├── engine.test.js         engine tests
├── server.js              HTTP server: tables, dice, turns, computers, limits, tunnel, shutdown (no dependencies)
├── test.js                server integration test
├── package.json           scripts: start, local, test
├── uruchom.bat            main start (Windows): cloudflared → tunnel → game → browser
├── uruchom-bez-tunelu.bat start without a tunnel, home network only (Windows)
└── public/                browser files
    ├── engine.js          game engine (pure functions) shared by the server and the browser: board, moves, capturing, roll order
    ├── index.html, style.css
    ├── app.js             client logic: screens, transport, chat, event animation queue, game sounds
    ├── board.js           board and dice on canvas: drawing, pawns, move and capture animations, clicks
    ├── dragon.js          Chinese dragon drawn with curves (scaly body, head with whiskers and horns)
    ├── scene.js           background: dusk, mountains, pagodas, moon, lanterns, cherry petals and a flying dragon
    ├── i18n.js            PL/EN translations
    ├── tutorial.js        in-game tutorial: steps and animations
    ├── music.js           cheerful Chinese-style music (pentatonic, plucked strings, flute, taiko, gong), generated on the fly
    ├── fireworks.js       fireworks for the winner
    └── vendor/qrcode.js   QR code generator (qrcode-generator, MIT, unmodified)
```

**The engine (`public/engine.js`).** A pawn has a “progress” `p`: `-1` base, `0..39` track (0 is the player's start square), `40..43` home stretch. The track has 40 squares on an 11×11 grid and the seats' start squares are 10 apart (0, 10, 20, 30). Functions: `legalMoves` (legal moves with the list of captured pawns), `rollDice`, `applyMove`, `pass` (no move: the next of three rolls or the next player), `resign`. The browser loads the same file to know the square coordinates; it contains nothing secret (the server rolls the dice).

**The computer opponent (`bot.js`).** The computer only chooses a pawn (the server rolls the dice). The **hard** level scores each legal move in “pips”: capture (the value of the captured pawn is its progress plus about 25 pips for having to leave the base with a six again), leaving the base, entering the home stretch, plain progress, minus the expected loss from threats to its own pawns (the probability that an enemy behind them hits them with a roll of 1–6), plus a small bonus for stopping right behind an enemy pawn. The **easy** level plays randomly in about 40% of moves and otherwise takes a capture, a home entry or leaving the base when one comes up, ignoring threats. The computer waits a moment (“thinks”) before each roll and move.

**How it works.** The server keeps table state in memory. The client sends rolls and moves as plain POST requests and receives changes over **SSE** (or, when the stream does not get through, e.g. via the tunnel, switches to **long polling**). With the state the server sends the latest events (`roll`, `move`, `pass`, `resign`) with increasing numbers; the client plays them back in order (dice, pawn hops, capture) and then shows the state from the server. One timer per table does what is “due”: a computer's roll and move, skipping a roll with no move, and the moves of a person who has gone away.

**HTTP interface:**

| Method and address | Description |
|---|---|
| `POST /api/create` (`{players: 2-4, humans: 1..players, level: easy/hard, capture: bool}`), `/api/join` | creating a table and joining (code → player token) |
| `POST /api/roll` | rolling the dice (the server draws the result) |
| `POST /api/move` (`{pawn: 0-3}`) | moving a pawn |
| `POST /api/resign`, `/api/rematch` | resigning, rematch |
| `POST /api/chat` | a chat message |
| `POST /api/shutdown` | shutting down the server and tunnel (only from the local computer, with a secret token) |
| `GET /api/events` / `/api/poll` / `/api/state` | live state (SSE) / fallback long polling / one-off read |
| `GET /api/info` | tunnel address, home-network addresses, shutdown token (only for the local browser) |

Errors look like `{ "code": "…", "error": "…" }`; the client translates the code into the chosen language.

## Licence

The project is released under the **MIT** licence (see [LICENSE](../LICENSE)). The bundled QR code library has its own MIT licence: see [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).
