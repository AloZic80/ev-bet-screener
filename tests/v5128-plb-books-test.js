// node tests/v5128-plb-books-test.js — v5.128: Hard Rock is off the PropLine books list, Novig and ProphetX are on it; the Autopilot never sends a row that came from the PropLine board; a ProphetX card that cannot be prefilled says so.
const fs=require('fs'), path=require('path'); const s=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,300))); };
const pl=(s.match(/const PLB_BOOKS=\[(.*?)\];/)||[])[1]||'';
check('the PropLine books list has no Hard Rock and has Novig and ProphetX', !/hardrock/i.test(pl) && /\['novig','Novig'\]/.test(pl) && /\['prophetx','ProphetX'\]/.test(pl), pl);
check('the five default books are unchanged and Novig/ProphetX are not on by default', /const PLB_ON_BY_DEFAULT=\['bovada','heritage','betus','kalshi','polymarket_us'\]/.test(s), 0);
check('a saved choice for a book that is not in the list (old Hard Rock) is dropped', /lsGetJSON\('mbev\.plb\.books',PLB_ON_BY_DEFAULT\)\.filter\(k=>PLB_BOOKS\.some/.test(s), 0);
check('the Autopilot skips rows that came from the PropLine board, for Novig and for ProphetX', /LIVE_BOOK\(r\.book\)==='novig' && !\/\^plb-\/\.test\(String\(r\.apiKey/.test(s) && /\/prophetx\/i\.test\(String\(x\.book\|\|''\)\) && !\/\^plb-\/\.test\(String\(x\.apiKey/.test(s), 0);
check('plbToRows gives its rows an apiKey that starts with plb-', /apiKey:'plb-'\+g\.id/.test(s), 0);
check('a ProphetX card that cannot be prefilled says so in the logo tooltip, safely', /function pxNoPrefill\(r\)\{ try\{/.test(s) && /pxNoPrefill\(r\)\?'\. ProphetX cannot prefill this kind of bet/.test(s), 0);
check('the Worker\'s own Autopilot is covered too: caPicksBody and caApQuotes skip plb- rows', /ap=autoOn\(\) && LIVE_BOOK\(r\.book\)==='novig' && !\/\^plb-\//.test(s) && /* v5.168: the Autopilot quotes list now reads (scApproved(r) || caOldPxOk(r)), the old-price Novig picks too; the plb- skip is unchanged */ /return \(scApproved\(r\) \|\| caOldPxOk\(r\)\) && LIVE_BOOK\(r\.book\)==='novig' && !\/\^plb-\//.test(s), 0);
console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
