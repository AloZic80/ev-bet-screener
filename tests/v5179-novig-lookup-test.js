// node tests/v5179-novig-lookup-test.js — v5.179 (audit GATE-2 and GATE-10, owner 2026-12-14: "check why it didn't make bets today even when armed").
// GATE-2: an approved Novig pick is marked for the Autopilot only after its Novig market is looked up. The lookup took the FIRST 12 eligible rows in Board order, and
// rows that needed nothing (market already found, market type with no Novig code, no start time) kept their places, so the 13th approved pick was never looked up.
// Now only rows that need a lookup are counted, the soonest game first, 12 a run; a lookup that found nothing waits 5 minutes (1 minute after "busy").
// GATE-10: the saved answer of an order lookup is filed under the row's place on the Board; places shift when a source reloads, so a row could be handed the market
// of the row that stood there before (for up to 60 s). It is now reused only for the very same bet.
const L=require('./v527-jarvis-lib.js'); const {chromium, ev, safe, open}=L;
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
(async()=>{ const b=await chromium.launch(); const X=await open(b,1280);
  // ---- GATE-10 first, with the page's real quoteFor and real rows
  await safe('an order lookup is reused only for the same bet', async()=>{
    let n=0; await X.p.route(/api\.0xbeta\.dev\/live/, r=>{ n++; let d=null; try{ d=JSON.parse(new URL(r.request().url()).searchParams.get('bets'))[0]; }catch(e){} const res={}; if(d) res[d.id]={ok:true, src:'novig', ref:'REF '+String(d.name||d.player||''), outcome:'OUT '+String(d.name||d.player||''), prob:0.5, at:new Date().toISOString()}; return r.fulfill({contentType:'application/json', body:JSON.stringify({at:new Date().toISOString(), results:res})}); });
    const R=await ev(X.p,async()=>{ const rows=lastRows.filter(r=>r.kind==='prop' && r.name && liveDesc(Object.assign(rowAsBet(r),{book:'Novig',id:'t'}))); if(rows.length<2) return {few:rows.length}; const a=rows[0], c=rows.find(r=>r.name!==a.name); if(!c) return {few:1};
      const X1=ordLookX(orderIdentOf(a)||{mkt:'x',period:'full'}), X2=ordLookX(orderIdentOf(c)||{mkt:'x',period:'full'});
      const q1=await quoteFor(rowAsBet(a), 'Novig', false, X1);                                   // the first lookup of bet A, at A's place
      const q1b=await quoteFor(rowAsBet(a), 'Novig', false, X1);                                  // again within 60 s: the saved answer
      const moved=Object.assign(rowAsBet(c), {id:rowAsBet(a).id, idx:a.idx});                     // bet C now stands at A's place (a source reloaded)
      const q2=await quoteFor(moved, 'Novig', false, X2);
      const q3=await quoteFor(rowAsBet(a), 'Novig', true, X1);                                    // fresh=true always asks
      return {a:a.name, c:c.name, r1:q1&&q1.ref, r1b:q1b&&q1b.ref, same:q1===q1b, r2:q2&&q2.ref, r3:q3&&q3.ref, keys:Object.keys(q1||{}).includes('_sg')}; });
    check('two different props are on the test Board', !R.few && !!R.a && !!R.c && R.a!==R.c, R);
    check('the same bet asked again inside 60 seconds uses the saved answer (one request for the two)', R.same===true && R.r1===R.r1b && /^REF /.test(String(R.r1||'')), R);
    check('another bet that now stands at that place is NOT handed the saved answer: it is looked up itself and gets its own market', n>=2 && R.r2!==R.r1 && String(R.r2||'').indexOf(String(R.c))>=0, [n,R]);
    check('fresh=true still always asks', n===3 && R.r3===R.r1, [n,R]);
    check('the mark on a saved answer is not one of its listed fields (nothing that saves or sends quotes carries it)', R.keys===false, R);
  });
  // ---- GATE-2 with the lookup itself counted
  const setup=(nRows, mod)=>ev(X.p,({nRows, mod})=>{ const H=3600e3, now=Date.now(); autoOn=()=>true; scApproved=r=>!!(r&&r._t); caOldPxOk=()=>false; autoTabOk=()=>true; autoSportOk=()=>true; tnRow=()=>false; caApPmQuotes=async()=>{};
      orderIdentOf=r=>({mkt:'m', kind:'prop', bad:!!r._bad}); identWhyNot=I=>(I&&I.bad)?'Novig has not confirmed this market type yet':''; rowAsBet=r=>({id:'row'+r.idx, idx:r.idx});
      window._calls=[]; window._ans=window._ans||(()=>({ok:true, ref:'R', outcome:'O'})); quoteFor=async(bet,book,fresh,extra)=>{ window._calls.push({idx:bet.idx, book, forOrder:!!(extra&&extra.forOrder), unique:!!(extra&&extra.unique), toMs:(extra&&extra.toMs)||0}); return window._ans(bet.idx); };
      lastRows=[]; for(let i=0;i<nRows;i++){ const r={_t:true, idx:i, book:'Novig', apiKey:'k'+i, stake:5, sport:'NHL', kind:'prop', name:'P'+i, gameInfo:{startISO:new Date(now+(40-i)*H/4).toISOString()}}; lastRows.push(r); }   /* row 0 starts LAST, the last row starts first */
      (mod||[]).forEach(m=>{ const r=lastRows[m.i]; if(m.q){ r._apQ={ref:'old',outcome:'old'}; r._apQAt=now-(m.ageMin||0)*60e3; } if(m.bad) r._bad=true; if(m.noStart) delete r.gameInfo; if(m.book) r.book=m.book; if(m.plb) r.apiKey='plb-'+m.i; if(m.zero) r.stake=0; if(m.off) r._t=false; }); return lastRows.length; }, {nRows, mod});
  const run=()=>ev(X.p,async()=>{ window._calls=[]; await caApQuotes(); return {calls:window._calls.map(c=>c.idx), all:window._calls, have:lastRows.filter(r=>r._apQ).map(r=>r.idx)}; });
  await safe('the 13th pick', async()=>{
    await ev(X.p,()=>{ window._ans=()=>({ok:true, ref:'R', outcome:'O'}); }); await setup(20);
    let R=await run();
    check('20 approved Novig picks with no market yet: the first run looks up 12, the 12 whose games start soonest (rows 19 down to 8)', R.calls.length===12 && JSON.stringify(R.calls)===JSON.stringify([19,18,17,16,15,14,13,12,11,10,9,8]), R.calls);
    check('each lookup is an order lookup at Novig (unique, forOrder)', R.all.every(c=>c.book==='Novig' && c.forOrder && c.unique), R.all.slice(0,2));
    R=await run();
    check('the next run looks up the other 8 (before, the same first 12 were the only ones ever looked up)', R.calls.length===8 && JSON.stringify(R.calls)===JSON.stringify([7,6,5,4,3,2,1,0]) && R.have.length===20, R);
    R=await run(); check('with every market found, the next run asks nothing', R.calls.length===0, R.calls);
  });
  await safe('rows that need nothing take no place', async()=>{
    // rows 19..8 are the 12 soonest: 6 of them already have a market found 2 minutes ago, 3 have a market type with no Novig code, 1 has no start time
    await setup(20, [{i:19,q:1,ageMin:2},{i:18,q:1,ageMin:2},{i:17,q:1,ageMin:2},{i:16,q:1,ageMin:2},{i:15,q:1,ageMin:2},{i:14,q:1,ageMin:2},{i:13,bad:1},{i:12,bad:1},{i:11,bad:1},{i:10,noStart:1}]);
    const R=await run();
    check('10 of the 12 soonest rows need no lookup; the run still looks up 10 rows (9, 8, then 7 down to 0), not 2', JSON.stringify(R.calls)===JSON.stringify([9,8,7,6,5,4,3,2,1,0]), R.calls);
    const st=await ev(X.p,()=>({bad:[13,12,11].map(i=>lastRows[i]._apQ), noStart:lastRows[10]._apQ, kept:lastRows[19]._apQ.ref}));
    check('a row whose market type Novig has no code for has no market (never marked), a row with no start time is not looked up, a found market is kept', st.bad.every(x=>x===null) && st.noStart===undefined && st.kept==='old', st);
  });
  await safe('what is not eligible is never looked up', async()=>{
    await setup(6, [{i:0,book:'Kalshi'},{i:1,plb:1},{i:2,zero:1},{i:3,off:1}]); const R=await run();
    check('a Kalshi row, a PropLine row, a row with no stake and a row that is not approved are not looked up; the other two are', JSON.stringify(R.calls)===JSON.stringify([5,4]), R.calls);
    await ev(X.p,()=>{ autoOn=()=>false; lastRows.forEach(r=>{ delete r._apQ; r._apQTry=0; }); }); const R2=await run(); check('with automatic sending off nothing is looked up', R2.calls.length===0, R2.calls);
    await ev(X.p,()=>{ autoOn=()=>true; });
  });
  await safe('a market found is kept 10 minutes', async()=>{
    await setup(3, [{i:0,q:1,ageMin:9},{i:1,q:1,ageMin:11},{i:2,q:1,ageMin:30}]); await ev(X.p,()=>{ window._ans=i=>i===2?{ok:false, note:'Novig: not listed'}:{ok:true, ref:'new', outcome:'new'}; });
    const R=await run(); const st=await ev(X.p,()=>lastRows.map(r=>r._apQ&&r._apQ.ref));
    check('a market found 9 minutes ago is not asked again; ones found 11 and 30 minutes ago are', JSON.stringify(R.calls)===JSON.stringify([2,1]), R.calls);
    check('a new answer replaces the old market; a lookup that fails keeps the old one (the Worker proves the market itself before any order)', JSON.stringify(st)===JSON.stringify(['old','new','old']), st);
  });
  await safe('a lookup that found nothing waits', async()=>{
    await setup(3); await ev(X.p,()=>{ window._ans=i=>i===0?{ok:false, note:'Novig: not listed'}:i===1?{ok:false, busy:true, note:'Novig: busy'}:{ok:true, ref:'R', outcome:'O'}; });
    let R=await run(); check('first run: all three are asked', R.calls.length===3, R.calls);
    R=await run(); check('next run, the same minute: none is asked again (before, a row with no market was asked every run)', R.calls.length===0, R.calls);
    await ev(X.p,()=>{ lastRows.forEach(r=>{ if(r._apQTry) r._apQTry-=61e3; }); }); R=await run();
    check('one minute later the row that got a BUSY answer is asked again; the one Novig does not list still waits', JSON.stringify(R.calls)===JSON.stringify([1]), R.calls);
    await ev(X.p,()=>{ lastRows.forEach(r=>{ if(r._apQTry) r._apQTry-=4*60e3; }); }); R=await run();
    check('five minutes after its lookup the unlisted one is asked again', R.calls.includes(0), R.calls);
  });
  // ---- review C1-F1 and C1-F2 (before publish): one lookup that cannot be read must not end the run, and a passing Novig error is not a missing market
  await safe('a lookup that throws does not stop the others', async()=>{
    await setup(5); await ev(X.p,()=>{ window._ans=i=>{ if(i===4) throw new Error('Failed to fetch'); return {ok:true, ref:'R', outcome:'O'}; }; });   /* row 4 starts soonest, so it is asked first */
    let R=await run();
    check('the soonest pick’s lookup throws (the network dropped): the other four are still asked in the same run and get their market', JSON.stringify(R.calls)===JSON.stringify([4,3,2,1,0]) && JSON.stringify(R.have)===JSON.stringify([0,1,2,3]), R);
    R=await run(); check('the same minute the row that threw is not asked again', R.calls.length===0, R.calls);
    await ev(X.p,()=>{ lastRows.forEach(r=>{ if(r._apQTry) r._apQTry-=61e3; }); window._ans=()=>({ok:true, ref:'R', outcome:'O'}); }); R=await run();
    check('one minute later it is asked again (like a busy answer) and gets its market', JSON.stringify(R.calls)===JSON.stringify([4]) && R.have.length===5, R);
    await setup(1); await ev(X.p,()=>{ window._ans=()=>null; }); R=await run(); R=await run();
    check('a lookup with no answer for the bet (nothing came back for it) still waits its 5 minutes', R.calls.length===0, R.calls);
  });
  await safe('a passing Novig error is asked again in a minute', async()=>{
    await setup(4); await ev(X.p,()=>{ window._ans=i=>i===0?{ok:false, note:'Novig 502 Bad Gateway'}:i===1?{ok:false, note:'Novig 429 slow down'}:i===2?{ok:false, note:'Novig 451 (location check — open the Novig app) x'}:{ok:false, note:'Novig: not listed'}; });
    let R=await run(); check('first run: all four are asked', R.calls.length===4, R.calls);
    await ev(X.p,()=>{ lastRows.forEach(r=>{ if(r._apQTry) r._apQTry-=61e3; }); }); R=await run();
    check('one minute later the rows Novig answered 502 and 429 are asked again; the location check (451) and the unlisted market wait their 5 minutes', JSON.stringify(R.calls.slice().sort())===JSON.stringify([0,1]), R.calls);
  });
  // ---- second review (R2-3): a lookup that never answers (no error, no answer at all) held the run, the rows behind it and the pick list that run publishes
  await safe('a lookup that never answers', async()=>{
    await setup(3); await ev(X.p,()=>{ window._ans=()=>({ok:true, ref:'R', outcome:'O'}); }); let R=await run();
    check('every lookup for the Autopilot is asked with a 10-second limit', R.all.length===3 && R.all.every(c=>c.toMs===10000), R.all);
    await setup(3);
    R=await ev(X.p,async()=>{ window._calls=[]; const stub=quoteFor, real=withTO; let limit=null;
      quoteFor=async(bet,book,fresh,extra)=>{ window._calls.push({idx:bet.idx}); if(bet.idx===2) return real(()=>new Promise(()=>{}), (limit=extra.toMs)===10000?300:extra.toMs);   /* the soonest row's lookup never answers: the page's own time limit ends it (0.3 s here for its 10 s) */ return {ok:true, ref:'R'+bet.idx, outcome:'O'}; };
      const t0=Date.now(); try{ await caApQuotes(); }finally{ quoteFor=stub; } const r2=lastRows[2];
      return {calls:window._calls.map(c=>c.idx), have:lastRows.filter(r=>r._apQ).map(r=>r.idx), limit, ms:Date.now()-t0, again:Math.round((Date.now()-(r2._apQTry||0))/1000)}; });
    check('the row whose lookup never answers gives up at the limit, the rows behind it are still looked up in the same run, and it is asked again in about a minute (not 5)', R.limit===10000 && JSON.stringify(R.calls)===JSON.stringify([2,1,0]) && JSON.stringify(R.have.slice().sort())===JSON.stringify([0,1]) && R.ms<5000 && R.again>=235 && R.again<=245, R);
  });
  check('no page errors', X.errs.length===0, X.errs.slice(0,3));
  await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
