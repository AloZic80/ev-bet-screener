// node tests/v5117-links-test.js — v5.117: the PropLine card has a Links tick that adds &links=1 to the look (and nothing else changes); the props card text no longer says nothing is placed.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,400))); };
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[], calls=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.route(/api\.0xbeta\.dev\//,r=>{ const u=new URL(r.request().url()); calls.push(u.pathname+u.search); let out={ok:true}; if(/propline\/look/.test(u.pathname)) out={ok:true,sport:'basketball_nba',games:3}; r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(out)}); });
  await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.ctl.tab','all'); localStorage.setItem('mbev.syncKey','abcdef'); });
  await p.goto(FILE); await p.waitForTimeout(1000);
  check('the PropLine card has a Links tick, off by default', await p.$eval('#plLinks',e=>e.type==='checkbox'&&!e.checked));
  await p.evaluate(()=>{ var e=document.getElementById('plRead'); while(e){ if(e.tagName==='DETAILS') e.open=true; if(e.hidden) e.hidden=false; e=e.parentElement; } });
  await p.click('#plRead'); await p.waitForTimeout(500);
  check('without the tick the look has no links parameter', calls.filter(c=>/propline\/look/.test(c)).length===1 && !/links=1/.test(calls.filter(c=>/propline\/look/.test(c))[0]), calls);
  await p.check('#plLinks'); await p.click('#plRead'); await p.waitForTimeout(500);
  check('with the tick the look asks &links=1', /links=1/.test(calls.filter(c=>/propline\/look/.test(c)).pop()||''), calls);
  const txt=await p.evaluate(()=>document.body.textContent.replace(/\s+/g,' '));
  check('the props card says the Autopilot can place what it passes, and no longer says nothing is placed', /If the Autopilot is armed with Automatic sending on, it places the ones it passes/.test(txt) && !/Nothing is placed: you press Bet yourself/.test(txt));
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
