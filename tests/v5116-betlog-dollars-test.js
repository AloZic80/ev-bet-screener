// node tests/v5116-betlog-dollars-test.js — v5.116 (owner 2026-12-01: "How can I see on the Board/Bet Log how much I won on the bet?"): a settled single bet shows its dollars under WIN / LOSS, from betProfit (the same number as the day totals); pushes, open and unreadable bets show none.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','index.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,400))); };
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1000,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.goto(FILE); await p.waitForTimeout(800);
  const r=await p.evaluate(()=>{ const t=h=>{ const d=document.createElement('div'); d.innerHTML=h; return d.textContent.replace(/\s+/g,' ').trim(); };
    const W={id:'a',kind:'prop',book:'DraftKings',odds:'+150',stake:10,result:'win'}, L={id:'b',kind:'prop',book:'DraftKings',odds:'-110',stake:10,result:'loss'}, P={id:'c',kind:'prop',book:'DraftKings',odds:'+100',stake:10,result:'push'}, O={id:'d',kind:'prop',book:'DraftKings',odds:'+100',stake:10,result:'pending'}, N={id:'e',kind:'prop',book:'DraftKings',odds:'+100',stake:10};
    return { win:t(resultBadge(W)), loss:t(resultBadge(L)), push:t(resultBadge(P)), pend:t(resultBadge(O)), none:t(resultBadge(N)), pw:betProfit(W), pl:betProfit(L) }; });
  check('a win at +150 on $10 shows W and +$15.00 (v5.133: the letter)', /^W ?\+\$15\.00$/.test(r.win), r);
  check('a loss at -110 on $10 shows L and minus $10.00 (v5.133: the letter)', r.loss.replace(/\u2212/g,'-')==='L-$10.00', r);
  check('the dollars are the same number betProfit gives (the day totals use it)', r.pw===15 && r.pl===-10, r);
  check('a push, a pending bet and a bet with no result show no dollars', r.push==='PUSH' && r.pend==='P' && r.none==='—', r);
  const cls=await p.evaluate(()=>{ const d=document.createElement('div'); d.innerHTML=resultBadge({id:'a',kind:'prop',odds:'+150',stake:10,result:'win'})+resultBadge({id:'b',kind:'prop',odds:'-110',stake:10,result:'loss'}); return [].map.call(d.querySelectorAll('.bl-pl'),e=>e.className); });
  check('green for a win and red for a loss (pl-up / pl-down)', /pl-up/.test(cls[0]) && /pl-down/.test(cls[1]), cls);
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
