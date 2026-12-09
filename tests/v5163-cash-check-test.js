// node tests/v5163-cash-check-test.js — v5.163 (owner 2026-12-08: "lets do the check so we wont be guessing"; Worker v3.183): the Novig cash check page asks ONE read-only question (GET /autobet/novig-cash) with the saved sign-in and shows the answer; a wrong password and a missing route are said plainly; nothing is posted
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','cash-check.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); const errs=[];
  const open=async(mode)=>{ const p=await (await b.newContext()).newPage(); p.on('pageerror',e=>errs.push(String(e))); const W={reqs:[]};
    await p.route(/api\.0xbeta\.dev\//,r=>{ const q=r.request(); W.reqs.push({m:q.method(),u:new URL(q.url()).pathname,h:q.headers()}); if(mode==='down'){ r.abort(); return; } let st=200, out={ok:true,mode:'LIVE',results:[{path:'/v3/account/balance',status:200,answer:{cash:50.28,available:12.5}},{path:'/v3/balance',status:404,answer:'[text]'}]}; if(mode==='401'){ st=401; out={ok:false,error:'wrong sync password'}; } if(mode==='404'){ st=404; out={ok:false}; } r.fulfill({status:st,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(out)}); });
    await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.syncKey','abcdef'); }); await p.goto(FILE); await p.waitForTimeout(300); return {p,W}; };
  let {p,W}=await open('ok');
  check('nothing is asked until the button is pressed', W.reqs.length===0, W.reqs);
  await p.click('#go'); await p.waitForTimeout(500); let t=await p.evaluate(()=>document.getElementById('out').textContent);
  check('one GET to /autobet/novig-cash with the saved passphrase and sync password, and nothing else', W.reqs.filter(r=>r.m!=='OPTIONS').length===1 && W.reqs.some(r=>r.m==='GET'&&r.u==='/autobet/novig-cash'&&r.h['x-screener-pass']==='pass1234'&&r.h['x-sync-key']==='abcdef'), W.reqs.map(r=>r.m+' '+r.u));
  check('the answer is shown, each question with its status', /\/v3\/account\/balance/.test(t) && /"cash": 50\.28/.test(t) && /"available": 12\.5/.test(t) && /404/.test(t), t);
  check('the saved password is never printed on the page', !/pass1234|abcdef/.test(await p.content()), null); await p.context().close();
  ({p,W}=await open('401')); await p.click('#go'); await p.waitForTimeout(400); t=await p.evaluate(()=>document.getElementById('out').textContent); check('a refused password is said plainly', /did not accept the passphrase or the sync password/.test(t), t); await p.context().close();
  ({p,W}=await open('404')); await p.click('#go'); await p.waitForTimeout(400); t=await p.evaluate(()=>document.getElementById('out').textContent); check('a Worker without the route is said plainly', /does not have the cash check yet/.test(t), t); await p.context().close();
  ({p,W}=await open('down')); await p.click('#go'); await p.waitForTimeout(400); t=await p.evaluate(()=>document.getElementById('out').textContent); check('no connection is said plainly', /Could not reach the Worker/.test(t), t); await p.context().close();
  check('no page errors', errs.length===0, errs.slice(0,3));
  await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
