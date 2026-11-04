# 🐉 Chińczyk (Ludo) – gra dla 1–4 osób w przeglądarce

🇬🇧 [English version](README.md)

Klasyczny **Chińczyk** (Ludo) dla **od 2 do 4 graczy**: w sieci domowej albo **przez internet**, ze znajomymi, z **komputerem** albo w mieszanym składzie. Przy stole siedzi 2, 3 lub 4 graczy; każdy to człowiek albo komputer, więc **jedna osoba zagra sama z komputerami**, a w grze sieciowej do stołu może usiąść **do czterech ludzi** (wolne miejsca zajmą komputery). Gra ma wbudowany czat, kod QR do dołączania z telefonu, polski i angielski interfejs, azjatycką scenerię ze smokami, lampionami i pagodami, wesołą muzykę w stylu chińskim, dźwięki i fajerwerki dla zwycięzcy.

Nie wymaga instalowania żadnych bibliotek: wystarczy **Node.js**. Serwer jest „sędzią” gry: **sam rzuca kostką** i pilnuje wszystkich reguł, więc nikt nie może oszukać. Gra ma tę samą infrastrukturę co pozostałe gry w tym repozytorium (pokoje, tunel Cloudflare, czat, zabezpieczenia).

<p align="center">
  <img src="../docs/screenshots/ludo-play.jpg" width="42%" alt="Ludo: pionki, które mogą się ruszyć, podskakują, a cele są zaznaczone kółkami">
  <img src="../docs/screenshots/ludo-tutorial.jpg" width="42%" alt="Ludo: samouczek, krok o biciu">
  <img src="../docs/screenshots/ludo-mobile.jpg" width="20%" alt="Ludo na telefonie: plansza mieści się w oknie">
</p>

---

## Spis treści
1. [Zasady gry](#1-zasady-gry)
2. [Co jest potrzebne i instalacja](#2-co-jest-potrzebne-i-instalacja)
3. [Uruchomienie serwera](#3-uruchomienie-serwera)
4. [Jak zagrać – krok po kroku](#4-jak-zagrać--krok-po-kroku)
5. [Gra przez internet (tunel Cloudflare i kod QR)](#5-gra-przez-internet-tunel-cloudflare-i-kod-qr)
6. [Sterowanie i funkcje](#6-sterowanie-i-funkcje)
7. [Zatrzymanie serwera](#7-zatrzymanie-serwera)
8. [Rozwiązywanie problemów](#8-rozwiązywanie-problemów)
9. [Ustawienia i zabezpieczenia](#9-ustawienia-i-zabezpieczenia)
10. [Testy](#10-testy)
11. [Budowa projektu (dla programistów)](#11-budowa-projektu-dla-programistów)

---

## 1. Zasady gry

- Plansza ma kształt krzyża: **tor z 40 pól** dookoła, cztery **bazy** w rogach i cztery **domki** prowadzące do środka. Każdy gracz ma **cztery pionki** w swoim kolorze (**czerwony, niebieski, żółty, zielony**).
- **Miejsca przy stole.** Gra dla 2 osób sadza graczy naprzeciw siebie, dla 3 i 4 osób zajęte są kolejne rogi. Kolejka idzie **zgodnie z ruchem wskazówek zegara**; kto zaczyna, losuje serwer, a w rewanżu zaczyna następne miejsce.
- **Rzut.** Gracz rzuca kostką (rzuca ją serwer). **Szóstka** pozwala wyprowadzić pionek z bazy na pole startowe i zawsze daje **dodatkowy rzut**.
- **Trzy rzuty.** Gdy żaden Twój pionek nie jest na torze (wszystkie są w bazie albo zamknięte w domku), masz w kolejce **trzy rzuty** na szóstkę.
- **Ruch.** Wybranym pionkiem przechodzisz tyle pól, ile oczek. Nie wolno **stanąć na własnym pionku**, ale można go **przeskoczyć**. Gdy żadnym pionkiem nie da się ruszyć, kolejka przechodzi dalej (serwer sam pomija taki rzut po chwili).
- **Bicie.** Gdy staniesz **dokładnie** na polu z pionkiem przeciwnika, jego pionek wraca do bazy i znów potrzebuje szóstki. Bić można także na polach startowych; pionki w domku są bezpieczne. Przy tworzeniu gry możesz włączyć **bicie obowiązkowe** (gdy da się kogoś zbić, trzeba to zrobić).
- **Domek.** Po okrążeniu planszy (39 pól od pola startowego) pionek skręca do swojego domku (4 pola). Dalej niż ostatnie pole domku nie można iść, więc końcówkę trzeba wyrzucić **dokładnie**; na zajęte własne pole domku też nie wolno stanąć.
- **Wygrywa** ten, kto pierwszy wprowadzi do domku **wszystkie cztery** pionki.
- **Poddanie się.** Twoje pionki znikają ze stołu, a pozostali grają dalej (gdy zostaje jeden gracz, wygrywa). Jeśli poddadzą się wszyscy ludzie, a zostaje kilka komputerów, gra kończy się bez zwycięzcy.
- **Rozłączenie.** Gdy człowiek zniknie na dłużej niż ok. 20 s, jego ruchy robi komputer, dopóki nie wróci.
- Po grze można zagrać **rewanż** (zgadzają się wszyscy ludzie, komputery zawsze).

## 2. Co jest potrzebne i instalacja

| Element | Do czego | Obowiązkowe? |
|---|---|---|
| **Node.js 18 lub nowszy** | uruchamia serwer gry | tak |
| Nowoczesna przeglądarka (Chrome, Edge, Firefox, Safari, Brave) | gra działa w przeglądarce, u każdego gracza | tak |
| **cloudflared** (program Cloudflare) | tunel do gry przez internet | tylko do gry przez internet; **instalacja jest automatyczna** (zobacz rozdział 5) |

Konta (Cloudflare, GitHub itp.) nie są potrzebne. Gra działa na Windows, macOS i Linuksie; dołączone pliki `.bat` są dla Windows.

**Instalacja krok po kroku:**
1. Zainstaluj Node.js: pobierz wersję LTS z <https://nodejs.org> i zainstaluj z ustawieniami domyślnymi.
2. Sprawdź w terminalu: `node --version` (powinien pojawić się np. `v22.11.0`). Jeśli jest błąd „nie rozpoznano polecenia”, zamknij i otwórz terminal ponownie albo uruchom komputer ponownie.
3. Pobierz repozytorium: `git clone https://github.com/YeezyBuck/Browser-Games.git` (gra jest w folderze `Ludo`: `Browser-Games/Ludo`) albo pobierz ZIP z GitHuba i rozpakuj.

Samej gry nie trzeba instalować ani budować: nie ma `npm install`.

## 3. Uruchomienie serwera

Wybierz jedną z dróg. Po starcie w konsoli pojawi się adres gry. Domyślny port to **3500** (pozostałe gry używają 3000–3400, więc wszystkie mogą działać jednocześnie).

### Windows – dwuklik (najłatwiej)
- **`uruchom.bat`** (główny): sprawdza cloudflared (w razie potrzeby proponuje instalację), uruchamia tunel, potem grę i przeglądarkę. Gra działa w sieci domowej **i przez internet**.
- **`uruchom-bez-tunelu.bat`**: tylko sieć domowa (bez cloudflared, bez linku i kodu QR do gry przez internet). Do gry samemu z komputerami tunel nie jest potrzebny.

Otworzy się okno konsoli: **nie zamykaj go podczas gry**. Strona gry otworzy się sama w przeglądarce (`http://localhost:3500`). Na koniec użyj przycisku **⏻ Zamknij grę** (zobacz [rozdział 7](#7-zatrzymanie-serwera)).

### Terminal (Windows, macOS, Linux)
```
cd Ludo
node server.js            # tylko sieć domowa
node server.js --tunnel   # z tunelem Cloudflare (gra przez internet)
node server.js --open     # dodatkowo otwórz grę w przeglądarce
```
Skróty `npm`: `npm start` (z tunelem i przeglądarką, jak `uruchom.bat`) i `npm run local` (bez tunelu). Inny port: `PORT=3600 node server.js` (PowerShell: `$env:PORT=3600; node server.js`).

## 4. Jak zagrać – krok po kroku

### Sam z komputerami
1. Otwórz stronę gry (`http://localhost:3500`) i, jeśli chcesz, wybierz język przyciskami **Polski / English**.
2. W panelu **Nowa gra** wybierz **liczbę graczy przy stole** (2, 3 lub 4), zostaw **W tym ludzi: Tylko ja**, wybierz **poziom komputerów** (łatwy albo trudny) i kliknij **Zagraj**. Gra startuje od razu: nie ma kodu, linku, kodu QR ani czatu.

### Ze znajomymi przez sieć
1. W panelu **Nowa gra** ustaw **liczbę graczy** i **ilu z nich to ludzie** (np. 4 graczy, z czego 3 ludzi: czwarte miejsce zajmie komputer). Kliknij **Utwórz grę**.
2. Pojawi się **6-literowy kod gry** i gotowe linki do przekazania znajomym (🌐 przez internet razem z kodem QR, 🏠 w sieci domowej). Wyślij odpowiedni link (**Kopiuj**) i poczekaj, aż wszyscy dołączą; gra startuje, gdy zasiądzie ostatni człowiek.
3. Znajomi otwierają link (kod wpisze się sam) albo wpisują kod w polu **Dołącz do gry**. Telefonem można zeskanować kod QR.

### Rozgrywka
1. U góry widzisz karty graczy (kolor, kto to jest: **Ty**, **Gracz N** albo **Komputer N**, liczba pionków w domku); świecąca karta pokazuje, **czyja jest kolej**.
2. W swojej kolejce kliknij **🎲 Rzuć kostką** (albo naciśnij **spację**). Kostka się toczy, a serwer losuje wynik.
3. Pionki, którymi możesz się ruszyć, **podskakują i świecą**, a ich miejsca docelowe są zaznaczone kółkami. **Kliknij pionek** (albo jego pole docelowe).
4. Pionek przeskakuje po polach. Przy biciu zobaczysz iskry i usłyszysz gong, a pionek rywala poleci do bazy. Szóstka daje dodatkowy rzut.
5. Wygrywa pierwszy gracz, który ma w domku wszystkie cztery pionki. Zwycięzca dostaje **fajerwerki** (przycisk 🎆 powtarza pokaz). **Zagraj ponownie** zaczyna rewanż.

## 5. Gra przez internet (tunel Cloudflare i kod QR)

Gdy znajomi są poza Twoją siecią domową, użyj tunelu. Nie trzeba konta ani ustawiania routera.

**Automatyczna instalacja cloudflared.** Przy starcie z tunelem (`uruchom.bat`, `npm start`) serwer sprawdza, czy cloudflared jest zainstalowany. Jeśli go nie ma, proponuje instalację (Windows: `winget`, macOS: `brew`) i pyta w konsoli (Enter = tak). Przy fladze `--yes` (albo `CLOUDFLARED_AUTO_INSTALL=1`) instaluje bez pytania. Bez interaktywnej konsoli (serwer w tle) sam niczego nie instaluje. Ręcznie: `winget install Cloudflare.cloudflared`, `brew install cloudflared` albo instrukcja pod <https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/>.

**Kolejność startu:** `[1/3]` sprawdzenie cloudflared, `[2/3]` tunel i jego adres, `[3/3]` gra i przeglądarka. Jeśli tunel nie wystartuje, gra uruchomi się w sieci domowej, a konsola pokaże powód.

W oczekiwaniu na graczy gra pokazuje, **który adres komu przekazać**: 🌐 adres tunelu (`https://….trycloudflare.com/?room=KOD`) razem z **kodem QR**, który można zeskanować telefonem, oraz 🏠 adres sieci domowej.

Dobrze wiedzieć: adres tunelu jest **tymczasowy** (zmienia się przy każdym uruchomieniu), a komputer z serwerem musi być **włączony**. Darmowy tunel nie przepuszcza strumienia na żywo (SSE), więc po ok. 3 s gra **sama przełącza się na zapasowy transport** (long-polling), co jest niewidoczne dla graczy. Każdy, kto zna link **i** kod, może dołączyć, dopóki przy stole jest wolne miejsce dla człowieka.

## 6. Sterowanie i funkcje

| Funkcja | Jak |
|---|---|
| Rzut kostką | przycisk **🎲 Rzuć kostką** albo spacja, w swojej kolejce |
| Ruch pionkiem | kliknięcie (albo dotknięcie) pionka, który podskakuje, albo jego pola docelowego |
| Poddanie się | **Poddaj się** (z potwierdzeniem) |
| Rewanż | **Zagraj ponownie** po końcu gry |
| Zmiana języka | przyciski **Polski / English** u góry (zapamiętywane) |
| Samouczek | przycisk **❓ Jak grać** u góry; otwiera się też sam przy pierwszej wizycie. Siedem krótkich kroków z animacjami (cel, wyjście z bazy, ruch, bicie, domek, szóstki i trzy rzuty, jak zagrać), po polsku i angielsku; działają strzałki i Esc |
| Komputery | **W tym ludzi** mniej niż liczba graczy; poziom **Łatwy** albo **Trudny**; komputer chwilę „myśli” przed każdym rzutem i ruchem |
| Bicie obowiązkowe | pole wyboru przy tworzeniu gry |
| Czat | przycisk 💬 w lewym dolnym rogu, gdy przy stole jest co najmniej dwoje ludzi; Enter wysyła, Esc zamyka; do 200 znaków |
| Muzyka / efekty | przyciski 🎵 / 🔊 (zapamiętywane); dźwięki: kostka, kroki, bicie (gong), domek, Twoja kolej, koniec gry |
| Kopiowanie linku | **Kopiuj** w panelu oczekiwania albo **Kopiuj link** u góry |
| Zamknięcie gry | **⏻ Zamknij grę** (tylko w przeglądarce na komputerze z serwerem) |
| Odświeżenie strony | nie wyrzuca z gry: sesja jest zapamiętana w karcie |

Animacje (tło, smoki, efekty, fajerwerki) są ograniczone, jeśli system ma włączone „ogranicz ruch”. Plansza dopasowuje się do szerokości i wysokości okna, także na telefonie.

## 7. Zatrzymanie serwera

- **Najłatwiej:** kliknij **⏻ Zamknij grę** u góry strony (na komputerze, na którym działa serwer) i potwierdź. Serwer i tunel się wyłączą, okno konsoli zamknie się samo, karta przeglądarki też spróbuje się zamknąć (Chrome/Edge/Brave zwykle to robią dla kart otwartych przez `.bat`, Firefox i Safari zwykle nie), a pozostali gracze zobaczą komunikat „Gra została zamknięta”.
- Alternatywnie w oknie konsoli naciśnij **Ctrl+C**.
- Zatrzymanie serwera **kończy wszystkie trwające gry** (pokoje są tylko w pamięci).

## 8. Rozwiązywanie problemów

| Problem | Rozwiązanie |
|---|---|
| `node` nie jest rozpoznawany | Zainstaluj Node.js, otwórz **nowy** terminal lub uruchom komputer ponownie. |
| `Port 3500 jest zajęty` (`EADDRINUSE`) | Gra już działa albo inny program zajmuje port. Zamknij ją (**⏻ Zamknij grę**) albo użyj innego portu: `PORT=3600 node server.js`. |
| Znajomy w domu nie może otworzyć adresu | Użyj adresu „w sieci lokalnej”, nie `localhost`; oba urządzenia w tej samej sieci; przy pytaniu zapory Windows zezwól Node.js w sieci prywatnej. |
| Brak adresu „w internecie” i kodu QR | Serwer działa bez tunelu: zamknij grę i uruchom **`uruchom.bat`** / `npm start`. Panel podpowiada, co zrobić. |
| „Nie znaleziono programu cloudflared” | Zgódź się na instalację przy starcie albo zainstaluj ręcznie (rozdz. 5). |
| Nie mogę ruszyć żadnym pionkiem | Po rzucie bez ruchu serwer sam pomija kolejkę. Z bazy wychodzi się tylko szóstką; na własny pionek stawać nie wolno; w domku ostatnie oczka trzeba wyrzucić dokładnie. |
| „Ta gra już nie istnieje” | Serwer był restartowany (pokoje są w pamięci) albo pokój wygasł po 3 h bezczynności. Utwórz nową grę. |
| Brak dźwięku/muzyki | Kliknij cokolwiek na stronie (przeglądarki blokują dźwięk do pierwszej interakcji) i sprawdź 🎵 i 🔊. |
| Strona wygląda po staremu po aktualizacji | Odśwież bez pamięci podręcznej: **Ctrl+F5**. |
| „Zbyt wiele żądań” | Zadziałał limit zabezpieczeń. Odczekaj chwilę. |

## 9. Ustawienia i zabezpieczenia

| Ustawienie | Działanie |
|---|---|
| `PORT` | port serwera (domyślnie 3500) |
| `--tunnel` / `TUNNEL=1` | uruchom tunel Cloudflare |
| `--open` / `OPEN_BROWSER=1` | po starcie otwórz grę w przeglądarce |
| `--yes` / `CLOUDFLARED_AUTO_INSTALL=1` | zainstaluj cloudflared bez pytania |
| `CLOUDFLARED` | pełna ścieżka do programu `cloudflared` |

Limity zmienisz w obiekcie `LIMITS` w `server.js`.

- **Serwer rzuca kostką i rozstrzyga o wszystkim:** wynik rzutu losuje serwer (`crypto.randomInt`), a każdy ruch jest sprawdzany przez silnik gry; klient niczego nie może oszukać (nie może ani wybrać wyniku, ani ruszyć nielegalnie).
- **Komputer gra według tych samych zasad:** działa na serwerze, rzuca i rusza tymi samymi funkcjami co człowiek, a widzi tylko pozycje pionków. Jego token nigdy nie trafia do przeglądarki.
- **Kod pokoju 6-literowy**, limit prób dołączenia (12/min na IP), limit zakładania pokoi (10/10 min na IP), max 300 pokoi, limit żądań (600/min na IP), limit rzutów i ruchów (8/s na gracza), limit połączeń na żywo; pokoje wygasają po 3 h bezczynności.
- **Czat:** do 200 znaków, 6 wiadomości na 10 s, tylko zwykły tekst (bez HTML), usuwane znaki sterujące i niewidoczne.
- **Nagłówki bezpieczeństwa:** Content-Security-Policy (tylko własne skrypty), `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`.
- **Za tunelem** prawdziwy adres klienta jest brany z nagłówka Cloudflare tylko dla połączeń z tego komputera; adresy sieci domowej widzi tylko gospodarz.
- **Przycisk zamykania:** żądanie wyłączenia przyjmowane tylko z komputera z serwerem, z tajnym tokenem widocznym wyłącznie dla lokalnej przeglądarki i tylko ze strony samej gry.
- **Brak kont i haseł:** kto zna kod pokoju, może zająć wolne miejsce człowieka. Nie wystawiaj gry do internetu inaczej niż przez tunel (HTTPS).

## 10. Testy

```
cd Ludo
npm test                 # = node engine.test.js && node bot.test.js && node test.js
```
- `engine.test.js` (31 testów): geometria planszy (tor zamknięty, domki i bazy), wyjście z bazy tylko na szóstkę, ruch, bicie (także na polu startowym), bicie obowiązkowe, domek i dokładne oczka, trzy rzuty, dodatkowy rzut po szóstce, wygrana, poddanie się oraz 120 losowych partii (2–4 graczy) ze sprawdzaniem niezmienników.
- `bot.test.js` (17 testów): przeciwnik komputerowy: każdy wybór to dozwolony ruch, szybkość, trudny bije, wprowadza do domku, ucieka spod bicia i nie wchodzi pod bicie, łatwy gra częściowo losowo, trudny wygrywa z łatwym w 74% partii (kostka sama dałaby 50%), przy czterech graczach jeden trudny przeciw trzem łatwym wygrywa w 36% partii (przy równych szansach 25%), determinizm.
- `test.js` (65 testów): serwer przez HTTP: tworzenie stołów dla 2–4 graczy (także z samymi komputerami), dołączanie ludzi, rzut i ruch z walidacją, bicie, brak ruchu (pominięcie i trzy próby), wygrana, rewanż, poddanie się, komputery grające same (w tym pełna partia człowieka z trzema komputerami), przejęcie ruchów przez komputer przy rozłączeniu, long-polling, czat, limity, zabezpieczenia, zamykanie oraz tłumaczenia i samouczek.

## 11. Budowa projektu (dla programistów)

```
Ludo/
├── bot.js                 przeciwnik komputerowy (po stronie serwera): ocena ruchów w "oczkach" (bicie, domek, wyjście z bazy, ryzyko)
├── bot.test.js            testy przeciwnika komputerowego
├── engine.test.js         testy silnika
├── server.js              serwer HTTP: stoły, kostka, kolejka, komputery, limity, tunel, zamykanie (bez zależności)
├── test.js                test integracyjny serwera
├── package.json           skrypty: start, local, test
├── uruchom.bat            główny start (Windows): cloudflared → tunel → gra → przeglądarka
├── uruchom-bez-tunelu.bat start bez tunelu, tylko sieć domowa (Windows)
└── public/                pliki przeglądarkowe
    ├── engine.js          silnik gry (czyste funkcje) współdzielony przez serwer i przeglądarkę: plansza, ruchy, bicie, kolejność rzutów
    ├── index.html, style.css
    ├── app.js             logika klienta: ekrany, transport, czat, kolejka animacji zdarzeń, dźwięki gry
    ├── board.js           plansza i kostka na canvasie: rysowanie, pionki, animacje ruchu i bicia, kliknięcia
    ├── dragon.js          smok chiński rysowany krzywymi (ciało z łuskami, głowa z wąsami i rogami)
    ├── scene.js           tło: zmierzch, góry, pagody, księżyc, lampiony, płatki wiśni i przelatujący smok
    ├── i18n.js            tłumaczenia PL/EN
    ├── tutorial.js        samouczek w grze: kroki i animacje
    ├── music.js           wesoła muzyka w stylu chińskim (pentatonika, szarpane struny, flet, taiko, gong), generowana na bieżąco
    ├── fireworks.js       fajerwerki zwycięzcy
    └── vendor/qrcode.js   generator kodów QR (qrcode-generator, MIT, bez zmian)
```

**Silnik (`public/engine.js`).** Pionek ma „postęp” `p`: `-1` baza, `0..39` tor (0 to pole startowe gracza), `40..43` domek. Tor ma 40 pól na siatce 11×11, a miejsca przy stole mają pola startowe co 10 pól (0, 10, 20, 30). Funkcje: `legalMoves` (dozwolone ruchy z listą zbitych pionków), `rollDice`, `applyMove`, `pass` (brak ruchu: kolejny z trzech rzutów albo następny gracz), `resign`. Ten sam plik ładuje przeglądarka, żeby znać współrzędne pól; nie zawiera niczego tajnego (kostkę losuje serwer).

**Przeciwnik komputerowy (`bot.js`).** Komputer wybiera tylko pionek (kostką rzuca serwer). Poziom **trudny** ocenia każdy dozwolony ruch w „oczkach”: bicie (wartość zbitego pionka to jego postęp plus ok. 25 oczek za konieczność ponownego wyjścia szóstką), wyjście z bazy, wejście do domku, zwykły postęp, minus oczekiwana strata z powodu zagrożenia własnych pionków (prawdopodobieństwo, że rywal za nimi trafi je rzutem 1–6), plus niewielka premia za ustawienie się tuż za pionkiem rywala. Poziom **łatwy** w ok. 40% ruchów gra losowo, a w pozostałych bierze bicie, domek albo wyjście z bazy, jeśli się trafia, i nie patrzy na zagrożenie. Komputer czeka chwilę („myśli”) przed rzutem i ruchem.

**Jak to działa.** Serwer trzyma stan stołów w pamięci. Klient wysyła rzuty i ruchy zwykłymi żądaniami POST i odbiera zmiany strumieniem **SSE** (a gdy strumień nie dociera, np. przez tunel, przełącza się na **long-polling**). Razem ze stanem serwer wysyła ostatnie zdarzenia (`roll`, `move`, `pass`, `resign`) z rosnącymi numerami; klient odtwarza je po kolei (kostka, hopki pionka, bicie), a po ich zakończeniu pokazuje stan z serwera. Jeden timer na stół wykonuje to, co „należne”: ruch i rzut komputera, pominięcie rzutu bez ruchu oraz ruchy człowieka, który zniknął.

**Interfejs HTTP:**

| Metoda i adres | Opis |
|---|---|
| `POST /api/create` (`{players: 2-4, humans: 1..players, level: easy/hard, capture: bool}`), `/api/join` | założenie stołu i dołączenie (kod → token gracza) |
| `POST /api/roll` | rzut kostką (wynik losuje serwer) |
| `POST /api/move` (`{pawn: 0-3}`) | ruch pionkiem |
| `POST /api/resign`, `/api/rematch` | poddanie, rewanż |
| `POST /api/chat` | wiadomość czatu |
| `POST /api/shutdown` | wyłączenie serwera i tunelu (tylko z lokalnego komputera, z tajnym tokenem) |
| `GET /api/events` / `/api/poll` / `/api/state` | stan na żywo (SSE) / zapasowy long-polling / jednorazowy odczyt |
| `GET /api/info` | adres tunelu, adresy sieci lokalnej, token zamykania (tylko dla lokalnej przeglądarki) |

Błędy mają postać `{ "code": "…", "error": "…" }`; klient tłumaczy kod na wybrany język.

## Licencja

Projekt jest udostępniony na licencji **MIT** (zobacz [LICENSE](../LICENSE)). Dołączona biblioteka kodów QR ma własną licencję MIT: zobacz [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).
