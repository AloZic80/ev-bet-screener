// node tests/v5179-saved-loads-test.js — v5.179 (owner 2026-12-14: "check why it didn't make bets today even when armed").
// The all-day load cycle pressed Load for ONE sport only (the one in the BettingPros menu), so on Monday 12/14 the Board had college basketball all day and the hockey, NBA and NFL props the Worker
// had already saved never reached it. Now, every 10 minutes while the cycle is running, the tab reads what the Worker has ALREADY SAVED for every sport with a game in the next 24 hours.
// Checked here: it asks with cache_only=1 only (never a BettingPros call, never fresh), for every sport with a game in 24 hours and no other; a saved answer goes on the Board only when it is newer
// than that sport's rows already there and at most 3 hours old; the same answer is never merged twice (a row keeps its live price and Novig quote); it counts no call; it leaves the Load line,
// the Load button and the Board you are looking at alone; it does nothing in dry-run, with Stop all, when not armed, in a break window or inside its 10 minutes; NFL goes by ESPN's own week.
const fs=require('fs'), path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,700))); };

// ---- part 1 (no browser): the pure test of a saved answer
const m=html.match(/function ldcFillFresh\(fetchedAt, have, now\)\{[^\n]*?\}   \/\* pure/);
if(!m){ check('ldcFillFresh is in index.html', false); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(1); }
const ldcFillFresh=new Function(m[0].replace(/   \/\* pure$/,'')+'; return ldcFillFresh;')();
const NOW0=Date.parse('2026-12-14T23:00:00Z'), MIN=60e3, isoAgo=mn=>new Date(NOW0-mn*MIN).toISOString();
check('a saved answer 20 minutes old, with nothing of that sport on the Board, is used', ldcFillFresh(isoAgo(20), 0, NOW0)===true);
check('a saved answer newer than the rows on the Board is used', ldcFillFresh(isoAgo(20), NOW0-90*MIN, NOW0)===true);
check('the SAME answer (the rows on the Board carry its time) is not used again', ldcFillFresh(isoAgo(20), NOW0-20*MIN, NOW0)===false);
check('an answer older than the rows on the Board is not used', ldcFillFresh(isoAgo(60), NOW0-20*MIN, NOW0)===false);
check('an answer over 3 hours old is not used (the Autopilot sends nothing older); exactly 3 hours still is', ldcFillFresh(isoAgo(181), 0, NOW0)===false && ldcFillFresh(isoAgo(180), 0, NOW0)===true);
check('an answer with no time, or a time that cannot be read, is not used', ldcFillFresh(undefined, 0, NOW0)===false && ldcFillFresh('unknown', 0, NOW0)===false && ldcFillFresh('', 0, NOW0)===false);
check('an answer dated in the future is not used', ldcFillFresh(new Date(NOW0+10*MIN).toISOString(), 0, NOW0)===false);

// ---- part 2: the page
const L=require('./v527-jarvis-lib.js'); const {chromium, ev, safe, open}=L;
(async()=>{ const b=await chromium.launch(); const X=await open(b,1280); const t0=Date.now(), pageNow=()=>L.NOW+(Date.now()-t0);
  const reqs=[], logs=[]; const SAVED={};   // SAVED[sport] = sv(minutes ago, props) or 'empty' (nothing saved)
  const sv=(ago, props, stale)=>({at:pageNow()-ago*MIN, props, stale:!!stale});
  const PROP=(player,key)=>({player, odds:-110, prob:0.60, side:'over', line:1.5, market:'Shots', book:'Novig', game:'NYR @ PIT', key, mkt_prob:0.57, team:'NYR'});
  await X.p.route(/api\.0xbeta\.dev\/props/, r=>{ const u=new URL(r.request().url()), sp=u.searchParams.get('sport'), co=u.searchParams.get('cache_only')==='1'; reqs.push({sp, co, fresh:u.searchParams.get('fresh')==='1', week:u.searchParams.get('bp_week'), season:u.searchParams.get('bp_season'), date:u.searchParams.get('date')});
    const s=SAVED[sp]; if(!co) return r.fulfill({contentType:'application/json',body:JSON.stringify({props:[],source_count:0,debug:{},_meta:{fetched_at:new Date(pageNow()).toISOString()}})});
    if(!s || s==='empty') return r.fulfill({contentType:'application/json',body:JSON.stringify({props:[],note:'nothing saved by the Worker yet',_meta:{cache_only_empty:true}})});
    return r.fulfill({contentType:'application/json',body:JSON.stringify({props:s.props,source_count:s.props.length,debug:{total:s.props.length,kept:s.props.length},_meta:{fetched_at:new Date(s.at).toISOString(),from_cache:true,stale:!!s.stale}})}); });   /* a saved answer keeps the time it was fetched, as the real Worker's does */
  await X.p.route(/api\.0xbeta\.dev\/loads\/log/, r=>{ try{ logs.push(JSON.parse(r.request().postData()||'{}')); }catch(e){} return r.fulfill({contentType:'application/json',body:'{"ok":true}'}); });
  const setup=()=>ev(X.p,()=>{ const H=3600e3, now=Date.now(); sportNext={NCAAB:now+1*H, NHL:now+2*H, NBA:now+3*H, NFL:now+30*H}; paintSportSelects(); const sel=document.getElementById('apiSport'); sel.value='NCAAB'; document.getElementById('apiType').value='props';
    apStatusLoad=async()=>({armed:true,killed:false,requireArm:true}); boardEditorOpen=()=>false; logEditorOpen=()=>false; shopExchanges=async()=>{}; loadSbapi=async()=>{}; loadPlBoard=async()=>{}; refreshBudget=async()=>{ window._bpLeft=60; }; window._bpLeft=60; scanSportTimes=async()=>{};
    const s=ldcStateRead(now); LDC_ORDER.forEach(k=>{ s.last[k]=now; }); ldcStateSave(s); ldcCfgSave({on:true,dry:false}); window._ldcFillAt=0; document.getElementById('apiStatus').textContent='the last press said this'; return {menu:sel.value, sports:ldcFillSports()}; });
  const tick=()=>ev(X.p,async()=>{ await ldcTick(); return {n:ldcStateRead(Date.now()).n.bettingpros, status:document.getElementById('apiStatus').textContent, btnDis:document.getElementById('loadApi').disabled, btn:document.getElementById('loadApi').textContent, line:document.getElementById('ldcLine').textContent, src:boardSrc,
    nhl:lastRows.filter(r=>r.src==='api:NHL:props').map(r=>({name:r.name, mark:r._mark||0, priceAt:r.priceAt, la:caLoadAt(r)})), nba:lastRows.filter(r=>r.src==='api:NBA:props').length, ncaab:lastRows.filter(r=>r.src==='api:NCAAB:props').length, seed:lastRows.filter(r=>/^api:seed:/.test(r.src||'')).length}; });

  await safe('the saved-load read', async()=>{
    SAVED.NHL=sv(20, [PROP('Test Skater','e1-m1-p1-over')]); SAVED.NBA='empty'; SAVED.NCAAB=sv(10, [PROP('Test Guard','e2-m1-p2-over')]);
    const S=await setup(); check('the sports to read are every sport with a game in the next 24 hours, soonest first (NFL, 30 hours away, is not one)', JSON.stringify(S.sports)==='["NCAAB","NHL","NBA"]', S);
    const n0=(await ev(X.p,()=>ldcStateRead(Date.now()).n.bettingpros)); reqs.length=0;
    let R=await tick();
    check('with no press due, one tick asks the Worker for NCAAB, NHL and NBA, each with cache_only=1 and never fresh (so the Worker never calls BettingPros)', reqs.length===3 && reqs.every(q=>q.co && !q.fresh) && JSON.stringify(reqs.map(q=>q.sp))==='["NCAAB","NHL","NBA"]', reqs);
    check('the saved NHL answer is on the Board, and its rows count from when the Worker fetched it (20 minutes ago), not from now', R.nhl.length===1 && R.nhl[0].name==='Test Skater' && !!R.nhl[0].priceAt && Math.abs((Date.now()-t0+L.NOW)-R.nhl[0].la-20*MIN)<30e3, R.nhl);
    check('the menu sport (NCAAB) is read the same free way, and a sport with nothing saved (NBA) adds nothing and removes nothing', R.ncaab===1 && R.nba===0 && R.seed>0, R);
    check('no call is counted for the read (the BettingPros count for today is unchanged)', R.n===n0, [n0,R.n]);
    check('the Load line still says what the last press said, and the Load button is left as it was', R.status==='the last press said this' && R.btnDis===false && !/Loading/.test(R.btn), [R.status,R.btnDis,R.btn]);
    check('the cycle line says when the saved loads were read, for which sports, that no calls were used, and what was new', /Saved loads read at .* for NCAAB, NHL, NBA \(no calls used\)/.test(R.line) && /last new rows at .*NCAAB 1, NHL 1/.test(R.line), R.line);
    reqs.length=0; R=await tick(); check('inside its 10 minutes the next tick asks nothing', reqs.length===0, reqs);
    // the same answer again: asked, not merged (the row object stays, so its live price and Novig quote stay)
    await ev(X.p,()=>{ lastRows.filter(r=>r.src==='api:NHL:props').forEach(r=>{ r._mark=7; }); window._ldcFillAt=0; }); reqs.length=0; R=await tick();
    check('after 10 minutes it asks again; the SAME saved answer is not merged twice (the row on the Board is the same object)', reqs.length===3 && R.nhl.length===1 && R.nhl[0].mark===7, [reqs.length,R.nhl]);
    // a newer answer: merged
    SAVED.NHL=sv(1, [PROP('Test Skater','e1-m1-p1-over'), PROP('Second Skater','e1-m1-p3-over')]); await ev(X.p,()=>{ window._ldcFillAt=0; }); R=await tick();
    check('a newer saved answer replaces that sport’s rows (2 rows now, fresh objects)', R.nhl.length===2 && R.nhl.every(x=>x.mark===0), R.nhl);
    // over 3 hours old: not used
    SAVED.NBA=sv(200, [PROP('Old Guard','e3-m1-p4-over')], true); await ev(X.p,()=>{ window._ldcFillAt=0; }); R=await tick();
    check('a saved answer over 3 hours old is not put on the Board', R.nba===0, R.nba);
    SAVED.NBA=sv(150, [PROP('Old Guard','e3-m1-p4-over')], true); await ev(X.p,()=>{ window._ldcFillAt=0; }); R=await tick();
    check('an older saved copy that is still within 3 hours is used (2.5 hours old)', R.nba===1, R.nba);
    // the Board you are looking at stays
    SAVED.NHL=sv(0, [PROP('Third Skater','e1-m1-p5-over')]); await ev(X.p,()=>{ window._ldcFillAt=0; boardSrc='paste'; }); R=await tick();
    check('new rows from a saved load do not switch the Board you are looking at (Pasted stays Pasted)', R.src==='paste' && R.nhl.length===1 && R.nhl[0].name==='Third Skater', [R.src,R.nhl]);
    await ev(X.p,()=>{ boardSrc='api'; });
  });

  await safe('the gates', async()=>{
    const gate=async(pre)=>{ await ev(X.p,pre); reqs.length=0; await tick(); return reqs.length; };
    check('dry-run reads nothing', (await gate(()=>{ ldcCfgSave({on:true,dry:true}); window._ldcFillAt=0; }))===0, reqs);
    check('Stop all reads nothing', (await gate(()=>{ ldcCfgSave({on:true,dry:false,stop:true}); window._ldcFillAt=0; }))===0, reqs);
    check('the cycle off reads nothing', (await gate(()=>{ ldcCfgSave({on:false,dry:false}); window._ldcFillAt=0; }))===0, reqs);
    check('not armed today reads nothing', (await gate(()=>{ ldcCfgSave({on:true,dry:false}); apStatusLoad=async()=>({armed:false,killed:false,requireArm:true}); window._ldcFillAt=0; }))===0, reqs);
    check('the kill switch reads nothing', (await gate(()=>{ apStatusLoad=async()=>({armed:true,killed:true,requireArm:true}); window._ldcFillAt=0; }))===0, reqs);
    check('a break window that covers now reads nothing', (await gate(()=>{ apStatusLoad=async()=>({armed:true,killed:false,requireArm:true}); ldcCfgSave({on:true,dry:false,dead:[{from:0,to:24}]}); window._ldcFillAt=0; }))===0, reqs);
    check('an open editor reads nothing', (await gate(()=>{ ldcCfgSave({on:true,dry:false}); boardEditorOpen=()=>true; window._ldcFillAt=0; }))===0, reqs);
    check('a hand Load that is running reads nothing', (await gate(()=>{ boardEditorOpen=()=>false; document.getElementById('loadApi').textContent='Loading…'; window._ldcFillAt=0; }))===0, reqs);
    check('with every gate open again it reads', (await gate(()=>{ document.getElementById('loadApi').textContent='Load'; window._ldcFillAt=0; }))===3, reqs);
  });

  await safe('NFL by the week', async()=>{
    SAVED.NFL=sv(5, [PROP('Test Runner','e9-m1-p9-over')]);
    await ev(X.p,()=>{ const H=3600e3, now=Date.now(); sportNext={NCAAB:now+1*H, NFL:now+2*H}; weekCache.NFL=14; seasonTypeCache.NFL=2; document.getElementById('apiSeason').value='2026'; document.getElementById('apiWeek').value='3'; window._ldcFillAt=0; }); reqs.length=0; await tick();
    const q=reqs.find(x=>x.sp==='NFL'), c=reqs.find(x=>x.sp==='NCAAB');
    check('NFL (not the menu sport) is asked by ESPN’s own week for NFL (14), not by the week box (3) and not by date', !!q && q.week==='14' && q.season==='2026' && q.date===null, q);
    check('NCAAB (not a week sport) is asked by date', !!c && c.week===null && /^\d{4}-\d{2}-\d{2}$/.test(c.date||''), c);
    await ev(X.p,()=>{ seasonTypeCache.NFL=3; window._ldcFillAt=0; }); reqs.length=0; await tick();
    const q3=reqs.find(x=>x.sp==='NFL'); check('in the playoffs (ESPN season type 3) NFL is asked by date', !!q3 && q3.week===null && !!q3.date, q3);
    await ev(X.p,()=>{ delete weekCache.NFL; delete seasonTypeCache.NFL; delete scoreboardCache.NFL; window._ldcFillAt=0; }); reqs.length=0; await tick();
    check('when the NFL week is not known (ESPN gave none) NFL is not asked this round, so the same sport is never saved a second way', !reqs.some(x=>x.sp==='NFL') && reqs.some(x=>x.sp==='NCAAB'), reqs);
  });

  await safe('the load log', async()=>{
    SAVED.NHL=sv(0, [PROP('Log Skater','e1-m1-p7-over')]);
    await ev(X.p,()=>{ const H=3600e3, now=Date.now(); sportNext={NHL:now+2*H}; SY={on:true,key:'k',dev:'t'}; window._ldcFillAt=0; }); logs.length=0; await tick(); await X.p.waitForTimeout(300);
    check('a read that brought new rows writes one line in the load log (source BettingPros, by the page, saying they were saved loads and no calls)', logs.length===1 && logs[0].source==='bettingpros' && logs[0].by==='page' && /saved loads read \(no calls\): NHL 1/.test(logs[0].note||''), logs);
    await ev(X.p,()=>{ window._ldcFillAt=0; }); logs.length=0; await tick(); await X.p.waitForTimeout(200);
    check('a read that brought nothing new writes nothing in the load log', logs.length===0, logs);
  });

  await safe('a hand press is unchanged', async()=>{
    const R=await ev(X.p,async()=>{ const H=3600e3; sportNext={NCAAB:Date.now()+1*H}; document.getElementById('apiSport').value='NCAAB'; const said=await loadApi(false); return {said, status:document.getElementById('apiStatus').textContent}; });
    const last=reqs[reqs.length-1]; check('a hand Load still goes to the Worker without cache_only and writes its own status line', !!last && last.sp==='NCAAB' && last.co===false && R.said===R.status && /NCAAB/.test(R.status), [last,R]);
  });

  check('no page errors', X.errs.length===0, X.errs.slice(0,3));
  await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
