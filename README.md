# Hódító

Magyar kvíz- és hódítójáték tévére és telefonokra, 2–4 játékosnak. A térkép a tévén látszik, mindenki a saját telefonján válaszol. Játékmester nem kell, az üres helyekre robot ülhet.

## Beüzemelés (egyszer kell)

1. **Weboldal:** a GitHubon Settings → Pages → Branch: `main` → Save.
2. **Adatbázis:** a [Firebase konzolban](https://console.firebase.google.com) hozz létre egy projektet, majd Realtime Database → Create database.
3. **Szabály:** a Rules fülre másold be, majd Publish:
   ```json
   {"rules":{"hodito":{"$szoba":{".read":true,".write":true}}}}
   ```
4. **Cím:** az adatbázis címét írd a `jatek.js` elején a `FIREBASE_URL` értékébe. Ha üres, a játék a tévén kéri be.

## Szabályok

- **Várak:** mindenki kap egy várat 3 toronnyal (1000 pont).
- **Terjeszkedés:** közös tippkérdés; a legjobb 2, a második 1 megyét választ (200 pont).
- **Háború:** 4 kör, körönként mindenki egyszer támad szomszédos megyét, az utolsó körben bárhová. A támadó és a védő ugyanarra a kérdésre felel; ha mindkettő tudja, tipp dönt. Elfoglalt megye 400 pont, sikeres védés +100. A többiek jó válasza +50.
- **Vár:** toronyonként egy győztes kérdés. Ha mind ledől, a támadó megkapja a védő összes megyéjét.
- **Lázadó:** akinek nem maradt megyéje, a saját körében bárhol visszatérhet (várat nem támadhat).
- **Toronyépítés:** támadás helyett a saját vár is választható, jó válaszra visszaépül egy torony.

## Fájlok

- `index.html` – felépítés és kinézet
- `jatek.js` – játékmenet, tévés és telefonos nézet, hangok, kapcsolat
- `kerdesek.js` – kérdésbank (szerkeszthető, soronként egy kérdés)
- `terkep.js` – a 19 vármegye

Teszteléshez: `?gyors=6` hatszoros sebességgel játszik.

## Források

- Kérdések: [akijoe/honfoglalo](https://github.com/akijoe/honfoglalo) (MIT, © 2026 akijoe), a régi Honfoglaló eredeti kérdései nélkül. A beküldött kérdések eredete nem tisztázott: eladás előtt cserélendők.
- Megyehatárok: Natural Earth (közkincs). QR-kód: qrcode-generator (MIT, © Kazuhiko Arase). Betűk: Lexend, Unbounded (SIL OFL).
- Saját játék, nem áll kapcsolatban a Honfoglaló kiadójával.
