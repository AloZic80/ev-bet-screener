// node tests/v5108-whynot-test.js — v5.108: when the Board row has no stake, "Almost made it" names the row's own first warning instead of the general "no stake left after your limits".
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','index.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,400))); };
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.goto(FILE); await p.waitForTimeout(800);
  const out=await p.evaluate(()=>{ window.scAhead=()=>true; window.rowAwol=()=>false; window.evDisplayState=()=>'actionable'; var base={pass:true,stake:0,prior:false,outlier:false,qGone:false,flags:[]};
    return { warn:apWhyNot(Object.assign({},base,{flags:[['info','fyi'],['warn','model-only limit reached (3 a day, no market confirmation) — skip']]})), none:apWhyNot(Object.assign({},base)), out:apWhyNot(Object.assign({},base,{flags:[['out','odds unreadable']]})), ok:apWhyNot(Object.assign({},base,{stake:5})) }; });
  check('a row with a warning says it: "no stake: model-only limit reached ..."', /^no stake: model-only limit reached/.test(out.warn), out);
  check('a row with no flag keeps the general words', out.none==='no stake left after your limits', out);
  check('an out flag is named too', /^no stake: odds unreadable/.test(out.out), out);
  check('a row with a stake falls through as before', out.ok!=='no stake left after your limits' && !/^no stake/.test(out.ok), out);
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
