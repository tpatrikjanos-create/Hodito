// A játék 4. részéből (index.html) elkészíti a régi tévéknek szóló másolatot. Csak a játék kódjának módosítása után kell.
// Használat:  npm i typescript@5 && node eszkoz/regikod.js
const fs = require('fs'), path = require('path'), ts = require('typescript'), F = path.join(__dirname, '../index.html');
let h = fs.readFileSync(F, 'utf8');
const a = h.indexOf('window.HODITO_UJ = 1;'), b = h.indexOf('</script>', a), kod = h.slice(h.indexOf('\n', a) + 1, b);
const o = ts.transpileModule(kod, { compilerOptions: { target: 'ES5', removeComments: true } }).outputText;
if (/<\/script|function\*/.test(o)) throw new Error('hibás kimenet');
const c = h.indexOf('id="regikod">') + 13, d = h.indexOf('</script>', c);
fs.writeFileSync(F, h.slice(0, c) + '\n' + o + h.slice(d)); console.log('kész,', Math.round(o.length / 1024), 'KB');
