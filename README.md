# Hódító

Magyar kvíz- és hódítójáték tévére és telefonokra, 2–6 játékosnak vagy csapatnak (legfeljebb 24 fő). A térkép a tévén látszik, mindenki a saját telefonján válaszol. Játékmester nem kell, az üres helyekre robot ülhet.

## Feltöltés (cPanel)

1. Fájlkezelőben hozz létre egy mappát, például `public_html/hodito`.
2. Töltsd fel bele ezeket: `index.html`, `szoba.php`, `hangok.js` és `.htaccess` (ez utóbbi rejtett fájl, nélküle is megy a játék).
3. Nyisd meg a tévén a címét (például `https://fontosnap.hu/hodito`), és nyomd meg: **Játék a tévén**. A telefonok beolvassák a QR-kódot.

Adatbázis nem kell. A `szoba.php` magától létrehoz egy `szobak` mappát, és az egy napnál régebbi szobákat új játék indításakor törli. GitHub Pages-en csak a próba működik, mert ott nincs PHP.

## Csapatok

Egy színre legfeljebb 4-en ülhetnek. Egyszerre egy ember játszik, minden új kérdésnél a csapat következő tagja jön. Akinek nincs telefonja, azt egy csapattárs telefonjára lehet beírni; ilyenkor a játék szól, hogy adjátok át.

## Térképek

- **Magyarország:** 19 megye, 4 csapatig ez az alap.
- **Nagy-Magyarország:** 63 vármegye (1910 körül, Horvátország-Szlavónia nélkül), 5 csapattól ez az alap. Hogy a játék ne legyen hosszabb, terjeszkedéskor egy választás több szomszédos megyét ér (villámháborúban 4, hosszú hadjáratban 2).

A váróban bármelyik térkép szabadon választható, a csapatok számától függetlenül.

## Szabályok

- **Villámháború:** a várakat a gép sorsolja. Terjeszkedésnél a legjobb tipp 2, a második 1 megyét ér (200 pont). 5 harci kör, az utolsóban pontsorrendben támadtok.
- **Hosszú hadjárat:** mindenki maga választ várat. Legfeljebb 6 körben kijelöltök egy szomszédos megyét, és jó válasszal megkapjátok (200 pont). A maradékot tippkérdések osztják el (300 pont). 6 harci kör.
- **Várak:** 3 torony, 1000 pont. Toronyonként egy győztes kérdés; ha mind ledől, a támadó megkapja a védő összes megyéjét (a megyék megtartják az értéküket), a vár helyén pedig rom marad a régi gazda zászlajával.
- **Háború:** körönként mindenki egyszer támad szomszédos megyét, az utolsó körben bárhová. A támadó és a védő ugyanarra a kérdésre felel; ha mindkettő tudja, tipp dönt. Az elfoglalt megye 400 pontot ér, és utána annyi is marad. A térképen minden megye alatt látszik az értéke. Sikeres védés +100. A többiek jó válasza +50.
- **Lázadó:** akinek nem maradt megyéje, az egyik körben erőt gyűjt, a következőben bárhol megpróbálhat visszatérni (várat nem támadhat). Két elbukott lázadás után végleg kiesik, és a rangsor végére kerül. Ha visszatért, a számláló nullázódik.
- **Új vár:** akinek van megyéje, de nincs vára, támadás helyett várat építhet egy saját megyéjén: jó válaszra 1 toronnyal áll fel, 1000 pontot ér, és később tovább bővíthető.
- **Toronyépítés:** támadás helyett a saját vár is választható, jó válaszra visszaépül egy torony.

## Titkos segítségek

Csapatonként mindegyik egyszer használható, és csak a saját telefonon látszik. A váróban kikapcsolható.

- **Felező:** két rossz válasz eltűnik.
- **Dupla pont:** ha nyersz a kérdéssel, még egyszer megkapod a pontot (foglalás +400, védés +100, bónusz +50, ledőlt torony +200).
- **Pajzs:** ha megtámadnak és veszítesz, a megye vagy a torony megmarad.

A telefon rezeg és szól, ha megtámadnak, elveszítesz valamit, vagy te jössz. iPhone-on rezgés nincs, ott a képernyő remeg.

## Teszt mód

A teszt módnak szándékosan nincs gombja: a kezdőlapon ötször, gyorsan kell a HÓDÍTÓ feliratra koppintani. Egy képernyőn mutatja a tévét és négy telefont. A telefonok maguktól játszanak, de bármikor beléjük lehet nyúlni. Az „Ugrás ide” listával egy-egy jelenet (várostrom, lázadó, eredményhirdetés…) azonnal elindítható.

## Tévék

2015-ös vagy újabb okostévére készült. A mozgó képet a tévé grafikus chipje rajzolja (WebGL); ha az nincs, sima vászonra vált. Ha a tévé nem bírja, a játék magától kisebb felbontásra, majd egyenletes 30 kép/mp-re vált, az animációk megmaradnak. A váróban a **Kép** gombbal kézzel is állítható, alul kis betűvel látszik, mit bír a tévé.

## Fájlok

- `index.html` – az egész játék, számozott részekben: 1. kinézet, 2. kérdések, 3. térkép, 4. játék, régi tévéknek szóló gépi másolat, 5. QR-kód, 6. betűk, 7. telefonhangok
- `hangok.js` – hangeffektek és 13 háttérzene; csak a tévé tölti le, a telefonoknak nem kell. Ha hiányzik, a játék hang nélkül megy.
- `szoba.php` – az üzenetek átadása a tévé és a telefonok között

Teszteléshez: `?gyors=6` hatszoros sebességgel játszik, `?rajz=2d` WebGL nélkül rajzol. A játék tempója a 4. rész elején a `TEMPO` számmal állítható (nagyobb = lassabb), a jelenetek közti átvezető hossza az `ATKOTES` számmal (ezredmásodperc).

`eszkoz/regikod.js` a régi tévéknek szóló másolatot frissíti. Csak akkor kell lefuttatni, ha a 4. rész kódja változott; a kérdések szerkesztése után nem. `eszkoz/hangok.py` az effekteket, `eszkoz/zene.py` a háttérzenéket állítja elő. Az `eszkoz` mappát nem kell a szerverre feltölteni.

## Források

- Kérdések: [akijoe/honfoglalo](https://github.com/akijoe/honfoglalo) (MIT, © 2026 akijoe), a régi Honfoglaló eredeti kérdései nélkül. A beküldött kérdések eredete nem tisztázott: eladás előtt cserélendők.
- Hangok: FluidR3 GM hangszermintákból (MIT) és saját zajokból készítve.
- Megyehatárok: Natural Earth (közkincs). Történelmi vármegyék: [Vardle](https://github.com/OregSamSas/vardle) (MIT, © 2023 Oreg Sam), ennek forrása a Wikimedia Commons „Kingdom of Hungary counties-2” térképe; eladás előtt annak licencét is ellenőrizni kell. QR-kód: qrcode-generator (MIT, © Kazuhiko Arase). Betűk: Lexend, Unbounded (SIL OFL).
- Saját játék, nem áll kapcsolatban a Honfoglaló kiadójával.
