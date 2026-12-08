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
    check('cycle off: BettingPros shows only the 10 that are his (v5.154), never the whole 100', o.off===10, o);
    check('cycle on, nothing used: 100 left minus the 90 it plans = 10 yours', o.on0===10, o);
    check('cycle used 30 (70 left, 60 still planned): still 10 yours', o.on30===10, o);
    check('cycle finished its 90 (10 left): 10 yours', o.done===10, o);
    check('fewer left than the cycle plans: 0 yours, never negative', o.never===0, o);
    check('no number yet stays no number; Sportsbook API 150 minus 140 = 10; PropLine 200 minus 100 = 100', o.nullLeft==null && o.sbapi===10 && o.pl===100, o);
    check('the chip bar: BettingPros 10/Day with the cycle on, 10/Day with it off too (v5.154)', /BettingPros 10\/Day/.test(o.chip) && /BettingPros 10\/Day/.test(o.chipOff), [o.chip,o.chipOff]); });
  /* v5.146 (the review of v5.145): the two chips that reach chipYours through their own helper. Sportsbook API: a count saved before the 00:00 UTC reset is not shown after it. PropLine: the Worker's number left goes through plbSub once (no double subtraction). */
  await safe('sbapi and propline helpers', async()=>{
    const o=await ev(X.p,()=>{ const out={}, utc=ldcUtcDay(Date.now()), yest=ldcUtcDay(Date.now()-86400e3), ct=todayCT();
      const cfg=(on)=>localStorage.setItem('mbev.loadCycle', JSON.stringify({on, dry:false, src:{bettingpros:{on:true,perDay:90,reserve:10,gap:20}, sbapi:{on:true,perDay:140,reserve:10,gap:12}, propline:{on:true,perDay:100,reserve:40,gap:15}}}));
      const state=(sb,pl)=>localStorage.setItem('mbev.loadCycle.state', JSON.stringify({day:utc, n:{bettingpros:0,sbapi:sb,propline:pl,sentinels:0}, last:{}, words:{}, pos:0}));
      const q=(o)=>localStorage.setItem('mbev.sbq', JSON.stringify(o));
      cfg(true); state(0,0);
      q({left:150, limit:150, day:ct, utc}); out.fresh=sbLeft();                 /* today's count, cycle plans 140: 10 yours */
      q({left:60, limit:150, day:ct, utc:yest}); out.stale=sbLeft();             /* saved before the reset: not shown */
      q({left:60, limit:150, day:ct}); out.old=sbLeft();                         /* an older save with no utc field keeps the old rule (the Chicago day) */
      cfg(false); q({left:60, limit:150, day:ct, utc}); out.off=sbLeft();        /* cycle off: the plain number */
      cfg(true); state(140,0); q({left:10, limit:150, day:ct, utc}); out.done=sbLeft();   /* the cycle used its 140: the 10 left are yours */
      localStorage.removeItem('mbev.plb.last');
      cfg(true); state(0,0); window._ldcPl={left:200, at:Date.now(), day:utc}; out.pl0=plbSub();     /* 200 left, the cycle still plans 100: 100 yours */
      state(0,100); window._ldcPl={left:100, at:Date.now(), day:utc}; out.plDone=plbSub();           /* the cycle used its 100: the 100 left are yours */
      cfg(false); window._ldcPl={left:200, at:Date.now(), day:utc}; out.plOff=plbSub();
      window._ldcPl={left:200, at:Date.now(), day:yest}; out.plStale=plbSub();                       /* yesterday's number is not shown */
      localStorage.removeItem('mbev.sbq'); return out; });
    check('Sportsbook API, today: 150 left minus the 140 the cycle plans = 10/Day', o.fresh==='10/Day', o);
    check('Sportsbook API, a count saved before the 00:00 UTC reset is not shown after it', o.stale==='', o);
    check('Sportsbook API, an older save with no UTC day keeps the old rule', o.old==='0/Day', o);
    check('Sportsbook API, cycle off: the plain 60/Day; cycle done with its 140: 10/Day', o.off==='60/Day' && o.done==='10/Day', o);
    check('PropLine through its own helper: 200 left, 100 still planned = 100/Day (subtracted once)', /· 100\/Day$/.test(o.pl0), o);
    check('PropLine: the cycle used its 100, the 100 left are yours; cycle off: all 200', /· 100\/Day$/.test(o.plDone) && /· 200\/Day$/.test(o.plOff), o);
    check('PropLine: a number from another UTC day is not shown', !/\/Day/.test(o.plStale), o); });
  check('no page errors', (X.errs||[]).length===0, (X.errs||[]).slice(0,3)); await b.close(); const r=L.res(); console.log('\n'+r.pass+' passed, '+r.fail+' failed'); process.exit(r.fail?1:0); })();
