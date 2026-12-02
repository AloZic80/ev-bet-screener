// node tests/v5121-log-fit-test.js — v5.121 (owner 2026-12-02: "WHO HAS TIME TO SCROLL SIDEWAYS?"): the Bet log table fits the page at 1000, 1280 and 1960 px even with long chips (entry price, live offer, matches Novig), and a click on a calendar day lists ALL that day's bets, each with its stake and its result or, while open, what it would win.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','index.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); const errs=[];
  for(const w of [1000,1280,1960]){ const p=await (await b.newContext({viewport:{width:w,height:900}})).newPage(); p.on('pageerror',e=>errs.push(String(e)));
    await p.goto(FILE); await p.waitForTimeout(900);
    const r=await p.evaluate(()=>{ document.querySelector('.tab[data-view="v-log"]').click(); const td=ctDay(Date.now());
      const mk=(i,o)=>Object.assign({id:'t'+i,date:td,name:'Trevor Connelly',sport:'NHL',market:'Over 2.5 SOG',odds:'+134',book:'Novig',kind:'single',stake:0.95,autoFrom:'novig',game:'Devils @ Sabres',start:new Date(Date.now()+3600e3).toISOString(),snap:{at:new Date().toISOString(),price:'+134'}},o);
      logged=[mk(1,{}),mk(2,{name:'Nico Hischier',result:'win'}),mk(3,{closing:'-102',name:'Cale Makar',result:'loss'})]; removedBets=[]; lcMonth=td.slice(0,7); lcDay=td; renderLog();
      return new Promise(res=>setTimeout(()=>{ const t=document.querySelector('#logBody tr:nth-child(2) td:nth-child(2)'); if(t){ const d=document.createElement('div'); d.innerHTML='<span class="cv-chip">ENTRY PRICE · 42.8% · Unlikely · no forecast ✓ matches Novig and some more words to make it long</span><span class="cv-chip">live: no offer to buy right now</span>'; t.appendChild(d); }
        const s=[...document.querySelectorAll('#v-log .scroll')].filter(x=>x.offsetParent&&x.querySelector('#logBody')); res({over:s.map(x=>x.scrollWidth-x.clientWidth), page:document.documentElement.scrollWidth<=window.innerWidth+1, list:document.getElementById('lcDayList').textContent.replace(/\s+/g,' '), n:document.getElementById('lcDayN').textContent}); },400)); });
    check('at '+w+' px the log table does not scroll sideways (long chips wrap) and the page does not either', r.over.every(x=>x<=2) && r.page, r);
    if(w===1280){ check('the day list names all 3 bets of the day', r.n==='(3)' && /Trevor Connelly/.test(r.list) && /Nico Hischier/.test(r.list) && /Cale Makar/.test(r.list), r);
      check('a won bet says WON +$1.27, a lost one LOST, and the open one says would win', /WON \+\$1\.27/.test(r.list) && /LOST/.test(r.list) && /open · would win \+\$1\.27/.test(r.list), r.list); }
    await p.close(); }
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
