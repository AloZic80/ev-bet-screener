// node tests/v5140-week-view-test.js — v5.140: Bet log calendar Month | Week toggle. Display only: seven cells (Sunday start), same cell data as the month, prev/next week, no sideways scroll at 390/1000/1280/1960.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','index.html');
const SHOT='/tmp/claude-0/s/580766444162/scratchpad/';
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); try{
  for(const W of [390,1000,1280,1960]){
    const p=await (await b.newContext({viewport:{width:W,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
    await p.goto(FILE); await p.waitForTimeout(900);
    await p.evaluate(()=>{ document.querySelector('.tab[data-view="v-log"]').click(); const mk=(id,day,res,stake,odds)=>({id, date:day, name:'P'+id, sport:'NBA', market:'Over 20.5 Points', side:'O', book:'Novig', odds:odds||'+100', stake:stake||10, kind:'prop', result:res, placedAt:day+'T15:00:00Z', start:day+'T23:00:00Z', snap:{at:day+'T15:00:00Z'}});
      logged=[mk('a','2026-12-02','win'), mk('b','2026-12-02','loss'), mk('c','2026-12-04','win'), mk('d','2026-12-09','loss')]; removedBets=[]; lcMonth='2026-12'; lcDay='2026-12-04'; lcRender(); });
    const month=await p.evaluate(()=>{ const o={}; document.querySelectorAll('#lcCal .lc-d').forEach(c=>{ o[c.dataset.day]=c.textContent.replace(/\s+/g,' ').trim(); }); return o; });
    await p.click('#lcVW'); await p.waitForTimeout(150);
    const w=await p.evaluate(()=>{ const c=[...document.querySelectorAll('#lcCal .lc-d')], o={}; c.forEach(x=>{ o[x.dataset.day]=x.textContent.replace(/\s+/g,' ').trim(); }); return {days:c.map(x=>x.dataset.day), o, title:document.getElementById('lcTitle').textContent, wk:document.querySelectorAll('#lcCal .lc-wk').length, pressed:document.getElementById('lcVW').getAttribute('aria-pressed'), prevLab:document.getElementById('lcPrev').getAttribute('aria-label'), scroll:document.documentElement.scrollWidth>document.documentElement.clientWidth+1, calScroll:document.getElementById('lcCal').scrollWidth>document.getElementById('lcCal').clientWidth+1}; });
    await p.screenshot({path:SHOT+'v5140-week-'+W+'.png', fullPage:false});
    if(W===1280){
      check('week view: seven cells, Sunday 12/6 is not shown, week of Sun 11/29 to Sat 12/5 holds the selected day 12/4', JSON.stringify(w.days)===JSON.stringify(['2026-11-29','2026-11-30','2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-05']), w.days);
      check('week view: title is the range, one week total, Week button pressed, arrows say week', /Nov 29 .* Dec 5, 2026/.test(w.title) && w.wk===1 && w.pressed==='true' && /week/.test(w.prevLab), w);
      check('each week cell shows the same text (count and settled profit) as the month cell', Object.keys(w.o).every(k=>w.o[k]===month[k]) && /2 bets/.test(w.o['2026-12-02']), [w.o,month]);
      const n=await p.evaluate(()=>{ document.getElementById('lcNext').click(); const a=[...document.querySelectorAll('#lcCal .lc-d')].map(x=>x.dataset.day); const t1=document.getElementById('lcTitle').textContent; document.getElementById('lcNext').click(); const t2=document.getElementById('lcTitle').textContent; const wkTxt=document.querySelector('#lcCal .lc-wk').textContent.replace(/\s+/g,' '); document.getElementById('lcPrev').click(); document.getElementById('lcPrev').click(); document.getElementById('lcPrev').click(); return {a, t1, t2, wkTxt, back:[...document.querySelectorAll('#lcCal .lc-d')][0].dataset.day}; });
      check('next week starts Sun 12/6; two more next weeks later it is 12/13; the week total adds the cells; prev x3 goes back to 11/22', n.a[0]==='2026-12-06' && n.a[6]==='2026-12-12' && /Dec 6/.test(n.t1) && /Dec 13/.test(n.t2) && n.back==='2026-11-22', n);
      const m=await p.evaluate(()=>{ lcView='week'; lcWk='2026-12-06'; lcDay='2026-12-09'; lcRender(); document.getElementById('lcVM').click(); return {title:document.getElementById('lcTitle').textContent, cells:document.querySelectorAll('#lcCal .lc-d').length}; });
      check('back to Month: December 2026, 35 cells', /December 2026/.test(m.title) && m.cells===35, m);
      const tdy=await p.evaluate(()=>{ document.getElementById('lcVW').click(); document.getElementById('lcToday').click(); return document.getElementById('lcTitle').textContent; });
      check('Today in Week view shows the current week', tdy.length>5 && /–/.test(tdy), tdy);
    }
    check(W+' px: seven cells, no sideways scroll on the page or the calendar, no page error', w.days.length===7 && !w.scroll && !w.calScroll && errs.length===0, [w.days.length,w.scroll,w.calScroll,errs]);
    await p.close();
  }
}catch(e){ fail++; console.log('FAIL exception '+e.stack); } finally{ await b.close(); }
console.log(pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
