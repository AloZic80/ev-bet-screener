// node tests/v583-exchange-fixes-test.js — v5.83 (audit part 2, D1 and D2; owner 2026-11-28: "lets do what youd do then"): two wrong numbers the Bet log could save for an exchange bet.
// D2: the exchange form's first calculation wrote Pays back twice (20 shares at 7¢ saved To win 18.62; 18.50 is right). D1: a Polymarket bet part of which was sold, whose rest then wins, lost the sale's gain or loss when Polymarket's result arrived.
const path=require('path'); const { chromium } = require('playwright'); const fs=require('fs');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+'  → '+JSON.stringify(got)); };
(async()=>{ const b=await chromium.launch(); const ctx=await b.newContext({timezoneId:'America/Chicago',viewport:{width:1400,height:1000}});
  await ctx.addInitScript(()=>{ try{ if(sessionStorage.getItem('s')) return; sessionStorage.setItem('s','1'); localStorage.clear(); localStorage.setItem('mbev.fillV','95'); }catch(e){} });
  const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.route('**/*',r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html}); if(/espn/.test(u)) return r.fulfill({contentType:'application/json',body:'{"events":[]}'}); return r.abort(); });
  await p.goto('http://app.test/'); await p.waitForTimeout(1200);
  const A=await p.evaluate(async()=>{ const wait=ms=>new Promise(r=>setTimeout(r,ms)); const tr=document.createElement('div'); tr.className='pcard'; document.body.appendChild(tr);
    const r={name:'Isaiah Joe',book:'Polymarket US',offeredRaw:fmtOdds(americanOf(0.06)),offeredProb:0.06,fairProb:0.09,mktProb:0.07,stake:1.5,kind:'prop',market:'3.5 Threes',side:'U',sport:'NBA',game:'MIL @ DET',team:'DET',src:'api:NBA:props',start:new Date(Date.now()+6*3600e3).toISOString()};
    openBetEditor(tr,r,{}); const g=s=>{ const e=tr.querySelector(s); return e?e.value:null; }; const box={cost:g('.eb-cost'), win:g('.eb-win'), note:tr.querySelector('.eb-fill-note').textContent};
    const n0=logged.length; for(let i=0;i<4 && logged.length===n0;i++){ tr.querySelector('.eb-save').click(); await wait(300); }
    const L=logged.length>n0?logged[logged.length-1]:null; return {box, saved:L&&{stake:L.stake, towin:L.towin}}; });
  check('D2: a Polymarket card preset (20 shares at 7¢): the Pays back box says what the note says ($20.00), and Save keeps To win 18.50', A.box.win==='20.00' && /pays back \$20\.00/.test(A.box.note) && A.saved && Math.abs(A.saved.towin-18.50)<0.005, A);
  const B=await p.evaluate(()=>{ const R=[]; const S={book:'poly', ref:'pm-1', side:'yes', outcome:'win', result:'win', how:'market', shares:5, payout:5, cost:2, pnl:3, ts:Date.now()};
    for(const [sp,truth] of [[0.60,4.00],[0.20,2.00]]){ const start=new Date(Date.now()+6*3600e3).toISOString();
      autoAddFromDesc({book:'poly', id:'p'+sp, ts:Date.now()-3600e3, action:'buy', price:0.40, qty:10, cost:4.00, fee:0, ref:'pm-1', side:'yes', bet:{kind:'prop', sport:'NBA', player:'Poly '+sp, statText:'Points', line:10.5, side:'O', start, away:'LAL', home:'BOS'}});
      const L=logged[logged.length-1]; soldAdd(L, 's:sell'+sp, 5, sp*5, Date.now()); L.result='win'; const before=betProfit(L);
      window._settlements=[S]; const S0=settlementFor(L); if(S0) setFromSettlement(L,S0); R.push({sale:sp, before:+before.toFixed(2), after:+betProfit(L).toFixed(2), truth}); }
    return R; });
  check('D1: buy 10 at 40¢, sell 5 at 60¢ (or at 20¢), the other 5 win: the profit after Polymarket’s result stays the right one ($4.00, $2.00), as it was before', B.every(x=>Math.abs(x.after-x.truth)<0.005 && Math.abs(x.before-x.truth)<0.005), B);
  check('no page errors', errs.length===0, errs.slice(0,3));
  await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
