// node tests/v5127-floor-test.js — v5.127: a smallest bet ("least") next to the largest ("most") for the Autopilot and the Hands-free; each saves at once and is sent as apMin / hfMin.
const fs=require('fs'), path=require('path'); const s=fs.readFileSync(path.join(__dirname,'..','control.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,300))); };
const pane=id=>{ const i=s.indexOf('id="'+id+'"'); const j=s.indexOf('class="tabpane"',i+10); return s.slice(i, j>0?j:s.length); };
check('Autopilot card: a "least" box and a "most" box, in the Autopilot tab', /id="apLApMin"/.test(pane('pane-ap')) && /id="apLApOrder"/.test(pane('pane-ap')), 0);
check('v5.168: the Hands-free boxes are gone (no apLMin, apLOrder, apLBets, apLDaily, hfMin)', !/id="apL(Min|Order|Bets|Daily)"/.test(s) && !/hfMin/.test(s), 0);
check('the Autopilot Save sends its own floor (apMin) and says "least" in the confirmation', /body\.apMin=mm/.test(s) && /least per bet/.test(s) && /One bet, least/.test(s), 0);
check('the Autopilot boxes are filled from the Worker (now.apMin)', /APL\.now\.apMin/.test(s), 0);
check('the stale "shared $50 a day" words are gone and the $75 total (both systems) is gone too (v5.168)', !/still stops at the shared \$50 a day/.test(s) && !/most both can spend is \$75/.test(s), 0);
console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
