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
  const reqs=[], logs=[], HAND={meta:null}; const SAVED={};   // SAVED[sport] = sv(minutes ago, props) or 'empty' (nothing saved)
  const sv=(ago, props, stale)=>({at:pageNow()-ago*MIN, props, stale:!!stale});
  const PROP=(player,key)=>({player, odds:-110, prob:0.60, side:'over', line:1.5, market:'Shots', book:'Novig', game:'NYR @ PIT', key, mkt_prob:0.57, team:'NYR'});
  await X.p.route(/api\.0xbeta\.dev\/props/, async r=>{ const u=new URL(r.request().url()), sp=u.searchParams.get('sport'), co=u.searchParams.get('cache_only')==='1'; reqs.push({sp, co, fresh:u.searchParams.get('fresh')==='1', week:u.searchParams.get('bp_week'), season:u.searchParams.get('bp_season'), date:u.searchParams.get('date')});
    if(co && HAND.onAsk){ try{ await HAND.onAsk(sp); }catch(e){} }
    if(co && HAND.fail && HAND.fail[sp]) return r.fulfill({status:HAND.fail[sp], contentType:'application/json', body:'{}'});   /* third review: the Worker fails this sport's saved-load read with that status */   /* review F6: something happens on the page while this sport is being read */
    const by=(!co && HAND.by && HAND.by[sp])||null; if(by && by.delay) await new Promise(z=>setTimeout(z, by.delay)); if(by && by.hang) return new Promise(()=>{});   /* second review: this Load's request never answers */   /* review F2, F3: HAND.by[sport] = {delay, meta} for a Load of that sport */
    const s=SAVED[sp]; if(!co && HAND.refuse) return r.fulfill({status:429, contentType:'application/json', body:JSON.stringify(HAND.refuse)});   /* second review R2-2: the Worker refuses this press with a 429 */ if(!co) return r.fulfill({contentType:'application/json',body:JSON.stringify({props:(by&&by.props)||[],source_count:((by&&by.props)||[]).length,debug:{},_meta:Object.assign({fetched_at:new Date(pageNow()).toISOString()}, (by?by.meta:HAND.meta)||{})})});   /* HAND.meta: what the Worker says about a Load that is not cache_only (from its saved copy, stale, or a real BettingPros call) */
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
    check('the cycle line says when the saved loads were read, for which sports, that the READ uses no call and that the Worker keeps those sports loaded from its own daily share (review F1), and what was new', /Saved loads read at .* for NCAAB, NHL, NBA \(the read uses no call; the Worker keeps these sports loaded from its own daily share\)/.test(R.line) && !/no calls used/.test(R.line) && /last new rows at .*NCAAB 1, NHL 1/.test(R.line), R.line);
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
    check('a hand Load that is running reads nothing', (await gate(()=>{ boardEditorOpen=()=>false; loadApi.n=1; loadApi.at=Date.now(); window._ldcFillAt=0; }))===0, reqs);
    check('a Load that began over 2 minutes ago and never answered no longer holds the read (review F2)', (await gate(()=>{ loadApi.n=1; loadApi.at=Date.now()-121e3; window._ldcFillAt=0; }))===3, reqs);
    check('the button’s words alone do not hold the read: they could stick on Loading… for the life of the page (review F2)', (await gate(()=>{ loadApi.n=0; document.getElementById('loadApi').textContent='Loading…'; window._ldcFillAt=0; }))===3, reqs);
    await ev(X.p,()=>{ document.getElementById('loadApi').textContent='Load'; });
    check('BettingPros switched off in the load cycle reads nothing: no BettingPros rows from the cycle, saved ones included (review F5)', (await gate(()=>{ const c=ldcCfg(); c.src.bettingpros.on=false; ldcCfgSave(c); window._ldcFillAt=0; }))===0, reqs);
    check('with every gate open again it reads', (await gate(()=>{ const c=ldcCfg(); c.src.bettingpros.on=true; ldcCfgSave(c); window._ldcFillAt=0; }))===3, reqs);
    // review F6: the gates are asked again between two sports of one read
    HAND.onAsk=async sp=>{ if(sp==='NCAAB') await ev(X.p,()=>{ ldcCfgSave({on:true,dry:false,stop:true}); }); };
    await ev(X.p,()=>{ window._ldcFillAt=0; }); reqs.length=0; let G=await tick(); HAND.onAsk=null;
    check('Stop all pressed while the first sport is being read: the other sports are not asked, the line names only the sport really read, and the round is not counted as done', reqs.length===1 && reqs[0].sp==='NCAAB' && /Saved loads read at .* for NCAAB \(/.test(G.line) && (await ev(X.p,()=>window._ldcFillAt))===0, [reqs, G.line]);
    HAND.onAsk=async sp=>{ if(sp==='NCAAB') await ev(X.p,()=>{ window._scBusy=true; }); };
    await ev(X.p,()=>{ ldcCfgSave({on:true,dry:false}); window._ldcFillAt=0; }); reqs.length=0; G=await tick(); HAND.onAsk=null;
    check('a Scout that begins while the first sport is being read ends the round there too (its pages setting is not used for the other sports)', reqs.length===1 && reqs[0].sp==='NCAAB', reqs);
    await ev(X.p,()=>{ window._scBusy=false; }); reqs.length=0; G=await tick();
    check('at the next minute, with the gates open, the whole round is read (it does not wait 10 minutes)', reqs.length===3, reqs);
  });

  await safe('NFL by the week', async()=>{
    SAVED.NFL=sv(5, [PROP('Test Runner','e9-m1-p9-over')]);
    await ev(X.p,()=>{ const H=3600e3, now=Date.now(); sportNext={NCAAB:now+1*H, NFL:now+2*H}; weekCache.NFL=14; seasonTypeCache.NFL=2; weekAt.NFL=Date.now(); document.getElementById('apiSeason').value='2026'; document.getElementById('apiWeek').value='3'; window._ldcFillAt=0; }); reqs.length=0; await tick();
    const q=reqs.find(x=>x.sp==='NFL'), c=reqs.find(x=>x.sp==='NCAAB');
    check('NFL (not the menu sport) is asked by ESPN’s own week for NFL (14), not by the week box (3) and not by date', !!q && q.week==='14' && q.season==='2026' && q.date===null, q);
    check('NCAAB (not a week sport) is asked by date', !!c && c.week===null && /^\d{4}-\d{2}-\d{2}$/.test(c.date||''), c);
    await ev(X.p,()=>{ seasonTypeCache.NFL=3; window._ldcFillAt=0; }); reqs.length=0; await tick();
    const q3=reqs.find(x=>x.sp==='NFL'); check('in the playoffs (ESPN season type 3) NFL is asked by date', !!q3 && q3.week===null && !!q3.date, q3);
    await ev(X.p,()=>{ delete weekCache.NFL; delete seasonTypeCache.NFL; delete scoreboardCache.NFL; delete weekAt.NFL; window._ldcFillAt=0; }); reqs.length=0; await tick();
    check('when the NFL week is not known (ESPN gave none) NFL is not asked this round, so the same sport is never saved a second way', !reqs.some(x=>x.sp==='NFL') && reqs.some(x=>x.sp==='NCAAB'), reqs);
  });

  await safe('the menu on a game line', async()=>{
    let other=0; await X.p.route(/api\.0xbeta\.dev\/(moneyline|spread|total)/, r=>{ other++; return r.fulfill({contentType:'application/json',body:'{"games":[],"_meta":{"cache_only_empty":true}}'}); });
    SAVED.NHL=sv(0, [PROP('Line Skater','e1-m1-p8-over')]);
    await ev(X.p,()=>{ const H=3600e3, now=Date.now(); sportNext={NHL:now+2*H}; document.getElementById('apiType').value='moneyline'; window._ldcFillAt=0; }); reqs.length=0; const R=await tick();
    check('with the menu on Moneyline the saved-load read still asks for the PROPS (and asks no game-line route)', reqs.length===1 && reqs[0].sp==='NHL' && other===0 && R.nhl.length===1 && R.nhl[0].name==='Line Skater', [reqs, other, R.nhl]);
    await ev(X.p,()=>{ document.getElementById('apiType').value='props'; });
  });

  await safe('a busy page', async()=>{
    const gate=async(pre)=>{ await ev(X.p,pre); reqs.length=0; await tick(); return reqs.length; };
    check('a Scout that is running reads nothing', (await gate(()=>{ window._scBusy=true; window._ldcFillAt=0; }))===0, reqs);
    check('the free open that is running reads nothing', (await gate(()=>{ window._scBusy=false; window._cacheOnly=true; window._ldcFillAt=0; }))===0, reqs);
    await ev(X.p,()=>{ window._cacheOnly=false; });
  });

  // ---- v5.179 (audit F1): a page left open past midnight asked for YESTERDAY's games all the next day
  await safe('the Board date after midnight', async()=>{
    const today=await ev(X.p,()=>ctDay(Date.now())), yest=await ev(X.p,()=>ctDay(Date.now()-24*3600e3)), tmrw=await ev(X.p,()=>ctDay(Date.now()+24*3600e3));
    let R=await ev(X.p,(y)=>{ const el=document.getElementById('slate'); el.value=y; window._slateAuto=y; const d=loadDay(); return {d, box:el.value, auto:window._slateAuto}; }, yest);
    check('the Board date this page set by itself moves to today once the day has changed, and a load asks for today', R.d===today && R.box===today && R.auto===today, R);
    R=await ev(X.p,(y)=>{ const el=document.getElementById('slate'); el.value=y; const d=loadDay(); return {d, box:el.value}; }, yest);
    check('a past date you picked yourself is left in the box, but a load still never asks for a day before today', R.d===today && R.box===yest, R);
    R=await ev(X.p,(t)=>{ const el=document.getElementById('slate'); el.value=t; const d=loadDay(); return {d, box:el.value}; }, tmrw);
    check('a later date you picked is asked for as it is', R.d===tmrw && R.box===tmrw, R);
    R=await ev(X.p,()=>{ const el=document.getElementById('slate'); el.value=''; return loadDay(); });
    check('an empty date box asks for today', R===today, R);
    SAVED.NHL=sv(0, [PROP('Midnight Skater','e1-m1-p6-over')]);
    await ev(X.p,(y)=>{ const H=3600e3, now=Date.now(); sportNext={NHL:now+2*H}; const el=document.getElementById('slate'); el.value=y; window._slateAuto=y; window._ldcFillAt=0; }, yest); reqs.length=0; await tick();
    check('the saved-load read after midnight asks the Worker for TODAY (the day the Worker saves its loads under), not for the day the page was opened', reqs.length===1 && reqs[0].date===today, reqs);
    const hand=await ev(X.p,async(y)=>{ const el=document.getElementById('slate'); el.value=y; window._slateAuto=y; document.getElementById('apiSport').value='NHL'; await loadApi(false); return el.value; }, yest);
    const last=reqs[reqs.length-1]; check('a hand Load after midnight asks for today too, and the date box says today', !!last && last.sp==='NHL' && last.co===false && last.date===today && hand===today, [last,hand]);
    check('slateRoll says whether it moved the date (the minute timer redraws the Board only then)', (await ev(X.p,(y)=>{ const el=document.getElementById('slate'); el.value=y; window._slateAuto=y; const a=slateRoll(), b=slateRoll(); return [a,b]; }, yest)).join()==='true,false');
    check('the minute timer that follows the calendar is in the page', /setInterval\(\(\)=>\{ try\{ if\(slateRoll\(\) && !boardEditorOpen\(\)\) rerenderWithFilters\(\); \}catch\(e\)\{\} \}, 60000\);/.test(html));
    // review F4: after ONE hand change of the date the box never followed the calendar again
    R=await ev(X.p,({t,m})=>{ const el=document.getElementById('slate'); window._slateAuto='2026-01-01'; el.value=t; const a=slateRoll(), auto=window._slateAuto; const real=ctDay; let b=null, box=null; try{ ctDay=()=>m; b=slateRoll(); box=el.value; }finally{ ctDay=real; } el.value=t; window._slateAuto=t; return {a, auto, b, box}; }, {t:today, m:tmrw});
    check('a box that shows today (you changed the date and came back, or you peeked at tomorrow and midnight came) follows the calendar again: at the next midnight it moves to the new day', R.a===false && R.auto===today && R.b===true && R.box===tmrw, R);
    R=await ev(X.p,({y,m})=>{ const el=document.getElementById('slate'); el.value=y; const real=ctDay; let b=null, box=null; try{ ctDay=()=>m; b=slateRoll(); box=el.value; }finally{ ctDay=real; } const t=ctDay(Date.now()); el.value=t; window._slateAuto=t; return {b, box}; }, {y:yest, m:tmrw});
    check('a day you keep in the past is still left alone at midnight', R.b===false && R.box===yest, R);
    // second review (R2-6): an old mark moved the box off a past day picked on purpose
    R=await ev(X.p,({y,t})=>{ const el=document.getElementById('slate'); window._slateAuto=y;   /* the page once marked that day as today (the box was then left on a later day past midnight) */
      el.value=y; el.dispatchEvent(new Event('change',{bubbles:true})); const moved=slateRoll(), box=el.value, auto=window._slateAuto;   /* now you pick that past day by hand */
      el.value=t; el.dispatchEvent(new Event('change',{bubbles:true})); slateRoll(); const back=window._slateAuto; return {moved, box, auto, back}; }, {y:yest, t:today});
    check('a past day you pick by hand stays in the box even when the page once marked that day as its own', R.moved===false && R.box===yest && R.auto==='', R);
    check('and a box put back on today is marked again, so it follows the calendar as before', R.back===today, R);
  });

  // ---- v5.179 (audit F6): ESPN's week was read once per page; the NFL week box never moved
  await safe('the week follows ESPN', async()=>{
    let wkNow=15, stNow=2, espn=0, mode='ok'; await X.p.route(/site\.api\.espn\.com\/apis\/site\/v2\/sports\/football\/nfl\/scoreboard/, r=>{ espn++; if(mode==='hang') return; /* never answered */ if(mode==='500') return r.fulfill({status:500, contentType:'text/plain', body:'down'}); if(mode==='noweek') return r.fulfill({contentType:'application/json',body:JSON.stringify({season:{type:stNow},leagues:[{season:{type:{type:stNow}}}],events:[]})}); /* review of the fixes: a 200 answer that carries no week number */ return r.fulfill({contentType:'application/json',body:JSON.stringify({week:{number:wkNow},season:{type:stNow},leagues:[{season:{type:{type:stNow}}}],events:[]})}); });
    let R=await ev(X.p,async()=>{ weekCache.NFL=14; seasonTypeCache.NFL=2; weekAt.NFL=Date.now()-60e3; scoreboardCache.NFL=[{id:'old'}]; await espnWeekLearn('NFL'); return {wk:weekCache.NFL, sb:!!scoreboardCache.NFL}; });
    check('a week read a minute ago is not read again (no ESPN call)', R.wk===14 && R.sb===true && espn===0, [R,espn]);
    R=await ev(X.p,async()=>{ weekAt.NFL=Date.now()-7*3600e3; await espnWeekLearn('NFL'); return {wk:weekCache.NFL, sb:!!scoreboardCache.NFL, st:seasonTypeCache.NFL}; });
    check('a week read over 6 hours ago is read again: ESPN says 15 now, and last week’s game list is dropped', R.wk===15 && R.sb===false && espn===1, [R,espn]);
    R=await ev(X.p,async()=>{ scoreboardCache.NFL=[{id:'this week'}]; weekAt.NFL=Date.now()-7*3600e3; await espnWeekLearn('NFL'); return {wk:weekCache.NFL, sb:!!scoreboardCache.NFL}; });
    check('the same week read again keeps this week’s game list', R.wk===15 && R.sb===true, R);
    // the week box
    R=await ev(X.p,async()=>{ const H=3600e3; sportNext={NFL:Date.now()+2*H}; paintSportSelects(); document.getElementById('apiSport').value='NFL'; const el=document.getElementById('apiWeek'); el.value='14'; el.dataset.auto='14'; document.getElementById('apiSeason').value='2026'; await loadApi(false); return el.value; });
    let q=reqs[reqs.length-1]; check('a week box this page filled in by itself (14) follows ESPN’s week (15): the Load asks for week 15 and the box says 15', !!q && q.sp==='NFL' && q.week==='15' && R==='15', [q,R]);
    R=await ev(X.p,async()=>{ const el=document.getElementById('apiWeek'); el.value='9'; await loadApi(false); return el.value; });
    q=reqs[reqs.length-1]; check('a week you typed (9) is left alone and asked for', !!q && q.week==='9' && R==='9', [q,R]);
    stNow=3; wkNow=1; R=await ev(X.p,async()=>{ const el=document.getElementById('apiWeek'); el.value='15'; el.dataset.auto='15'; weekAt.NFL=Date.now()-7*3600e3; await loadApi(false); return {box:el.value, st:seasonTypeCache.NFL}; });
    q=reqs[reqs.length-1]; check('in the playoffs (ESPN season type 3, week 1) the box empties and the Load asks with no week (BettingPros uses its own current week), never for week 1', !!q && q.week===null && !!q.date && R.box==='' && R.st===3, [q,R]);
    stNow=2; wkNow=15; await ev(X.p,async()=>{ weekAt.NFL=0; await espnWeekLearn('NFL'); });
    R=await ev(X.p,async()=>{ const H=3600e3; sportNext={NCAAB:Date.now()+1*H, NFL:Date.now()+2*H}; document.getElementById('apiSport').value='NCAAB'; document.getElementById('apiWeek').value='3'; await loadApi(false,'NFL'); });
    q=reqs[reqs.length-1]; check('a sport ticked under Several that is not the menu’s sport (NFL, menu on NCAAB) is asked by ESPN’s own week for it (15), not by the week box (3)', !!q && q.sp==='NFL' && q.co===false && q.week==='15', q);
    check('autoFillWeek leaves the box empty in the playoffs and remembers what it filled in', /const wk=ldcFillWeek\(sport\);/.test(html) && /weekInput\.dataset\.auto=wk;/.test(html));
    await ev(X.p,()=>{ document.getElementById('apiWeek').value=''; delete document.getElementById('apiWeek').dataset.auto; });
    // review F8: every Load of a week sport waits on this read, so it has a time limit and a one-minute pause after a failure
    mode='hang'; let e0=espn; R=await ev(X.p,async()=>{ espnWeekLearn.toMs=400; weekCache.NFL=15; seasonTypeCache.NFL=2; weekAt.NFL=Date.now()-7*3600e3; delete espnFailAt['wk|NFL']; const t=Date.now(); let threw=false; try{ await espnWeekLearn('NFL'); }catch(e){ threw=true; } return {threw, ms:Date.now()-t, wk:weekCache.NFL, failAt:!!espnFailAt['wk|NFL']}; });
    check('ESPN never answers: the week read gives up at its time limit (here 0.4 s; 8 s on the page), the week already known (15) is kept, and the failure is noted', R.threw===true && R.ms<4000 && R.wk===15 && R.failAt===true && espn===e0+1, [R, espn-e0]);
    check('the page’s own time limit is 8 seconds', /AbortSignal\.timeout\(espnWeekLearn\.toMs\|\|8000\)/.test(html));
    e0=espn; R=await ev(X.p,async()=>{ let threw=false; try{ await espnWeekLearn('NFL'); }catch(e){ threw=true; } return threw; });
    check('inside the next minute ESPN is not asked again for the week', R===true && espn===e0, [R, espn-e0]);
    e0=espn; const t1=Date.now(); R=await ev(X.p,async()=>{ const H=3600e3; sportNext={NFL:Date.now()+2*H}; document.getElementById('apiSport').value='NFL'; document.getElementById('apiSeason').value='2026'; const el=document.getElementById('apiWeek'); el.value='15'; el.dataset.auto='15'; delete espnFailAt['wk|NFL']; const said=await loadApi(false); const lb=document.getElementById('loadApi'); return {said:String(said||'').slice(0,40), btn:lb.textContent, dis:lb.disabled}; });
    q=reqs[reqs.length-1]; check('a Load of the NFL while ESPN never answers still loads (with the week already known) instead of sitting on Loading…', !!q && q.sp==='NFL' && q.week==='15' && Date.now()-t1<6000 && R.btn==='Load' && R.dis===false, [q, R, Date.now()-t1]);
    mode='500'; e0=espn; R=await ev(X.p,async()=>{ delete espnFailAt['wk|NFL']; let threw=false; try{ await espnWeekLearn('NFL'); }catch(e){ threw=true; } return {threw, failAt:!!espnFailAt['wk|NFL'], wk:weekCache.NFL}; });
    check('ESPN answering an error is a failed read too: the known week stays and the one-minute pause starts', R.threw===true && R.failAt===true && R.wk===15 && espn===e0+1, [R, espn-e0]);
    mode='ok'; wkNow=16; R=await ev(X.p,async()=>{ delete espnFailAt['wk|NFL']; await espnWeekLearn('NFL'); return weekCache.NFL; });
    check('after the pause, with ESPN answering again, the week is read (16)', R===16, R);
    // review of the fixes: an answer with no week number must not empty a week already known
    mode='noweek'; e0=espn; R=await ev(X.p,async()=>{ weekAt.NFL=Date.now()-7*3600e3; delete espnFailAt['wk|NFL']; scoreboardCache.NFL=[{id:'this week'}]; let threw=false; try{ await espnWeekLearn('NFL'); }catch(e){ threw=true; } return {threw, wk:weekCache.NFL, st:seasonTypeCache.NFL, failAt:!!espnFailAt['wk|NFL'], sb:!!scoreboardCache.NFL}; });
    check('an ESPN answer with no week number keeps the week already known (16), its season type and its game list, and counts as a failed read (tried again after a minute)', R.threw===true && R.wk===16 && R.st===2 && R.failAt===true && R.sb===true && espn===e0+1, [R, espn-e0]);
    reqs.length=0; R=await ev(X.p,async()=>{ delete espnFailAt['wk|NFL']; document.getElementById('apiSport').value='NFL'; document.getElementById('apiType').value='props'; const el=document.getElementById('apiWeek'); el.value='16'; el.dataset.auto='16'; await loadApi(false); return {box:el.value}; });
    q=reqs[reqs.length-1]; check('a Load of the NFL after such an answer still asks for week 16 (never with no week, which would be a second saved load and a paid call)', !!q && q.sp==='NFL' && q.week==='16' && R.box==='16', [q, R]);
    R=await ev(X.p,async()=>{ delete weekCache.NFL; delete weekAt.NFL; delete espnFailAt['wk|NFL']; let threw=false; try{ await espnWeekLearn('NFL'); }catch(e){ threw=true; } const o={threw, wk:weekCache.NFL===undefined?'none':weekCache.NFL, failAt:!!espnFailAt['wk|NFL']}; weekCache.NFL=16; seasonTypeCache.NFL=2; weekAt.NFL=Date.now(); return o; });
    check('with no week known yet, an answer without one is not an error, as before (the week stays unknown)', R.threw===false && R.wk===null && R.failAt===false, R);
    mode='ok';
    await ev(X.p,()=>{ delete espnWeekLearn.toMs; document.getElementById('apiWeek').value=''; delete document.getElementById('apiWeek').dataset.auto; document.getElementById('apiSport').value='NCAAB'; });
  });

  await safe('the load log', async()=>{
    SAVED.NHL=sv(0, [PROP('Log Skater','e1-m1-p7-over')]);
    await ev(X.p,()=>{ const H=3600e3, now=Date.now(); sportNext={NHL:now+2*H}; SY={on:true,key:'k',dev:'t'}; window._ldcFillAt=0; }); logs.length=0; await tick(); await X.p.waitForTimeout(300);
    check('a read that brought new rows writes one line in the load log (source BettingPros, by the page, saying they were saved loads and no calls)', logs.length===1 && logs[0].source==='bettingpros' && logs[0].by==='page' && /saved loads read \(no calls\): NHL 1/.test(logs[0].note||''), logs);
    await ev(X.p,()=>{ window._ldcFillAt=0; }); logs.length=0; await tick(); await X.p.waitForTimeout(200);
    check('a read that brought nothing new writes nothing in the load log', logs.length===0, logs);
    // review of the fixes: a saved answer with no rows is taken once, not at every read
    SAVED.NHL=sv(0, []); await ev(X.p,()=>{ window._ldcFillAt=0; }); logs.length=0; let E=await tick(); await X.p.waitForTimeout(300); const e1=logs.slice();
    await ev(X.p,()=>{ window._ldcFillAt=0; window._emptySave=0; const o=autoSaveBoard; window._asb=o; autoSaveBoard=function(){ window._emptySave++; return o.apply(this, arguments); }; }); logs.length=0; const E2=await tick(); await X.p.waitForTimeout(300); const e2=logs.slice(), sv2=await ev(X.p,()=>{ const n=window._emptySave; autoSaveBoard=window._asb; return n; });
    check('a newer saved answer with NO rows is taken once: that sport’s older rows leave the Board and one line says NHL 0', e1.length===1 && /saved loads read \(no calls\): NHL 0/.test(e1[0].note||'') && E.nhl.length===0, [e1, E.nhl]);
    check('the SAME empty answer is not taken again at the next read: no load-log line and no Board save', e2.length===0 && sv2===0 && E2.nhl.length===0, [e2, sv2, E2.nhl]);
    await X.p.waitForTimeout(30); SAVED.NHL=sv(0, []); await ev(X.p,()=>{ window._ldcFillAt=0; }); logs.length=0; await tick(); await X.p.waitForTimeout(300);
    check('a LATER empty answer (a newer fetch time) is taken again, once', logs.length===1 && /NHL 0/.test(logs[0].note||''), logs);
    SAVED.NHL=sv(0, [PROP('Back Skater','e1-m1-p8-over')]); await ev(X.p,()=>{ window._ldcFillAt=0; }); logs.length=0; E=await tick(); await X.p.waitForTimeout(300);
    check('and rows that come back after an empty answer are put on the Board as always', E.nhl.length===1 && E.nhl[0].name==='Back Skater' && logs.length===1 && /NHL 1/.test(logs[0].note||''), [E.nhl, logs]);
  });

  await safe('a press that spent no call is not counted (audit F2)', async()=>{
    // one press of the cycle costs "the pages setting" calls (2). On 12/14 the cycle stopped at its 45th press (90 counted) at 4:13 PM although many presses were answered from the Worker's saved copy.
    const press=(meta, next)=>{ HAND.meta=meta; return ev(X.p,async(nx)=>{ const H=3600e3, now=Date.now(); sportNext={NCAAB:nx===undefined?now+1*H:nx}; document.getElementById('apiSport').value='NCAAB'; document.getElementById('apiType').value='props';
      const s=ldcStateRead(now); LDC_ORDER.forEach(k=>{ s.last[k]=now; }); s.last.bettingpros=now-2*H; s.pos=0; s.n.bettingpros=10; ldcStateSave(s); window._ldcFillAt=now; const k=ldcCost().bettingpros; await ldcTick();
      const a=ldcStateRead(Date.now()); return {k, n:a.n.bettingpros, last:a.last.bettingpros>=now-1000, words:a.words.bettingpros, free:window._bpFree, status:document.getElementById('apiStatus').textContent}; }, next); };
    const before=reqs.length; const real=await press(null);
    check('a press that really asked BettingPros is counted in calls, as before (10 + the pages setting)', real.k>=1 && real.n===10+real.k && real.last && real.free===false && reqs.length===before+1 && reqs[reqs.length-1].co===false, real);
    const saved=await press({from_cache:true, stale:false});
    check('a press the Worker answered from its own saved copy spent no BettingPros call, so it is NOT counted (10 stays 10); its time is still kept, so the next press waits its turn', saved.n===10 && saved.last && saved.free===true, saved);
    const stale=await press({from_cache:true, stale:true, stale_reason:'API unavailable'});
    check('an older saved copy served because BettingPros could not be reached IS counted (a call may have been spent)', stale.n===10+stale.k && stale.free===false, stale);
    // second review (R2-2): a press the Worker holds back under its hand cap spends no call either
    const capped=await press({from_cache:true, stale:true, stale_reason:'your calls for today are used (the rest are kept for the automatic loads)', hand_cap:true});
    check('a press the Worker held back under its hand cap (it shows the saved copy and calls nobody) is NOT counted', capped.n===10 && capped.free===true && capped.last, capped);
    HAND.refuse={error:'your BettingPros calls for today are used; the rest are kept for the automatic loads', hand_cap:true, _meta:{}}; const refused=await press(null);
    check('the same when the Worker has no saved copy to show and refuses the press outright (429 with the hand-cap mark): not counted, and the line says why', refused.n===10 && refused.free===true && /your BettingPros calls for today are used/.test(refused.status||''), refused);
    HAND.refuse={error:'BettingPros says the limit is used up (429 Limit Exceeded)', budget_exhausted:true, _meta:{}}; const limit=await press(null); HAND.refuse=null;
    check('a 429 WITHOUT the hand-cap mark (BettingPros itself said no: a call may have been spent) is still counted', limit.n===10+limit.k && limit.free===false, limit);
    const b2=reqs.length; const skip=await press(null, null);
    check('a press skipped because the sport has no game in the next 24 hours asks nothing and is not counted', skip.n===10 && skip.free===true && reqs.length===b2, [skip, reqs.length-b2]);
    HAND.meta=null;
    const fill=await ev(X.p,async()=>{ const H=3600e3, now=Date.now(); sportNext={NCAAB:now+1*H, NHL:now+2*H}; window._bpFree=false; const s=ldcStateRead(now); LDC_ORDER.forEach(k=>{ s.last[k]=now; }); s.n.bettingpros=10; ldcStateSave(s); window._ldcFillAt=0; await ldcTick(); return {n:ldcStateRead(Date.now()).n.bettingpros, free:window._bpFree}; });
    check('a saved-load read (no press) neither counts a call nor marks a press as free', fill.n===10 && fill.free===false, fill);
    // review F3: it was one page-wide flag; a Several, Scout or Load-anyway call answered from a saved copy while the cycle's own press was still pulling BettingPros marked that paid press free
    HAND.by={NCAAB:{delay:700, meta:null}, NHL:{meta:{from_cache:true, stale:false}}};
    const over=await ev(X.p,async()=>{ const H=3600e3, now=Date.now(); sportNext={NCAAB:now+1*H, NHL:now+2*H}; document.getElementById('apiSport').value='NCAAB'; document.getElementById('apiType').value='props';
      const s=ldcStateRead(now); LDC_ORDER.forEach(k=>{ s.last[k]=now; }); s.last.bettingpros=now-2*H; s.pos=0; s.n.bettingpros=10; ldcStateSave(s); window._ldcFillAt=now; const k=ldcCost().bettingpros;
      const t=ldcTick(); await new Promise(z=>setTimeout(z,250)); const said=String(await loadApi(false,'NHL')||''); await t; const a=ldcStateRead(Date.now()); return {k, n:a.n.bettingpros, free:window._bpFree, cached:/from cache/.test(said), said:said.slice(0,60)}; });
    HAND.by=null;
    check('another Load answered from a saved copy WHILE the cycle’s own press is still pulling BettingPros does not make that paid press free: it is counted (10 + the pages setting)', over.n===10+over.k && over.free===false && over.cached===true, over);
  });

  // ---- second review (R2-8): with the date box left on a later day the read asked for THAT day for every sport with games, took today's rows off the Board, and they did not come back when the box did
  await safe('the date box on a later day', async()=>{
    const today=await ev(X.p,()=>ctDay(Date.now())), tmrw=await ev(X.p,()=>ctDay(Date.now()+24*3600e3));
    const box=(d)=>ev(X.p,(d)=>{ const el=document.getElementById('slate'); window._ldcFillAt=Date.now(); el.value=d; el.dispatchEvent(new Event('change',{bubbles:true})); return window._ldcFillAt; }, d);
    const names=R=>R.nhl.map(x=>x.name).join();
    const handTmrw=async()=>{ HAND.by={NHL:{delay:0, meta:null, props:[PROP('Tomorrow Skater','e9-m1-p21-over')]}}; const out=await ev(X.p,async()=>{ document.getElementById('apiSport').value='NHL'; await loadApi(false); document.getElementById('apiSport').value='NCAAB'; return lastRows.filter(r=>r.src==='api:NHL:props').map(r=>r.name).join(); }); HAND.by=null; return out; };
    await ev(X.p,()=>{ const H=3600e3, now=Date.now(); sportNext={NHL:now+2*H}; lastRows=lastRows.filter(r=>r.src!=='api:NHL:props'); loadApi.day={}; loadApi.fill0={}; document.getElementById('apiSport').value='NCAAB'; document.getElementById('apiType').value='props'; const el=document.getElementById('slate'); el.value=ctDay(now); window._slateAuto=el.value; const s=ldcStateRead(now); LDC_ORDER.forEach(k=>{ s.last[k]=now; }); ldcStateSave(s); window._ldcFillAt=0; });
    SAVED.NHL=sv(40, [PROP('Today Skater','e1-m1-p20-over')]); reqs.length=0; let R=await tick();
    check('today’s saved hockey is on the Board', names(R)==='Today Skater', R.nhl);
    const at0=await box(tmrw);
    check('a hand change of the Board date lets the read run at the next minute (it does not wait out its 10 minutes)', at0===0, at0);
    reqs.length=0; R=await tick();
    check('with the date box on TOMORROW the saved-load read still asks for TODAY, and today’s rows stay on the Board', reqs.length===1 && reqs[0].co===true && reqs[0].date===today && names(R)==='Today Skater', [reqs, R.nhl]);
    const hd=await handTmrw(), hl=reqs[reqs.length-1];
    check('a hand Load with the box on tomorrow asks for tomorrow, as before, and shows tomorrow’s rows', hd==='Tomorrow Skater' && !!hl && hl.co===false && hl.date===tmrw, [hd, hl]);
    SAVED.NHL=sv(-0.5, [PROP('Today Skater 2','e1-m1-p22-over')]);   /* an answer for today NEWER than the rows loaded by hand */
    await ev(X.p,()=>{ window._ldcFillAt=0; }); reqs.length=0; R=await tick();
    check('while the box still shows a later day, hockey loaded by hand for that day is left alone (even by a newer answer for today), and the cycle line says so', names(R)==='Tomorrow Skater' && reqs.length===1 && reqs[0].date===today && /kept on the later day in the Board date box: NHL \(set the Board date back to today/.test(R.line), [R.nhl, reqs, R.line]);
    SAVED.NHL=sv(40, [PROP('Today Skater 2','e1-m1-p22-over')]);   /* today's answer is OLDER than the rows loaded by hand */
    await box(today); reqs.length=0; R=await tick();
    check('with the box back on today, today’s saved rows return at the next read whatever their time (they used to stay off until the Worker pulled again, up to 3 hours)', names(R)==='Today Skater 2' && !/kept on the later day/.test(R.line), [R.nhl, R.line]);
    const l0=logs.length; await ev(X.p,()=>{ window._ldcFillAt=0; }); R=await tick();
    check('and the same answer is not merged again at the next read', names(R)==='Today Skater 2' && logs.length===l0, [R.nhl, logs.length-l0]);
    await box(tmrw); await handTmrw(); SAVED.NHL=sv(5, []); await box(today); reqs.length=0; R=await tick();
    check('an EMPTY saved answer for today does not take off the rows loaded by hand for a later day', names(R)==='Tomorrow Skater' && reqs.length===1, [R.nhl, reqs]);
    await box(tmrw); SAVED.NHL=sv(5, [PROP('Today Skater 3','e1-m1-p23-over')]);
    await ev(X.p,()=>{ lastRows=lastRows.filter(r=>r.src!=='api:NHL:props'); window._ldcFillAt=0; }); reqs.length=0; R=await tick();
    check('when the Board holds no row of that sport (cleared), the read puts today’s saved rows on it even with the box on a later day', names(R)==='Today Skater 3', R.nhl);
    await box(today);
  });

  // ---- review F2: two Loads that overlapped left the button reading Loading… for the life of the page, and the saved-load read took that for a running Load
  await safe('two Loads at once', async()=>{
    HAND.by={NCAAB:{delay:250, meta:null}, NHL:{delay:700, meta:null}};
    const R=await ev(X.p,async()=>{ const H=3600e3, now=Date.now(); sportNext={NCAAB:now+1*H, NHL:now+2*H}; document.getElementById('apiSport').value='NCAAB'; document.getElementById('apiType').value='props'; const lb=document.getElementById('loadApi'); lb.textContent='Load'; lb.disabled=false;
      const a=loadApi(false); await new Promise(z=>setTimeout(z,60)); const b=loadApi(false,'NHL');   /* the second starts while the first is running, and ends after it */
      await a; const mid={n:loadApi.n, run:ldcLoadRunning(), btn:lb.textContent, dis:lb.disabled}; await b; return {mid, btn:lb.textContent, dis:lb.disabled, n:loadApi.n, run:ldcLoadRunning()}; });
    HAND.by=null;
    check('while the second Load is still running the button stays on Loading… and is not pressable', R.mid.n===1 && R.mid.run===true && R.mid.btn==='Loading…' && R.mid.dis===true, R.mid);
    check('when the last one ends the button says Load again and can be pressed (it used to stay on Loading… until the page was reloaded)', R.btn==='Load' && R.dis===false && R.n===0 && R.run===false, R);
    await ev(X.p,()=>{ const now=Date.now(), s=ldcStateRead(now); LDC_ORDER.forEach(k=>{ s.last[k]=now; }); ldcStateSave(s); window._ldcFillAt=0; }); const b0=reqs.length; await tick();
    check('and the saved-load read still runs afterwards', reqs.slice(b0).filter(q=>q.co).length===2, reqs.slice(b0));
  });

  // ---- second review: a Board load whose request never answered kept the count of running Loads at 1 for the life of the page (the Load button stuck on Loading…), and a cycle press or read that hung stopped the all-day cycle
  await safe('a Load that never answers', async()=>{
    HAND.by={NHL:{hang:true}};
    const R=await ev(X.p,async()=>{ const H=3600e3, now=Date.now(); sportNext={NCAAB:now+1*H, NHL:now+2*H}; const lb=document.getElementById('loadApi'); lb.textContent='Load'; lb.disabled=false; document.getElementById('apiSport').value='NHL'; document.getElementById('apiType').value='props';
      const real=withTO; let asked=null; withTO=(run,ms)=>{ asked=ms; return real(run, ms===120000?300:ms); };   /* the test waits 0.3 s where the page waits 2 minutes */
      let said=''; try{ said=await loadApi(false); }finally{ withTO=real; }
      return {asked, said:String(said||''), status:document.getElementById('apiStatus').textContent, btn:lb.textContent, dis:lb.disabled, n:loadApi.n, run:ldcLoadRunning()}; });
    HAND.by=null;
    check('a Board load gives its request 2 minutes', R.asked===120000, R);
    check('a Load whose request never answers ends as a failed load: the line says so, the button says Load again and can be pressed, and no Load counts as running', /Load failed: no answer in/.test(R.status) && R.btn==='Load' && R.dis===false && R.n===0 && R.run===false, R);
    const R2=await ev(X.p,async()=>{ document.getElementById('apiSport').value='NCAAB'; const said=await loadApi(false); const lb=document.getElementById('loadApi'); return {said:String(said||''), btn:lb.textContent, dis:lb.disabled}; });
    check('and the next Load runs normally', /NCAAB/.test(R2.said) && R2.btn==='Load' && R2.dis===false, R2);
    HAND.onAsk=()=>new Promise(()=>{});   /* the Worker never answers the saved-load read */
    const R3=await ev(X.p,async()=>{ const now=Date.now(), s=ldcStateRead(now); LDC_ORDER.forEach(k=>{ s.last[k]=now; }); ldcStateSave(s); sportNext={NHL:now+2*3600e3}; window._ldcFillAt=0; const real=withTO; let asked=null; withTO=(run,ms)=>{ if(ms===120000) asked=ms; return real(run, ms===120000?300:ms); }; try{ await ldcTick(); }finally{ withTO=real; } return {asked, busy:_ldcBusy, lb:document.getElementById('loadApi').disabled}; });
    HAND.onAsk=null;
    check('a saved-load read that never answers ends too, so the all-day cycle is not left stuck (and the Load button is not touched)', R3.asked===120000 && R3.busy===false && R3.lb===false, R3);
  });

  // ---- third review: a saved-load read that failed said nothing. The line went on saying the sport was read, so a locked passphrase or a Worker that was down looked like a normal day
  await safe('a saved-load read that fails', async()=>{
    const prep=()=>ev(X.p,()=>{ const H=3600e3, now=Date.now(); sportNext={NHL:now+2*H, NBA:now+3*H}; document.getElementById('apiSport').value='NCAAB'; document.getElementById('apiType').value='props'; const el=document.getElementById('slate'); el.value=ctDay(now); loadApi.day={}; const s=ldcStateRead(now); LDC_ORDER.forEach(k=>{ s.last[k]=now; }); ldcStateSave(s); window._ldcFillAt=0; });
    SAVED.NHL=sv(5, [PROP('Read Skater','e1-m1-p30-over')]); SAVED.NBA=sv(5, [PROP('Read Guard','e2-m1-p31-over')]);
    await prep(); HAND.fail={NHL:500, NBA:401}; reqs.length=0; const said0=await ev(X.p,()=>document.getElementById('apiStatus').textContent); let R=await tick();
    check('both reads fail (the Worker answers 500 for hockey and 401 for the NBA): the cycle line says they could not be read, each with its reason, and does not say they were read', reqs.length===2 && /⚠ Saved loads could not be read at \d{1,2}:\d\d\s[AP]M CT: NHL \(Worker returned 500\), NBA \(locked\) \(tried again in 10 minutes; press Load for that sport to see the full reason\)/.test(R.line) && !/Saved loads read at/.test(R.line), [reqs.length, R.line]);
    check('a failed read leaves the Load line and the Load button alone', R.status===said0 && R.btnDis===false && R.btn==='Load', [said0, R.status, R.btn]);
    await prep(); HAND.fail={NHL:500}; R=await tick();
    check('one read fails and one works: the one that worked is listed as read, the other is named with its reason and is not listed as read', /Saved loads read at \d{1,2}:\d\d\s[AP]M CT for NBA \(the read uses no call/.test(R.line) && /· ⚠ could not be read: NHL \(Worker returned 500\) \(tried again in 10 minutes/.test(R.line) && !/ for NHL/.test(R.line), R.line);
    await prep(); HAND.fail=null; R=await tick();
    check('the next read that works takes the warning off', /Saved loads read at \d{1,2}:\d\d\s[AP]M CT for NHL, NBA \(/.test(R.line) && !/could not be read/.test(R.line), R.line);
  });

  // ---- third review: ONE request of the cycle that never answered (the Worker status, the calls-left number, the PropLine count, a log line, the outlier list) left the whole all-day cycle waiting for the life of the page.
  // A second page with the page's real functions and a Worker stand-in that can leave any one route unanswered.
  await safe('a step of the cycle that never answers', async()=>{
    const Y=await open(b,1280); const tY=Date.now(), nowY=()=>L.NOW+(Date.now()-tY), hung=new Set(), seen=[];
    await Y.p.route(/api\.0xbeta\.dev\//, r=>{ const u=new URL(r.request().url()), pn=u.pathname; seen.push(pn); if(hung.has(pn)) return;   /* this route never answers */
      const J=o=>r.fulfill({contentType:'application/json', body:JSON.stringify(o)});
      if(pn==='/autobet/status') return J({ok:true, armed:true, killed:false, requireArm:true, orders:[]});
      if(pn==='/budget') return J({limit:100, used:40, left:60});
      if(pn==='/propline/board/cap') return J({ok:true, cap:100, usedToday:1});
      if(pn==='/props') return J({props:[PROP('Step Skater','e1-m1-p40-over')], source_count:1, debug:{total:1,kept:1}, _meta:{fetched_at:new Date(nowY()-30e3).toISOString(), from_cache:true, stale:false}});
      return J({ok:true}); });
    const def=await ev(Y.p,()=>LDC_STEP_MS);
    check('each step of the cycle waits 20 seconds for its answer', def===20000, def);
    const run=(shadow)=>ev(Y.p, async(shadow)=>{ const H=3600e3, now=Date.now(); sportNext={NHL:now+2*H}; paintSportSelects(); document.getElementById('apiSport').value='NCAAB'; document.getElementById('apiType').value='props';
      SY={on:true, key:'k'.repeat(16), dev:'test'}; boardEditorOpen=()=>false; logEditorOpen=()=>false; scanSportTimes=async()=>{}; apStatus=null; apAt=0; window._ldcPl=null; window._apBusy=false; _ldcBusy=false; _ldcNote='';
      ldcCfgSave({on:true,dry:false}); const s=ldcStateRead(now); LDC_ORDER.forEach(k=>{ s.last[k]=now; }); ldcStateSave(s); window._ldcFillAt=0;
      window._ldcShadowPending=!!shadow; if(shadow) ldcShadowRows=()=>({rows:[{key:'k1'}], keys:['k1']});
      LDC_STEP_MS=300;   /* the test waits 0.3 s where the page waits 20 */
      const t=Date.now(), done=await Promise.race([ldcTick().then(()=>true), new Promise(z=>setTimeout(()=>z(false), 4000))]);
      return {done, ms:Date.now()-t, busy:_ldcBusy, note:_ldcNote, line:document.getElementById('ldcLine').textContent}; }, shadow);
    const one=async(route, shadow)=>{ hung.clear(); if(route) hung.add(route); seen.length=0; const R=await run(shadow); R.seen=seen.slice(); hung.clear(); return R; };
    let R=await one(null);
    check('with every route answering, a tick ends and reads the saved loads (the stand-in works)', R.done===true && R.busy===false && R.seen.includes('/autobet/status') && R.seen.includes('/budget') && R.seen.includes('/propline/board/cap') && R.seen.includes('/props') && R.seen.includes('/loads/log'), R);
    R=await one('/autobet/status');
    check('the Worker status never answers: the tick ends at the limit, nothing is pressed or read, the line says no answer from the Worker, and the cycle is free for the next minute', R.done===true && R.busy===false && R.ms<3000 && /no answer from the Worker yet/.test(R.note) && !R.seen.includes('/props'), R);
    R=await one('/budget');
    check('the calls-left number never answers: the tick goes on without it (the saved loads are still read) and ends', R.done===true && R.busy===false && R.ms<3000 && R.seen.includes('/props'), R);
    R=await one('/propline/board/cap');
    check('the PropLine count never answers: the tick goes on and ends', R.done===true && R.busy===false && R.ms<3000 && R.seen.includes('/props'), R);
    R=await one('/loads/log');
    check('the log line never answers: the tick ends (the rows it read are on the Board)', R.done===true && R.busy===false && R.ms<3000 && R.seen.includes('/props') && R.seen.includes('/loads/log'), R);
    R=await one('/outliers/shadow', true);
    check('the outlier list never answers: the tick goes on and ends', R.done===true && R.busy===false && R.ms<3000 && R.seen.includes('/outliers/shadow') && R.seen.includes('/autobet/status'), R);
    hung.add('/autobet/status'); hung.add('/budget');
    const O=await ev(Y.p, async()=>{ apStatus=null; apAt=0; LDC_STEP_MS=300; const wait=(p)=>Promise.race([p.then(()=>'ended'), new Promise(z=>setTimeout(()=>z('still waiting'), 1200))]); return {st:await wait(apStatusLoad(true)), bud:await wait(refreshBudget())}; });
    check('every other caller is as before: a status read or a calls-left read asked without a limit gets none', O.st==='still waiting' && O.bud==='still waiting', O);
    check('no page errors on the second page', Y.errs.length===0, Y.errs.slice(0,3));
    await Y.p.context().close();
  });

  await safe('a hand press is unchanged', async()=>{
    const R=await ev(X.p,async()=>{ const H=3600e3; sportNext={NCAAB:Date.now()+1*H}; document.getElementById('apiSport').value='NCAAB'; const said=await loadApi(false); return {said, status:document.getElementById('apiStatus').textContent}; });
    const last=reqs[reqs.length-1]; check('a hand Load still goes to the Worker without cache_only and writes its own status line', !!last && last.sp==='NCAAB' && last.co===false && R.said===R.status && /NCAAB/.test(R.status), [last,R]);
  });

  check('no page errors', X.errs.length===0, X.errs.slice(0,3));
  await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
