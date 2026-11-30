// node tests/v5103-pxfields-test.js — v5.103: the control page's "Check ProphetX fields" button shows the field names and sample values of a ProphetX order, fill and transaction, read only, with no key, no balance and no email-like field.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,400))); };
const SELF={version:'v3.90',counts:{orders:3,fills:3,transactions:9},errors:{},balance:{total:51.61,secret:'zzz'},sample:{order:{order_id:'abc',status:'FILLED',price:45.87,stake:1,access_token:'SHOULD-NOT-SHOW',email:'a@b.c'},fill:{trade_id:'t1',price:'45.87',stake:'1.00',payout:'2.18',result:'WON',market:'Moneyline'},transaction:{type:'PAYOUT',amount:2.18}}};
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[], calls=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.route(/api\.0xbeta\.dev\//,r=>{ const u=new URL(r.request().url()); calls.push(r.request().method()+' '+u.pathname); r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(/selftest/.test(u.pathname)?SELF:{ok:true})}); });
  await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.ctl.tab','all'); localStorage.setItem('mbev.syncKey','abcdef'); });
  await p.goto(FILE); await p.waitForTimeout(900); await p.click('#pxfGo'); await p.waitForTimeout(700); const t=await p.textContent('#pxfOut');
  check('the button lists the order, fill and transaction fields with their values', /order:/.test(t) && /status: FILLED/.test(t) && /fill:/.test(t) && /result: WON/.test(t) && /price: 45\.87/.test(t) && /transaction:/.test(t) && /counts: \{"orders":3/.test(t), t);
  check('no token, email, key or balance is shown', !/SHOULD-NOT-SHOW|a@b\.c|51\.61|zzz|access_token|email/.test(t), t);
  check('it only reads: one GET to the selftest route', calls.filter(c=>/selftest/.test(c)).length===1 && calls.filter(c=>/selftest/.test(c))[0].startsWith('GET'), calls);
  check('the Copy button appears after reading', await p.$eval('#pxfCopy',e=>!e.hidden), null);
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
