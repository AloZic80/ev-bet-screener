// node tests/v5135-approved-starts-at-test.js — v5.135 item 25 (words only): a day approved the evening before, before its start hour, reads "Approved for today, starts at 4:00 AM" on the control page, not "Not armed: press PROCEED". Otherwise the old words.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,400))); };
const day=new Date().toLocaleDateString('en-CA',{timeZone:'America/Chicago'});
async function run(ap){ const b=await chromium.launch(); const p=await (await b.newContext()).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.route(/api\.0xbeta\.dev\//,r=>{ const u=new URL(r.request().url()); let out={ok:true}; if(/autobet\/status/.test(u.pathname)) out={ok:true,mode:'LIVE',killed:false,requireArm:true,armed:false,budget:55,reserved:0,left:50,day,apDaily:40,orders:[],systems:{autopilot:Object.assign({killed:false,armed:false},ap),handsfree:{killed:false,armed:false}},books:{autopilot:{novig:true},handsfree:{novig:true}},reservedBy:{autopilot:0,handsfree:0}};
    r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(out)}); });
  await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.ctl.tab','all'); localStorage.setItem('mbev.syncKey','abcdef'); });
  await p.goto(FILE); await p.waitForTimeout(1500); const t=await p.evaluate(()=>({a:document.getElementById('sysAutoState').textContent,h:document.getElementById('sysHfState').textContent})); await b.close(); return {t,errs}; }
(async()=>{ const A=await run({armedTodayFrom:4}); check('approved, starts 4: "Approved for today, starts at 4:00 AM"', /Approved for today, starts at 4:00 AM/.test(A.t.a) && !/Not armed/.test(A.t.a), A.t);
  check('Hands-free with nothing approved still says Not armed', /Not armed: press PROCEED/.test(A.t.h), A.t);
  const B=await run({armedTodayFrom:13.5}); check('13.5 reads 1:30 PM', /starts at 1:30 PM/.test(B.t.a), B.t);
  const C=await run({}); check('an older Worker (no field): the old words', /Not armed: press PROCEED/.test(C.t.a) && C.errs.length===0, C.t);
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
