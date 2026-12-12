// node tests/v5141-auto-cap-test.js — v5.141 (MONEY-adjacent): the daily cap of automatic bets, rebuilt after the v5.140 independent review. One fixture per finding: B1 the settings sent to the Worker carry autoCap; B2 ProphetX goes through the cap; B3 today's count comes from the Worker's own order record (every device), the log and this browser's sends only as a floor, one order counted once; S4 a cap change pushes the pick list at once; S5 Bet all re-checks at send time; S6 only sendable picks take a place; S7 a failed check holds back and says so; S8 a bet with no placedAt uses the time. Re-review (each fixture fails on c6f38d1): N1 autoCap is sent only when this device saved a cap, a device with none adopts the Worker cap without saving it (two devices, one Worker); S1 a pick the Worker placed today takes no place; S2 the Worker countedToday counts (larger wins); S3 a bad cap box keeps the cap and sends nothing; S4 an unticked system is exempt (not counted, not held) and the screen says so; S5 no stale Held back; nits it was saved. At the default (0) and for 13 bad saved values the pick list is byte-for-byte the pre-cap code (embedded below, so this test does not need git history).
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
/* caPicksBody exactly as it was in v5.140 before the cap (release base claude/v5.140-final, 1d3587e), renamed */
const OLD_FN="function caPicksBody(){ const rows=(lastRows||[]).filter(r=>{ try{ return scApproved(r); }catch(e){ return false; } }).slice(0,200);\n  return {picks:rows.map(r=>{ let ap=false; try{ ap=autoOn() && LIVE_BOOK(r.book)==='novig' && !/^plb-/.test(String(r.apiKey||'')) && autoTabOk(r) && autoSportOk(r) && r.stake>0 && !!(r.gameInfo&&r.gameInfo.startISO);   /* v5.128: a card made from the PropLine board is for hand betting, never sent by the Worker's Autopilot either */ }catch(e){ ap=false; } const q=ap?(r._apQ||null):null; return {key:pxKey(r), book:String(bookLabel(r.book)||r.book||''), sport:String(r.sport||''), name:jvPickTxt(r), game:String(r.game||r.matchup||''), startISO:(r.gameInfo&&r.gameInfo.startISO)||'', tab:passFam(r), chance:r.actProb, edge:r.actNet, stake:r.stake, okUpTo:jvMax(r), price:r.offeredProb, ap:!!(ap && q && q.ref && q.outcome), ref:(q&&q.ref)||'', outcome:(q&&q.outcome)||'', src:String(r.src||''), ...apGradeBody(r) /* v5.136 (queue A) */, teams:(()=>{ try{ return teamsOf(r.game||r.matchup||'')||[]; }catch(e){ return []; } })()}; }), mine:caMine(), dayUsed:caDayUsed(), mineGames:caMineGames()}; }   /* v5.122: + dayUsed, mineGames and each pick's src and teams (all information for the Worker's game-line screen; nothing here places an order) */".replace('function caPicksBody(){','function caPicksBodyOld(){');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
(async()=>{ const b=await chromium.launch(); try{
  check('the embedded old caPicksBody fixture is the pre-cap code', OLD_FN.length>1000 && !/caApOk|acCapKeys/.test(OLD_FN) && /function caPicksBodyOld\(\)\{/.test(OLD_FN), OLD_FN.length);
  const A=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const P=A.page;
  const R=await P.evaluate(async(oldFn)=>{ const R={}; (0,eval)(oldFn);
    const save={lastRows:lastRows, logged:logged.slice(), SY:SY, apStatus:apStatus, apAt:apAt, apOrdersAll:apOrdersAll}; const W=window, keep={}; ['scApproved','autoTabOk','autoSportOk','apSend','apSendPx','apStatusLoad','pxProved','pxSlipQs','apFetch','caApQuotes','betSysOf','batShow'].forEach(k=>keep[k]=W[k]);
    const t=ctDay(Date.now()), now=Date.now(), iso=ms=>new Date(ms).toISOString();
    const base=(lastRows&&lastRows[0])?JSON.parse(JSON.stringify(lastRows[0])):{};
    const mk=(i,net,o)=>Object.assign(JSON.parse(JSON.stringify(base)),{name:'Pick '+i, market:i+'.5 Points', game:'AAA @ BBB' /* v5.173: a market and game the identity check can describe (was "Over 3.5 Points" with no game) */, side:'O', sport:'NBA', book:'Novig', apiKey:'', src:'', stake:2, actNet:net, net:net, actProb:0.55, offeredProb:0.5, outlier:false, noMkt:false, mktProb:0.5, pass:true, gameInfo:{startISO:new Date(now+6*3600000).toISOString()}, _apQ:{ref:'ref'+i,outcome:'out'+i}, _apQAt:now}, o||{});
    const rows=[mk(1,0.05),mk(2,0.12),mk(3,0.08),mk(4,0.02)]; lastRows=rows;
    W.scApproved=()=>true; W.autoTabOk=()=>true; W.autoSportOk=()=>true; localStorage.setItem('mbev.autoSend','1'); localStorage.removeItem('mbev.autoSendPx');
    const clean=()=>{ W._acErr=null; W._caSErr=null; W._acInFlight=0; W._acAgain=false; W._acP=null; W._acTry=0; localStorage.removeItem('mbev.autoCap'); localStorage.removeItem('mbev.autoCapDirty'); W._acPushed=null; localStorage.removeItem('mbev.autobet'); localStorage.removeItem('mbev.autoSent'); logged.length=0; apStatus=null; apAt=0; apOrdersAll=null; W._acW=null; W._apOrdAt=0; W._acHeld=null; };
    const cap=(c,a,h)=>localStorage.setItem('mbev.autoCap',JSON.stringify({cap:c,ap:a!==false,hf:h!==false})); const dirty=()=>localStorage.setItem('mbev.autoCapDirty','1');
    const apNames=()=>caPicksBody().picks.filter(p=>p.ap).map(p=>String(p.name).split(' ').slice(0,2).join(' ')).sort();
    const bet=(id,sys,o)=>Object.assign({id, name:'X'+id, date:t, placedAt:new Date().toISOString(), wsys:sys, stake:1, kind:'prop'}, o||{});
    const wOrd=(id,sys,o)=>Object.assign({t:Date.now()-600000, orderId:id, key:(sys==='handsfree'?'hf:':'')+'key-'+id, system:sys, name:'W'+id, result:'placed'}, o||{});
    const setW=(L,at)=>{ apStatus={ok:true, orders:L}; apAt=at||Date.now(); };
    clean();
    /* 13 saved values from the review: the pick list is the old one, byte for byte (and the object forms of the bad caps too) */
    const vals=[null,'0','-3','"abc"','{{bad','null','"5"','7','0.9','{"cap":null}','[]','Infinity','-Infinity','{"cap":-3}','{"cap":"abc"}','{"cap":"5"}','{"cap":0.9}','{"cap":1e999}','{"cap":0}','{"cap":[3]}','{"cap":true}'];
    R.vals=vals.map(v=>{ clean(); if(v!==null) localStorage.setItem('mbev.autoCap',v); const nw=JSON.stringify(((b)=>{ b.picks=b.picks.map(p=>{ const q={...p}; delete q.loadAt; delete q.oldPx; delete q.model; delete q.market; delete q.ident; delete q.cardPrice; delete q.cardAt /* v5.173 */; return q; }); delete b.app; delete b.rej; return b; })(caPicksBody()) /* v5.168: loadAt and oldPx are new fields the old copy does not have */ /* v5.170: nor model, market (each pick), app and rej (the body): data only for the Worker brain check */), od=JSON.stringify(caPicksBodyOld()); return {v, same:nw===od, cap:acCfg().cap}; });
    clean(); R.apN=JSON.parse(JSON.stringify(caPicksBodyOld())).picks.filter(p=>p.ap).length;
    R.cfgDef=JSON.stringify(acCfg()); R.planSame=(function(){ const c=apNovigCands(autoSentGet(),Date.now()); const pl=acApplyCands(c); return pl.keep===c && pl.held.length===0; })();
    /* B1: the settings for the Worker carry autoCap */
    const capB=()=>{ if(typeof acCapBody==='function') return acCapBody(); const b=caSettingsBody(); return ('autoCap' in b)?{autoCap:b.autoCap}:null; };   /* the cap as it goes to the Worker (v5.141 re-review 3: its own request) */
    clean(); R.b1def=capB()?JSON.stringify(capB().autoCap):'omitted'; cap(5,true,false); dirty(); R.b1set=JSON.stringify((capB()||{}).autoCap); R.b1main=('autoCap' in caSettingsBody()); localStorage.setItem('mbev.autoCap','{"cap":500}'); R.b1max=(capB()||{autoCap:{}}).autoCap.cap; localStorage.setItem('mbev.autoCap','{"cap":"9"}'); R.b1str=capB()?capB().autoCap.cap:'omitted'; R.b1len=JSON.stringify(caSettingsBody()).length;
    /* the old v5.140 picks behaviour with a cap still holds */
    clean(); cap(2); R.cap2=apNames(); R.heldMsg=acLineHtml().replace(/<[^>]+>/g,'');
    logged.push(bet('a1','autopilot')); R.afterOne=apNames(); logged.push(bet('h1','handsfree')); R.afterTwo=apNames(); cap(2,true,false); R.hfOff=apNames();
    clean(); logged.push(bet('o1','autopilot',{placedAt:new Date(Date.now()-30*3600000).toISOString(), date:'2000-01-01'})); cap(2); R.yday=apNames().length;
    /* B3: today's count */
    clean(); setW([wOrd('o1','autopilot'), wOrd('o2','handsfree')]); logged.push(bet('l1','autopilot',{nvOrders:['o1']})); logged.push(bet('l2','autopilot',{nvOrders:['o9']})); R.b3two=acPlacedToday();
    clean(); setW([wOrd('o3','autopilot'), wOrd('o4','autopilot')]); R.b3other=acPlacedToday(); cap(3); R.b3otherPicks=apNames();
    clean(); setW([wOrd('o5','autopilot')]); logged.push(bet('f1',undefined,{wsys:undefined, nvOrders:['o5']})); R.b3fill=acPlacedToday(); logged.length=0; logged.push(bet('f1','autopilot',{wsysBy:'o5', nvOrders:['o5']})); R.b3fill2=acPlacedToday();
    clean(); setW([wOrd('o6','autopilot')]); apOrdersAll=[wOrd('o6','autopilot'), wOrd('o7','autopilot',{t:Date.now()-26*3600000})]; W._apOrdAt=Date.now(); R.b3both=acPlacedToday();
    clean(); setW([wOrd('o8','autopilot',{result:'refused', orderId:null})]); R.b3refused=acPlacedToday();
    clean(); setW([wOrd('p1','autopilot')], Date.now()-60000); localStorage.setItem('mbev.autobet',JSON.stringify([{t:iso(Date.now()-120000),ok:true,auto:true,pick:'old'},{t:iso(Date.now()),ok:true,auto:true,pick:'new'},{t:iso(Date.now()),ok:false,auto:true,pick:'refused'}])); R.b3tally=acPlacedToday();
    clean(); W._acW={orders:[wOrd('q1','autopilot'), wOrd('q2','handsfree')], at:Date.now()}; R.b3cache=acPlacedToday();
    clean(); localStorage.setItem('mbev.autobet',JSON.stringify([{t:iso(Date.now()),ok:true,auto:true,pick:'a'},{t:iso(Date.now()),ok:true,auto:true,pick:'b'}])); logged.push(bet('n1','autopilot')); R.b3noWorker=acPlacedToday();
    /* S8: a bet with no placedAt counts by the time it was saved (snap.at), not its game date */
    clean(); logged.push(bet('s1','autopilot',{placedAt:undefined, date:'2000-01-01', snap:{at:new Date().toISOString()}})); R.s8today=acPlacedToday().ap; logged.length=0; logged.push(bet('s2','autopilot',{placedAt:undefined, date:t, snap:{at:new Date(Date.now()-40*3600000).toISOString()}})); R.s8old=acPlacedToday().ap;
    /* S6: only picks the Worker could send take a place: Pick 2 has no Novig market, Pick 3 was already sent today */
    clean(); lastRows=[mk(1,0.05),mk(2,0.12,{_apQ:null}),mk(3,0.08),mk(4,0.02)]; localStorage.setItem('mbev.autoSent',JSON.stringify({day:todayCT(), keys:{[pxKey(lastRows[2])]:Date.now()}})); cap(2); R.s6=apNames(); lastRows=rows;
    /* nits: a score that is not a number sorts last, every time */
    clean(); lastRows=[mk(5,NaN),mk(6,0.01),mk(7,NaN)]; cap(1); R.nan=[apNames(), apNames()]; cap(2); R.nan2=apNames(); lastRows=rows;
    /* the Autopilot's own send (Novig) */
    const sent=[]; W.apSend=async r=>{ sent.push(r.name); try{ const L=JSON.parse(localStorage.getItem('mbev.autobet')||'[]'); L.push({t:new Date().toISOString(), pick:r.name, ok:true, auto:true}); localStorage.setItem('mbev.autobet',JSON.stringify(L)); }catch(e){} return {ok:true,j:{ok:true,placed:true}}; };
    const ST=o=>Object.assign({killed:false,requireArm:true,armed:true,left:50,budget:50,reserved:0,systems:null}, o||{}); W.apStatusLoad=async()=>ST();
    W.apTabSends=true;   /* v5.168: the tab sender is off by default (the Worker sends); these checks keep testing its code */
    clean(); let o=await autoTick0(); R.defSend={o,sent:sent.slice()};
    sent.length=0; clean(); cap(1); logged.push(bet('a2','autopilot')); o=await autoTick0(); R.fullSend={o,sent:sent.slice(), words:apLookWords(o)};
    sent.length=0; localStorage.removeItem('mbev.autoSent'); cap(3); o=await autoTick0(); R.roomSend={o,sent:sent.slice()};
    R.report=apReportHtml().replace(/<[^>]+>/g,' '); R.line=acLineHtml().replace(/<[^>]+>/g,'');
    /* B2: ProphetX goes through the cap */
    const pxSent=[]; W.apSendPx=async r=>{ pxSent.push(r.name); return {ok:true, j:{placed:true}}; }; W.pxProved=()=>true; W.pxSlipQs=()=>({q:1});
    W.apStatusLoad=async()=>ST({systems:{autopilot:{killed:false, armed:true}, handsfree:{killed:false, armed:true}}, books:{autopilot:{prophetx:true}}});
    const pxRows=[mk(8,0.09,{book:'ProphetX'}), mk(9,0.04,{book:'ProphetX'})];
    clean(); lastRows=pxRows; localStorage.setItem('mbev.autoSend','0'); localStorage.setItem('mbev.autoSendPx','1');
    o=await autoTick0(); R.pxDef={o, sent:pxSent.slice()};
    pxSent.length=0; clean(); localStorage.setItem('mbev.autoSend','0'); localStorage.setItem('mbev.autoSendPx','1'); cap(1); logged.push(bet('a3','autopilot')); o=await autoTick0(); R.pxHeld={o, sent:pxSent.slice(), words:apLookWords(o), sentKeys:Object.keys(autoSentGet().keys).length};
    pxSent.length=0; cap(2); o=await autoTick0(); R.pxRoom={o, sent:pxSent.slice()};
    localStorage.setItem('mbev.autoSend','1'); localStorage.removeItem('mbev.autoSendPx'); lastRows=rows; W.apStatusLoad=async()=>ST();
    /* re-review N1: two devices, one Worker (the Worker merges each settings body over the last: v={...cur.v,...out}); prefs are not synced between devices */
    { const wk={v:{}}, merge=()=>{ wk.v=Object.assign({}, wk.v, JSON.parse(JSON.stringify(caSettingsBody()))); const cb=capB(); if(cb) wk.v=Object.assign({}, wk.v, JSON.parse(JSON.stringify(cb))); };
      clean(); cap(5,true,false); dirty(); merge(); R.n1a=JSON.stringify(wk.v.autoCap);   /* device A: the owner set 5 there */
      clean(); merge(); merge(); merge(); R.n1b=JSON.stringify(wk.v.autoCap); R.n1bHas=!!capB();   /* device B: nothing saved, three minutes of pushes */
      apStatus={ok:true, orders:[], autoCap:{cap:5, ap:true, hf:false, countedToday:0, atCap:false, heldCount:0}}; apAt=Date.now(); acPaint();
      R.n1adopt=JSON.stringify(acCfg()); R.n1box=String((document.getElementById('acCap')||{}).value); R.n1saved=localStorage.getItem('mbev.autoCap'); merge(); R.n1after=JSON.stringify(wk.v.autoCap); R.n1line=acLineHtml().replace(/<[^>]+>/g,'');
      SY={on:true, key:'test-only-not-a-real-key'}; W.apFetch=async()=>({status:200, j:{ok:true, orders:[], autoCap:{cap:4, ap:true, hf:true, countedToday:0}}}); apStatus=null; await keep.apStatusLoad(true); apStatus=null; R.n1cache=acCfg().cap; R.n1cacheBody=!!capB(); W.apFetch=keep.apFetch; SY=save.SY;
      clean(); cap(3,true,false); dirty(); apStatus={ok:true, orders:[], autoCap:{cap:5, ap:true, hf:false}}; apAt=Date.now(); R.n1differ=acLineHtml().replace(/<[^>]+>/g,''); R.n1aCfg=acCfg().cap;
      clean(); R.n1none=acLineHtml().replace(/<[^>]+>/g,''); }
    /* re-review S1: a pick the Worker already placed today (its key in today's orders) does not take a place under the cap */
    clean(); setW([wOrd('x1','autopilot',{key:pxKey(rows[1])})]); cap(3); R.s1picks=apNames(); R.s1plan=acApplyCands(apNovigCands(autoSentGet(),Date.now())).keep.map(r=>r.name).sort(); sent.length=0; o=await autoTick0(); R.s1send={o, sent:sent.slice()};
    clean(); setW([wOrd('x2','handsfree',{key:'hf:'+pxKey(rows[1])})]); cap(3); R.s1hf=apNames();
    /* re-review S2: the Worker status lists at most 60 orders, so its own countedToday counts too (the larger wins) */
    clean(); cap(4); apStatus={ok:true, orders:[], autoCap:{cap:4, ap:true, hf:true, countedToday:3}}; apAt=Date.now(); R.s2picks=apNames(); R.s2line=acLineHtml().replace(/<[^>]+>/g,'');
    clean(); cap(4); apStatus={ok:true, orders:[wOrd('y1','autopilot'), wOrd('y2','autopilot')], autoCap:{cap:4, ap:true, hf:true, countedToday:1}}; apAt=Date.now(); R.s2low=apNames();
    clean(); cap(4); apStatus={ok:true, orders:[], autoCap:{cap:4, ap:true, hf:true, countedToday:3}}; apAt=Date.now()-30*3600000; R.s2old=apNames();
    /* re-review S4: a system that is not ticked is exempt: not counted and not held back */
    clean(); cap(1,false,true); logged.push(bet('t1','handsfree')); logged.push(bet('t2','handsfree')); R.s4ap=apNames(); R.s4apLine=acLineHtml().replace(/<[^>]+>/g,'');
    clean(); cap(1,true,false); logged.push(bet('t3','handsfree')); logged.push(bet('t4','handsfree')); R.s4hf=apNames(); R.s4hfLine=acLineHtml().replace(/<[^>]+>/g,''); R.s4box=(document.getElementById('acBox')||{}).textContent||'';
    /* re-review S5: a Held back from the cap never stays on screen after the cap is turned off, unticked or changed */
    const heldNow=()=>/Held back by your daily cap/.test(apReportHtml().replace(/<[^>]+>/g,' '));
    clean(); cap(1); logged.push(bet('h5','autopilot')); apNames(); R.s5held0=heldNow(); cap(0); R.s5off=heldNow();
    clean(); cap(1); logged.push(bet('h6','autopilot')); apNames(); cap(1,false,true); R.s5untick=heldNow();
    clean(); cap(1); acPaint(); logged.push(bet('h7','autopilot')); apNames(); acPaint(); R.s5same=!!W._acHeld; cap(3); acPaint(); R.s5chg=W._acHeld; R.s5chgRep=heldNow();
    clean(); cap(1); logged.push(bet('h8','autopilot')); apNames(); cap(0); acApplyCands(apNovigCands(autoSentGet(),Date.now())); R.s5apply=W._acHeld;
    /* re-review nits: over-the-cap wording; the Worker list and this screen choose the same picks (a start under 3 minutes takes no place in either) */
    clean(); cap(1); logged.push(bet('v1','autopilot')); logged.push(bet('v2','autopilot')); R.nOver=acLineHtml().replace(/<[^>]+>/g,'');
    clean(); lastRows=[mk(1,0.05),mk(2,0.12,{gameInfo:{startISO:new Date(Date.now()+150000).toISOString()}}),mk(3,0.08),mk(4,0.02)]; cap(2); R.nSoon=apNames(); R.nSoonLocal=acApplyCands(apNovigCands(autoSentGet(),Date.now())).keep.map(r=>r.name).sort(); lastRows=[mk(1,0.05),mk(2,0.12,{gameInfo:{startISO:new Date(Date.now()+60000).toISOString()}}),mk(3,0.08),mk(4,0.02)]; R.nNow=apNames(); lastRows=rows;
    R.nBox=(document.getElementById('acBox')||{}).textContent||'';
    /* re-review 2, N1-b: a cap saved here days ago is never sent again by the periodic push; only a change made here is, until the Worker confirms it */
    { const wk={v:{autoCap:{cap:5, ap:true, hf:true}}}, bodies=[]; let fail=false; SY={on:true, key:'test-only-not-a-real-key'}; W.caApQuotes=async()=>{};
      W.apFetch=async(p,m,body)=>{ if(p==='/ca/settings'){ const b=JSON.parse(JSON.stringify(body||{})); bodies.push(b); if(fail) return {status:500, j:{ok:false, error:'test'}}; wk.v=Object.assign({}, wk.v, b); } return {status:200, j:{ok:true}}; };
      const push=async()=>{ W._caSig=null; await caSettingsPush(); await (W._acP||null); };
      clean(); cap(3,true,true); apStatus={ok:true, orders:[], autoCap:{cap:5, ap:true, hf:true, countedToday:0}}; apAt=Date.now(); acPaint();
      await push(); await push(); await push(); R.nb_periodic={wk:JSON.stringify(wk.v.autoCap), carried:bodies.filter(b=>'autoCap' in b).length, n:bodies.length, box:String(document.getElementById('acCap').value), cfg:acCfg().cap, line:acLineHtml().replace(/<[^>]+>/g,'')};
      bodies.length=0; fail=true; const el=document.getElementById('acCap'); el.value='4'; el.dispatchEvent(new Event('change',{bubbles:true})); await new Promise(r=>setTimeout(r,100)); R.nb_fail={carried:bodies.filter(b=>'autoCap' in b).map(b=>b.autoCap.cap), dirty:localStorage.getItem('mbev.autoCapDirty'), wk:wk.v.autoCap.cap, line:acLineHtml().replace(/<[^>]+>/g,'')};
      bodies.length=0; fail=false; await push(); R.nb_ok={carried:bodies.filter(b=>'autoCap' in b).map(b=>b.autoCap.cap), dirty:localStorage.getItem('mbev.autoCapDirty'), wk:wk.v.autoCap.cap, cfg:acCfg().cap};
      bodies.length=0; await push(); await push(); R.nb_after={carried:bodies.filter(b=>'autoCap' in b).length, n:bodies.length, wk:wk.v.autoCap.cap, cfg:acCfg().cap};
      bodies.length=0; el.value='0'; el.dispatchEvent(new Event('change',{bubbles:true})); await new Promise(r=>setTimeout(r,100)); R.nb_zero={carried:bodies.filter(b=>'autoCap' in b).map(b=>b.autoCap.cap), wk:JSON.stringify(wk.v.autoCap), dirty:localStorage.getItem('mbev.autoCapDirty')};
      W.apFetch=keep.apFetch; W.caApQuotes=keep.caApQuotes; SY=save.SY; }
    /* re-review 2, S1: a Worker cap read more than 5 minutes ago is not used (the Worker alone enforces); the pick push reads the status again first */
    clean(); apStatus={ok:true, orders:[], autoCap:{cap:1, ap:true, hf:true, countedToday:0}}; apAt=Date.now()-6*60000; R.s1old={cfg:acCfg().cap, picks:apNames().length, w:acWorkerCap()};
    { let loads=0; SY={on:true, key:'test-only-not-a-real-key'}; W.caApQuotes=async()=>{}; W.apFetch=async()=>({status:200, j:{ok:true}}); const kL=W.apStatusLoad; W.apStatusLoad=async()=>{ loads++; apStatus={ok:true, orders:[], autoCap:{cap:1, ap:true, hf:true}}; apAt=Date.now(); W._acW={orders:[], at:apAt, autoCap:apStatus.autoCap}; return apStatus; };
      clean(); W._acW=null; apAt=Date.now()-6*60000; W._caPSig=null; await caPicksPush(true); const l1=loads; W._caPSig=null; await caPicksPush(true); R.s1load={l1, l2:loads, cfg:acCfg().cap};
      W.apStatusLoad=kL; W.apFetch=keep.apFetch; W.caApQuotes=keep.caApQuotes; SY=save.SY; }
    /* re-review 2, nit 2: countedToday is judged by the Worker day when it sends one */
    clean(); apStatus={ok:true, day:'2000-01-01', orders:[], autoCap:{cap:4, ap:true, hf:true, countedToday:3}}; apAt=Date.now(); R.nd_old=apNames().length; apStatus.day=todayCT(); R.nd_today=apNames().length;
    /* re-review 3, blocker: the Worker refuses the cap (400): the other settings still reach it, the flag is cleared, the error is shown, nothing loops */
    { const wk={v:{}}, bodies=[]; SY={on:true, key:'test-only-not-a-real-key'}; W.caApQuotes=async()=>{};
      W.apFetch=async(p,m,body)=>{ if(p==='/ca/settings'){ const b=JSON.parse(JSON.stringify(body||{})); bodies.push(b); if(b.autoCap && b.autoCap.cap>0 && !b.autoCap.ap && !b.autoCap.hf) return {status:400, j:{ok:false, error:'neither the Autopilot nor the Hands-free ticked counts nothing'}}; wk.v=Object.assign({}, wk.v, b); } return {status:200, j:{ok:true}}; };
      clean(); localStorage.setItem('mbev.autoCap', JSON.stringify({cap:3, ap:false, hf:false})); dirty(); W._caSig=null; await caSettingsPush(); await (W._acP||null); acPaint();
      R.b400={bank:('bank' in wk.v), apAuto:('apAuto' in wk.v), dirty:localStorage.getItem('mbev.autoCapDirty'), line:(document.getElementById('acLine')||{}).textContent||''};
      bodies.length=0; W._caSig=null; await caSettingsPush(); await (W._acP||null); R.b400again=bodies.filter(b=>'autoCap' in b).length;
      /* the normal settings push failing is said in the line too */
      clean(); W.apFetch=async()=>({status:503, j:{ok:false, error:'worker busy'}}); W._caSig=null; await caSettingsPush(); acPaint(); R.bSetErr=(document.getElementById('acLine')||{}).textContent||'';
      W.apFetch=keep.apFetch; W.caApQuotes=keep.caApQuotes; SY=save.SY; }
    /* re-review 3, blocker (b): cap > 0 with both unticked is refused in the box, the previous values are kept */
    { clean(); cap(2,true,true); acPaint(); const a=document.getElementById('acAp'), h=document.getElementById('acHf')||{checked:false} /* v5.168: the Hands-free tick is gone */, bx=document.getElementById('acCap'), c4=[], kS=W.caSettingsPush, kP=W.caPicksPush; W.caSettingsPush=()=>{ c4.push('s'); }; W.caPicksPush=()=>{ c4.push('p'); };
      bx.value='2'; a.checked=false; h.checked=false; a.dispatchEvent(new Event('change',{bubbles:true})); W.caSettingsPush=kS; W.caPicksPush=kP;
      R.bBoth={saved:localStorage.getItem('mbev.autoCap'), dirty:localStorage.getItem('mbev.autoCapDirty'), calls:c4, ap:a.checked, hf:h.checked, line:(document.getElementById('acLine')||{}).textContent||''}; a.checked=true; h.checked=true; }
    /* re-review 3, lost update: the box goes to 3 (a slow request) and then 4 (fast): the Worker ends at 4, the box shows 4 */
    { const wk={v:{autoCap:{cap:1, ap:true, hf:true}}}, sleep=ms=>new Promise(r=>setTimeout(r,ms)); SY={on:true, key:'test-only-not-a-real-key'}; W.caApQuotes=async()=>{}; let live=0, most=0;
      W.apFetch=async(p,m,body)=>{ if(p==='/ca/settings' && body && body.autoCap){ live++; most=Math.max(most,live); const b=JSON.parse(JSON.stringify(body)); await sleep(b.autoCap.cap===3?400:10); wk.v=Object.assign({}, wk.v, b); live--; } return {status:200, j:{ok:true}}; };
      clean(); cap(1); acPaint(); const bx=document.getElementById('acCap');
      bx.value='3'; bx.dispatchEvent(new Event('change',{bubbles:true})); await sleep(50); bx.value='4'; bx.dispatchEvent(new Event('change',{bubbles:true})); await sleep(900); await (W._acP||null); acPaint();
      R.lost={wk:wk.v.autoCap.cap, box:String(bx.value), cfg:acCfg().cap, dirty:localStorage.getItem('mbev.autoCapDirty'), most};
      W.apFetch=keep.apFetch; W.caApQuotes=keep.caApQuotes; SY=save.SY; }
    /* re-review 3 nit: a failed status read in the pick push is not retried for 5 minutes */
    { let loads=0; SY={on:true, key:'test-only-not-a-real-key'}; W.caApQuotes=async()=>{}; W.apFetch=async()=>({status:200, j:{ok:true}}); const kL=W.apStatusLoad; W.apStatusLoad=async()=>{ loads++; return null; };
      clean(); W._acW=null; apStatus=null; apAt=0; W._caPSig=null; await caPicksPush(true); W._caPSig=null; await caPicksPush(true); W._caPSig=null; await caPicksPush(true); R.tryStamp=loads;
      W.apStatusLoad=kL; W.apFetch=keep.apFetch; W.caApQuotes=keep.caApQuotes; SY=save.SY; }
    /* re-review 4: P1 (3) hangs past the 2-minute release, the box goes to 4, P2 answers ok, then P1 answers ok: Worker, box and flag end at 4 */
    { const wk={v:{autoCap:{cap:1, ap:true, hf:true}}}, sleep=ms=>new Promise(r=>setTimeout(r,ms)); let rel=null; SY={on:true, key:'test-only-not-a-real-key'}; W.caApQuotes=async()=>{};
      W.apFetch=async(p,m,body)=>{ if(p==='/ca/settings' && body && body.autoCap){ const b=JSON.parse(JSON.stringify(body)); if(b.autoCap.cap===3 && !rel){ await new Promise(r=>{ rel=r; }); } wk.v=Object.assign({}, wk.v, b); } return {status:200, j:{ok:true}}; };
      clean(); cap(1); acPaint(); const bx=document.getElementById('acCap');
      bx.value='3'; bx.dispatchEvent(new Event('change',{bubbles:true})); await sleep(50); W._acInFlight=Date.now()-130000;   /* two minutes pass */
      bx.value='4'; bx.dispatchEvent(new Event('change',{bubbles:true})); await sleep(150); await (W._acP||null); R.hang1={wk:wk.v.autoCap.cap, dirty:localStorage.getItem('mbev.autoCapDirty')};
      if(rel) rel(); await sleep(150); await (W._acP||null); await sleep(50); acPaint();
      R.hang={wk:wk.v.autoCap.cap, box:String(bx.value), cfg:acCfg().cap, dirty:localStorage.getItem('mbev.autoCapDirty'), pushed:(W._acPushed&&W._acPushed.v||{}).cap};
      W.apFetch=keep.apFetch; W.caApQuotes=keep.caApQuotes; SY=save.SY; try{ wkState().pause=0; }catch(e){} }   /* a background call made with the test key during the waits can get a 429 and pause the Worker checks; the fixtures after this one need them on */
    /* S7: the cap check fails: everything is held back and the screen says so (never a cap of -1) */
    clean(); cap(2); W.betSysOf=()=>{ throw new Error('boom'); }; logged.push(bet('e1','autopilot'));
    R.s7picks=apNames(); R.s7held=JSON.parse(JSON.stringify(W._acHeld||null)); sent.length=0; o=await autoTick0(); R.s7send={o, sent:sent.slice(), words:apLookWords(o)}; R.s7line=acLineHtml().replace(/<[^>]+>/g,''); R.s7report=apReportHtml().replace(/<[^>]+>/g,' ');
    clean(); R.s7def=JSON.stringify(((b)=>{ b.picks=b.picks.map(p=>{ const q={...p}; delete q.loadAt; delete q.oldPx; delete q.model; delete q.market; delete q.ident; delete q.cardPrice; delete q.cardAt /* v5.173 */; return q; }); delete b.app; delete b.rej; return b; })(caPicksBody()) /* v5.168: loadAt and oldPx are new fields the old copy does not have */ /* v5.170: nor model, market (each pick), app and rej (the body): data only for the Worker brain check */)===JSON.stringify(caPicksBodyOld());   /* at the default the count is never read, so even a broken count changes nothing */
    W.betSysOf=keep.betSysOf;
    /* S4: changing the cap sends the settings and the pick list to the Worker at once */
    clean(); const calls=[]; SY={on:true, key:'test-only-not-a-real-key'}; W.caApQuotes=async()=>{}; W.apFetch=async(p,m,body)=>{ calls.push({p,m,body:JSON.parse(JSON.stringify(body||null))}); return {status:200,j:{ok:true}}; };
    W._caSig=null; W._caPSig=null; const el=document.getElementById('acCap'); if(el){ el.value='3'; el.dispatchEvent(new Event('change',{bubbles:true})); } await new Promise(r=>setTimeout(r,300));
    R.s4={paths:calls.map(c=>c.p), cap:(calls.find(c=>c.p==='/ca/settings' && c.body && c.body.autoCap)||{body:{}}).body.autoCap, picksAp:((calls.find(c=>c.p==='/ca/picks')||{body:{picks:[]}}).body.picks||[]).filter(p=>p.ap).length, saved:localStorage.getItem('mbev.autoCap')};
    W.apFetch=keep.apFetch; W.caApQuotes=keep.caApQuotes; SY=save.SY;
    /* re-review S3: an empty box, a negative or a typo keeps the cap, says so and sends nothing */
    { const el3=document.getElementById('acCap'); R.s3=[]; for(const v of ['', '-3', '5abc', 'abc']){ clean(); cap(4,true,false); const calls3=[], kS=W.caSettingsPush, kP=W.caPicksPush; W.caSettingsPush=()=>{ calls3.push('/ca/settings'); }; W.caPicksPush=()=>{ calls3.push('/ca/picks'); };
        if(el3){ el3.value=v; el3.dispatchEvent(new Event('change',{bubbles:true})); } const got=calls3.slice(); W.caSettingsPush=kS; W.caPicksPush=kP;   /* the handler pushes synchronously, so a timer cannot get in between */
        R.s3.push({v, saved:localStorage.getItem('mbev.autoCap'), calls:got, box:String(el3&&el3.value), line:(document.getElementById('acLine')||{}).textContent||''}); }
      clean(); cap(4,true,false); { const c3=[], kS=W.caSettingsPush, kP=W.caPicksPush; W.caSettingsPush=()=>{ c3.push('/ca/settings'); }; W.caPicksPush=()=>{ c3.push('/ca/picks'); }; if(el3){ el3.value='6'; el3.dispatchEvent(new Event('change',{bubbles:true})); } W.caSettingsPush=kS; W.caPicksPush=kP; R.s3ok={saved:localStorage.getItem('mbev.autoCap'), calls:c3}; } }
    /* S5: Bet all approved re-checks the cap at send time */
    const batRun=async(keys)=>{ const L=lastRows.filter(r=>keys.includes(r.name)); W._bat={keys:L.map(pxKey), sig:Object.fromEntries(L.map(r=>[pxKey(r),batSig(r)]))}; let shown=''; W.batShow=h=>{ shown=h; }; sent.length=0; W._apBusy=false; await batPlace(); return {sent:sent.slice(), shown:shown.replace(/<[^>]+>/g,' ')}; };
    clean(); R.s5def=await batRun(['Pick 2','Pick 3']);
    clean(); cap(2); setW([wOrd('d1','autopilot')], Date.now()-5000); R.s5cap=await batRun(['Pick 2','Pick 3']);
    clean(); cap(1); logged.push(bet('d2','autopilot')); R.s5none=await batRun(['Pick 2']);
    W.batShow=keep.batShow;
    R.box=!!document.getElementById('acCap') && document.getElementById('acCap').max==='200';
    clean(); ['scApproved','autoTabOk','autoSportOk','apSend','apSendPx','apStatusLoad','pxProved','pxSlipQs','apFetch','caApQuotes','betSysOf','batShow'].forEach(k=>W[k]=keep[k]); lastRows=save.lastRows; logged.length=0; save.logged.forEach(x=>logged.push(x)); apStatus=save.apStatus; apAt=save.apAt; apOrdersAll=save.apOrdersAll;
    return R; }, OLD_FN);
  const bad=R.vals.filter(x=>!x.same || x.cap!==0); check('the 13 saved values from the review (missing, 0, -3, abc, bad JSON, null, "5", 7, 0.9, {cap:null}, [], Infinity, -Infinity) and the object forms of bad caps give no cap and a pick list byte-for-byte the old code', R.vals.length===21 && bad.length===0, bad);
  check('the fixture is not vacuous: at least 3 picks are marked for the Autopilot by the old code', R.apN>=3, R.apN);
  check('DEFAULT: cap 0, the Autopilot counted (v5.168: no hf); the candidate list is returned untouched (same array)', R.cfgDef==='{"cap":0,"ap":true}' && R.planSame, [R.cfgDef,R.planSame]);
  check('B1 (re-review N1, N1-b): the settings for the Worker carry autoCap {cap, ap} (v5.168: no hf) only when a cap changed on this device is waiting for the Worker: nothing saved = omitted; a set cap is sent; at most 200; a string cap is not a saved cap = omitted; the body stays small', R.b1def==='omitted' && R.b1set==='{"cap":5,"ap":true}' && R.b1max===200 && R.b1str==='omitted' && R.b1len<4000, [R.b1def,R.b1set,R.b1max,R.b1str,R.b1len]);
  check('re-review 3 (a): the normal settings body never carries autoCap, even while a cap change is waiting (it goes in a request of its own)', R.b1main===false, R.b1main);
  check('cap 2, nothing placed: the two best scores are marked', R.cap2.join()==='Pick 2,Pick 3', R.cap2);
  check('cap 2 with one Autopilot bet logged today: only the best is marked; an old Hands-free bet today is not counted (v5.168: the cap counts the Autopilot only, as the Worker does): still one', R.afterOne.join()==='Pick 2' && R.afterTwo.join()==='Pick 2' && R.hfOff.join()==='Pick 2', [R.afterOne,R.afterTwo,R.hfOff]);
  check('a bet placed yesterday does not count', R.yday===2, R.yday);
  check('B3: Worker record (o1 autopilot, o2 hands-free) and the log (o1 again, o9 not yet in the record): 2 Autopilot, 1 Hands-free, o1 counted once', R.b3two.ap===2 && R.b3two.hf===1 && R.b3two.worker, R.b3two);
  check('B3: two orders sent from another device (only in the Worker record) count, and hold the third place of a cap of 3', R.b3other.ap===2 && R.b3otherPicks.join()==='Pick 2', [R.b3other,R.b3otherPicks]);
  check('B3: an unmarked fill whose order is in the Worker record counts once (not 0, not 2), marked or not', R.b3fill.ap===1 && R.b3fill2.ap===1, [R.b3fill,R.b3fill2]);
  check('B3: an order in both the status list and the long list counts once; yesterday in the long list does not count; a refused order does not count', R.b3both.ap===1 && R.b3refused.ap===0, [R.b3both,R.b3refused]);
  check('B3: this browser counts only its sends after the Worker record was read (one order placed, one sent before the read, one after, one refused: 2)', R.b3tally.ap===2, R.b3tally);
  check('B3: the last Worker record read is kept after a send clears the status (1 Autopilot, 1 Hands-free)', R.b3cache.ap===1 && R.b3cache.hf===1, R.b3cache);
  check('B3: no Worker record at all: the largest of the log and this browser, never added together', R.b3noWorker.ap===2 && !R.b3noWorker.worker, R.b3noWorker);
  check('S8: a bet with no placedAt counts by snap.at (saved today, dated 2000: counts; saved 40 h ago, dated today: does not)', R.s8today===1 && R.s8old===0, [R.s8today,R.s8old]);
  check('S6: a pick with no Novig market or already sent today does not take a place: cap 2 marks Pick 1 and Pick 4', R.s6.join()==='Pick 1,Pick 4', R.s6);
  check('nit: a score that is not a number sorts last, the same every time', R.nan[0].join()==='Pick 6' && R.nan[1].join()==='Pick 6' && R.nan2.join()==='Pick 5,Pick 6', [R.nan,R.nan2]);
  check('Autopilot send at the default: sends the best pick', /^Pick 2/.test(R.defSend.sent[0]||'') && R.defSend.o.sent, R.defSend);
  check('Autopilot send with the cap used up: sends nothing, skip is cap, the words say your daily cap', R.fullSend.sent.length===0 && R.fullSend.o.skip==='cap' && /daily cap/.test(R.fullSend.words), R.fullSend);
  check('Autopilot send with room left: sends the best pick', /^Pick 2/.test(R.roomSend.sent[0]||''), R.roomSend);
  check('B1 on screen: the line says the Worker enforces it once it has v3.164, the lowest-scored picks are held first, and no longer speaks of Hands-free (v5.168)', /The Worker enforces this cap on every automatic order once it has v3\.164; this screen also holds picks back\./.test(R.line) && /the lowest-scored picks are held first/.test(R.line) && !/Hands-free/.test(R.line) && /Held back by your daily cap/.test(R.report), [R.line,R.report]);
  check('N1: device A (cap 5 changed there) sets the Worker cap; device B (nothing saved) never changes it, minute after minute', R.n1a==='{"cap":5,"ap":true}' && R.n1b===R.n1a && R.n1bHas===false, [R.n1a,R.n1b,R.n1bHas]);
  check('N1: device B adopts the Worker cap (5) into the box without saving it, and still sends no autoCap', R.n1adopt==='{"cap":5,"ap":true}' && R.n1box==='5' && R.n1saved===null && R.n1after===R.n1a && /The Worker’s own cap: 5 a day/.test(R.n1line) && /sends a cap only when you change it here/.test(R.n1line), [R.n1adopt,R.n1box,R.n1saved,R.n1after,R.n1line]);
  check('N1: the Worker cap read by a status load is kept after the status is cleared (cap 4), and is still not sent back', R.n1cache===4 && R.n1cacheBody===false, [R.n1cache,R.n1cacheBody]);
  check('N1: a device whose own change (3) is waiting for the Worker keeps it and the line says plainly that the Worker’s (5) differs; no Worker cap read yet is said too', R.n1aCfg===3 && /They differ: this device says 3 a day/.test(R.n1differ) && /the Worker’s own cap says 5 a day/.test(R.n1differ) && /The Worker’s own cap: not read in the last 5 minutes/.test(R.n1none), [R.n1aCfg,R.n1differ,R.n1none]);
  check('S1: Pick 2 already placed today by the Worker (cap 3, 1 used): it takes no place; Pick 3 and Pick 1 fill the 2 left, and the Autopilot sends Pick 3', R.s1picks.join()==='Pick 1,Pick 3' && R.s1plan.join()==='Pick 1,Pick 3' && /^Pick 3/.test(R.s1send.sent[0]||''), [R.s1picks,R.s1plan,R.s1send]);
  check('S1: the same with an old Hands-free order key (hf:...): Pick 2 takes no place; v5.168: that old order no longer uses up a place under the cap (cap 3: Picks 1, 3, 4)', R.s1hf.join()==='Pick 1,Pick 3,Pick 4', R.s1hf);
  check('S2: the Worker counts 3 today but lists none (cap 4): one place left (Pick 2), and the line says the Worker counts 3', R.s2picks.join()==='Pick 2' && /3 of 4 counted bets used today/.test(R.s2line) && /the Worker counts 3/.test(R.s2line), [R.s2picks,R.s2line]);
  check('S2: the larger count wins (2 listed, Worker says 1: two places left); a countedToday read yesterday is not used', R.s2low.join()==='Pick 2,Pick 3' && R.s2old.length===4, [R.s2low,R.s2old]);
  check('S4: Autopilot not ticked (cap 1, 2 Hands-free placed): every Autopilot pick is marked (not held), and the line says a system that is not ticked is not counted and not held back', R.s4ap.length===4 && /A system that is not ticked is not counted and not held back\./.test(R.s4apLine) && /Autopilot is not ticked: its bets are not counted and not held back/.test(R.s4apLine), [R.s4ap,R.s4apLine]);
  check('S4 (v5.168): 2 old Hands-free bets placed, cap 1: they are not counted, so 1 Autopilot pick is marked; the line no longer names Hands-free; the box says not counted and not held back', R.s4hf.join()==='Pick 2' && !/Hands-free/.test(R.s4hfLine) && /0 of 1 counted/.test(R.s4hfLine) && /A system that is not ticked is not counted and not held back/.test(R.s4box), [R.s4hf,R.s4hfLine,R.s4box]);
  check('S4: no sentence on screen still says an unticked system is only not counted', !/Autopilot bets are not counted, so this screen does not hold them back/.test(html), 'old sentence');
  check('S5: Held back shows while the cap holds (cap 1, 1 placed); turning the cap to 0 or unticking the Autopilot takes it off the Report', R.s5held0===true && R.s5off===false && R.s5untick===false, [R.s5held0,R.s5off,R.s5untick]);
  check('S5: a repaint with the same cap keeps it; changing the cap (1 to 3) clears it in acPaint; cap 0 clears it in the send check too', R.s5same===true && R.s5chg===null && R.s5chgRep===false && R.s5apply===null, [R.s5same,R.s5chg,R.s5chgRep,R.s5apply]);
  check('nit: over the cap the line says over the cap: 2 placed, cap 1 (never 2 of 1)', /over the cap: 2 placed, cap 1/.test(R.nOver) && !/2 of 1/.test(R.nOver), R.nOver);
  check('nit 1 (re-review 2): the Worker list uses the Worker lead (2 minutes): a pick 2.5 minutes out keeps its place there (Pick 2, Pick 3) while this screen (3 minutes) sends Pick 3, Pick 1; a pick 1 minute out takes no place (Pick 1, Pick 3)', R.nSoon.join()==='Pick 2,Pick 3' && R.nSoonLocal.join()==='Pick 1,Pick 3' && R.nNow.join()==='Pick 1,Pick 3', [R.nSoon,R.nSoonLocal,R.nNow]);
  check('nit: the cap box says Auto bet $1 and Bet all approved count as automatic bets', /Auto bet \$1 and Bet all approved count as automatic bets/.test(R.nBox), R.nBox);
  check('N1-b: phone saved cap 3 earlier, Worker now 5 (set on the Mac): three periodic pushes never carry autoCap and the Worker stays 5; the phone box shows 5', R.nb_periodic.wk==='{"cap":5,"ap":true,"hf":true}' && R.nb_periodic.carried===0 && R.nb_periodic.n===3 && R.nb_periodic.box==='5' && R.nb_periodic.cfg===5, R.nb_periodic);
  check('N1-b: the owner edits the box on the phone (4): that push carries it; it fails, so the flag stays and the Worker is still 5', R.nb_fail.carried.join()==='4' && R.nb_fail.dirty==='1' && R.nb_fail.wk===5, R.nb_fail);
  check('N1-b: the retry carries it, the Worker answers ok, the Worker is 4 and the flag is cleared; later pushes carry no autoCap and the box stays 4', R.nb_ok.carried.join()==='4' && R.nb_ok.dirty===null && R.nb_ok.wk===4 && R.nb_ok.cfg===4 && R.nb_after.carried===0 && R.nb_after.n===2 && R.nb_after.wk===4 && R.nb_after.cfg===4, [R.nb_ok,R.nb_after]);
  check('N1-b: 0 typed on purpose reaches the Worker as {cap:0}', R.nb_zero.carried.join()==='0' && /"cap":0/.test(R.nb_zero.wk) && R.nb_zero.dirty===null, R.nb_zero);
  check('S1 (re-review 2): a Worker cap read 6 minutes ago is not used (no cap here, nothing held, the Worker alone enforces)', R.s1old.cfg===0 && R.s1old.picks===4 && R.s1old.w===null, R.s1old);
  check('S1 (re-review 2): the pick push reads the status again when the last read is older than 5 minutes, once (then it is fresh)', R.s1load.l1===1 && R.s1load.l2===1 && R.s1load.cfg===1, R.s1load);
  check('nit 2 (re-review 2): countedToday from a Worker day that is not today is not used (4 places); on the Worker day of today it is (3 counted: 1 place)', R.nd_old===4 && R.nd_today===1, [R.nd_old,R.nd_today]);
  check('re-review 3 blocker: the Worker refuses cap 3 with nothing ticked (400): the other settings still reach it, the flag is cleared, the line says The Worker did not accept this cap with its words, and the next push does not send it again', R.b400.bank && R.b400.apAuto && R.b400.dirty===null && /The Worker did not accept this cap: neither the Autopilot nor the Hands-free ticked counts nothing/.test(R.b400.line) && R.b400again===0, [R.b400,R.b400again]);
  check('re-review 3: a failed settings push is shown in the cap line, not silent', /Your settings did not reach the Worker: worker busy/.test(R.bSetErr), R.bSetErr);
  check('re-review 3 blocker (b): cap 2 with the Autopilot unticked is refused in the box (v5.168: the only tick): nothing saved or sent, the tick is put back, the line says why', R.bBoth.saved==='{"cap":2,"ap":true,"hf":true}' && R.bBoth.dirty===null && R.bBoth.calls.length===0 && R.bBoth.ap===true && /with the Autopilot not ticked the cap counts nothing/.test(R.bBoth.line), R.bBoth);
  check('re-review 3 lost update: 3 (slow) then 4 (fast): one cap request at a time, the Worker ends at 4, the box shows 4, the flag is cleared', R.lost.wk===4 && R.lost.box==='4' && R.lost.cfg===4 && R.lost.dirty===null && R.lost.most===1, R.lost);
  check('re-review 3 nit: a failed status read is tried once, not on each pick push (3 pushes: 1 read)', R.tryStamp===1, R.tryStamp);
  check('re-review 4: P1 (3) hangs past the 2-minute release, 4 is sent and taken, then P1 answers: the old answer changes nothing here and 4 is sent again, so Worker, box and flag end at 4', R.hang1.wk===4 && R.hang1.dirty===null && R.hang.wk===4 && R.hang.box==='4' && R.hang.cfg===4 && R.hang.dirty===null && R.hang.pushed===4, [R.hang1,R.hang]);
  check('B2: ProphetX at the default is sent as before', R.pxDef.sent.join()==='Pick 8' && R.pxDef.o.sent, R.pxDef);
  check('B2: ProphetX with cap 1 and one Autopilot bet logged: held (not sent, not marked sent), the words say the cap', R.pxHeld.sent.length===0 && R.pxHeld.o.skip==='cap' && R.pxHeld.sentKeys===0 && /daily cap/.test(R.pxHeld.words), R.pxHeld);
  check('B2: ProphetX with room (cap 2): sent', R.pxRoom.sent.join()==='Pick 8', R.pxRoom);
  check('S7: a failed cap check marks nothing, sends nothing, and says "held back: the cap check failed" (never cap -1)', R.s7picks.length===0 && R.s7held && R.s7held.err===true && R.s7send.sent.length===0 && R.s7send.o.skip==='cap' && /cap check failed/.test(R.s7send.words) && /cap check failed/.test(R.s7line) && /cap check failed/.test(R.s7report) && !/-1/.test(R.s7line+R.s7report+R.s7send.words), R);
  check('S7: at the default a broken count is never read (pick list still the old one)', R.s7def, R.s7def);
  check('S4: changing the cap saves it and sends the settings (autoCap 3) and the pick list to the Worker at once', R.s4.paths.includes('/ca/settings') && R.s4.paths.includes('/ca/picks') && R.s4.cap && R.s4.cap.cap===3 && R.s4.picksAp===3 && /"cap":3/.test(R.s4.saved||''), R.s4);
  check('S3: an empty box, -3, 5abc or abc keeps the saved cap (4), puts 4 back in the box, says not a number, cap unchanged, and sends nothing', R.s3.length===4 && R.s3.every(x=>x.saved==='{"cap":4,"ap":true,"hf":false}' && x.calls.length===0 && x.box==='4' && /not a number, cap unchanged/i.test(x.line)) && /"cap":6/.test(R.s3ok.saved||'') && R.s3ok.calls.join()==='/ca/settings,/ca/picks', [R.s3,R.s3ok]);
  check('S5: Bet all at the default sends both confirmed picks', R.s5def.sent.join()==='Pick 2,Pick 3', R.s5def);
  check('S5: an order placed elsewhere after the list was confirmed (cap 2): the first is sent, the second is skipped at send time with the cap reason', R.s5cap.sent.join()==='Pick 2' && /held back by your daily cap of 2/.test(R.s5cap.shown), R.s5cap);
  check('S5: cap reached before the press: nothing is sent', R.s5none.sent.length===0 && /daily cap/.test(R.s5none.shown), R.s5none);
  check('the Autopilot panel has the cap box (up to 200)', R.box);
  { const cond=/ap=(autoOn\(\) && LIVE_BOOK[^;]*?startISO\));/.exec(html), fn=/function caApOk\(r\)\{ return (autoOn\(\)[^;]*?startISO\)); \}/.exec(html); check('caApOk is the same condition as the one inside caPicksBody', !!cond && !!fn && cond[1]===fn[1], [!!cond,!!fn]); }
  check('nit: the change handler no longer reads an unused cur', !/const cur=acCfg\(\)/.test(html));
  check('no floor, stake, Kelly or fee code reads the cap', (html.match(/acCfg\(|acPlan\(|acApplyCands\(|acCapKeys\(/g)||[]).length<24 && !/kellyFor[^\n]{0,200}acCfg/.test(html), (html.match(/acCfg\(|acPlan\(|acApplyCands\(|acCapKeys\(/g)||[]).length);
  check('no page errors', !(A.errors||[]).length, A.errors);
}catch(e){ fail++; console.log('FAIL exception '+e.stack); } finally{ await b.close(); }
console.log(pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
