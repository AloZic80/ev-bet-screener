// node tests/v572-autopilot-limits-test.js — v5.98 (owner: "remove the $10 budget"): the Autopilot budget card is gone; the $1 an order stays with Hands-free only.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got))); };
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.route(/api\.0xbeta\.dev\//,r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:'{"ok":true}'}));
  await p.goto(FILE); await p.waitForTimeout(1000);
  check('no Autopilot budget card', await p.evaluate(()=>!document.getElementById('apLCard')&&!document.getElementById('apLDaily')));
  check('Hands-free limits card still there', await p.evaluate(()=>!!document.getElementById('limCard')));
  check('no page errors', errs.length===0, errs);
  await b.close(); console.log(fail?'FAILED':'ok'); process.exit(fail?1:0); })();
