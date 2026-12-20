// node tests/v5182-autopilot-counter-test.js — v5.182 (owner 2026-12-20: "ok, lets do the 100, then adjust, then another 100, and adjust minor", then "Add the counter"): the Control page shows how many of the Autopilot's bets are settled, toward the 100-bet review (then 200). Display only: it reads the Bet log and changes no decision, stake or limit.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
const day=new Date().toLocaleDateString('en-CA',{timeZone:'America/Chicago'});
const ap=(res,extra)=>Object.assign({id:'x'+Math.random(),stake:2,price:0.5,snap:{cap:{system:'autopilot'}},result:res},extra||{});
async function run(log,w,rawLog){ const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:w||1280,height:900}}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.route(/api\.0xbeta\.dev\//,r=>{ const u=new URL(r.request().url()); let out={ok:true};
    if(/autopilot\/limits/.test(u.pathname)) out={ok:true,now:{daily:15,order:5,apDaily:40,apOrder:10},pending:[],ceiling:{daily:25,order:5},floor:{daily:1,order:1},usingDefaults:false,log:[]};
    else if(/autobet\/status/.test(u.pathname)) out={ok:true,mode:'LIVE',requireArm:true,armed:true,budget:40,reserved:1.84,left:38.16,day,apDaily:40,orders:[],killed:false,kill:{on:false},systems:{autopilot:{killed:false,killedOwn:false,armed:true}},books:{autopilot:{novig:true}}};
    r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(out)}); });
  await p.addInitScript(([lg,raw])=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.ctl.tab','all'); localStorage.setItem('mbev.syncKey','abcdef'); localStorage.setItem('mbev.log', raw!=null?raw:JSON.stringify(lg)); },[log,rawLog===undefined?null:rawLog]);
  await p.goto(FILE+'?full=1'); await p.waitForTimeout(1500);
  const t=await p.evaluate(()=>({txt:(document.getElementById('apCount')||{}).textContent||'', sw:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth}));
  await b.close(); return {t,errs}; }
(async()=>{
  const log=[ap('win'),ap('win'),ap('loss'),ap('push'),ap(undefined),ap('',{sold:true}),{id:'h1',stake:5,snap:{cap:{system:'hand'}},result:'win'},{id:'h2',stake:5,result:'loss'},ap('win',{wsys:'autopilot',snap:{}}),{id:'hf',wsys:'handsfree',result:'win'}];
  const A=await run(log);
  check('(a) counts only Autopilot rows (7: a card system or wsys; the hand and Hands-free rows are left out), settled = win, loss, push or sold',
    /Autopilot bets settled: 6 of 100 before the first review · 7 placed in all, 1 not settled yet · record 3-1\. Too few to tell skill from luck\./.test(A.t.txt), A.t.txt);
  check('(a) no page error, no sideways scroll', A.errs.length===0 && A.t.sw<=A.t.cw+1, [A.errs,A.t]);
  const many=[]; for(let i=0;i<100;i++) many.push(ap(i%2?'win':'loss'));
  const B=await run(many); check('(b) at 100 settled it says the 100-bet review is due', /Autopilot bets settled: 100 of 200 \(the 100-bet review is due\) · 100 placed in all, 0 not settled yet · record 50-50\./.test(B.t.txt), B.t.txt);
  const many2=[]; for(let i=0;i<200;i++) many2.push(ap('win'));
  const C=await run(many2); check('(c) at 200 settled it says the 200-bet review is due', /200 of 200 \(the 200-bet review is due\)/.test(C.t.txt), C.t.txt);
  const D=await run([]); check('(d) an empty log: 0 of 100', /Autopilot bets settled: 0 of 100 before the first review · 0 placed in all, 0 not settled yet · record 0-0/.test(D.t.txt), D.t.txt);
  const E=await run(null,1280,'{not json'); check('(e) an unreadable log is said, not a wrong number', /Autopilot bets counted: Could not read your Bet log\./.test(E.t.txt) && E.errs.length===0, [E.t.txt,E.errs]);
  for(const w of [390,1000,1960]){ const X=await run(log,w); check('(f) '+w+' px: no sideways scroll, no page error', X.t.sw<=X.t.cw+1 && X.errs.length===0, [X.t,X.errs]); }
  console.log(pass+' passed, '+fail+' failed'); if(fail) process.exit(1);
})();
