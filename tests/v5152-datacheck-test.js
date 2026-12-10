// node tests/v5152-datacheck-test.js — v5.152: the phone alert from Worker v3.170 links to control.html#datacheck. That address opens the Data and tools tab with the Auto loads card open and scrolled into view; any other address opens the saved tab as before.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
(async()=>{ const b=await chromium.launch(); const errs=[];
  const open=async(url,w)=>{ const p=await (await b.newContext({viewport:{width:w||390,height:800}})).newPage(); p.on('pageerror',e=>errs.push(String(e)));
    await p.route(/api\.0xbeta\.dev\//,r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:'{"ok":true}'}));
    await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.syncKey','abcdef'); localStorage.setItem('mbev.ctl.tab','hf'); }); await p.goto(url); await p.waitForTimeout(900); return p; };
  const look=p=>p.evaluate(()=>{ const r=document.getElementById('auCard').getBoundingClientRect(); return {sel:document.getElementById('tab-other').getAttribute('aria-selected'), paneOther:!document.getElementById('pane-other').hidden, paneHf:!document.getElementById('pane-ap').hidden, oldHf:!!document.getElementById('pane-hf'), open:document.getElementById('auBox').open, top:Math.round(r.top), vh:innerHeight}; });
  for(const w of [390,1280]){ const p=await open(FILE+'#datacheck',w), s=await look(p);
    check(w+' px: #datacheck selects the Data and tools tab and hides the others', s.sel==='true' && s.paneOther && !s.paneHf, s);
    check(w+' px: the Auto loads card is open', s.open===true, s);
    check(w+' px: the Auto loads card is scrolled into view', s.top>=-2 && s.top<s.vh-40, s); await p.context().close(); }
  const p=await open(FILE,390); let s=await look(p);
  check('no hash: an old saved tab (hf, removed in v5.168) opens the Autopilot tab and the Auto loads card stays closed', s.sel==='false' && s.paneHf && !s.oldHf && !s.paneOther && s.open===false, s);
  await p.evaluate(()=>{ location.hash='datacheck'; }); await p.waitForTimeout(400); s=await look(p);
  check('changing the address to #datacheck on an open page goes there too', s.sel==='true' && s.paneOther && s.open===true, s);
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
