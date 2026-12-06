// node tests/v5145-yours-chip-test.js [index.html] — v5.145 (owner 2026-12-06): a daily source on the all-day cycle shows only what is YOURS on its chip: calls left today minus what the cycle still plans to press today. Cycle off: the plain number.
const L=require('./v527-jarvis-lib.js'); const {chromium,check,open,ev,safe}=L;
(async()=>{ const b=await chromium.launch(); const X=await open(b,1280);
  await safe('yours', async()=>{
    const o=await ev(X.p,()=>{ const out={}, day=ldcUtcDay(Date.now());
      const cfg=(on)=>localStorage.setItem('mbev.loadCycle', JSON.stringify({on, dry:false, src:{bettingpros:{on:true,perDay:90,reserve:10,gap:20}, sbapi:{on:true,perDay:140,reserve:10,gap:12}, propline:{on:true,perDay:100,reserve:40,gap:15}}}));
      const state=(n)=>localStorage.setItem('mbev.loadCycle.state', JSON.stringify({day, n:{bettingpros:n,sbapi:0,propline:0,sentinels:0}, last:{}, words:{}, pos:0}));
      cfg(false); state(0); out.off=chipYours('bettingpros',100);
      cfg(true); state(0); out.on0=chipYours('bettingpros',100);
      cfg(true); state(30); out.on30=chipYours('bettingpros',70);          /* the cycle used 30 of its 90: 70 left, 60 still planned -> still 10 yours */
      cfg(true); state(90); out.done=chipYours('bettingpros',10);          /* the cycle finished its 90: all 10 left are yours */
      cfg(true); state(0); out.never=chipYours('bettingpros',50);          /* fewer left than the cycle plans: nothing is yours */
      out.nullLeft=chipYours('bettingpros',null); out.sbapi=chipYours('sbapi',150); out.pl=chipYours('propline',200);
      srcInfo=[{id:'bettingpros',name:'BettingPros',key:true}]; cfg(true); state(0); window._bpLeft=100; paintSources(); out.chip=[...document.querySelectorAll('#srcBar .src-chip')].map(c=>c.textContent.replace(/\s+/g,' ').trim()).join(' | ');
      cfg(false); paintSources(); out.chipOff=[...document.querySelectorAll('#srcBar .src-chip')].map(c=>c.textContent.replace(/\s+/g,' ').trim()).join(' | ');
      return out; });
    check('cycle off: all 100 left are shown', o.off===100, o);
    check('cycle on, nothing used: 100 left minus the 90 it plans = 10 yours', o.on0===10, o);
    check('cycle used 30 (70 left, 60 still planned): still 10 yours', o.on30===10, o);
    check('cycle finished its 90 (10 left): 10 yours', o.done===10, o);
    check('fewer left than the cycle plans: 0 yours, never negative', o.never===0, o);
    check('no number yet stays no number; Sportsbook API 150 minus 140 = 10; PropLine 200 minus 100 = 100', o.nullLeft==null && o.sbapi===10 && o.pl===100, o);
    check('the chip bar: BettingPros 10/Day with the cycle on, 100/Day with it off', /BettingPros 10\/Day/.test(o.chip) && /BettingPros 100\/Day/.test(o.chipOff), [o.chip,o.chipOff]); });
  check('no page errors', (X.errs||[]).length===0, (X.errs||[]).slice(0,3)); await b.close(); const r=L.res(); console.log('\n'+r.pass+' passed, '+r.fail+' failed'); process.exit(r.fail?1:0); })();
