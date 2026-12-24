/* Hódító – kvíz és hódítás tévére + telefonokra
   A tévé vezeti a játékot (szabályok, kérdések, idő), a telefon csak gombokat mutat.
   Kapcsolat: Firebase Realtime Database, külön könyvtár nélkül. */

// ===== BEÁLLÍTÁS =====
// Ide írd a Firebase adatbázis címét, pl. 'https://hodito-default-rtdb.europe-west1.firebasedatabase.app'
// Ha üres, a játék az első indításkor a tévén kéri be.
var FIREBASE_URL = '';

var CSAK_PROBA = /claude/.test(location.hostname);   // a claude.ai-os próbaoldalról nem érhető el adatbázis

var IDO = { abcd: 20, tipp: 30, valaszt: 30 };   // másodperc
var PONT = { bazis: 1000, terj: 200, oszt: 300, foglal: 400, ved: 100, bonusz: 50 };
var MOD = { villam: { nev: 'Villámháború', kor: 4 }, hosszu: { nev: 'Hosszú hadjárat', kor: 6 } };
var TERJ_KOR = 6;      // hosszú hadjárat: legfeljebb ennyi terjeszkedő kör
var CSAPAT_MAX = 4;    // ennyien lehetnek egy színen

// ===== KÖZÖS =====
var SZIN = {
  r: { nev: 'Piros', l: '#FF7A6B', b: '#E5343F', d: '#8E1230', t: '#FFFFFF' },
  b: { nev: 'Kék', l: '#5FB4FF', b: '#1F6FEB', d: '#0E2F86', t: '#FFFFFF' },
  g: { nev: 'Zöld', l: '#6BF0AE', b: '#17C27B', d: '#04694F', t: '#06122B' },
  y: { nev: 'Sárga', l: '#FFE27A', b: '#FFC02E', d: '#B5670A', t: '#06122B' },
  x: { nev: 'Szabad', l: '#7C88DE', b: '#5560BE', d: '#2B3072', t: '#FFFFFF' }
};
var SZINEK = ['r', 'b', 'g', 'y'];
var RAJZ = {
  r: '<path d="M2 6l5 5 5-8 5 8 5-5-2 12H4zM4 20h16v3H4z"/>',
  b: '<path d="M12 2l2.9 6.6 7.1.7-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.600-7L2 9.300l7.100-.7z"/>',
  g: '<path d="M12 1c7 5 9 11 1.300 17.500V24h-2.600v-5.500C3 12 5 6 12 1z"/>',
  y: '<circle cx="12" cy="12" r="5.200"/><path d="M12 0l2 4h-4zM12 24l2-4h-4zM0 12l4-2v4zM24 12l-4-2v4zM3.500 3.500l4.300 1.400-2.900 2.900zM20.500 20.500l-4.300-1.400 2.900-2.900zM3.500 20.500l1.400-4.300 2.900 2.900zM20.500 3.500l-1.400 4.300-2.900-2.900z"/>'
};
var TEMAK = { foldrajz: 'Földrajz', sport: 'Sport', irodalom: 'Irodalom', muveszet: 'Művészet', termtud: 'Természet', matfiz: 'Matek, fizika', eletmod: 'Életmód', szorakozas: 'Szórakozás' };
var ROBOTOK = { r: 'Robi', b: 'Bella', g: 'Gépész', y: 'Dömper' };
var MEGYEK = Object.keys(TERKEP);

var PARAM = {};
location.search.slice(1).split('&').forEach(function (s) { var p = s.split('='); if (p[0]) PARAM[p[0]] = decodeURIComponent(p[1] || ''); });
var GYORS = Math.max(1, Number(PARAM.gyors) || 1);   // teszteléshez: ?gyors=10

var EGYSZERU = false;   // egyszerű grafika gyenge tévékhez: nincs animáció, fény és konfetti
function grafika(b) { EGYSZERU = b; $('#tvbox').className = b ? 'egysz' : ''; }
// léptethető játékmenet: yield = várj erre (régebbi tévéböngészők is értik)
function korut(f) {
  return function () {
    var g = f.apply(this, arguments);
    return new Promise(function (jo, baj) {
      function lep(v) { var x; try { x = g.next(v); } catch (e) { baj(e); throw e; } if (x.done) jo(x.value); else Promise.resolve(x.value).then(lep, baj); }
      lep();
    });
  };
}

function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
function var_(ms) { return new Promise(function (r) { setTimeout(r, ms / GYORS); }); }
function vel(n) { return Math.floor(Math.random() * n); }
function kever(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = vel(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function szam(n) { return Math.abs(n) >= 10000 ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') : String(n); }
function tarol(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem('hodito_' + k)); if (v === null) localStorage.removeItem('hodito_' + k); else localStorage.setItem('hodito_' + k, JSON.stringify(v)); } catch (e) { } return null; }
function hex(c) { return [1, 3, 5].map(function (i) { return parseInt(c.substr(i, 2), 16); }); }
function kevert(a, b, t) { a = hex(a); b = hex(b); return '#' + a.map(function (x, i) { return ('0' + Math.round(x + (b[i] - x) * t).toString(16)).slice(-2); }).join(''); }
function jel(c, s, ford) {
  var p = SZIN[c], h = ford ? p.b : p.t, r = ford ? p.t : p.b;
  return '<svg class="jel" aria-hidden="true" width="' + s + '" height="' + s + '" viewBox="0 0 48 48"><circle cx="24" cy="24" r="24" fill="' + h + '"/><g transform="translate(11 11) scale(1.083)" fill="' + r + '">' + RAJZ[c] + '</g></svg>';
}
function szinhatter(c, arny) { var p = SZIN[c]; return 'background:linear-gradient(160deg,' + p.l + ',' + p.b + ' 55%);color:' + p.t + (arny ? ';box-shadow:0 ' + arny + 'px 0 ' + p.d : ''); }
// perspektíva: a térkép síkjából a képernyőre
function vet(x, y, z) { var t = y / 556, s = .80 + .26 * t; return [443 + (x - 443) * s, 556 * (.60 * t + .10 * t * t) - (z || 0) * s, s]; }
// a magyar "a/az"
function az(s) { return /^[aáeéiíoóöőuúüű]/i.test(s) ? 'az ' + s : 'a ' + s; }
function ebren() { try { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(function () { }); } catch (e) { } }
document.addEventListener('visibilitychange', function () { if (!document.hidden) ebren(); });

// ===== HANGOK (a böngésző állítja elő, nincs hangfájl) =====
var Hang = (function () {
  var ac = null, ki = null;
  function indit() {
    try {
      if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); ki = ac.createGain(); ki.gain.value = .5; ki.connect(ac.destination); }
      if (ac.state === 'suspended') ac.resume();
    } catch (e) { }
  }
  function hang(f, t0, d, tip, v, f2) {
    if (!ac) return;
    var t = ac.currentTime + t0, o = ac.createOscillator(), g = ac.createGain();
    o.type = tip || 'triangle'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v || .3, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); g.connect(ki); o.start(t); o.stop(t + d + .05);
  }
  function zaj(t0, d, v, f) {
    if (!ac) return;
    var n = Math.floor(ac.sampleRate * d), b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0);
    for (var i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    var s = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = b; l.type = 'lowpass'; l.frequency.value = f || 900; g.gain.value = v || .5; s.connect(l); l.connect(g); g.connect(ki); s.start(ac.currentTime + t0);
  }
  var H = {
    indit: indit,
    lep: function () { hang(520, 0, .07, 'square', .08); },
    kesz: function () { hang(660, 0, .1, 'triangle', .3); hang(990, .07, .14, 'triangle', .3); },
    belep: function () { [523, 659, 784].forEach(function (f, i) { hang(f, i * .08, .2, 'triangle', .3); }); },
    kerdes: function () { hang(196, 0, .5, 'sawtooth', .12, 392); [392, 523, 659].forEach(function (f, i) { hang(f, .25 + i * .07, .4, 'triangle', .22); }); },
    tikk: function (m) { hang(m ? 1320 : 990, 0, .05, 'square', m ? .14 : .06); },
    jo: function () { [523, 659, 784, 1047].forEach(function (f, i) { hang(f, i * .07, .35, 'triangle', .3); }); },
    rossz: function () { hang(220, 0, .35, 'sawtooth', .18, 130); hang(165, .16, .5, 'sawtooth', .18, 90); },
    tamad: function () { hang(110, 0, .7, 'sawtooth', .2, 440); zaj(.45, .5, .5, 1400); },
    oszlop: function (i) { hang(262 * Math.pow(2, i / 6), 0, .3, 'triangle', .3); zaj(0, .15, .2, 600); },
    foglal: function () { [392, 523, 659, 784].forEach(function (f, i) { hang(f, i * .11, .3, 'sawtooth', .14); hang(f * 2, i * .11, .3, 'triangle', .16); }); [523, 659, 784, 1047].forEach(function (f) { hang(f, .5, .9, 'triangle', .2); }); },
    torony: function () { zaj(0, 1.1, 1, 500); hang(90, 0, .9, 'sine', .7, 35); },
    epit: function () { [330, 415, 494, 659].forEach(function (f, i) { hang(f, i * .12, .18, 'square', .1); }); },
    gyoztes: function () { [[523, 0], [523, .16], [523, .32], [659, .48], [523, .8], [659, .96], [784, 1.12]].forEach(function (x) { hang(x[0], x[1], .35, 'sawtooth', .14); hang(x[0] / 2, x[1], .35, 'triangle', .25); }); [523, 659, 784, 1047].forEach(function (f) { hang(f, 1.5, 1.8, 'triangle', .2); }); }
  };
  return H;
})();

// ===== KAPCSOLAT =====
// Mindkét változat ugyanazt tudja: put(út, érték) és figyel(út, visszahívás(érték, kulcs))
function HelyiNet() {   // próba: a tévé és a telefon ugyanazon az oldalon van
  var fa = {}, fig = [];
  function hiv(f, ut) { if (fa[ut] === undefined) return; if (ut === f.ut) f.cb(JSON.parse(fa[ut]), null); else if (ut.indexOf(f.ut + '/') === 0) f.cb(JSON.parse(fa[ut]), ut.slice(f.ut.length + 1)); }
  this.put = function (ut, v) { fa[ut] = JSON.stringify(v); setTimeout(function () { fig.forEach(function (f) { hiv(f, ut); }); }, 0); };
  this.figyel = function (ut, cb) { var f = { ut: ut, cb: cb }; fig.push(f); setTimeout(function () { Object.keys(fa).forEach(function (u) { hiv(f, u); }); }, 0); };
  this.allapot = function () { };
}
function dbCim(u) {   // csak Firebase-cím (vagy helyi teszt) fogadható el
  u = String(u || '').trim().replace(/\/+$/, '');
  if (u && !/^https?:/.test(u)) u = 'https://' + u;
  return /^https:\/\/[a-z0-9.-]+\.(firebaseio\.com|firebasedatabase\.app)$/i.test(u) || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(u) ? u : '';
}
function FireNet(db, kod) {
  var alap = db + '/hodito/' + kod + '/', sor = {}, megy = {}, allapotCb = function () { };
  function kuld(ut) {
    if (megy[ut] || sor[ut] === undefined) return;
    var v = sor[ut]; delete sor[ut]; megy[ut] = 1;
    fetch(alap + ut + '.json', { method: 'PUT', body: JSON.stringify(v) }).then(function (r) { if (!r.ok) throw r.status; allapotCb(true); }).catch(function () {
      allapotCb(false); if (sor[ut] === undefined) sor[ut] = v;
      return new Promise(function (r) { setTimeout(r, 1200); });
    }).then(function () { megy[ut] = 0; kuld(ut); });
  }
  this.put = function (ut, v) { sor[ut] = JSON.stringify(v); kuld(ut); };
  this.figyel = function (ut, cb) {
    function nyit() {
      var es = new EventSource(alap + ut + '.json');
      function jon(e) {
        allapotCb(true);
        var m = JSON.parse(e.data), kulcs = m.path.slice(1);
        if (typeof m.data === 'string') cb(JSON.parse(m.data), kulcs || null);
        else if (m.data) Object.keys(m.data).forEach(function (k) { if (typeof m.data[k] === 'string') cb(JSON.parse(m.data[k]), k); });
      }
      es.addEventListener('put', jon); es.addEventListener('patch', jon);
      es.addEventListener('cancel', function () { allapotCb(false); es.close(); setTimeout(nyit, 3000); });
      es.onerror = function () { allapotCb(false); if (es.readyState === 2) setTimeout(nyit, 3000); };
    }
    nyit();
  };
  this.allapot = function (cb) { allapotCb = cb; };
}
function dbProba(db) {   // működik-e a cím és a szabály
  return fetch(db + '/hodito/PROBA/p.json', { method: 'PUT', body: '"1"' }).then(function (r) {
    if (r.ok) return ''; return r.status === 401 || r.status === 403 ? 'szabaly' : 'cim';
  }, function () { return 'cim'; });
}
function dbTorol(db, kod) { try { fetch(db + '/hodito/' + kod + '.json', { method: 'DELETE' }).catch(function () { }); } catch (e) { } }

// ===== KÉRDÉSEK =====
var Kerdes = {
  temak: Object.keys(TEMAK), szint: 'vegyes',
  vesz: function (tar, nev) {
    var lat = tarol('lat_' + nev) || [], rossz = tarol('rossz') || [], sz = this.szint, tm = this.temak, latH = {}, rosszH = {};
    lat.forEach(function (i) { latH[i] = 1; }); rossz.forEach(function (q) { rosszH[q] = 1; });
    var tema = tm[vel(tm.length)];
    function szur(ujak) { var k = []; for (var i = 0; i < tar.length; i++) { var q = tar[i]; if (q[1] !== tema || rosszH[q[0]] || (ujak && latH[i])) continue; if (sz === 'konnyu' && q[2] > 1 + (Math.random() < .3 ? 1 : 0)) continue; if (sz === 'nehez' && q[2] < 2) continue; k.push(i); } return k; }
    var j = szur(true); if (!j.length) { lat = lat.filter(function (i) { return tar[i] && tar[i][1] !== tema; }); j = szur(false); }
    var i = j[vel(j.length)]; lat.push(i); tarol('lat_' + nev, lat);
    return tar[i];
  },
  abcd: function () { var q = this.vesz(KERDES_ABCD, 'abcd'), o = kever([0, 1, 2, 3]); return { q: q[0], tema: q[1], szint: q[2], o: o.map(function (i) { return q[3 + i]; }), jo: o.indexOf(0) }; },
  tipp: function () { var q = this.vesz(KERDES_TIPP, 'tipp'); return { q: q[0], tema: q[1], szint: q[2], jo: q[3], min: q[4], max: q[5] }; }
};

// ===== TÉRKÉP =====
function KO() {
  var s = '<linearGradient id="ko" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".55" stop-color="#DCE3FF"/><stop offset="1" stop-color="#8F9AD6"/></linearGradient>';
  Object.keys(SZIN).forEach(function (k) {
    var p = SZIN[k];
    s += '<linearGradient id="top_' + k + '" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="' + p.l + '"/><stop offset=".6" stop-color="' + p.b + '"/></linearGradient>' +
      '<linearGradient id="tet_' + k + '" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="' + p.l + '"/><stop offset=".45" stop-color="' + p.b + '"/><stop offset="1" stop-color="' + p.d + '"/></linearGradient>';
  });
  return s;
}
function varRajz(c, tornyok) {   // vár 0-3 toronnyal; előbb a két szélső dől le
  var le = 3 - tornyok;
  function t(cx, w, h, all, f) {
    var r = w / 2;
    if (!all) return '<path d="M' + (cx - r) + ' ' + f + 'v-8l' + r * .5 + ' -4 ' + r * .4 + ' 5 ' + r * .5 + ' -7 ' + r * .6 + ' 8v6a' + r + ' ' + r * .35 + ' 0 0 1 -' + w + ' 0z" fill="#8F9AC9"/>';
    return '<path d="M' + (cx - r) + ' ' + f + 'v-' + h + 'h' + w + 'v' + h + 'a' + r + ' ' + r * .35 + ' 0 0 1 -' + w + ' 0z" fill="url(#ko)"/><path d="M' + (cx - r - 2.5) + ' ' + (f - h + 2) + 'v-6h' + (w + 5) + 'v6a' + (r + 2.5) + ' ' + r * .38 + ' 0 0 1 -' + (w + 5) + ' 0z" fill="url(#ko)"/><path d="M' + (cx - r - 3.5) + ' ' + (f - h - 3) + 'L' + cx + ' ' + (f - h - 3 - w * 1.35) + 'L' + (cx + r + 3.5) + ' ' + (f - h - 3) + 'a' + (r + 3.5) + ' ' + r * .4 + ' 0 0 1 -' + (w + 7) + ' 0z" fill="url(#tet_' + c + ')"/><rect x="' + (cx - 1.7) + '" y="' + (f - h * .66) + '" width="3.4" height="7" rx="1.7" fill="#FFD66B"/>';
  }
  return '<ellipse cx="4" cy="5" rx="36" ry="9" fill="#04061A" opacity=".45"/>' + t(0, 17, 34, le < 3, -3) + '<path d="M-22 -14h44v16q-22 6-44 0z" fill="url(#ko)"/><path d="M-5 4v-8a5 5 0 0 1 10 0v8z" fill="#1A2154"/>' + t(-23, 14, 22, le < 1, 2) + t(23, 14, 22, le < 2, 2);
}
// egy megye előre kiszámolt oldalfalai (csak a felénk néző élek kellenek)
var FALAK = {};
MEGYEK.forEach(function (k) {
  var p = TERKEP[k].p, a = 0, i, n = p.length, f = [];
  for (i = 0; i < n; i++) { var q = p[(i + 1) % n]; a += p[i][0] * q[1] - q[0] * p[i][1]; }
  for (i = 0; i < n; i++) {
    var u = p[i], v = p[(i + 1) % n], dx = v[0] - u[0], dy = v[1] - u[1], L = Math.sqrt(dx * dx + dy * dy) || 1, nx = dy / L, ny = -dx / L;
    if (a < 0) { nx = -nx; ny = -ny; }
    if (ny < -.05) continue;
    f.push([u, v, Math.round((nx + 1) * 2)]);
  }
  FALAK[k] = f;
});
function tombPath(k, h) {   // [tető, 5 árnyalat fala]
  var fal = ['', '', '', '', ''];
  FALAK[k].forEach(function (f) {
    var a = vet(f[0][0], f[0][1], h), b = vet(f[1][0], f[1][1], h), c = vet(f[1][0], f[1][1], 0), d = vet(f[0][0], f[0][1], 0);
    fal[f[2]] += 'M' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + 'L' + b[0].toFixed(1) + ' ' + b[1].toFixed(1) + 'L' + c[0].toFixed(1) + ' ' + c[1].toFixed(1) + 'L' + d[0].toFixed(1) + ' ' + d[1].toFixed(1) + 'Z';
  });
  return ['M' + TERKEP[k].p.map(function (q) { var a = vet(q[0], q[1], h); return a[0].toFixed(1) + ' ' + a[1].toFixed(1); }).join('L') + 'Z', fal];
}
function falSzin(b, d, i) { return kevert(kevert(b, d, .45), kevert(d, '#080C2B', .45), i / 4); }
function tombSvg(k, c, h, w) {   // egyetlen nagy megye a foglalás képernyőhöz
  var t = tombPath(k, h), p = SZIN[c], xs = [], ys = [];
  TERKEP[k].p.forEach(function (q) { [0, h].forEach(function (z) { var a = vet(q[0], q[1], z); xs.push(a[0]); ys.push(a[1]); }); });
  var x0 = Math.min.apply(0, xs) - 4, x1 = Math.max.apply(0, xs) + 4, y0 = Math.min.apply(0, ys) - 4, y1 = Math.max.apply(0, ys) + 4;
  var arany = Math.min(w / (x1 - x0), 560 / (y1 - y0)), kz = vet(TERKEP[k].kp[0], TERKEP[k].kp[1], h);
  return '<svg width="' + (x1 - x0) * arany + '" height="' + (y1 - y0) * arany + '" viewBox="' + x0 + ' ' + y0 + ' ' + (x1 - x0) + ' ' + (y1 - y0) + '"><defs>' + KO() + '</defs>' + t[1].map(function (d, i) { return d ? '<path d="' + d + '" fill="' + falSzin(p.b, p.d, i) + '"/>' : ''; }).join('') + '<path d="' + t[0] + '" fill="url(#top_' + c + ')" stroke="#fff" stroke-width="' + 5 / arany + '" stroke-linejoin="round"/><g transform="translate(' + (kz[0] - 80 / arany) + ' ' + (kz[1] - 80 / arany) + ') scale(' + 160 / 48 / arany + ')"><circle cx="24" cy="24" r="24" fill="' + p.t + '"/><g transform="translate(11 11) scale(1.083)" fill="' + p.b + '">' + RAJZ[c] + '</g></g></svg>';
}
function Terkep(svg) {
  var me = this, NS = 'http://www.w3.org/2000/svg', T = {}, fut = false;
  me.tul = {}; me.jel = {}; me.bazis = {}; me.fenyes = null; me.cel = null; me.ki = null; me.cimke = '';
  svg.setAttribute('viewBox', '-20 -95 926 487');
  svg.innerHTML = '<defs>' + KO() + '<radialGradient id="padlo"><stop offset="0" stop-color="#6C7BFF" stop-opacity=".75"/><stop offset=".6" stop-color="#3B3FD0" stop-opacity=".35"/><stop offset="1" stop-color="#3B3FD0" stop-opacity="0"/></radialGradient><linearGradient id="sugar" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".6"/></linearGradient></defs>' +
    '<ellipse cx="443" cy="225" rx="620" ry="250" fill="url(#padlo)"/>' + [[520, .9, 3], [545, .35, 1.5], [585, .18, 1.5]].map(function (e) { return '<ellipse cx="443" cy="222" rx="' + e[0] + '" ry="' + Math.round(e[0] * .385) + '" fill="none" stroke="#9FB0FF" stroke-opacity="' + e[1] + '" stroke-width="' + e[2] + '"/>'; }).join('') +
    '<g class="tombok"></g><g class="nevek"></g><g class="varak"></g><g class="buborek"></g>';
  var gT = $('.tombok', svg), gN = $('.nevek', svg), gV = $('.varak', svg), gB = $('.buborek', svg);
  function also(k) { return Math.max.apply(0, TERKEP[k].p.map(function (q) { return q[1]; })); }
  MEGYEK.slice().sort(function (a, b) { return also(a) - also(b); }).forEach(function (k) {
    var g = document.createElementNS(NS, 'g'), i, s = '';
    for (i = 0; i < 6; i++) s += '<path stroke-linejoin="round"/>';
    g.innerHTML = s; gT.appendChild(g);
    var n = document.createElementNS(NS, 'text');
    n.setAttribute('text-anchor', 'middle'); n.setAttribute('font-family', 'Lexend,sans-serif'); n.setAttribute('font-weight', '600'); n.setAttribute('font-size', '12.5');
    n.innerHTML = TERKEP[k].sor.map(function (t, i) { return '<tspan x="0" y="' + ((i - (TERKEP[k].sor.length - 1) / 2) * 13.5 + 4) + '">' + t + '</tspan>'; }).join('');
    gN.appendChild(n);
    T[k] = { h: 0, v: 0, cel: 8, g: g.childNodes, n: n, var_: null, kulcs: '' };
  });
  function stilus(k) {
    var c = me.tul[k] || 'x', p = SZIN[c], f = me.fenyes;
    if (me.jel[k] && me.cel !== k) { var q = SZIN[me.jel[k]]; return { h: 22, teto: kevert(q.b, SZIN.x.b, .45), b: kevert(q.b, SZIN.x.b, .45), d: q.d, sz: q.l, w: 3, t: '#FFFFFF' }; }
    if (me.cel === k) return { h: 52, teto: 'url(#top_' + c + ')', b: p.b, d: p.d, sz: '#FFFFFF', w: 3.4, t: null };
    if (f && f[k]) return { h: 17, teto: 'url(#top_' + c + ')', b: p.b, d: p.d, sz: kevert(p.l, '#FFFFFF', .55), w: 1.6, t: p.t };
    if (f && c !== me.ki) return { h: 9, teto: kevert(p.b, '#080C2B', .55), b: kevert(p.b, '#080C2B', .55), d: kevert(p.d, '#080C2B', .4), sz: kevert(p.b, '#080C2B', .25), w: 1.2, t: '#D5DCFF' };
    return { h: c === 'x' ? 8 : 12, teto: 'url(#top_' + c + ')', b: p.b, d: p.d, sz: p.l, w: 1.2, t: p.t };
  }
  function rajzol(k) {
    var o = T[k], t = tombPath(k, Math.max(0, o.h)), i, d = TERKEP[k];
    for (i = 0; i < 5; i++) o.g[i].setAttribute('d', t[1][i]);
    o.g[5].setAttribute('d', t[0]);
    var v = !!me.bazis[k], a = vet(d.kp[0], d.kp[1] + (v ? 24 : 0), o.h);
    o.n.setAttribute('transform', 'translate(' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + ')');
    if (o.var_) { var b = vet(d.kp[0], d.kp[1] - 4, o.h); o.var_.setAttribute('transform', 'translate(' + b[0].toFixed(1) + ' ' + b[1].toFixed(1) + ') scale(' + (.72 * b[2] / .92).toFixed(3) + ')'); }
    if (me.cel === k) buborek();
  }
  function buborek() {
    if (!me.cel) { if (gB.kulcs) MEGYEK.forEach(function (k) { T[k].n.style.opacity = 1; }); gB.innerHTML = ''; gB.kulcs = ''; return; }
    var d = TERKEP[me.cel], a = vet(d.kp[0], d.kp[1], T[me.cel].h), w = Math.max(150, d.nev.length * 12.5 + 44), ku = me.cel + me.cimke;
    if (gB.kulcs !== ku) {
      gB.kulcs = ku;
      gB.innerHTML = '<path d="M-34 -190h68l18 190h-104z" fill="url(#sugar)" opacity=".5"/><ellipse cx="0" cy="3" rx="22" ry="9" fill="none" stroke="#fff" stroke-width="3.5"/><path d="M0 0L-9-44h18z" fill="#fff"/><rect x="' + -w / 2 + '" y="-92" width="' + w + '" height="50" rx="14" fill="#fff"/><text y="-69" text-anchor="middle" font-family="Unbounded,sans-serif" font-weight="800" font-size="' + (d.nev.length > 14 ? 15 : 19) + '" fill="#080C2B">' + d.nev + '</text><text y="-51" text-anchor="middle" font-family="Lexend,sans-serif" font-weight="600" font-size="12.5" fill="#1B4FB8">' + esc(me.cimke) + '</text>';
    }
    MEGYEK.forEach(function (k) { var b = vet(TERKEP[k].kp[0], TERKEP[k].kp[1], 10); T[k].n.style.opacity = Math.abs(b[0] - a[0]) < w / 2 + 42 && b[1] - a[1] > -104 && b[1] - a[1] < 4 ? .12 : 1; });
    gB.setAttribute('transform', 'translate(' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + ')');
  }
  function kep() {   // rugós mozgás, csak amíg mozog valami
    var mozog = false;
    MEGYEK.forEach(function (k) {
      var o = T[k]; if (Math.abs(o.cel - o.h) < .15 && Math.abs(o.v) < .15) { if (o.h !== o.cel) { o.h = o.cel; o.v = 0; rajzol(k); } return; }
      o.v = (o.v + (o.cel - o.h) * .16) * .72; o.h += o.v; rajzol(k); mozog = true;
    });
    if (mozog) requestAnimationFrame(kep); else fut = false;
  }
  me.frissit = function () {
    MEGYEK.forEach(function (k) {
      var s = stilus(k), o = T[k], ku = [s.teto, s.b, s.sz, s.w, s.t, me.bazis[k] ? me.tul[k] + me.bazis[k] : ''].join(), i;
      o.cel = s.h;
      if (o.kulcs === ku) return; o.kulcs = ku;
      for (i = 0; i < 5; i++) { var f = falSzin(s.b, s.d, i); o.g[i].setAttribute('fill', f); o.g[i].setAttribute('stroke', f); o.g[i].setAttribute('stroke-width', '.8'); }
      o.g[5].setAttribute('fill', s.teto); o.g[5].setAttribute('stroke', s.sz); o.g[5].setAttribute('stroke-width', s.w);
      o.n.setAttribute('fill', s.t || '#fff'); o.n.style.display = s.t ? '' : 'none';
      if (me.bazis[k]) { if (!o.var_) { o.var_ = document.createElementNS(NS, 'g'); gV.appendChild(o.var_); } o.var_.innerHTML = varRajz(me.tul[k], me.bazis[k]); }
      else if (o.var_) { gV.removeChild(o.var_); o.var_ = null; }
      rajzol(k);
    });
    if (EGYSZERU) MEGYEK.forEach(function (k) { var o = T[k]; if (o.h !== o.cel) { o.h = o.cel; o.v = 0; rajzol(k); } });
    if (!me.cel) buborek(); else rajzol(me.cel);
    if (!fut) { fut = true; requestAnimationFrame(kep); }
  };
  me.lok = function (k) { if (EGYSZERU) return; T[k].v = 16; if (!fut) { fut = true; requestAnimationFrame(kep); } };
}

// ===== TÉVÉ: megjelenítés + játékvezetés =====
function reflektorok() {
  if (EGYSZERU) return '';
  var L = [[160, 520, 210, 900, '#8EA2FF'], [520, 860, 170, 820, '#B58CFF'], [1400, 1060, 170, 820, '#B58CFF'], [1760, 1400, 210, 900, '#8EA2FF'], [30, 140, 150, 1000, '#4FD6FF'], [1890, 1780, 150, 1000, '#4FD6FF']];
  return '<svg class="hatter" aria-hidden="true" viewBox="0 0 1920 1080"><defs>' + L.map(function (c, i) { return '<linearGradient id="rf' + i + '" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="' + c[4] + '" stop-opacity=".38"/><stop offset="1" stop-color="' + c[4] + '" stop-opacity="0"/></linearGradient>'; }).join('') + '</defs>' + L.map(function (c, i) { return '<path d="M' + (c[0] - 14) + ' -10h28L' + (c[1] + c[2]) + ' ' + c[3] + 'H' + (c[1] - c[2]) + 'z" fill="url(#rf' + i + ')"/>'; }).join('') + '</svg>';
}
function sugarak(cx, cy, szin, n, op) {
  if (EGYSZERU) return '';
  var d = '', i; for (i = 0; i < n; i++) { var a = 2 * Math.PI * i / n + .1, b = a + Math.PI / n; d += 'M' + cx + ' ' + cy + 'L' + (cx + 1700 * Math.cos(a)).toFixed(0) + ' ' + (cy + 1700 * Math.sin(a)).toFixed(0) + 'L' + (cx + 1700 * Math.cos(b)).toFixed(0) + ' ' + (cy + 1700 * Math.sin(b)).toFixed(0) + 'Z'; }
  return '<path d="' + d + '" fill="' + szin + '" opacity="' + op + '"/>';
}
function konfetti() {
  if (EGYSZERU) return '';
  var s = '', i, sz = ['#FFFFFF', '#E5343F', '#1F6FEB', '#2B2F9E', '#17C27B', '#FFC02E'];
  for (i = 0; i < 60; i++) { var x = i % 2 ? vel(400) : 1500 + vel(400); s += '<i class="esik" style="position:absolute;left:' + x + 'px;top:' + vel(1040) + 'px;animation-duration:' + (1.2 + Math.random() * 1.6).toFixed(2) + 's"><b style="display:block;width:' + (14 + vel(12)) + 'px;height:' + (26 + vel(18)) + 'px;border-radius:5px;background:' + sz[vel(6)] + ';transform:rotate(' + vel(180) + 'deg)"></b></i>'; }
  return s;
}
function qMeret(q) { var n = q.length; return n < 45 ? 78 : n < 80 ? 62 : n < 110 ? 52 : 46; }
function vMeret(o) { var n = Math.max.apply(0, o.map(function (s) { return s.length; })); return n < 15 ? 54 : n < 24 ? 42 : n < 40 ? 32 : 27; }

function Tv(root, net, kod, opt) {
  var S = null, J = {}, kerdSz = Date.now(), kerd = null, utolso = null, pub = { st: 'varo' }, szunet = false, elso = null, idozito = 0, mod = MOD[opt.mod || tarol('mod')] ? opt.mod || tarol('mod') : 'villam', fogja = {};
  root.innerHTML = reflektorok() + '<svg id="terkep" role="img" aria-label="Magyarország térképe a játékosok színeivel"></svg><div id="fej"><div class="logo u">HÓDÍTÓ</div><h1></h1><div class="kor"></div></div><div id="tablak"></div><button id="szunetgomb">Szünet</button><div id="ov"></div>';
  var ov = $('#ov', root), T = new Terkep($('#terkep', root)), latszo = {};
  $('#szunetgomb', root).onclick = function () { szunetel(!szunet); };

  // --- adatok a telefonoknak ---
  function kozol(m) {
    if (m) Object.keys(m).forEach(function (k) { pub[k] = m[k]; });
    pub.n = Date.now(); pub.elso = elso; pub.sz = szunet;
    pub.pl = SZINEK.filter(function (c) { return J[c]; }).map(function (c) { return { c: c, nev: nev(c), bot: J[c].bot ? 1 : 0, i: J[c].bot ? 0 : J[c].i, tagok: (J[c].tagok || []).map(function (m) { return { nev: m.nev, pid: m.pid, tav: m.tav ? 1 : 0 }; }), pt: S ? pontja(c) : 0 }; });
    net.put('pub', pub);
  }
  function uzen(f, a) { kozol({ ask: null, rev: null, uz: { f: f, a: a || '' } }); }

  // --- csatlakozás ---
  var latott = {};   // ugyanazt az üzenetet újracsatlakozás után se dolgozzuk fel kétszer
  function uj(k, v) { if (!v || latott[k] === v.ido) return false; latott[k] = v.ido; return true; }
  net.figyel('join', function (v, pid) {
    if (!pid || !uj('join' + pid, v) || !SZIN[v.c] || v.c === 'x') return;
    var volt = szine(pid), j = J[v.c], nevek = (v.nevek || []).map(function (n) { return String(n || '').trim().slice(0, 14); }).filter(function (n) { return n; });
    if (!nevek.length) nevek = [SZIN[v.c].nev];
    if (S && (!j || (volt && volt !== v.c))) return;   // játék közben csak meglévő színre lehet beülni, átülni nem
    var tobbiek = j && !j.bot ? j.tagok.filter(function (m) { return m.pid !== pid; }) : [];
    if (tobbiek.length >= CSAPAT_MAX) return;
    nevek = nevek.slice(0, CSAPAT_MAX - tobbiek.length);
    if (volt && volt !== v.c) kivesz(volt, pid);
    var ki = j && !j.bot && S ? soros(v.c).id : null, hol = j && !j.bot ? j.tagok.map(function (m) { return m.pid; }).indexOf(pid) : -1;
    var tagok = nevek.map(function (n, i) { return { id: pid + '_' + i, nev: n, pid: pid, kiment: 0 }; });
    if (hol >= 0) tagok = j.tagok.slice(0, hol).filter(function (m) { return m.pid !== pid; }).concat(tagok, j.tagok.slice(hol).filter(function (m) { return m.pid !== pid; })); else tagok = tobbiek.concat(tagok);
    J[v.c] = { tagok: tagok, i: -1 };
    if (ki) J[v.c].i = Math.max(0, tagok.map(function (m) { return m.id; }).indexOf(ki));
    if (!elso) elso = pid;
    if (!volt) Hang.belep(); valtozott();
  });
  net.figyel('in', function (v, pid) {
    if (!pid || !uj('in' + pid, v)) return;
    var c = szine(pid); if (!c) return;
    if (v.szunet !== undefined) { if (S) szunetel(!!v.szunet); return; }
    var vissza = J[c].tagok.filter(function (m) { return m.pid === pid && m.tav; });
    if (vissza.length) { vissza.forEach(function (m) { m.tav = false; m.kiment = 0; }); valtozott(); }
    if (v.indit) { if (!S) indul(); else if (S.f === 'vege') ujra(); return; }
    if (v.rossz) { var r = tarol('rossz') || []; if (utolso && v.id === utolso.id && r.indexOf(utolso.q) < 0) { r.push(utolso.q); tarol('rossz', r); } return; }
    if (kerd && v.id === kerd.id) kerd.jon(c, v, pid);
  });
  function szine(pid) { return SZINEK.filter(function (c) { return J[c] && !J[c].bot && J[c].tagok.some(function (m) { return m.pid === pid; }); })[0]; }
  function kivesz(c, pid) { J[c].tagok = J[c].tagok.filter(function (m) { return m.pid !== pid; }); J[c].i = -1; if (!J[c].tagok.length) delete J[c]; }
  // egy színen egyszerre egy ember játszik; minden új kérdésnél a következő jön
  function csapat(c) { return !J[c].bot && J[c].tagok.length > 1; }
  function soros(c) { return J[c].bot ? null : J[c].tagok[Math.max(0, J[c].i) % J[c].tagok.length]; }
  function kovetkezo(c) {
    var j = J[c], n, k, i; if (j.bot) return; n = j.tagok.length;
    for (i = 1; i <= n; i++) { k = (j.i + i) % n; if (!j.tagok[k].tav || i === n) { j.i = k; return; } }
  }
  function gepi(c) { return J[c].bot || soros(c).tav; }
  function nev(c) { return J[c].bot ? J[c].nev : csapat(c) ? SZIN[c].nev + ' csapat' : J[c].tagok[0].nev; }
  function nevA(c) { return csapat(c) ? 'a ' + nev(c) : nev(c); }
  function ki(c) { return J[c].bot ? J[c].nev : soros(c).nev; }
  function csNev(c) { return csapat(c) ? nev(c) + ', ' : ''; }
  function valtozott() { if (S) tablak(); else varo(); kozol(); }
  function szunetel(b) { szunet = b; $('#szunetgomb', root).textContent = b ? 'Folytatás' : 'Szünet'; if (S) kozol(); }
  function kapu() { return new Promise(function (r) { (function n() { if (!szunet) return r(); fej('Szünet', null); setTimeout(n, 250); })(); }); }

  // --- váró ---
  function tagNevek(c) { return J[c].bot ? J[c].nev : J[c].tagok.map(function (m) { return m.nev; }).join(', '); }
  function varo() {
    var link = opt.link, qr = '';
    if (link) { var q = qrcode(0, 'M'); q.addData(link); q.make(); var n = q.getModuleCount(), d = '', x, y; for (y = 0; y < n; y++) for (x = 0; x < n; x++) if (q.isDark(y, x)) d += 'M' + x + ' ' + y + 'h1v1h-1z'; qr = '<svg viewBox="-1 -1 ' + (n + 2) + ' ' + (n + 2) + '" shape-rendering="crispEdges"><path d="' + d + '" fill="#080C2B"/></svg>'; }
    var van = SZINEK.filter(function (c) { return J[c]; });
    ov.className = 'be sotet';
    ov.innerHTML = reflektorok().replace(/rf(\d)/g, 'vf$1') + '<div class="u" style="position:absolute;left:90px;top:40px;font-size:52px;line-height:64px;color:#FFC02E">HÓDÍTÓ</div><div class="varo"><div class="qr">' + qr + '<div class="u kod">' + kod + '</div><div style="font-size:28px;line-height:36px">Olvasd be a telefonoddal!</div></div>' +
      '<div style="position:absolute;left:640px;top:0;width:1100px">' + SZINEK.map(function (c) {
        return J[c] ? '<div class="hely" style="' + szinhatter(c, 8) + '">' + jel(c, 68) + '<div style="margin-left:22px;font-size:' + (tagNevek(c).length > 40 ? 28 : tagNevek(c).length > 26 ? 34 : 42) + 'px">' + esc(tagNevek(c)) + '</div>' + (J[c].bot ? '<button class="g" data-le="' + c + '">Elküldöm</button>' : '') + '</div>' : '<div class="hely ures">' + jel(c, 68) + '<div style="margin-left:22px">Szabad hely</div><button class="g" data-bot="' + c + '">+ Robot</button></div>';
      }).join('') +
      '<div style="font-size:28px;margin:22px 0 12px">Témák</div><div>' + Object.keys(TEMAK).map(function (t) { return '<button class="csip' + (Kerdes.temak.indexOf(t) < 0 ? ' ki' : '') + '" data-t="' + t + '">' + TEMAK[t] + '</button>'; }).join('') + '</div></div>' +
      '<div style="position:absolute;left:0;top:760px;width:560px;text-align:center">' + [['konnyu', 'Könnyű'], ['vegyes', 'Vegyes'], ['nehez', 'Nehéz']].map(function (s) { return '<button class="csip' + (Kerdes.szint !== s[0] ? ' ki' : '') + '" style="margin:0 5px" data-s="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '<div style="height:14px"></div>' + Object.keys(MOD).map(function (m) { return '<button class="csip' + (mod !== m ? ' ki' : '') + '" style="margin:0 5px;padding:0 20px;font-size:26px" data-m="' + m + '">' + MOD[m].nev + '</button>'; }).join('') + '</div>' + '<button class="csip' + (EGYSZERU ? '' : ' ki') + '" id="graf" style="position:absolute;right:0;top:-92px;margin:0">Egyszerű grafika' + (EGYSZERU ? ': be' : '') + '</button>' +
      '<button class="gomb" id="indit" style="position:absolute;right:0;bottom:0;width:480px;height:120px;font-size:46px"' + (van.length ? '' : ' disabled') + '>Kezdjük!</button><div style="position:absolute;left:640px;bottom:30px;width:580px;font-size:26px;line-height:34px;color:#C5CDFF">' + (van.length < 2 ? 'Csapatban: üljetek többen ugyanarra a színre! Egy szín mellé két robot is beül.' : 'Csapatban: üljetek többen ugyanarra a színre! Mindig más jön sorra.') + '</div></div>';
    $$('[data-bot]', ov).forEach(function (b) { b.onclick = function () { var c = b.getAttribute('data-bot'); J[c] = { nev: ROBOTOK[c], bot: 1 }; Hang.belep(); valtozott(); }; });
    $$('[data-le]', ov).forEach(function (b) { b.onclick = function () { delete J[b.getAttribute('data-le')]; valtozott(); }; });
    $$('[data-t]', ov).forEach(function (b) { b.onclick = function () { var t = b.getAttribute('data-t'), i = Kerdes.temak.indexOf(t); if (i < 0) Kerdes.temak.push(t); else if (Kerdes.temak.length > 1) Kerdes.temak.splice(i, 1); tarol('temak', Kerdes.temak); varo(); }; });
    $$('[data-s]', ov).forEach(function (b) { b.onclick = function () { Kerdes.szint = b.getAttribute('data-s'); tarol('szint', Kerdes.szint); varo(); }; });
    $$('[data-m]', ov).forEach(function (b) { b.onclick = function () { mod = b.getAttribute('data-m'); tarol('mod', mod); varo(); }; });
    $('#graf', ov).onclick = function () { grafika(!EGYSZERU); tarol('grafika', EGYSZERU ? 'egysz' : 'szep'); varo(); };
    $('#indit', ov).onclick = indul;
  }

  // --- állandó részek ---
  function fej(cim, kor) { if (cim !== null) $('#fej h1', root).textContent = cim; if (kor !== null && kor !== undefined) $('#fej .kor', root).textContent = kor; }
  function pontja(c) { var s = S.bon[c] || 0; MEGYEK.forEach(function (k) { if (S.tul[k] === c) s += S.ert[k]; }); return s; }
  function db(c) { return MEGYEK.filter(function (k) { return S.tul[k] === c; }).length; }
  var aktiv = null;
  function tablak(a) {
    if (a !== undefined) aktiv = a;
    $('#tablak', root).innerHTML = S.sor.map(function (c) {
      var t = SZIN[c].t, ba = S.baz[c], s = '', i;
      if (ba) for (i = 0; i < 3; i++) s += '<svg width="20" height="30" viewBox="0 0 20 30"><path d="M4 28V13H2L10 2l8 11h-2v15z" fill="' + (i < S.tor[c] ? t : 'none') + '" stroke="' + t + '" stroke-width="2" stroke-linejoin="round"/></svg>';
      else s = 'lázadó';
      return '<div class="tabla' + (aktiv === c ? ' aktiv' : '') + '" style="' + szinhatter(c, 12) + (aktiv === c ? ',0 0 0 6px #fff,0 0 70px ' + SZIN[c].b : '') + '">' + jel(c, 64) + '<div class="kz"><div class="nv"' + (csapat(c) ? ' style="font-size:24px"' : '') + '>' + esc(nev(c)) + '</div><div class="pt u" data-c="' + c + '">' + (latszo[c] || 0) + '</div></div><div class="jb"><div style="height:36px">' + s + '</div>' + db(c) + ' megye</div></div>';
    }).join('');
    clearInterval(idozito);
    idozito = setInterval(function () {   // felpörgő pontszám
      var kesz = true;
      S.sor.forEach(function (c) { var p = pontja(c), l = latszo[c] || 0; if (l !== p) { var d = EGYSZERU ? Math.abs(p - l) : Math.ceil(Math.abs(p - l) / 6); latszo[c] = l + (p > l ? d : -d); kesz = false; var e = $('.pt[data-c=' + c + ']', root); if (e) e.textContent = latszo[c]; } });
      if (kesz) clearInterval(idozito);
    }, 40);
  }
  function tabla() { T.jel = S.jel || {}; MEGYEK.forEach(function (k) { T.tul[k] = S.tul[k]; T.bazis[k] = 0; }); S.sor.forEach(function (c) { if (S.baz[c]) T.bazis[S.baz[c]] = S.tor[c]; }); T.frissit(); }
  function felulet(html, osztaly) { ov.className = 'be ' + (osztaly || 'sotet'); ov.innerHTML = html; }
  function csukva() { ov.className = ''; }

  // --- kérdezés: mindenkitől választ vár, akit felsorolunk ---
  // közös telefonnál előbb átadják annak, aki jön; addig nem indul az idő
  function atadas(kik) {
    var kell = kik.filter(function (c) { if (gepi(c)) return false; var m = soros(c); return (fogja[m.pid] || m.pid + '_0') !== m.id; });
    if (!kell.length) return Promise.resolve();
    return new Promise(function (kesz) {
      var id = ++kerdSz, k = {}, van = {}, le = false; kell.forEach(function (c) { var m = soros(c); k[c] = { pid: m.pid, nev: m.nev }; });
      function vege() { if (le) return; le = true; clearTimeout(t); kerd = null; kell.forEach(function (c) { fogja[soros(c).pid] = soros(c).id; }); kesz(); }
      var t = setTimeout(vege, 25000 / GYORS);
      felulet(reflektorok().replace(/rf(\d)/g, 'af$1') + '<h1 class="nagycim u" style="top:250px;font-size:80px">Add át a telefont!</h1><div style="position:absolute;left:0;top:470px;width:1920px;display:flex;justify-content:center">' + kell.map(function (c) { return '<div class="hely" data-v="' + c + '" style="margin:0 14px;height:140px;font-size:54px;' + szinhatter(c, 8) + '">' + jel(c, 84) + '<div style="margin-left:22px">' + esc(ki(c)) + ' jön</div></div>'; }).join('') + '</div>');
      kerd = { id: id, jon: function (c, m, pid) { if (!k[c] || k[c].pid !== pid || !m.atvett) return; van[c] = 1; Hang.kesz(); if (kell.every(function (x) { return van[x]; })) vege(); } };
      kozol({ ask: { id: id, k: 'atad', kik: kell, ki: k }, rev: null, uz: { f: 'Telefonátadás', a: '' } });
    });
  }
  function kerdez(o) {
    return new Promise(function (kesz) {
      var tag = {}; o.kik.forEach(function (c) { tag[c] = soros(c); });
      var id = ++kerdSz, v = {}, le = false, t0 = Date.now(), ido = o.ido * 1000 / GYORS, vege = t0 + ido, elozo = 99, t, kell = o.kell || o.kik;
      function lezar() {
        if (le) return; le = true; clearInterval(t); kerd = null;
        kell.forEach(function (c) { var m = tag[c]; if (!m || m.tav) return; if (v[c]) m.kiment = 0; else if (++m.kiment >= 2) m.tav = true; });
        kesz(v);
      }
      function bent(c, ertek, mikor) { if (le || v[c] || o.kik.indexOf(c) < 0) return; v[c] = { v: ertek, t: mikor }; if (o.lett) o.lett(c, ertek); if (kell.every(function (x) { return v[x]; })) { if (o.kik.every(function (x) { return v[x]; })) setTimeout(lezar, 350 / GYORS); else vege = Math.min(vege, Date.now() + 5000 / GYORS); } }
      kerd = { id: id, jon: function (c, m, pid) { if (!tag[c] || tag[c].pid !== pid) return; if (m.cel !== undefined && m.v === undefined) { if (o.mozog && o.kik[0] === c) o.mozog(m.cel); return; } if (o.ervenyes && !o.ervenyes(m.v)) return; bent(c, m.v, Number(m.t) || Date.now() - t0); } };
      var kik = {}; o.kik.forEach(function (c) { if (tag[c]) kik[c] = { pid: tag[c].pid, nev: tag[c].nev }; });
      var ask = { id: id, k: o.k, kik: o.kik, ki: kik, ido: o.ido / GYORS }; Object.keys(o.adat || {}).forEach(function (k) { ask[k] = o.adat[k]; });
      kozol({ ask: ask, rev: null, uz: { f: o.varj || 'Most ők jönnek', a: '' } });
      o.kik.forEach(function (c) { if (gepi(c)) o.robot(c, function (e, ms) { setTimeout(function () { bent(c, e, ms); }, ms / GYORS); }); });
      if (o.ora) o.ora(1, o.ido);
      t = setInterval(function () { var m = Math.max(0, vege - Date.now()), mp = Math.ceil(m * GYORS / 1000); if (o.ora) o.ora(m / ido, mp); if (mp !== elozo) { if (mp <= 5 && mp > 0 && elozo < 99 && o.k !== 'cel') Hang.tikk(mp <= 3); elozo = mp; } if (m <= 0) lezar(); }, EGYSZERU ? 250 : 60);
    });
  }
  function gyuruSvg(al) { return '<svg class="gyuru" viewBox="0 0 360 360"><circle cx="180" cy="180" r="176" fill="#080C2B"/><circle cx="180" cy="180" r="150" fill="none" stroke="#2B2F9E" stroke-width="26"/><circle class="ora" cx="180" cy="180" r="150" fill="none" stroke="#fff" stroke-width="26" stroke-linecap="round" stroke-dasharray="942 942" transform="rotate(-90 180 180)"/><text class="mp" x="180" y="' + (al ? 196 : 222) + '" text-anchor="middle" font-family="Unbounded,sans-serif" font-weight="800" font-size="120" fill="#fff"></text><text x="180" y="248" text-anchor="middle" font-family="Lexend,sans-serif" font-weight="700" font-size="' + (al.length > 11 ? 22 : 34) + '" fill="#fff">' + al + '</text></svg>'; }
  function oraAllit(a, mp) { var o = $('.ora', ov), s = $('.mp', ov); if (o) { o.setAttribute('stroke-dasharray', 942 * a + ' 942'); o.setAttribute('stroke', mp <= 5 ? '#FF7A6B' : '#fff'); } if (s) s.textContent = mp; }
  function kepBalJobb(a, d) {
    var A = SZIN[a], D = SZIN[d];
    return '<svg class="hatter" viewBox="0 0 1920 1080"><defs><linearGradient id="ba" x1="0" x2="1"><stop offset="0" stop-color="' + A.b + '"/><stop offset="1" stop-color="' + A.l + '"/></linearGradient><linearGradient id="jo" x1="0" x2="1"><stop offset="0" stop-color="' + D.l + '"/><stop offset=".45" stop-color="' + D.b + '"/></linearGradient><clipPath id="cb"><path d="M0 0H1040L900 330L0 400Z"/></clipPath><clipPath id="cj"><path d="M1040 0H1920V400L900 330Z"/></clipPath></defs><path d="M0 0H1040L900 330L0 400Z" fill="url(#ba)"/><g clip-path="url(#cb)">' + sugarak(960, 200, '#fff', 22, .16) + '</g><path d="M1040 0H1920V400L900 330Z" fill="url(#jo)"/><g clip-path="url(#cj)">' + sugarak(960, 200, '#fff', 22, .13) + '</g></svg>';
  }
  function fel(c, old, szoveg) { var n = ki(c); return '<div class="fel ' + old + '" data-f="' + c + '" style="color:' + SZIN[c].t + '">' + jel(c, 150) + '<div class="szov"><div class="nv u" style="font-size:' + (n.length > 9 ? 40 : n.length > 6 ? 52 : 66) + 'px">' + esc(n) + '</div><div class="al">' + csNev(c) + szoveg + '</div></div></div>'; }
  function allapot(c, s) { var e = $('[data-f=' + c + '] .al', ov); if (e) e.textContent = csNev(c) + s; }
  function valaszHtml(o) { return '<div class="valaszok">' + o.map(function (t, i) { return '<div class="valasz" data-i="' + i + '"><div class="b u">' + 'ABCD'[i] + '</div><div class="t" style="font-size:' + vMeret(o) + 'px">' + esc(t) + '</div><div class="ki"></div></div>'; }).join('') + '</div>'; }
  function robotAbcd(q) { return function (c, ad) { var jo = Math.random() < [0, .78, .58, .4][q.szint]; ad(jo ? q.jo : (q.jo + 1 + vel(3)) % 4, 2500 + vel(6000)); }; }
  function robotTipp(q) { return function (c, ad) { var g = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5, e = Math.round(q.jo + g * (q.max - q.min) * [0, .22, .32, .42][q.szint]); ad(Math.max(Math.min(e, q.max), q.min), 3000 + vel(7000)); }; }
  function megjegyez(q) { utolso = { id: kerdSz, q: q.q }; }

  // ABCD kérdés a támadónak és a védőnek; a többiek bónuszért válaszolnak
  var parbaj = korut(function* (a, d, k, valt) {
    yield kapu();
    var q = Kerdes.abcd(), kell = d ? [a, d] : [a], tobbi = S.sor.filter(function (c) { return kell.indexOf(c) < 0; });
    S.sor.forEach(function (c) { if (c !== a || valt) kovetkezo(c); });
    yield atadas(S.sor);
    felulet((d ? kepBalJobb(a, d) + fel(a, 'b', 'támad') + fel(d, 'j', 'véd') : kepBalJobb(a, a) + fel(a, 'b', 'tornyot épít')) + gyuruSvg(TERKEP[k].nev.length > 12 ? '' : TERKEP[k].nev) +
      '<h1 class="kerdes" style="font-size:' + qMeret(q.q) + 'px">' + esc(q.q) + '</h1>' + valaszHtml(q.o) + '<div class="also">' + (tobbi.length ? tobbi.map(function (c) { return jel(c, 50, true); }).join('') + tobbi.map(function (c) { return esc(ki(c)); }).join(' és ') + ' is válaszol, ' + PONT.bonusz + ' bónuszpontért' : TEMAK[q.tema]) + '</div>');
    Hang.kerdes();
    var v = yield kerdez({ k: 'abcd', kik: kell.concat(tobbi), kell: kell, ido: IDO.abcd, adat: { q: q.q, o: q.o }, robot: robotAbcd(q), ora: oraAllit, ervenyes: function (x) { return x >= 0 && x < 4; }, lett: function (c) { Hang.kesz(); if (kell.indexOf(c) >= 0) allapot(c, 'kész a válasza'); } });
    megjegyez(q);
    var jo = {}, res = {};
    S.sor.forEach(function (c) { jo[c] = !!v[c] && v[c].v === q.jo; res[c] = jo[c] ? 1 : 0; if (v[c]) $('.valasz[data-i="' + v[c].v + '"] .ki', ov).innerHTML += jel(c, 60, true); });
    yield var_(900);
    $$('.valasz', ov).forEach(function (e, i) { e.className += i === q.jo ? ' jo' : ' nem'; });
    kell.forEach(function (c) { allapot(c, jo[c] ? 'jól tudta!' : v[c] ? 'tévedett' : 'nem válaszolt'); });
    if (jo[a] || (d && jo[d])) Hang.jo(); else Hang.rossz();
    tobbi.forEach(function (c) { if (jo[c]) S.bon[c] += PONT.bonusz; });
    kozol({ ask: null, rev: { id: utolso.id, res: res, ki: kiJatszott(S.sor), jo: q.o[q.jo] } });
    yield var_(3400);
    if (!d) return jo[a] ? 'a' : 'd';
    if (jo[a] && !jo[d]) return 'a';
    if (jo[d] && !jo[a]) { S.bon[d] += PONT.ved; return 'd'; }
    if (!jo[a]) return '0';
    var r = yield tippKor([a, d], 'Mindketten tudták! Tipp dönt.');
    if (r[0] === d) S.bon[d] += PONT.ved;
    return r[0] === a ? 'a' : 'd';
  });

  function kiJatszott(kik) { var o = {}; kik.forEach(function (c) { o[c] = { nev: ki(c), pid: J[c].bot ? '' : soros(c).pid }; }); return o; }

  // Tippkérdés; a visszaadott sorrend: legközelebbi elöl, egyenlőnél a gyorsabb
  var tippKor = korut(function* (kik, felirat, dijak, valt) {
    yield kapu();
    if (valt) kik.forEach(kovetkezo);
    yield atadas(kik);
    var q = Kerdes.tipp();
    felulet(reflektorok().replace(/rf(\d)/g, 'tf$1') + gyuruSvg('') + '<div style="position:absolute;left:60px;top:44px;width:680px;font-size:38px;line-height:48px;font-weight:700;color:#FFC02E">' + felirat + '</div><div style="position:absolute;right:60px;top:44px;font-size:34px;line-height:48px">' + TEMAK[q.tema] + '</div><h1 class="kerdes" style="top:430px;height:260px;font-size:' + Math.round(qMeret(q.q) * 1.12) + 'px">' + esc(q.q) + '</h1><div class="varnak" style="position:absolute;left:0;top:760px;width:1920px;display:flex;justify-content:center">' + kik.map(function (c) { return '<div class="hely" data-v="' + c + '" style="margin:0 14px;opacity:.55;transition:opacity .2s;' + szinhatter(c, 8) + '">' + jel(c, 64) + '<div style="margin-left:18px">' + esc(ki(c)) + '</div></div>'; }).join('') + '</div><div class="also">Írd be a tippedet a telefonodon!</div>');
    Hang.kerdes();
    var v = yield kerdez({ k: 'tipp', kik: kik, ido: IDO.tipp, adat: { q: q.q }, robot: robotTipp(q), ora: oraAllit, ervenyes: function (x) { return typeof x === 'number' && isFinite(x); }, lett: function (c) { Hang.kesz(); var e = $('[data-v=' + c + ']', ov); if (e) { e.style.opacity = 1; e.className += ' ugrik'; } } });
    megjegyez(q);
    var r = kever(kik).sort(function (x, y) { if (!v[x] || !v[y]) return v[x] ? -1 : v[y] ? 1 : 0; return Math.abs(v[x].v - q.jo) - Math.abs(v[y].v - q.jo) || v[x].t - v[y].t; });
    yield tippFelfed(q, v, r, dijak);
    return r;
  });
  var tippFelfed = korut(function* (q, v, r, dijak) {
    var van = r.filter(function (c) { return v[c]; }), el = van.map(function (c) { return { c: c, v: v[c].v }; }); el.push({ c: '', v: q.jo });
    el.sort(function (a, b) { return a.v - b.v || (a.c ? 1 : -1); });
    var mn = el[0].v, mx = el[el.length - 1].v, i, n, res = {};
    el.forEach(function (e) { e.x = mx === mn ? 960 : 260 + (e.v - mn) / (mx - mn) * 1400; });
    for (n = 0; n < 200; n++) for (i = 1; i < el.length; i++) { var g = 220 - (el[i].x - el[i - 1].x); if (g > 0) { el[i].x += g / 2; el[i - 1].x -= g / 2; } }
    el.forEach(function (e) { e.x = Math.max(230, Math.min(1690, e.x)); });
    var M = [300, 230, 160, 100], hx = 0;
    var s = '<svg class="hatter" viewBox="0 0 1920 1080"><defs>' + SZINEK.map(function (c) { var p = SZIN[c]; return '<linearGradient id="osz' + c + '" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="' + p.l + '"/><stop offset=".5" stop-color="' + p.b + '"/><stop offset="1" stop-color="' + p.d + '"/></linearGradient>'; }).join('') + '<linearGradient id="feny" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity=".95"/></linearGradient></defs><ellipse cx="960" cy="806" rx="900" ry="92" fill="#3B3FD0" opacity=".5"/><ellipse cx="960" cy="806" rx="900" ry="92" fill="none" stroke="#9FB0FF" stroke-width="5"/>', l = '';
    el.forEach(function (e) {
      if (!e.c) { hx = e.x; s += '<g class="igaz" style="opacity:0;transition:opacity .4s"><path d="M' + (e.x - 26) + ' 190h52v616h-52z" fill="url(#feny)"/><ellipse cx="' + e.x + '" cy="806" rx="60" ry="17" fill="#fff"/></g>'; return; }
      var h = M[r.indexOf(e.c)], x = e.x;
      s += '<g class="oszlop" data-o="' + e.c + '"><path d="M' + (x - 74) + ' 800V' + (800 - h) + 'H' + (x + 74) + 'V800a74 22 0 0 1 -148 0z" fill="url(#osz' + e.c + ')"/><ellipse cx="' + x + '" cy="' + (800 - h) + '" rx="74" ry="22" fill="' + SZIN[e.c].l + '"/><g transform="translate(' + (x - 30) + ' ' + (800 - h + 30) + ') scale(1.25)"><circle cx="24" cy="24" r="24" fill="' + SZIN[e.c].t + '"/><g transform="translate(11 11) scale(1.083)" fill="' + SZIN[e.c].b + '">' + RAJZ[e.c] + '</g></g></g>';
      l += '<div class="tippnev" data-n="' + e.c + '" style="left:' + x + 'px;top:' + (800 - h - 146) + 'px">' + esc(ki(e.c)) + '<div class="u" style="font-size:' + (szam(e.v).length > 6 ? 32 : 50) + 'px">' + szam(e.v) + '</div></div>';
    });
    felulet(reflektorok().replace(/rf(\d)/g, 'uf$1') + s + '</svg><h1 class="kerdes" style="top:20px;height:110px;font-size:' + Math.round(qMeret(q.q) * .72) + 'px">' + esc(q.q) + '</h1><div class="helyes" style="left:' + Math.max(270, Math.min(1650, hx)) + 'px">Helyes válasz<div class="u" style="font-size:' + (szam(q.jo).length > 7 ? 52 : 82) + 'px">' + szam(q.jo) + '</div></div>' + l + '<div class="eredm"></div>');
    void ov.offsetWidth;
    // előbb a tippek (egyforma magasan volna unalmas: a legrosszabbtól a legjobbig), aztán a helyes szám
    for (i = van.length - 1; i >= 0; i--) { yield var_(i ? 500 : 750); $('[data-o=' + van[i] + ']', ov).setAttribute('class', 'oszlop be'); $('[data-n=' + van[i] + ']', ov).style.opacity = 1; Hang.oszlop(van.length - i); }
    yield var_(700); $('.helyes', ov).className = 'helyes be'; $('.igaz', ov).style.opacity = 1; Hang.jo();
    r.forEach(function (c, i) { res[c] = i === 0 && v[c] ? 1 : 0; });
    kozol({ ask: null, rev: { id: utolso.id, res: res, ki: kiJatszott(r), jo: szam(q.jo), hely: r } });
    yield var_(500);
    var d = dijak || ['nyert'];
    $('.eredm', ov).innerHTML = r.slice(0, d.length).map(function (c, i) { return '<div class="e ugrik" style="' + szinhatter(c, 10) + '">' + jel(c, 64) + esc(ki(c)) + (d.length > 1 ? (i ? ' a második' : ' az első') : ' volt közelebb') + '<span>' + (d.length > 1 ? d[i] : '') + '</span></div>'; }).join('');
    yield var_(3300);
  });

  // Megye kiválasztása: a telefon húzza a kijelölést, a tévén ugrál
  var valaszt = korut(function* (c, celok, mod) {
    yield kapu(); yield atadas([c]); csukva();
    var kozep = MEGYEK.filter(function (k) { return S.tul[k] === c; }), kx = 0, ky = 0, cel, idoz;
    kozep.forEach(function (k) { kx += TERKEP[k].kp[0] / kozep.length; ky += TERKEP[k].kp[1] / kozep.length; });
    if (!kozep.length) { kx = 443; ky = 278; }
    function tav(k) { return Math.pow(TERKEP[k].kp[0] - kx, 2) + Math.pow(TERKEP[k].kp[1] - ky, 2); }
    celok = celok.slice().sort(function (a, b) { return tav(a) - tav(b); });
    function cimke(k) { var o = S.tul[k]; if (!o) return mod === 'bazis' ? 'ide kerül a várad' : 'szabad, ' + terjPont() + ' pont'; if (o === c) return 'tornyot építesz'; return S.baz[o] === k ? nev(o) + ' vára, ' + S.tor[o] + ' torony' : nev(o) + ', ' + PONT.foglal + ' pont'; }
    function mutat(k) { if (celok.indexOf(k) < 0) return; if (cel !== k) Hang.lep(); cel = k; T.cel = k; T.cimke = cimke(k); T.frissit(); }
    T.fenyes = {}; celok.forEach(function (k) { T.fenyes[k] = 1; }); T.ki = c; mutat(celok[0]);
    tablak(c); fej(ki(c) + (mod === 'bazis' ? ' várat épít' : mod === 'terj' ? ' megyét választ' : ' célpontot választ'), null);
    var v = yield kerdez({
      k: 'cel', kik: [c], ido: IDO.valaszt, varj: ki(c) + ' választ', adat: { mod: mod, cel: celok[0], celok: celok.map(function (k) { return { k: k, c: S.tul[k] || 'x', s: cimke(k) }; }) },
      mozog: mutat, ervenyes: function (k) { return celok.indexOf(k) >= 0; },
      robot: function (c, ad) {
        var j = celok.slice().sort(function (a, b) { return ertekel(b) - ertekel(a); }), v = j[vel(Math.min(3, j.length))];
        function ertekel(k) { var o = S.tul[k], e = Math.random() * 2; if (!o) return e + TERKEP[k].sz.filter(function (x) { return !S.tul[x]; }).length; if (o === c) return S.tor[c] === 1 ? 5 : 0; if (S.baz[o] === k) return e + (3 - S.tor[o]) * 2; return e + S.ert[k] / 200 + pontja(o) / 1500; }
        setTimeout(function () { mutat(celok[vel(celok.length)]); }, 900 / GYORS); setTimeout(function () { mutat(v); }, 1900 / GYORS); ad(v, 2700);
      }
    });
    var k = v[c] ? v[c].v : cel; mutat(k);
    yield var_(450);
    return k;
  });
  function tablaVissza() { T.fenyes = null; T.cel = null; T.ki = null; tabla(); }

  var foglalKep = korut(function* (c, k, cim, tobb) {
    var p = SZIN[c];
    felulet('<div class="teljes" style="background:radial-gradient(circle 1100px at 50% 52%,' + kevert(p.l, '#FFFFFF', .5) + ' 0%,' + p.b + ' 48%,' + kevert(p.b, p.d, .6) + ' 100%)"></div><svg class="hatter" viewBox="0 0 1920 1080">' + sugarak(960, 560, '#fff', 20, .28) + '<ellipse cx="960" cy="800" rx="560" ry="110" fill="' + p.d + '" opacity=".35"/></svg>' + konfetti() + '<h1 class="nagycim u ugrik" style="color:' + p.t + ';font-size:' + (cim.length > 26 ? 60 : cim.length > 17 ? 80 : 104) + 'px">' + esc(cim) + '</h1><div class="ugrik" style="position:absolute;left:0;top:220px;width:1920px;height:620px;display:flex;align-items:center;justify-content:center">' + tombSvg(k, c, 30, 760) + '</div><div class="also" style="bottom:56px">' + tobb + '</div>', '');
    Hang.foglal(); yield var_(3000);
  });
  function pill(c, p, sz) { return '<div class="pill" style="' + (p > 0 ? 'background:#080C2B;color:#fff' : 'background:' + SZIN[c].b + ';color:' + SZIN[c].t + ';box-shadow:0 0 0 5px #fff') + '"><div class="u" style="color:' + (p > 0 ? '#FFC02E' : 'inherit') + '">' + (p > 0 ? '+' : '−') + Math.abs(p) + '</div>' + esc(sz) + '</div>'; }

  // --- szabályok ---
  function korSzoveg() { return S.kor + '. kör a ' + S.korok + (S.korok === 6 ? '-ból' : '-ből'); }
  function terjPont() { return S.mod === 'hosszu' && S.f === 'terj' ? PONT.oszt : PONT.terj; }
  function bazisok() {   // egymástól minél távolabb, de véletlenül
    function tavolsag(a, b) { var l = {}, s = [a]; l[a] = 0; while (s.length) { var k = s.shift(); if (k === b) return l[k]; TERKEP[k].sz.forEach(function (n) { if (l[n] === undefined) { l[n] = l[k] + 1; s.push(n); } }); } return 9; }
    var jo = null, jp = -1, i;
    for (i = 0; i < 60; i++) { var m = kever(MEGYEK).slice(0, S.sor.length), p = 9; m.forEach(function (a, x) { m.forEach(function (b, y) { if (x < y) p = Math.min(p, tavolsag(a, b)); }); }); p += Math.random() * .9; if (p > jp) { jp = p; jo = m; } }
    S.sor.forEach(function (c, i) { S.baz[c] = jo[i]; });
  }
  function szabad() { return MEGYEK.filter(function (k) { return !S.tul[k]; }); }
  function szomszedos(c, k) { return TERKEP[k].sz.some(function (n) { return S.tul[n] === c; }); }
  function sorrend(kor) { var s = S.sor.slice(), i; for (i = 1; i < kor; i++) s.push(s.shift()); return S.mod === 'villam' && kor === S.korok ? s.sort(function (a, b) { return pontja(b) - pontja(a); }) : s; }
  function ment() { if (!opt.proba) tarol('mentes', { v: 2, kod: kod, S: S, J: J, elso: elso, ido: Date.now() }); }

  var terjeszkedes = korut(function* () {
    var sz = szabad(), dij = sz.length > 1 ? ['2 megyét választ', '1 megyét választ'] : ['1 megyét választ', ''];
    if (sz.length === 2) dij = ['1 megyét választ', '1 megyét választ'];
    fej('Szabad megyék: ' + sz.length, S.mod === 'hosszu' ? 'Felosztás' : 'Terjeszkedés');
    var egyet = S.mod === 'hosszu' || sz.length === 1;
    var r = yield tippKor(S.sor, S.mod === 'hosszu' ? 'A maradék megyék' : 'Terjeszkedés', egyet ? ['1 megyét választ'] : dij, true), n = egyet ? [r[0]] : sz.length === 2 ? [r[0], r[1]] : [r[0], r[0], r[1]], i;
    for (i = 0; i < n.length; i++) {
      var c = n[i], f = szabad(), h = f.filter(function (k) { return szomszedos(c, k); });
      var k = f.length === 1 ? f[0] : yield valaszt(c, h.length ? h : f, 'terj');
      csukva(); S.tul[k] = c; S.ert[k] = terjPont(); tablaVissza(); T.lok(k); Hang.kesz(); tablak(c); uzen(TERKEP[k].nev + ': ' + nevA(c) + ' foglalta el');
      yield var_(1000);
    }
    tablak(null);
  });

  // Hosszú hadjárat: mindenki maga választ várat
  var varValasztas = korut(function* () {
    for (var i = 0; i < S.sor.length; i++) {
      var c = S.sor[i]; if (S.baz[c]) continue;
      var sz = szabad(), j = sz.filter(function (k) { return !TERKEP[k].sz.some(function (n) { return S.tul[n]; }); });
      kovetkezo(c);
      var k = yield valaszt(c, j.length ? j : sz, 'bazis');
      S.baz[c] = k; S.tul[k] = c; S.ert[k] = PONT.bazis; tablaVissza(); T.lok(k); Hang.epit(); tablak(c); fej(nagy(nevA(c)) + ' vára: ' + TERKEP[k].nev, null); ment();
      yield var_(1400);
    }
  });
  // Hosszú hadjárat: mindenki kijelöl egy szomszédos megyét, és közös kérdéssel szerzi meg
  var terjeszkedoKor = korut(function* () {
    var sor = sorrend(S.tk), i, c, kik = [];
    S.jel = {}; fej(S.tk + '. terjeszkedő kör', 'Terjeszkedés'); csukva(); tablaVissza();
    for (i = 0; i < sor.length; i++) {
      c = sor[i]; var h = szabad().filter(function (k) { return !S.jel[k] && szomszedos(c, k); });
      kovetkezo(c);
      if (!h.length) continue;
      var k = h.length === 1 ? h[0] : yield valaszt(c, h, 'terj');
      S.jel[k] = c; kik.push(c); tablaVissza(); Hang.kesz(); yield var_(500);
    }
    if (kik.length) {
      var jo = yield kozosKerdes(kik), n = 0; csukva();
      Object.keys(S.jel).forEach(function (k) { var c = S.jel[k]; if (jo[c]) { S.tul[k] = c; S.ert[k] = PONT.terj; n++; T.lok(k); } });
      S.jel = {}; tablaVissza(); tablak(null); fej(n ? 'Új megyék: ' + n : 'Most senki sem foglalt', null); uzen(n ? 'Új megyék: ' + n : 'Most senki sem foglalt');
      yield var_(1500);
    }
    S.jel = {};
    return kik.length;
  });
  var kozosKerdes = korut(function* (kik) {
    yield kapu(); yield atadas(kik);
    var q = Kerdes.abcd(), hol = {}; Object.keys(S.jel).forEach(function (k) { hol[S.jel[k]] = k; });
    felulet(reflektorok().replace(/rf(\d)/g, 'kf$1') + gyuruSvg('') + '<div style="position:absolute;left:60px;top:44px;font-size:38px;font-weight:700;color:#FFC02E">' + S.tk + '. terjeszkedő kör</div><div style="position:absolute;right:60px;top:44px;font-size:34px">' + TEMAK[q.tema] + '</div><h1 class="kerdes" style="font-size:' + qMeret(q.q) + 'px">' + esc(q.q) + '</h1>' + valaszHtml(q.o) +
      '<div class="also" style="bottom:28px">' + kik.map(function (c) { return '<div class="hely" data-v="' + c + '" style="margin:0 10px;height:92px;font-size:28px;opacity:.55;' + szinhatter(c, 6) + '">' + jel(c, 54) + '<div style="line-height:34px">' + esc(ki(c)) + '<br><span style="font-size:22px">' + TERKEP[hol[c]].nev + '</span></div></div>'; }).join('') + '</div>');
    Hang.kerdes();
    var v = yield kerdez({ k: 'abcd', kik: kik, ido: IDO.abcd, adat: { q: q.q, o: q.o }, robot: robotAbcd(q), ora: oraAllit, ervenyes: function (x) { return x >= 0 && x < 4; }, lett: function (c) { Hang.kesz(); var e = $('[data-v=' + c + ']', ov); if (e) e.style.opacity = 1; } });
    megjegyez(q);
    var jo = {}, res = {}, van = 0;
    kik.forEach(function (c) { jo[c] = !!v[c] && v[c].v === q.jo; res[c] = jo[c] ? 1 : 0; van += res[c]; if (v[c]) $('.valasz[data-i="' + v[c].v + '"] .ki', ov).innerHTML += jel(c, 60, true); });
    yield var_(900);
    $$('.valasz', ov).forEach(function (e, i) { e.className += i === q.jo ? ' jo' : ' nem'; });
    if (van) Hang.jo(); else Hang.rossz();
    kozol({ ask: null, rev: { id: utolso.id, res: res, ki: kiJatszott(kik), jo: q.o[q.jo] } });
    yield var_(3200);
    return jo;
  });
  function nagy(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  var tamadas = korut(function* (c) {
    var utolsoKor = S.kor === S.korok, enyem = db(c), celok;
    fej(null, korSzoveg());
    var lazado = !S.baz[c] && !enyem;
    celok = MEGYEK.filter(function (k) { var o = S.tul[k]; if (o === c) return S.baz[c] === k && S.tor[c] < 3; if (lazado) return S.baz[o] !== k; return utolsoKor || szomszedos(c, k); });
    if (!celok.length) return;
    csukva(); tablak(c); kovetkezo(c);
    if (lazado) { fej('Lázadás! ' + nagy(nevA(c)) + ' bárhol visszatérhet', null); uzen('Lázadás! ' + nagy(nevA(c)) + ' visszatérhet'); Hang.tamad(); yield var_(2000); }
    var k = yield valaszt(c, celok, 'had'), d = S.tul[k];
    if (d === c) {
      fej(ki(c) + ' tornyot épít', null); yield var_(700);
      var e = yield parbaj(c, null, k); csukva(); tablaVissza();
      if (e === 'a') { S.tor[c]++; tabla(); T.lok(k); Hang.epit(); fej('Áll az új torony!', null); uzen('Áll az új torony!'); } else { fej('Nem sikerült a torony', null); uzen('Nem sikerült a torony'); }
      tablak(null); yield var_(1700); return;
    }
    fej(ki(c) + ' megtámadja: ' + TERKEP[k].nev, null); Hang.tamad(); yield var_(1300);
    var varE = S.baz[d] === k, w, valt = false;
    for (; ;) {
      w = yield parbaj(c, d, k, valt); valt = true;   // várostromnál tornyonként más tag jön
      if (w !== 'a') break;
      if (!varE) {
        var regi = S.ert[k]; S.tul[k] = c; S.ert[k] = PONT.foglal;
        yield foglalKep(c, k, TERKEP[k].nev.length > 13 ? 'Új gazda: ' + nev(c) : TERKEP[k].nev + ' új ura: ' + nev(c), pill(c, PONT.foglal, nev(c) + ', összesen ' + pontja(c)) + pill(d, -regi, nev(d)));
        break;
      }
      S.tor[d]--; csukva(); T.fenyes = null; T.cel = null; tabla(); T.lok(k); Hang.torony();
      $('#terkep', root).setAttribute('class', ''); void root.offsetWidth; $('#terkep', root).setAttribute('class', 'remeg'); tablak(c);
      if (S.tor[d] > 0) { fej('Ledőlt egy torony! Még ' + S.tor[d] + ' áll', null); uzen('Ledőlt egy torony! Még ' + S.tor[d] + ' áll'); yield var_(2300); continue; }
      fej('Elesett ' + nevA(d) + ' vára!', null); yield var_(2000);
      var sum = 0, m = 0; MEGYEK.forEach(function (x) { if (S.tul[x] === d) { sum += S.ert[x]; m++; S.tul[x] = c; } }); S.baz[d] = null; S.tor[d] = 0;
      yield foglalKep(c, k, 'Elesett ' + nevA(d) + ' vára!', pill(c, sum, nev(c) + ', ' + m + ' megyét kapott') + pill(d, -sum, nev(d) + ' lázadó lett'));
      break;
    }
    csukva(); tablaVissza(); tablak(null); T.lok(k);
    var sz = w === 'a' ? TERKEP[k].nev + ' ' + nevA(c) + ' kezén' : w === '0' ? 'Senki sem tudta, minden marad' : nagy(nevA(d)) + ' megvédte: ' + TERKEP[k].nev;
    fej(sz, null); uzen(sz); if (w === 'd') Hang.jo(); yield var_(1900);
  });

  var vege = korut(function* () {
    csukva(); tablaVissza();
    var r, e;
    for (; ;) { r = S.sor.slice().sort(function (a, b) { return pontja(b) - pontja(a); }); e = r.filter(function (c) { return pontja(c) === pontja(r[0]); }); if (e.length < 2) break; var g = yield tippKor(e, 'Holtverseny az első helyen!', null, true); S.bon[g[0]] += 10; }
    S.f = 'vege'; if (!opt.proba) tarol('mentes', null);
    var M = [430, 320, 240, 180], hely = r.length === 2 ? [0, 1] : r.length === 3 ? [1, 0, 2] : [1, 0, 2, 3], p = SZIN[r[0]];
    felulet('<div class="teljes" style="background:radial-gradient(circle 1100px at 50% 45%,' + kevert(p.b, '#080C2B', .1) + ' 0%,' + kevert(p.d, '#080C2B', .2) + ' 60%,#080C2B 100%)"></div><svg class="hatter" viewBox="0 0 1920 1080">' + sugarak(960, 480, '#fff', 20, .1) + '</svg>' + konfetti() + '<h1 class="nagycim u ugrik" style="top:44px;font-size:' + (nevA(r[0]).length > 8 ? 72 : 100) + 'px">' + esc(nagy(nevA(r[0]))) + ' a Hódító!</h1><div style="position:absolute;left:0;top:0;width:1920px;height:900px;display:flex;align-items:flex-end;justify-content:center">' + hely.map(function (h) { var c = r[h]; return '<div class="ugrik" style="width:340px;margin:0 12px;text-align:center"><div style="display:flex;justify-content:center;margin-bottom:12px">' + jel(c, 110, true).replace('class="jel"', 'class="jel" style="box-shadow:0 0 0 6px #fff"') + '</div><div style="font-size:38px;font-weight:700;line-height:50px">' + esc(nev(c)) + '</div><div style="height:' + M[h] + 'px;border-radius:30px 30px 0 0;padding-top:24px;' + szinhatter(c) + '"><div class="u" style="font-size:62px;line-height:76px">' + pontja(c) + '</div><div style="font-size:30px">' + (h + 1) + '. hely</div></div></div>'; }).join('') + '</div><button class="gomb" id="ujra" style="position:absolute;left:720px;bottom:42px;width:480px;height:104px;font-size:42px">Új játék</button>', '');
    $('#ujra', ov).onclick = ujra; Hang.gyoztes();
    kozol({ st: 'vege', ask: null, rev: null, hely: r, uz: { f: nagy(nevA(r[0])) + ' a Hódító!', a: '' } });
  });
  function ujra() { S = null; latszo = {}; SZINEK.forEach(function (c) { if (J[c] && !J[c].bot) { J[c].i = -1; J[c].tagok.forEach(function (m) { m.tav = false; m.kiment = 0; }); } }); T.tul = {}; T.jel = {}; T.bazis = {}; T.frissit(); $('#tablak', root).innerHTML = ''; pub = { st: 'varo' }; if (opt.proba) indul(); else { varo(); kozol(); } }

  function indul() {
    if (S) return; Hang.indit(); ebren();
    var van = SZINEK.filter(function (c) { return J[c]; });
    if (!van.length) return;
    if (van.length < 2) SZINEK.forEach(function (c) { if (!J[c] && van.length < 3) { J[c] = { nev: ROBOTOK[c], bot: 1 }; van.push(c); } });
    S = { sor: kever(van), tul: {}, ert: {}, baz: {}, tor: {}, bon: {}, f: 'bazis', mod: mod, korok: MOD[mod].kor, tk: 1, jel: {}, kor: 1, i: 0, ord: [] };
    S.sor.forEach(function (c) { S.tor[c] = 3; S.bon[c] = 0; });
    if (mod === 'villam') bazisok(); fut();
  }
  var fut = korut(function* () {
    pub.st = 'jatek'; csukva(); tabla(); tablak(null);
    if (S.f === 'bazis' && S.mod === 'hosszu') {
      fej('Építsétek fel a váratokat!', 'Kezdés'); uzen('Építsétek fel a váratokat!'); yield var_(1500);
      yield varValasztas(); S.f = 'terj1'; ment();
    }
    if (S.f === 'bazis') {
      fej('Hol lesz a váratok?', 'Kezdés'); uzen('Kisorsoljuk a várakat', 'Figyeld a tévét!'); yield var_(1200);
      for (var i = 0; i < S.sor.length; i++) { var c = S.sor[i], k = S.baz[c]; S.tul[k] = c; S.ert[k] = PONT.bazis; tabla(); T.lok(k); tablak(c); fej(nagy(nevA(c)) + ' vára: ' + TERKEP[k].nev, null); Hang.epit(); yield var_(1700); }
      S.f = 'terj'; ment();
    }
    while (S.f === 'terj1') { var mozgott = szabad().length && S.tk <= TERJ_KOR ? yield terjeszkedoKor() : 0; S.tk++; if (!mozgott || S.tk > TERJ_KOR || !szabad().length) S.f = 'terj'; ment(); }
    while (S.f === 'terj') { if (!szabad().length) { S.f = 'had'; S.kor = 1; S.i = 0; S.ord = sorrend(1); ment(); break; } yield terjeszkedes(); ment(); }
    while (S.f === 'had') {
      if (S.i === 0) { csukva(); tablaVissza(); tablak(null); fej(S.kor === S.korok ? 'Utolsó kör: bárhová támadhattok!' : S.kor === 1 ? 'Kezdődik a háború!' : S.kor + '. kör', korSzoveg()); uzen(S.kor === S.korok ? 'Utolsó kör: bárhová támadhattok!' : S.kor + '. harci kör'); Hang.tamad(); yield var_(2300); }
      yield tamadas(S.ord[S.i]); S.i++;
      if (S.i >= S.ord.length) { S.kor++; S.i = 0; if (S.kor > S.korok) { S.f = 'veg'; ment(); break; } S.ord = sorrend(S.kor); }
      ment();
    }
    yield vege();
  });

  this.folytat = function (m) { J = m.J; elso = m.elso; S = m.S; kerdSz = Date.now(); fut(); };
  this.varo = function () { varo(); kozol(); };
  this.beul = function (c, nv, pid) { J[c] = { tagok: [{ id: pid + '_0', nev: nv, pid: pid, kiment: 0 }], i: -1 }; elso = pid; };
  this.indul = indul;
  if (opt.teszt) { this.S = function () { return S; }; this.J = function () { return J; }; this.T = T; }
}

// ===== TELEFON =====
function Tel(root, net, pid) {
  var P = null, en = null, lap = '', kuldott = {}, be = '', cel = null, kapott = 0, lista = false, valasztott = tarol('szin') || '', kerNev = tarol('nev') || '', hiba = '', tarsak = [];
  root.innerHTML = '<div class="tel"><div class="fejlec" style="display:none"></div><div class="lap"></div><div class="nincsnet">Nincs kapcsolat, újrapróbálom…</div></div>';
  var F = $('.fejlec', root), L = $('.lap', root);
  net.allapot(function (jo) { $('.nincsnet', root).style.display = jo ? 'none' : 'block'; });
  net.figyel('pub', function (v) { P = v; en = (v.pl || []).filter(function (p) { return p.tagok.some(enyem); })[0] || null; rajzol(); });
  function enyem(m) { return m.pid === pid; }
  function sajat() { return en.tagok.filter(enyem); }
  // hány kérdés múlva jön valaki erről a telefonról
  function mikor() { var n = en.tagok.length, i; if (n < 2) return ''; for (i = 1; i <= n; i++) { var m = en.tagok[(en.i + i) % n]; if (enyem(m)) return i === 1 ? 'A következő kérdés ' + (sajat().length > 1 ? 'a tiétek: ' + m.nev : 'a tiéd') + '!' : 'Még ' + (i - 1) + ' kérdés, és ' + (sajat().length > 1 ? m.nev + ' jön' : 'te jössz') + '.'; } return ''; }
  L.innerHTML = '<div class="nagyuz"><div class="u">Csatlakozás…</div>Keresem a tévét.</div>';
  function kuld(o) { o.p = pid; o.ido = Date.now(); net.put('in/' + pid, o); }
  function rezeg(n) { try { if (navigator.vibrate) navigator.vibrate(n); } catch (e) { } }

  function rajzol() {
    if (en) { F.style.display = ''; F.style.cssText = szinhatter(en.c); F.innerHTML = jel(en.c, 44) + '<div class="nv">' + esc(sajat().map(function (m) { return m.nev; }).join(', ')) + '</div><div class="u">' + (P.st === 'varo' ? '' : en.pt) + '</div>'; } else F.style.display = 'none';
    if (!en || P.st === 'varo') return belepo();
    if (P.st === 'vege') return mutat('vege' + P.n, function () {
      var h = P.hely.indexOf(en.c) + 1;
      L.innerHTML = '<div class="nagyuz">' + jel(en.c, 110, true) + '<div class="u">' + (h === 1 ? (en.tagok.length > 1 ? 'Ti vagytok a Hódítók!' : 'Te vagy a Hódító!') : h + '. hely') + '</div>' + en.pt + ' pont</div>' + (P.elso === pid ? '<button class="gomb nagygomb">Új játék</button>' : '');
      var b = $('.gomb', L); if (b) b.onclick = function () { Hang.indit(); kuld({ indit: 1 }); };
    });
    if (sajat().every(function (m) { return m.tav; })) return mutat('tav', function () { L.innerHTML = '<div class="nagyuz">Egy robot játszik helyetted.<div class="u">Itt vagy?</div></div><button class="gomb nagygomb">Visszajöttem</button>'; $('.gomb', L).onclick = function () { kuld({ itt: 1 }); }; });
    var a = P.ask, k = a && a.ki[en.c];
    if (k && k.pid === pid) {
      if (a.k === 'atad') return mutat('atad' + a.id, function () { rezeg([80, 60, 80]); L.innerHTML = '<div class="nagyuz">Add át a telefont!<div class="u" style="font-size:40px;color:#FFC02E">' + esc(k.nev) + '</div>jön a következő kérdéssel.</div><button class="gomb nagygomb">Nálam van</button>'; $('.gomb', L).onclick = function () { kuld({ id: a.id, atvett: 1 }); L.innerHTML = '<div class="nagyuz"><div class="u">Hajrá, ' + esc(k.nev) + '!</div>Mindjárt jön a kérdés.</div>'; }; });
      if (lap !== 'ask' + a.id) { kapott = Date.now(); be = ''; lista = false; cel = a.cel; if (kuldott[a.id] === undefined) rezeg(60); }
      return mutat('ask' + a.id, function () { a.k === 'abcd' ? abcd(a) : a.k === 'tipp' ? tipp(a) : celzo(a); });
    }
    if (k) return mutat('tars' + a.id, function () { L.innerHTML = '<div class="nagyuz">Most a csapatból<div class="u" style="color:#FFC02E">' + esc(k.nev) + '</div>játszik.<div style="margin-top:22px">' + esc(mikor()) + '</div></div>'; });
    if (P.rev) return mutat('rev' + P.rev.id, function () {
      var r = P.rev, reszt = r.res[en.c] !== undefined, jo = r.res[en.c], w = r.ki[en.c], en_ = w && w.pid === pid && en.tagok.length < 2;
      L.innerHTML = '<div class="nagyuz">' + (reszt ? '<div class="u" style="color:' + (jo ? '#6BF0AE' : '#FF9A8E') + '">' + esc(!en_ ? w.nev + (r.hely ? (jo ? ' volt a legközelebb!' : ' ' + (r.hely.indexOf(en.c) + 1) + '. lett') : jo ? ' jól tudta!' : ' most nem tudta') : r.hely ? (jo ? 'Te voltál a legközelebb!' : (r.hely.indexOf(en.c) + 1) + '. lettél') : jo ? 'Jó válasz!' : 'Most nem jött össze') + '</div>' : '') + 'A helyes válasz:<div class="u">' + esc(r.jo) + '</div></div><button class="kisgomb">Hibás ez a kérdés</button>';
      $('.kisgomb', L).onclick = function () { kuld({ id: r.id, rossz: 1 }); this.textContent = 'Köszi, többet nem jön'; this.disabled = true; };
    });
    mutat('uz' + (P.uz ? P.uz.f : '') + P.sz + en.i, function () {
      L.innerHTML = '<div class="nagyuz"><div class="u">' + esc(P.sz ? 'Szünet' : P.uz ? P.uz.f : '') + '</div>' + (P.sz ? 'A következő kérdés előtt megállunk.' : esc(mikor()) || 'Figyeld a tévét!') + '</div><button class="kisgomb">' + (P.sz ? 'Folytatás' : 'Szünet') + '</button>';
      $('.kisgomb', L).onclick = function () { kuld({ szunet: P.sz ? 0 : 1 }); };
    });
  }
  function mutat(k, f) { if (lap === k) return; lap = k; f(); }
  function idosav(a) { return '<div class="idosav"><i style="animation-duration:' + a.ido + 's;animation-delay:-' + (Date.now() - kapott) / 1000 + 's"></i></div>'; }

  function belepo() {
    var fogl = {}, jatek = P.st !== 'varo';
    P.pl.forEach(function (p) { fogl[p.c] = p; });
    var k = 'be' + (en ? en.c : '') + JSON.stringify(P.pl.map(function (p) { return [p.c, p.nev, p.bot, p.tagok]; })) + P.st + (P.elso === pid);
    if (lap === k) return; var m0 = $('#nev', L), fok = m0 && document.activeElement === m0; if (m0) kerNev = m0.value; lap = k;
    if (en) tarsak = sajat().slice(1).map(function (m) { return m.nev; });
    var hely = en ? 4 - en.tagok.length : 0;
    L.className = 'lap';
    L.innerHTML = '<h2>' + (en ? 'Bent vagy! Többen is lehettek egy színen.' : jatek ? 'Már megy a játék. Válassz, kihez ülsz be!' : 'Írd be a neved, és válassz színt!') + '</h2><input class="mezo" id="nev" maxlength="14" placeholder="A neved" aria-label="A neved" autocomplete="off">' +
      '<div class="szinek">' + SZINEK.map(function (c) { var f = fogl[c], tele = f && !f.bot && f.tagok.filter(function (m) { return !enyem(m); }).length >= 4, tilt = tele || (jatek && !f), n = f ? (f.bot ? f.nev : f.tagok.map(function (m) { return m.nev; }).join(', ')) : SZIN[c].nev; return '<button data-c="' + c + '" class="' + (tilt ? 'foglalt' : '') + (en && en.c === c ? ' v' : '') + '" style="' + szinhatter(c, 6) + '"' + (tilt ? ' disabled' : '') + '>' + jel(c, 36) + '<span class="tn" style="font-size:' + (n.length > 22 ? 13 : n.length > 11 ? 15 : 19) + 'px">' + esc(n) + '</span></button>'; }).join('') + '</div>' +
      (en ? '<div class="tarsak">' + tarsak.map(function (t, i) { return '<button class="csipke" data-ki="' + i + '" aria-label="' + esc(t) + ' törlése">' + esc(t) + ' ✕</button>'; }).join('') + (hely > 0 ? '<button class="csipke uj" id="tars">+ Valakinek nincs telefonja</button>' : '') + '</div>' : '') +
      '<div class="also2 hiba">' + hiba + '</div><div style="flex:1"></div>' +
      (en && P.elso === pid ? '<button class="gomb nagygomb">Kezdjük!</button>' : en ? '<div class="also2">Várjuk a többieket…</div>' : '');
    var m = $('#nev', L); m.value = kerNev; if (fok) m.focus();
    function ulj(c) { net.put('join/' + pid, { nevek: [kerNev].concat(tarsak), c: c, ido: Date.now() }); }
    $$('[data-c]', L).forEach(function (b) { b.onclick = function () { ebren(); kerNev = m.value.trim(); if (!kerNev) { m.focus(); $('.hiba', L).textContent = 'Előbb írd be a neved!'; return; } tarol('nev', kerNev); m.blur(); ulj(b.getAttribute('data-c')); rezeg(30); }; });
    m.onchange = function () { kerNev = m.value.trim(); if (en && kerNev) { tarol('nev', kerNev); ulj(en.c); } };
    $$('[data-ki]', L).forEach(function (b) { b.onclick = function () { tarsak.splice(Number(b.getAttribute('data-ki')), 1); ulj(en.c); }; });
    var t = $('#tars', L); if (t) t.onclick = function () {
      var d = $('.tarsak', L); d.innerHTML = '<input class="mezo" id="tnev" maxlength="14" placeholder="Az ő neve" aria-label="A csapattárs neve" autocomplete="off" style="margin:0 10px 0 0;flex:1"><button class="gomb" style="height:52px;padding:0 18px;border-radius:16px;box-shadow:none">Hozzáadom</button>';
      var i = $('#tnev', L); i.focus(); function ad() { var n = i.value.trim(); if (!n) return i.focus(); tarsak.push(n); ulj(en.c); } $('.gomb', d).onclick = ad; i.onkeydown = function (e) { if (e.key === 'Enter') ad(); };
    };
    var g = $('.nagygomb', L); if (g) g.onclick = function () { Hang.indit(); kuld({ indit: 1 }); };
  }
  function abcd(a) {
    L.innerHTML = idosav(a) + '<h2 class="' + (a.q.length > 70 ? 'hosszu' : '') + '">' + esc(a.q) + '</h2>' + a.o.map(function (t, i) { return '<button class="tvalasz' + (t.length > 22 ? ' h' : '') + '" data-i="' + i + '"><span class="b u">' + 'ABCD'[i] + '</span><span>' + esc(t) + '</span></button>'; }).join('') + '<div class="also2"></div>';
    function jeloles() { if (kuldott[a.id] === undefined) return; L.className = 'lap kuldve'; $$('.tvalasz', L)[kuldott[a.id]].className += ' v'; $('.also2', L).textContent = 'Elküldve. Várunk a többiekre.'; }
    L.className = 'lap'; jeloles();
    $$('.tvalasz', L).forEach(function (b, i) { b.onclick = function () { if (kuldott[a.id] !== undefined) return; kuldott[a.id] = i; kuld({ id: a.id, v: i, t: Date.now() - kapott }); rezeg(30); jeloles(); }; });
  }
  function tipp(a) {
    L.className = 'lap';
    if (kuldott[a.id] !== undefined) return elkuldve('A tipped: ' + szam(kuldott[a.id]));
    L.innerHTML = idosav(a) + '<h2 class="' + (a.q.length > 70 ? 'hosszu' : '') + '">' + esc(a.q) + '</h2><div class="szam u">?</div><div class="gombracs">' + '123456789'.split('').map(function (n) { return '<button class="u" data-n="' + n + '">' + n + '</button>'; }).join('') + '<button class="t">Törlés</button><button class="u" data-n="0">0</button><button class="k">Küldés</button></div>';
    var ki = $('.szam', L); function ir() { ki.textContent = be ? szam(Number(be)) : '?'; ki.style.fontSize = be.length > 7 ? '40px' : ''; }
    ir();
    $$('[data-n]', L).forEach(function (b) { b.onclick = function () { if (be.length < 10) be = String(Number(be + b.getAttribute('data-n'))); ir(); }; });
    $('.t', L).onclick = function () { be = be.slice(0, -1); ir(); };
    $('.k', L).onclick = function () { if (!be) return; kuldott[a.id] = Number(be); kuld({ id: a.id, v: Number(be), t: Date.now() - kapott }); rezeg(30); elkuldve('A tipped: ' + szam(Number(be))); };
  }
  function elkuldve(s) { L.innerHTML = '<div class="nagyuz">Elküldve<div class="u">' + esc(s) + '</div>Várunk a többiekre.</div>'; }
  function celzo(a) {
    L.className = 'lap'; if (kuldott[a.id] !== undefined) return elkuldve(TERKEP[kuldott[a.id]].nev);
    var C = {}; a.celok.forEach(function (x) { C[x.k] = x; }); if (!C[cel]) cel = a.cel;
    function nyil(r, x, y) { return '<path d="M0-13L14 9H-14z" transform="translate(' + x + ' ' + y + ') rotate(' + r + ')" fill="#fff" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>'; }
    var sz = SZIN[en.c];
    L.innerHTML = idosav(a) + '<h2 class="kozep">' + (lista ? 'Koppints a megyére!' : a.mod === 'bazis' ? 'Hol legyen a várad?' : a.mod === 'terj' ? 'Húzd a szabad megye felé' : 'Húzd a célpont felé') + '</h2>' + (lista ? '<div class="lista">' + a.celok.map(function (x) { return '<button data-k="' + x.k + '">' + (x.c === 'x' ? '' : jel(x.c, 32, true)) + '<span>' + TERKEP[x.k].nev + '</span><small>' + esc(x.s) + '</small></button>'; }).join('') + '</div>' :
      '<div class="pad"><svg viewBox="0 0 326 326" role="img" aria-label="Irányító"><circle cx="163" cy="163" r="160" fill="#3036A8"/><circle cx="163" cy="163" r="160" fill="none" stroke="#9FB0FF" stroke-width="3"/>' + nyil(0, 163, 42) + nyil(90, 284, 163) + nyil(180, 163, 284) + nyil(270, 42, 163) + '<circle class="gg" cx="163" cy="163" r="44" fill="' + sz.b + '" stroke="#fff" stroke-width="5"/></svg></div>') +
      '<div class="cel"></div><div class="sorg"><button class="gomb kek" style="width:100px;box-shadow:none;font-size:20px;margin-right:12px">' + (lista ? 'Vissza' : 'Lista') + '</button><button class="gomb ok" style="flex:1"></button></div>';
    function mut() { var x = C[cel]; $('.cel', L).innerHTML = (x.c === 'x' ? '' : jel(x.c, 44, true)) + '<div class="kz"><b>' + TERKEP[cel].nev + '</b>' + esc(x.s) + '</div>'; $('.ok', L).textContent = a.mod !== 'had' ? 'Ezt kérem' : x.c === en.c ? 'Építés' : 'Támadás'; $$('[data-k]', L).forEach(function (b) { b.className = b.getAttribute('data-k') === cel ? 'v' : ''; }); }
    function all(k) { if (k === cel) return; cel = k; mut(); rezeg(15); kuld({ id: a.id, cel: k }); }
    function lep(dx, dy) {
      var o = vet(TERKEP[cel].kp[0], TERKEP[cel].kp[1]), h = Math.sqrt(dx * dx + dy * dy), jo = null, jp = 1e9;
      a.celok.forEach(function (x) { if (x.k === cel) return; var q = vet(TERKEP[x.k].kp[0], TERKEP[x.k].kp[1]), vx = q[0] - o[0], vy = q[1] - o[1], t = Math.sqrt(vx * vx + vy * vy), co = (vx * dx + vy * dy) / (t * h); if (co < .3) return; var p = t * (1 + 2.2 * (1 - co)); if (p < jp) { jp = p; jo = x.k; } });
      if (jo) all(jo);
    }
    mut();
    $('.kek', L).onclick = function () { lista = !lista; celzo(a); };
    $('.ok', L).onclick = function () { if (kuldott[a.id] !== undefined) return; kuldott[a.id] = cel; kuld({ id: a.id, v: cel, t: Date.now() - kapott }); rezeg(50); elkuldve(TERKEP[cel].nev); };
    $$('[data-k]', L).forEach(function (b) { b.onclick = function () { all(b.getAttribute('data-k')); }; });
    var pad = $('.pad', L); if (!pad) return;
    var svg = $('svg', pad), gg = $('.gg', pad), A = null, U = null, lepett = false;
    pad.onpointerdown = function (e) { A = U = [e.clientX, e.clientY]; lepett = false; try { pad.setPointerCapture(e.pointerId); } catch (x) { } e.preventDefault(); };
    pad.onpointermove = function (e) {
      if (!A) return; var dx = e.clientX - A[0], dy = e.clientY - A[1], h = Math.sqrt(dx * dx + dy * dy), m = Math.min(1, 95 / (h || 1));
      gg.setAttribute('cx', 163 + dx * m); gg.setAttribute('cy', 163 + dy * m);
      var ux = e.clientX - U[0], uy = e.clientY - U[1]; if (ux * ux + uy * uy > 46 * 46) { U = [e.clientX, e.clientY]; lepett = true; lep(ux, uy); }
    };
    pad.onpointerup = pad.onpointercancel = function (e) {
      if (!A) return; if (!lepett && e.type === 'pointerup') { var r = svg.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2; if (Math.sqrt(dx * dx + dy * dy) > r.width * .15) lep(dx, dy); }
      A = null; gg.setAttribute('cx', 163); gg.setAttribute('cy', 163);
    };
  }
}

// ===== INDÍTÁS =====
(function () {
  var tvEl = $('#tv'), telEl = $('#telbox'), test = document.body;
  Kerdes.temak = (tarol('temak') || Kerdes.temak).filter(function (t) { return TEMAK[t]; }); if (!Kerdes.temak.length) Kerdes.temak = Object.keys(TEMAK);
  Kerdes.szint = tarol('szint') || 'vegyes';
  function meret() { var b = $('#tvbox').getBoundingClientRect(); if (b.width) tvEl.style.transform = 'scale(' + Math.min(b.width / 1920, b.height / 1080) + ')'; var t = telEl.clientHeight; telEl.className = t && t < 480 ? 'kicsi' : ''; }
  window.addEventListener('resize', meret); window.addEventListener('orientationchange', function () { setTimeout(meret, 300); });
  // tévé-távirányító: a nyilak a gombok között lépkednek
  document.addEventListener('keydown', function (e) {
    var i = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key] || { 39: 1, 40: 1, 37: -1, 38: -1 }[e.keyCode]; if (!i || (document.activeElement && document.activeElement.tagName === 'INPUT')) return;
    var b = $$('button', tvEl).filter(function (x) { return !x.disabled && x.offsetParent && ($('#ov.be', tvEl) ? $('#ov', tvEl).contains(x) : true); }); if (!b.length) return;
    b[(b.indexOf(document.activeElement) + i + b.length) % b.length].focus(); e.preventDefault();
  });
  function azon(k) { var a = tarol(k); if (!a) { a = Math.random().toString(36).slice(2, 12); tarol(k, a); } return a; }
  function ujKod() { var b = 'ABCDEFGHJKLMNPRSTUVXYZ', s = ''; while (s.length < 4) s += b[vel(b.length)]; return s; }
  function linkje(kod, db) { return location.href.split(/[?#]/)[0] + '?szoba=' + kod + (dbCim(FIREBASE_URL) === db ? '' : '&db=' + encodeURIComponent(db)); }

  function proba(mod) {
    Hang.indit(); ebren(); test.className = 'proba'; meret();
    var net = new HelyiNet(), pid = 'proba', tv = new Tv(tvEl, net, '', { proba: true, teszt: true, mod: mod }); window.HODITO = tv;
    tv.beul('y', tarol('nev') || 'Játékos', pid); new Tel(telEl, net, pid); tv.indul(); meret();
  }
  function online(db, mentes) {
    Hang.indit(); ebren(); test.className = '';
    try { if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () { }); } catch (e) { }
    var regi = tarol('szoba'); if (regi && !mentes) dbTorol(db, regi);
    var kod = mentes ? mentes.kod : ujKod(); tarol('szoba', kod);
    var net = new FireNet(db, kod), tv = new Tv(tvEl, net, kod, { link: linkje(kod, db), teszt: true }); window.HODITO = tv;
    if (mentes) tv.folytat(mentes); else tv.varo();
    meret();
  }
  function meres() {   // ha a tévé akadozik, magától egyszerű grafikára vált (a váróban visszakapcsolható)
    if (tarol('grafika') || PARAM.grafika) return; var n = 0, t0 = 0;
    function k(t) { if (document.hidden) return; if (!t0) t0 = t; n++; if (t - t0 < 1500) return requestAnimationFrame(k); if (n / (t - t0) * 1000 < 20) { grafika(true); if ($('.kezdo', tvEl)) kezdolap(); } }
    setTimeout(function () { requestAnimationFrame(k); }, 700);
  }
  function kezdolap() {
    var db = dbCim(FIREBASE_URL) || dbCim(tarol('db')), m = tarol('mentes'); if (m && m.v !== 2) m = null; if (m && Date.now() - m.ido > 864e5) m = null;
    if (window.innerWidth < 700 && window.innerHeight > window.innerWidth) return telKezdo();
    test.className = '';
    tvEl.innerHTML = reflektorok() + '<div class="kezdo"><div class="u cim">HÓDÍTÓ</div><div class="alcim">Kvíz és hódítás a tévén, telefonnal a kézben</div><div style="position:absolute;left:470px;top:400px"><svg width="980" height="430" viewBox="60 -40 766 336" id="kt" style="overflow:visible"></svg></div><div class="gombok" style="position:relative">' + (db && m ? '<button class="gomb" id="kf">Folytatás</button>' : '') + (CSAK_PROBA ? '' : '<button class="gomb" id="kj">Játék a tévén</button>') + '<button class="gomb' + (CSAK_PROBA ? '' : ' kek') + '" id="kp">Próba: villámháború</button><button class="gomb kek" id="kh">Próba: hosszú</button></div></div>';
    var t = new Terkep($('#kt')); $('#kt').setAttribute('viewBox', '60 -40 766 400'); var sz = 'rbgy'; MEGYEK.forEach(function (k, i) { t.tul[k] = sz[(TERKEP[k].kp[0] < 300 ? 0 : TERKEP[k].kp[0] > 560 ? (TERKEP[k].kp[1] < 180 ? 1 : 2) : 3)]; }); t.bazis = { gy: 3, bo: 3, be: 3, to: 3 }; t.frissit();
    $('#kp').onclick = function () { proba('villam'); }; $('#kh').onclick = function () { proba('hosszu'); }; if (!CSAK_PROBA) $('#kj').onclick = function () { if (db) dbProba(db).then(function (h) { h ? beallit(db, h) : online(db); }); else beallit('', ''); };
    if ($('#kf')) $('#kf').onclick = function () { online(db, m); };
    meret(); $('.gombok .gomb').focus();
  }
  function beallit(db, h) {
    tvEl.innerHTML = reflektorok() + '<div class="beall"><div class="u" style="font-size:60px;line-height:80px;color:#FFC02E;margin-bottom:30px">Egyszeri beállítás</div>A telefonok egy ingyenes Firebase adatbázison át érik el a tévét.<ol><li>Nyisd meg a console.firebase.google.com oldalt, és hozz létre egy projektet.</li><li>Realtime Database, Create database.</li><li>A Rules fülre másold be ezt:<br><span style="font-family:monospace;font-size:26px;-webkit-user-select:text;user-select:text">{"rules":{"hodito":{"$szoba":{".read":true,".write":true}}}}</span></li><li>Másold ide az adatbázis címét:</li></ol><input id="dbc" aria-label="Az adatbázis címe" placeholder="https://…firebasedatabase.app"><button class="gomb" id="dbok" style="height:90px;padding:0 50px">Mentés</button><div class="hiba" id="dbh" style="margin-top:20px;min-height:50px"></div><button class="gomb kek" id="dbv" style="height:80px;padding:0 40px;margin-top:10px">Vissza</button></div>';
    var hibak = { cim: 'Ezen a címen nem érek el adatbázist. Ellenőrizd, hogy pontosan másoltad-e be.', szabaly: 'Az adatbázis megvan, de nem enged írni. Másold be a fenti szabályt a Rules fülre, és nyomd meg a Publish gombot.' };
    $('#dbc').value = db; $('#dbh').textContent = hibak[h] || ''; $('#dbv').onclick = kezdolap;
    $('#dbok').onclick = function () { var u = dbCim($('#dbc').value); if (!u) { $('#dbh').textContent = 'Ez nem Firebase-cím. Így néz ki: https://…firebasedatabase.app'; return; } $('#dbh').textContent = 'Ellenőrzöm…'; dbProba(u).then(function (h) { if (h) { $('#dbh').textContent = hibak[h]; return; } tarol('db', u); online(u); }); };
    meret();
  }
  function telKezdo() {
    var db = dbCim(FIREBASE_URL); test.className = 'csaktel'; meret();
    telEl.innerHTML = '<div class="tel"><div class="lap"><div class="nagyuz"><div class="u" style="font-size:44px;color:#FFC02E">HÓDÍTÓ</div>' + (CSAK_PROBA ? 'Próbáld ki két robot ellen. Fent látod a tévét, lent a telefonod.' : 'Nyisd meg ezt az oldalt a tévén vagy egy laptopon, aztán olvasd be a képernyőn látható QR-kódot.') + '</div>' + (db ? '<input class="mezo" id="kod" maxlength="4" placeholder="Szoba kódja" aria-label="Szoba kódja" autocomplete="off" style="text-transform:uppercase;text-align:center"><button class="gomb nagygomb" id="kb" style="margin-bottom:20px">Belépés</button>' : '') + '<button class="gomb kek nagygomb" id="kp" style="margin-bottom:22px">Próba: villámháború</button><button class="gomb kek nagygomb" id="kh">Próba: hosszú hadjárat</button></div></div>';
    $('#kp').onclick = function () { proba('villam'); }; $('#kh').onclick = function () { proba('hosszu'); }; if (db) $('#kb').onclick = function () { var k = $('#kod').value.trim().toUpperCase(); if (/^[A-Z]{4}$/.test(k)) telefon(k, db); };
  }
  function telefon(kod, db) { test.className = 'csaktel'; meret(); new Tel(telEl, new FireNet(db, kod), azon('pid')); }

  grafika(PARAM.grafika ? PARAM.grafika === 'egyszeru' : tarol('grafika') === 'egysz');
  var szoba = String(PARAM.szoba || '').toUpperCase(), d = dbCim(PARAM.db) || dbCim(FIREBASE_URL);
  if (/^[A-Z]{4}$/.test(szoba) && d) telefon(szoba, d); else { kezdolap(); meres(); }
})();
