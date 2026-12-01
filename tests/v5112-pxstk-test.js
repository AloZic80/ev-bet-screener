// node tests/v5112-pxstk-test.js — v5.112 (owner: "ProphetX same as Novig, as the Board suggests"): the ProphetX order is the Board stake rounded to cents, at most $10; no stake means nothing is sent.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','index.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,300))); };
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.goto(FILE); await p.waitForTimeout(700);
  const o=await p.evaluate(()=>({ a:pxStk({stake:5}), b:pxStk({stake:9.1}), c:pxStk({stake:12}), z:pxStk({stake:30}), d:pxStk({stake:0}), e:pxStk({stake:'x'}), f:pxStk(null), g:pxStk({stake:2.504}), h:pxStk({stake:-3}) }));
  check('5 gives 5, 9.1 gives 9.1, 30 and 12 are cut to 10, 2.504 rounds to 2.5', o.a===5 && o.b===9.1 && o.c===10 && o.g===2.5 && o.z===10, o);
  check('no stake, a bad stake, a negative or no row gives 0 (nothing is sent)', o.d===0 && o.e===0 && o.f===0 && o.h===0, o);
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
