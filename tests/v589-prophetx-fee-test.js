// node tests/v589-prophetx-fee-test.js [index.html] — v5.89 (owner 2026-11-29: ProphetX "charges a 2% fee on net gains"; "Ok. GO"): the ProphetX fee is 2% of the profit, which is 2% × (1 − price) of the stake (Kalshi's shape), not a flat % of the stake.
// The arithmetic is done by hand here, not with the page's own functions. Also: the Settings box says "net gains" and starts at 2; an old saved ProphetX value (a flat % of stake) is replaced by 2 once, and a value typed after that is kept; Kalshi, Polymarket, Novig and the licensed books are untouched.
const path=require('path'); const fs=require('fs'); const { chromium } = require('playwright');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,300))); };
const near=(a,b,e)=>Math.abs(a-b)<=(e||1e-9);
async function page(b, saved){ const ctx=await b.newContext({viewport:{width:1280,height:900}}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await ctx.addInitScript(([s])=>{ try{ if(sessionStorage.getItem('s')) return; sessionStorage.setItem('s','1'); localStorage.clear(); if(s) localStorage.setItem('mbev.cfg', JSON.stringify(s)); }catch(e){} }, [saved||null]);
  await p.route('**/*',r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html}); if(/espn/.test(u)) return r.fulfill({contentType:'application/json',body:'{"events":[]}'}); if(/api\.0xbeta\.dev/.test(u)) return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{}'}); return r.abort(); });
  await p.goto('http://app.test/'); await p.waitForTimeout(1200); return {p,ctx,errs}; }
(async()=>{ const b=await chromium.launch();
  { const {p,ctx,errs}=await page(b,null);
    const f=await p.evaluate(()=>{ const c={prophet:2,kalshi:7,poly:6.95,novig:0,fliff:2,fdp:2,book:0}; const o={}; for(const pr of [0.25,0.5,0.8]) o[pr]=feeRate('ProphetX',pr,c); o.kalshi=feeRate('Kalshi',0.5,c); o.poly=feeRate('Polymarket US',0.5,c); o.novig=feeRate('Novig',0.5,c,false); o.novigLive=feeRate('Novig',0.5,c,true); o.book=feeRate('DraftKings',0.5,{...c,book:0}); o.fliff=feeRate('Fliff',0.5,c); o.p3=feeRate('ProphetX',0.5,{...c,prophet:3}); return o; });
    check('ProphetX at 50%: 2% × (1 − 0.5) = 1% of the stake', near(f['0.5'],0.01), f['0.5']);
    check('ProphetX at 25%: 2% × (1 − 0.25) = 1.5%; at 80%: 2% × 0.2 = 0.4% (the fee shrinks as the price rises)', near(f['0.25'],0.015) && near(f['0.8'],0.004), [f['0.25'],f['0.8']]);
    check('the box is a percentage of net gains: 3% at 50% gives 1.5%', near(f.p3,0.015), f.p3);
    check('the other books are untouched: Kalshi 3.5% and Polymarket 3.475% at 50%, Novig 1.5% pre-game and 3% live (v5.130: Novig pre-game fee 3% x (1 - price), live 6% x (1 - price)), a licensed book 0, Fliff 2%', near(f.kalshi,0.035) && near(f.poly,0.03475) && near(f.novig,0.015) && near(f.novigLive,0.03) && near(f.book,0) && near(f.fliff,0.02), f);
    // the edge by hand: chance 0.55 at price 0.5 => gross EV 0.10; fee 1% => (0.10 - 0.01) / 1.01
    const hand=(0.10-0.01)/1.01; const exactWinOnly=0.55*(1/0.5-1)*(1-0.02)-0.45;   // 0.55 × 0.98 − 0.45 = 0.089: the true EV when the fee is taken from the win only
    check('by hand: net EV at 55% / price 50% is (0.10 − 0.01) ÷ 1.01 = 8.911%, within 0.02 points of the exact win-only fee (8.900%)', near(hand,0.0891089,1e-6) && near(exactWinOnly,0.089,1e-9) && Math.abs(hand-exactWinOnly)<0.0002, [hand, exactWinOnly]);
    const txt=await p.evaluate(()=>({label:document.querySelector('label[for="fProphet"]').textContent, val:document.getElementById('fProphet').value}));
    check('the Settings box says "ProphetX % of net gains" and starts at 2', /net gains/.test(txt.label) && txt.val==='2', txt);
    const sweep=await p.evaluate(()=>{ const c={prophet:2,kalshi:7,poly:6.95,novig:0,fliff:2,fdp:2,book:0}; let mono=true, prev=1; for(let pr=0.05;pr<0.96;pr+=0.05){ const fr=feeRate('ProphetX',pr,c); if(fr>prev+1e-12) mono=false; prev=fr; if(!(fr>=0 && fr<=0.02*0.95+1e-12)) mono=false; } return mono; });
    check('across prices 5% to 95% the fee never rises with the price and stays between 0 and 1.9% of the stake', sweep===true, sweep);
    check('no page errors', errs.length===0, errs.slice(0,3)); await ctx.close(); }
  { const {p,ctx,errs}=await page(b,{cfgVer:3.03,fProphet:'1',fKalshi:'7'}); const v=await p.evaluate(()=>({box:document.getElementById('fProphet').value, saved:JSON.parse(localStorage.getItem('mbev.cfg')||'{}')}));
    check('an old saved ProphetX value (1, a flat % of stake) is replaced by 2 once and saved with the new version', v.box==='2' && v.saved.fProphet==='2' && v.saved.cfgVer>=5.89, v); await ctx.close(); }
  { const {p,ctx}=await page(b,{cfgVer:5.89,fProphet:'3'}); const v=await p.evaluate(()=>document.getElementById('fProphet').value); check('a value typed after the move (3) is kept', v==='3', v); await ctx.close(); }
  { const {p,ctx}=await page(b,null); await p.evaluate(()=>{ try{ rgPaint(); }catch(e){} }); const t=await p.evaluate(()=>{ const g=document.getElementById('rgGrid'); return g?g.textContent:''; }); check('the Fees table lists ProphetX as "2% of net gains"', /ProphetX2% of net gains|ProphetX\s*2% of net gains/.test(t.replace(/\s+/g,' ').replace('ProphetX ','ProphetX')) || /2% of net gains/.test(t), t.slice(0,200)); await ctx.close(); }
  await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
