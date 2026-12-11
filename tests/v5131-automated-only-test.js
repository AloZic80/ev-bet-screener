// node tests/v5131-automated-only-test.js — v5.131 (owner 2026-12-03): Reports > "Automated only": the bets Autopilot and Hands-free placed on their own, three blocks, with wins, losses, profit and progress to 1,000.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); try{ const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page;
  const out=await P.evaluate(()=>{ const save=logged.slice(), mk=(id,sys,res,o)=>Object.assign({id, name:'Player '+id, sport:'NBA', market:'Over 20.5 Points', side:'O', book:'Novig', odds:'+100', price:0.5, stake:2, kind:'prop', date:'2026-12-01', placedAt:'2026-12-01T18:00:00Z', start:'2026-12-01T23:00:00Z', result:res, snap:{act:0.55, actNet:0.04, at:'2026-12-01T18:00:00Z', cap:{system:sys}}}, o||{});
    logged.length=0; logged.push(mk('h1','handsfree','win'), mk('h2','handsfree','loss'), mk('a1','autopilot','win'), mk('x1','hand','loss'), mk('f1','fill','win'));
    const h=autoOnlyHtml(); logged.length=0; save.forEach(x=>logged.push(x));
    logged.length=0; const none=autoOnlyHtml(); save.forEach(x=>logged.push(x));
    return {h, none}; });
  check('three blocks: Hands-free, Autopilot, Both together', /Hands-free \(retired\)<\/b>/.test(out.h) /* v5.172: the retired label */ && /Autopilot \(the screener/.test(out.h) && /Both together/.test(out.h), out.h.slice(0,300));
  check('only bets tagged Autopilot or Hands-free are counted (hand and book-fill bets are not): Both together has 3 bets', /Both together<\/b> <span class="meta">all time · 3 bets/.test(out.h), out.h.slice(0,600));
  check('wins and losses show: Hands-free 1–1–0 and Autopilot 1–0–0', /1–1–0/.test(out.h) && /1–0–0/.test(out.h));
  check('progress to the 1,000-bet test is shown', /of 1,000 settled/.test(out.h));
  check('with no automated bets it says so plainly', /No bets placed on their own yet/.test(out.none), out.none);
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
