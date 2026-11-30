// node tests/v5105-left-test.js — v5.105 (owner: the Hands-free showed $6 used and $3 left because the Autopilot's $1 counted): the Hands-free panel's "left" is its own $10 minus its own orders (Worker v3.114 reservedBy); the Autopilot's left stays the shared $50 minus everything; an older Worker keeps the old sum. The Price sources footer names PinnWire.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,400))); };
const T=Date.now(); const ord=(k,c)=>({t:T-1000,key:k,result:'placed',cost:c,name:'x',day:new Date().toISOString().slice(0,10)});
async function run(by){ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.route(/api\.0xbeta\.dev\//,r=>{ const u=new URL(r.request().url()); let out={ok:true};
    if(/autopilot\/limits/.test(u.pathname)) out={ok:true,now:{daily:10,order:1},pending:[],ceiling:{daily:25,order:5},floor:{daily:1,order:1},usingDefaults:false,log:[]};
    else if(/autobet\/status/.test(u.pathname)) out=Object.assign({ok:true,mode:'LIVE',killed:false,requireArm:true,armed:true,budget:50,reserved:7,left:43,orders:[ord('a1',1),ord('hf:b1',2),ord('hf:b2',2),ord('hf:b3',2)],systems:{autopilot:{killed:false,armed:true},handsfree:{killed:false,armed:true}},books:{autopilot:{novig:true,prophetx:false},handsfree:{novig:true,prophetx:false}}}, by?{reservedBy:{handsfree:6,autopilot:1}}:{});
    r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(out)}); });
  await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.ctl.tab','all'); localStorage.setItem('mbev.syncKey','abcdef'); });
  await p.goto(FILE); await p.waitForTimeout(1500); const t=await p.evaluate(()=>({hf:document.getElementById('sysHfNums').textContent.replace(/\s+/g,' '), ap:document.getElementById('sysAutoNums').textContent.replace(/\s+/g,' '), foot:document.getElementById('srcCard').textContent})); await b.close(); return {t,errs}; }
(async()=>{ const A=await run(true), B=await run(false);
  check('with the Worker split: Hands-free shows $4.00 left (its own $10 minus its own $6), Autopilot keeps $43.00 left (the shared $50 minus all $7)', /\$4\.00left/.test(A.t.hf.replace(/ /g,'')) && /\$43\.00left/.test(A.t.ap.replace(/ /g,'')), A.t);
  check('an older Worker with no split keeps the old sum ($10 minus all $7 = $3.00 left)', /\$3\.00left/.test(B.t.hf.replace(/ /g,'')), B.t);
  check('the Price sources footer names PinnWire in the order pinnapi, Pinnodds, PinnWire', /pinnapi, then Pinnodds, then PinnWire/.test(A.t.foot), A.t.foot.slice(-300));
  check('no page errors', A.errs.length===0 && B.errs.length===0, [A.errs,B.errs]); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
