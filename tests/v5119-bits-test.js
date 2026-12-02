// node tests/v5119-bits-test.js — v5.119 (owner 2026-12-02): the Worker chip shows big counts short (15.4K), a server error that only mentions "limit" does not pause the books' checks (only Cloudflare's own limit words do), the last server error is kept with its path and words, and the view button reads God-Mode.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','index.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,400))); };
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.goto(FILE); await p.waitForTimeout(900);
  const s=await p.evaluate(()=>[wkShort(0),wkShort(7),wkShort(999),wkShort(1000),wkShort(15402),wkShort(15479),wkShort(99949),wkShort(1250000)]);
  check('short numbers: 0, 7, 999, 1.0K, 15.4K, 15.5K, 99.9K, 1.3M', JSON.stringify(s)===JSON.stringify(['0','7','999','1K','15.4K','15.5K','99.9K','1.3M']), s);
  const chip=await p.evaluate(()=>{ const w=wkState(); w.n=15402; return wkChipHtml(); }); check('the chip says 15.4K calls today (not 15,402)', /15\.4K calls today/.test(chip) && !/15,402/.test(chip), chip);
  const h=await p.evaluate(()=>[...document.querySelectorAll('.es-seg button')].map(x=>x.textContent)); check('the view buttons read ⚡ God-Mode', h.some(x=>/⚡ God-Mode/.test(x)) && !h.some(x=>x==='⚡ God'), h);
  // a 502 that only says "limit" (BettingPros / a vendor) must not pause the books' checks; Cloudflare's own words must
  const r=await p.evaluate(async()=>{ const orig=window.fetch; const out={}; const mk=(st,body)=>new Response(body,{status:st}); const real=window.__realFetch||null; return out; }); 
  await p.route(/api\.0xbeta\.dev\/props/,r=>r.fulfill({status:502,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{"error":"API limit reached: 100/100 calls"}'}));
  await p.route(/api\.0xbeta\.dev\/live/,r=>r.fulfill({status:503,contentType:'text/html',headers:{'access-control-allow-origin':'*'},body:'Error 1027: Worker exceeded its daily requests limit'}));
  const a=await p.evaluate(async()=>{ const w=wkState(); w.pause=0; try{ await fetch(API_BASE+'/props?x=1'); }catch(e){} return {paused:wkState().pause>Date.now(), err:window._wkErr&&window._wkErr.path, t:window._wkErr&&window._wkErr.t}; });
  check('a 502 saying "API limit reached" does NOT pause the checks, and is kept as the last server error with its path', a.paused===false && a.err==='/props' && /API limit reached/.test(a.t), a);
  const c=await p.evaluate(async()=>{ const w=wkState(); w.pause=0; try{ await fetch(API_BASE+'/live?bets=[]'); }catch(e){} return {paused:wkState().pause>Date.now(), why:wkState().why}; });
  check('Cloudflare’s own "Error 1027 ... daily requests limit" DOES pause, and the reason names the path', c.paused===true && /Cloudflare said the Worker is over its limit/.test(c.why) && /\/live/.test(c.why), c);
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
