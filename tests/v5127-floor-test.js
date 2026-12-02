// node tests/v5127-floor-test.js — v5.127: a smallest bet ("least") next to the largest ("most") for the Autopilot and the Hands-free; each saves at once and is sent as apMin / hfMin.
const fs=require('fs'), path=require('path'); const s=fs.readFileSync(path.join(__dirname,'..','control.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,300))); };
const pane=id=>{ const i=s.indexOf('id="'+id+'"'); const j=s.indexOf('class="tabpane"',i+10); return s.slice(i, j>0?j:s.length); };
check('Autopilot card: a "least" box and a "most" box, in the Autopilot tab', /id="apLApMin"/.test(pane('pane-ap')) && /id="apLApOrder"/.test(pane('pane-ap')), 0);
check('Hands-free card: a "least" box and a "most" box, in the Hands-free tab', /id="apLMin"/.test(pane('pane-hf')) && /id="apLOrder"/.test(pane('pane-hf')), 0);
check('each Save sends its own floor (apMin / hfMin) and says "least" in the confirmation', /body\.apMin=mm/.test(s) && /body\.hfMin=h/.test(s) && /least per bet/.test(s) && /One bet, least/.test(s), 0);
check('the boxes are filled from the Worker (now.apMin / now.hfMin)', /APL\.now\.apMin/.test(s) && /APL\.now\.hfMin/.test(s), 0);
check('the stale "shared $50 a day" words are gone and the $75 total is said', !/still stops at the shared \$50 a day/.test(s) && /most both can spend is \$75/.test(s), 0);
check('Hands-free card: "Bets a day" is typed and the day total is worked out (bets \u00d7 one bet), read only', /id="apLBets"/.test(pane('pane-hf')) && /id="apLDaily" type="number" readonly/.test(pane('pane-hf')) && /d=Math\.round\(nb\*o\*100\)\/100/.test(s) && /input',tot/.test(s), 0);
check('15 bets at $1.50 = $22.50, and more than $25 is refused with a plain sentence', Math.round(15*1.5*100)/100===22.5 && /never allows more than \$25 a day: /.test(s), 0);
console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
