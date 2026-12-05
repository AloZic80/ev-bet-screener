// node tests/v5138-betlog-layout-test.js — v5.138 (owner 2026-12-05): the Bet log page. (1) "Bets by game day" is Year > Month > Week > Day drop-downs whose subtotals add up to the same numbers as the flat day rows (year boundary, a week that spans two months, a day with no settled bet); the current month and week start open, a day opens to its bets. (2) "Bets you took" and "Add a parlay / Pick 6" sit BELOW the list of bets and still work (Check results, CSV, the parlay form).
const path=require('path'); const fs=require('fs'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','index.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,600))); };
(async()=>{ const b=await chromium.launch(); const errs=[];
  const SHOTS=process.env.SHOTS; if(SHOTS) fs.mkdirSync(SHOTS,{recursive:true});
  for(const w of [390,1000,1280,1960]){
    const p=await (await b.newContext({viewport:{width:w,height:900}})).newPage(); p.on('pageerror',e=>errs.push(String(e)));
    await p.goto(FILE); await p.waitForTimeout(900);
    const r=await p.evaluate(()=>{ document.querySelector('.tab[data-view="v-log"]').click(); const td=ctDay(Date.now());
      // odds +100: a win pays the stake, a loss costs it, so every profit is easy to check by hand
      const mk=(i,day,res,st)=>({id:'t'+i,date:day,dateSet:true,name:'Player '+i,sport:'NHL',market:'Over 2.5 SOG',odds:'+100',book:'Novig',kind:'single',stake:st||10,result:res||undefined,game:'A @ B',snap:{at:new Date().toISOString(),price:'+100'}});
      logged=[ mk(1,'2025-12-30','win'), mk(2,'2025-12-31','loss',20), mk(3,'2026-01-01','win',5), mk(4,'2026-01-01','push'),   // a week that spans a year (and a month) boundary
        mk(5,'2026-03-31','win'), mk(6,'2026-04-01','loss',7),                                                                    // a week that spans two months inside one year
        mk(7,'2026-02-10',undefined,10),                                                                                          // a day with no settled bet
        mk(8,td,'win',3), mk(9,td,undefined,4) ];
      removedBets=[]; renderLog(); renderDays();
      const txt=e=>e.textContent.replace(/\s+/g,' ').trim();
      const cells=sm=>[...sm.querySelectorAll(':scope > .dtn-c')].map(txt); const cellEls=sm=>[...sm.querySelectorAll(':scope > .dtn-c')];   // Bets, Staked, Spent, W-L-P, Pending, Profit, Screener's list
      const num=t=>{ const m=String(t).match(/([+−-])?\$([\d.]+)/); return m?(m[1]&&m[1]!=='+'?-1:1)*parseFloat(m[2]):0; };
      const rec=d=>{ const c=cells(d.querySelector(':scope > summary')); const wlp=(c[3].match(/\d+/g)||[0,0,0]).map(Number); return {bets:+c[0], w:wlp[0], l:wlp[1], p:wlp[2], pend:c[4]==='—'?0:+c[4], profit:(b=>b?num(txt(b)):0)(cellEls(d.querySelector(':scope > summary'))[5].querySelector('b'))}; };
      const add=a=>a.reduce((t,x)=>({bets:t.bets+x.bets,w:t.w+x.w,l:t.l+x.l,p:t.p+x.p,pend:t.pend+x.pend,profit:Math.round((t.profit+x.profit)*100)/100}),{bets:0,w:0,l:0,p:0,pend:0,profit:0});
      const kids=(d,sel)=>[...d.children].filter(c=>c.matches(sel));
      const years=[...document.querySelectorAll('#daysBody > details.dtn-y')];
      const flat=add([...document.querySelectorAll('#daysBody details.dtn-d')].map(rec));
      const bad=[]; let nodes=0;
      document.querySelectorAll('#daysBody details.dtn-y, #daysBody details.dtn-m, #daysBody details.dtn-w').forEach(d=>{ nodes++; const sel=d.classList.contains('dtn-y')?'details.dtn-m':d.classList.contains('dtn-m')?'details.dtn-w':'details.dtn-d'; const sub=add(kids(d,sel).map(rec)), me=rec(d); if(JSON.stringify(sub)!==JSON.stringify(me)) bad.push([d.dataset.k,me,sub]); });
      const exp=add([{bets:1,w:1,l:0,p:0,pend:0,profit:10},{bets:1,w:0,l:1,p:0,pend:0,profit:-20},{bets:1,w:1,l:0,p:0,pend:0,profit:5},{bets:1,w:0,l:0,p:1,pend:0,profit:0},{bets:1,w:1,l:0,p:0,pend:0,profit:10},{bets:1,w:0,l:1,p:0,pend:0,profit:-7},{bets:1,w:0,l:0,p:0,pend:1,profit:0},{bets:1,w:1,l:0,p:0,pend:0,profit:3},{bets:1,w:0,l:0,p:0,pend:1,profit:0}]);
      const topSum=add(years.map(rec));
      const weekKeys=[...document.querySelectorAll('#daysBody details.dtn-w')].map(x=>x.dataset.k);
      const daysIn=k=>{ const e=document.querySelector('#daysBody details[data-k="'+k+'"]'); return e?[...e.querySelectorAll('details.dtn-d')].map(x=>x.dataset.day):['MISSING '+k+' have '+weekKeys.join(' ')]; };
      const sunOK=[...document.querySelectorAll('#daysBody details.dtn-w')].every(x=>{ const [m,wk]=x.dataset.k.slice(1).split('|'); return wk===lcWeekOf(wk) && new Date(wk+'T12:00:00Z').getUTCDay()===0 && [...x.querySelectorAll('details.dtn-d')].every(dd=>lcWeekOf(dd.dataset.day)===wk && dd.dataset.day.slice(0,7)===m); });
      const openKeys=[...document.querySelectorAll('#daysBody details[open]')].map(x=>x.dataset.k);
      const shift=ctDay(Date.now()); const mM='m'+td.slice(0,7), mW='w'+td.slice(0,7)+'|'+lcWeekOf(td);
      const zero=document.querySelector('#daysBody details.dtn-d[data-day="2026-02-10"]'); const zc=zero?cells(zero.querySelector('summary')):null;
      const order=years.map(y=>y.dataset.k);
      return {flat,exp,topSum,bad,nodes,weekKeys,span1:daysIn('w2025-12|2025-12-28'),span2:daysIn('w2026-01|2025-12-28'),span3:daysIn('w2026-03|2026-03-29'),span4:daysIn('w2026-04|2026-03-29'),sunOK,openKeys,mM,mW,td,zc,order,
        anyDayOpen:!!document.querySelector('#daysBody details.dtn-d[open]'), dayBetsEmpty:[...document.querySelectorAll('#daysBody .dtn-bets')].every(x=>!x.firstChild)}; });
    if(w===1280){
      check('the nested years add up to the old flat day totals (bets, W-L-P, pending, profit) and to the fixture worked out by hand', JSON.stringify(r.topSum)===JSON.stringify(r.flat) && JSON.stringify(r.flat)===JSON.stringify(r.exp), [r.topSum,r.flat,r.exp]);
      check('every year, month and week subtotal equals the sum of what is inside it ('+r.nodes+' nodes)', r.nodes>=9 && r.bad.length===0, r.bad);
      check('the week of the year boundary appears under December AND January, each with only its own days', r.span1.join()==='2025-12-31,2025-12-30' && r.span2.join()==='2026-01-01', [r.span1,r.span2]);
      check('the week that spans March and April is split by day too', r.span3.join()==='2026-03-31' && r.span4.join()==='2026-04-01', [r.span3,r.span4]);
      check('weeks start on the day the Track by box uses (lcWeekOf: Sunday since v5.133) and every day sits under its own week and month', r.sunOK, r.weekKeys);
      check('years are newest first', r.order.join()==='y2026,y2025', r.order);
      check('only the current year, month and week start open; no day is open and no day has its bets drawn yet', r.openKeys.slice().sort().join()===['y'+r.td.slice(0,4),r.mM,r.mW].sort().join() && !r.anyDayOpen && r.dayBetsEmpty, r.openKeys);
      check('a day with no settled bet shows 1 bet, 1 pending and no profit figure (the stake is shown as in play, as before)', r.zc && r.zc[0]==='1' && r.zc[4]==='1' && !/^[+−-]\$/.test(r.zc[5]) && /in play/.test(r.zc[5]), r.zc);
      const o=await p.evaluate(()=>{ const d=document.querySelector('#daysBody details.dtn-d[data-day="'+ctDay(Date.now())+'"]'); d.open=true; return new Promise(res=>setTimeout(()=>{ const t=d.querySelector('.dtn-bets').textContent.replace(/\s+/g,' '); res({t,n:d.querySelectorAll('.dtn-bets tbody tr').length}); },200)); });
      check('opening today lists its 2 bets inside the day', o.n===2 && /Player 8/.test(o.t) && /Player 9/.test(o.t), o);
      await p.evaluate(()=>{ renderDays(); });
      check('what you opened stays open when the page redraws', await p.evaluate(()=>!!document.querySelector('#daysBody details.dtn-d[open] .dtn-bets tr')), null);
      // the two moved cards: below the list, same ids, and they work
      const pos=await p.evaluate(()=>{ const y=id=>document.getElementById(id).getBoundingClientRect().top+scrollY; return {log:y('logBody'), took:y('checkResults'), parlay:y('parlayPanel'), cal:y('lcCal'), days:y('daysBody'), removed:y('removedPanel')}; });
      check('Bets you took and Add a parlay sit below the list of bets (after the Log, with Bets by game day above it)', pos.took>pos.log && pos.parlay>pos.took && pos.days<pos.log, pos);
      const f=await p.evaluate(async()=>{ const o={}; const pp=document.getElementById('parlayPanel'); pp.open=false; pp.querySelector('summary').click(); o.parlayOpen=pp.open; o.parlayFields=['plBook','plPicks','plStake','plAll','plAdd'].every(i=>document.getElementById(i));
        document.getElementById('csvBtn').click(); o.csv=document.getElementById('csvOut').value.length; o.csvShown=document.getElementById('csvOut').style.display!=='none';
        const sel=document.getElementById('csvDay'); sel.dispatchEvent(new Event('focus')); o.csvDays=sel.options.length;
        const cr=document.getElementById('checkResults'); o.crBefore=cr.textContent; cr.click(); await new Promise(r=>setTimeout(r,400)); o.crAfter=cr.textContent; o.noErr=true; return o; });
      check('the parlay panel opens with its form, Show as CSV fills the CSV box, the Download list has the days, Check results responds', f.parlayOpen && f.parlayFields && f.csv>20 && f.csvShown && f.csvDays>1 && typeof f.crAfter==='string', f); }
    check('at '+w+' px the page does not scroll sideways', await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1), null);
    if(SHOTS){ await p.evaluate(()=>{ document.getElementById('daysBody').scrollIntoView({block:'start'}); }); await p.screenshot({path:path.join(SHOTS,'betlog-days-'+w+'.png')}); await p.evaluate(()=>{ document.getElementById('checkResults').scrollIntoView({block:'start'}); }); await p.screenshot({path:path.join(SHOTS,'betlog-bottom-'+w+'.png')}); }
    await p.close(); }
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
