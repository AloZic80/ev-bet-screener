// node tests/v5107-propline-box-test.js — v5.107: the control page's Hands-free limits have a PropLine requests-a-day box (up to 1,000) and the source names list PropLine.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,400))); };
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[], posts=[]; p.on('pageerror',e=>errs.push(String(e))); p.on('dialog',d=>d.accept());
  await p.route(/api\.0xbeta\.dev\//,r=>{ const u=new URL(r.request().url()), m=r.request().method(); let out={ok:true};
    if(/handsfree\/limits/.test(u.pathname)){ if(m==='POST'){ posts.push(JSON.parse(r.request().postData()||'{}')); } out={ok:true,limits:{perSport:{on:true,max:15},perGame:{on:true,max:1},perHour:{on:true,max:15},refusals:{on:true,n:4},bank:{on:false,bank:0,pct:5},pin:{budget:90},pnd:{budget:90},pnw:{budget:100},pnl:{budget:1000},oad:{budget:8}},hardBudget:10}; }
    if(/handsfree\/sources/.test(u.pathname)){ out={ok:true,day:'2026-11-30',sources:[{id:'pinnacle',name:'Pinnacle (pinnapi)',used:1,budget:90,left:89},{id:'propline',name:'Pinnacle (PropLine)',role:'fourth',key:true,used:2,budget:1000,left:998}]}; }
    r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(out)}); });
  await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.ctl.tab','all'); localStorage.setItem('mbev.syncKey','abcdef'); });
  await p.goto(FILE); await p.waitForTimeout(1200);
  await p.evaluate(()=>{ var s=document.getElementById('limSum'); var d=s&&s.closest('details'); if(d) d.open=true; var t=document.getElementById('tab-games'); });
  const box=await p.$('#lim-pnl-budget'); check('the Limits has a PropLine requests-a-day box', !!box, 0);
  if(box){ const v=await box.evaluate(e=>[e.value,e.min,e.max]); check('it shows the saved 1000 and allows 10 to 1000', v[0]==='1000' && v[1]==='10' && v[2]==='1000', v); }
  const lab=await p.textContent('#limBody'); check('its label names PropLine and "of 1,000"', /PropLine\) requests a day/.test(lab) && /of 1,000/.test(lab), lab.slice(0,200));
  const hint=await p.textContent('body'); check('the hint says the chain ends with PropLine', /then PinnWire, then PropLine/.test(hint), 0);
  await p.fill('#lim-pnl-budget','400'); await p.click('#limSave'); await p.waitForTimeout(500); check('Save sends the PropLine budget the owner typed (400) and the others as shown', posts.length===1 && posts[0].pnl && posts[0].pnl.budget===400 && posts[0].pnw.budget===100, posts);
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
