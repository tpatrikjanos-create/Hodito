# Hódító

Magyar kvíz- és hódítójáték tévére és telefonokra, 2–4 játékosnak vagy csapatnak (legfeljebb 16 fő). A térkép a tévén látszik, mindenki a saját telefonján válaszol. Játékmester nem kell, az üres helyekre robot ülhet.

## Beüzemelés (egyszer kell)

1. **Weboldal:** a GitHubon Settings → Pages → Branch: `main` → Save.
2. **Adatbázis:** a [Firebase konzolban](https://console.firebase.google.com) hozz létre egy projektet, majd Realtime Database → Create database.
3. **Szabály:** a Rules fülre másold be, majd Publish:
   ```json
   {"rules":{"hodito":{"$szoba":{".read":true,".write":true}}}}
   ```
4. **Cím:** az adatbázis címét írd a `jatek.js` elején a `FIREBASE_URL` értékébe. Ha üres, a játék a tévén kéri be.

## Csapatok

Egy színre legfeljebb 4-en ülhetnek. Egyszerre egy ember játszik, minden új kérdésnél a csapat következő tagja jön. Akinek nincs telefonja, azt egy csapattárs telefonjára lehet beírni; ilyenkor a játék szól, hogy adjátok át.

## Szabályok

- **Villámháború:** a várakat a gép sorsolja. Terjeszkedésnél a legjobb tipp 2, a második 1 megyét ér (200 pont). 4 harci kör, az utolsóban pontsorrendben támadtok.
- **Hosszú hadjárat:** mindenki maga választ várat. Legfeljebb 6 körben kijelöltök egy szomszédos megyét, és jó válasszal megkapjátok (200 pont). A maradékot tippkérdések osztják el (300 pont). 6 harci kör.
- **Várak:** 3 torony, 1000 pont. Toronyonként egy győztes kérdés; ha mind ledől, a támadó megkapja a védő összes megyéjét.
- **Háború:** körönként mindenki egyszer támad szomszédos megyét, az utolsó körben bárhová. A támadó és a védő ugyanarra a kérdésre felel; ha mindkettő tudja, tipp dönt. Elfoglalt megye 400 pont, sikeres védés +100. A többiek jó válasza +50.
- **Lázadó:** akinek nem maradt megyéje, a saját körében bárhol visszatérhet (várat nem támadhat).
- **Toronyépítés:** támadás helyett a saját vár is választható, jó válaszra visszaépül egy torony.

## Gyenge tévé

A váróban kapcsolható az **Egyszerű grafika**: nincs animáció, fény és konfetti. Ha a tévé akadozik, a játék magától erre vált.

## Fájlok

- `index.html` – felépítés és kinézet
- `jatek.js` – játékmenet, tévés és telefonos nézet, hangok, kapcsolat
- `kerdesek.js` – kérdésbank (szerkeszthető, soronként egy kérdés)
- `terkep.js` – a 19 vármegye

Teszteléshez: `?gyors=6` hatszoros sebességgel játszik, `?grafika=egyszeru` az egyszerű grafikát mutatja.

## Források

- Kérdések: [akijoe/honfoglalo](https://github.com/akijoe/honfoglalo) (MIT, © 2026 akijoe), a régi Honfoglaló eredeti kérdései nélkül. A beküldött kérdések eredete nem tisztázott: eladás előtt cserélendők.
- Megyehatárok: Natural Earth (közkincs). QR-kód: qrcode-generator (MIT, © Kazuhiko Arase). Betűk: Lexend, Unbounded (SIL OFL).
- Saját játék, nem áll kapcsolatban a Honfoglaló kiadójával.
