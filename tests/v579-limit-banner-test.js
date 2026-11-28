// node tests/v579-limit-banner-test.js — v5.79 (owner 2026-11-28, on the red line "Background checks of your books are paused (the Worker is over its limit)": "I thought we now have more LIMITS? ... Im paying already ... Yes. fix it").
// A 429 that is BettingPros' own daily calls used up (the Worker passes it on) is that one source's budget: it must NOT pause the checks of your books. Any other 429 still pauses them, and the red line now says what the Worker really answered.
const path=require('path'); const { chromium } = require('playwright'); const fs=require('fs');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+'  → '+JSON.stringify(got)); };
let ANSWER={status:429, body:'{"error":"BettingPros says the limit is used up (429 Limit Exceeded)"}'};
(async()=>{
  const b=await chromium.launch(); const ctx=await b.newContext({timezoneId:'America/Chicago',viewport:{width:390,height:900}});
  await ctx.addInitScript(()=>{ try{ if(sessionStorage.getItem('s')) return; sessionStorage.setItem('s','1'); localStorage.clear(); localStorage.setItem('mbev.cfg',JSON.stringify({books:'Novig, Kalshi',bank:'500',cfgVer:3.03})); }catch(e){} });
  const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.route('**/*',r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html});
    if(/\/props/.test(u)) return r.fulfill({status:ANSWER.status,contentType:'application/json',body:ANSWER.body});
    if(/0xbeta/.test(u)) return r.fulfill({contentType:'application/json',body:'{}'}); if(/espn/.test(u)) return r.fulfill({contentType:'application/json',body:'{"events":[]}'}); return r.abort(); });
  await p.goto('http://app.test/'); await p.waitForTimeout(1500);
  const hit=()=>p.evaluate(async()=>{ await fetch(API_BASE+'/props?sport=NBA'); return { paused:wkPaused(), why:wkState().why, msg:fillWarnState().msg }; });
  let R=await hit();
  check("a 429 that is BettingPros' own limit does not pause the checks of your books", R.paused===false && !/over its limit/.test(R.msg||''), R);
  ANSWER={status:429, body:'slow down'}; R=await hit();
  check('any other 429 still pauses them, for a few minutes, and the red line says what the Worker answered (not just "over its limit")', R.paused===true && /paused for a few minutes \(the Worker answered 429 \(too many requests\)\)/.test(R.msg), R);
  check('no page errors', errs.length===0, errs.slice(0,3));
  await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
