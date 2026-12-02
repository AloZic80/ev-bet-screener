// node tests/v5123-prophetx-tab-test.js — v5.123: a ProphetX link no longer opens in the narrow side window (its site says "This screen is too small"); Novig, Kalshi, Polymarket and DraftKings links still do.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','index.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1400,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.goto(FILE); await p.waitForTimeout(900);
  const r=await p.evaluate(()=>{ const calls=[]; window.open=function(u,n,f){ calls.push({u:u,n:n,f:f||''}); return {focus(){},location:{}}; };
    const out={}; for(const [k,href] of [['px','https://www.prophetx.co/?action=addtobetslip&line_id=1'],['novig','https://novig.com/events/x/novig'],['kalshi','https://kalshi.com/markets/x']]){
      calls.length=0; const a=document.createElement('a'); a.href=href; a.target='_blank'; a.addEventListener('click',e=>e.preventDefault()); document.body.appendChild(a);
      a.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true})); out[k]=calls.map(c=>c.f); a.remove(); }
    return out; });
  check('a ProphetX link does not open the narrow popup window', !r.px.some(f=>/popup=yes/.test(f)), r.px);
  check('a Novig link still opens in the side window', r.novig.some(f=>/popup=yes/.test(f)), r.novig);
  check('a Kalshi link still opens in the side window', r.kalshi.some(f=>/popup=yes/.test(f)), r.kalshi);
  const src=require('fs').readFileSync(path.join(__dirname,'..','index.html'),'utf8');
  check('the Board/Jarvis ProphetX slip button opens a normal tab, not slipWindow()', src.includes("(src==='px'?window.open('about:blank','_blank'):slipWindow())"), null);
  check('no page errors', errs.length===0, errs);
  await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
