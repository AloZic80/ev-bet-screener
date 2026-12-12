// node tests/v5174-tennis-test.js [index.html] — v5.174 (owner 12/11: "Im ok if it doesnt bet Auto, for now. but, at least if i press a button."; with Worker v3.204 novigFindTennis and tennis_manual_only).
// (1) A tennis moneyline at Novig ("Milos Karol @ Ivan Ivanov", −133) is described by its two players: liveDesc and orderIdentOf give the exact fields the Worker reads (sport, kind, name "<player> to win",
//     team = the player bet on, away, home, start; ident.mkt "moneyline", no stat table); ATP / WTA keep their word; accents and case are ignored; doubles or a player not in the matchup give null.
// (2) Tennis is never sent by an automatic path: the Worker pick list (caPicksBody) never marks it, caApOk and apNovigCands leave it out, Bet all approved now lists it with the words
//     "Tennis: press Place it for me (not automatic for now)" and places only the others, apSend without manual refuses it; no automatic body carries manual.
// (3) Place it for me on a tennis card sends the tennis lookup and one /autobet body with ident, cardPrice, cardAt, sport TENNIS and manual:true; the card shows the line; no "not mapped" words.
// (4) Place it for me and Jarvis Auto bet on other sports send manual:true; their bodies are otherwise the automatic body (same keys). (5) no page errors.
const L=require('./v527-jarvis-lib.js'); const {chromium,open,ev}=L;
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const TXT='Tennis: press Place it for me (not automatic for now)';
(async()=>{ const b=await chromium.launch(); try{
  const X=await open(b,1280); const P=X.p; const errs=[]; P.on('pageerror',e=>errs.push(String(e)));
  const posts=[], looks=[];
  await P.route(/\/autobet$/,async rt=>{ if(rt.request().method()==='OPTIONS') return rt.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST, GET, OPTIONS'}}); posts.push(JSON.parse(rt.request().postData()||'{}')); rt.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({ok:true,placed:true,mode:'test',qty:100,price:0.5,cost:1})}); });
  await P.route(/\/live\?/,async rt=>{ const u=new URL(rt.request().url()); let bets=[]; try{ bets=JSON.parse(u.searchParams.get('bets')||'[]'); }catch(e){} bets.forEach(d=>looks.push(d)); const R={}; bets.forEach(d=>{ R[d.id]={ok:true, src:'novig', price:0.55, ref:'M-'+d.name, outcome:'O-'+d.name, at:new Date().toISOString(), fetchedAt:new Date().toISOString(), ageMs:0}; });
    rt.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({at:new Date().toISOString(), results:R})}); });
  P.on('dialog',d=>d.accept());

  /* (1) the description */
  const D=await ev(P,`(()=>{ const st=new Date(Date.now()+20*3600e3).toISOString(), base={id:'t1', book:'Novig', sport:'TENNIS', kind:'moneyline', market:'Moneyline', name:'Milos Karol', team:'Milos Karol', game:'Milos Karol @ Ivan Ivanov', matchup:'Milos Karol @ Ivan Ivanov', start:st};
    const f=o=>{ try{ return liveDesc(Object.assign({}, base, o||{})); }catch(e){ return {err:String(e)}; } };
    return {st, karol:f(), vs:f({game:'Milos Karol vs Ivan Ivanov', matchup:''}), atp:f({sport:'ATP'}), wta:f({sport:'WTA', name:'ivan IVANOV', team:'Iván Ivanov'}), home:f({name:'Ivan Ivanov', team:'Ivan Ivanov'}),
      dbl:f({game:'Karol / Smith @ Ivanov / Jones', matchup:'', name:'Karol / Smith', team:'Karol / Smith'}), amp:f({game:'Karol & Smith @ Ivanov & Jones', matchup:'', name:'Karol & Smith', team:'Karol & Smith'}), other:f({name:'Novak Djokovic', team:'Novak Djokovic'}),
      nostart:f({start:null}), prop:f({kind:'prop', market:'10.5 Games'}), kalshi:f({book:'Kalshi'}), nba:(()=>{ try{ return liveDesc({id:'n', book:'Novig', sport:'NBA', kind:'moneyline', market:'Moneyline', name:'LAL', team:'LAL', game:'LAL @ BOS', start:st}); }catch(e){ return {err:String(e)}; } })()}; })()`);
  const K=D.karol||{};
  check('(1) the Karol row: book novig, sport TENNIS, kind moneyline, name "Milos Karol to win", team Milos Karol, away Milos Karol, home Ivan Ivanov, its own start',
    K.book==='novig' && K.sport==='TENNIS' && K.kind==='moneyline' && K.name==='Milos Karol to win' && K.team==='Milos Karol' && K.away==='Milos Karol' && K.home==='Ivan Ivanov' && K.start===D.st && K.id==='t1', D.karol);
  check('(1) "A vs B" reads the same; ATP and WTA keep their word; the home player bet on is the home side; accents and case ignored (team is the matchup spelling)',
    D.vs && D.vs.away==='Milos Karol' && D.vs.home==='Ivan Ivanov' && D.atp && D.atp.sport==='ATP' && D.wta && D.wta.sport==='WTA' && D.wta.team==='Ivan Ivanov' && D.home && D.home.team==='Ivan Ivanov' && D.home.name==='Ivan Ivanov to win', [D.vs, D.atp, D.wta, D.home]);
  check('(1) doubles ("/" or "&"), a player not in the matchup, no start, a tennis prop: null', D.dbl===null && D.amp===null && D.other===null && D.nostart===null && D.prop===null, [D.dbl, D.amp, D.other, D.nostart, D.prop]);
  check('(1) other books and other sports are described as before (Kalshi tennis: null; an NBA moneyline: codes)', D.kalshi===null && D.nba && D.nba.away==='LAL' && D.nba.home==='BOS' && D.nba.team==='LAL', [D.kalshi, D.nba]);

  /* the tennis card: a copy of an approved Novig row, made a tennis moneyline */
  const S=await ev(P,`(()=>{ SY.on=true; SY.key=SY.key||'k'; localStorage.setItem('mbev.autoSend','1'); localStorage.setItem('mbev.autoTabs', JSON.stringify(autoTabIds())); render(lastRows,cfgRead());
    const src=lastRows.find(r=>LIVE_BOOK(r.book)==='novig' && scApproved(r) && r.sport==='NHL'); const st=new Date(Date.now()+20*3600e3).toISOString(), mx=Math.max(...lastRows.map(r=>+r.idx||0));
    const t=Object.assign({}, src, {idx:mx+1, sport:'TENNIS', kind:'moneyline', market:'Moneyline', side:'', name:'Milos Karol', team:'Milos Karol', game:'Milos Karol @ Ivan Ivanov', matchup:'Milos Karol @ Ivan Ivanov', apiKey:'tn-karol', gameInfo:{state:'pre', startISO:st, teams:[]}, offeredRaw:'-133', _apQ:null, _apQAt:0});
    lastRows.push(t); window._tnRow=t; window._tnSt=st; return {ok:scApproved(t), sp:t.sport, n:lastRows.length}; })()`);
  check('setup: an approved tennis moneyline at Novig is on the Board next to the other approved picks', S && S.ok===true, S);
  const I=await ev(P,`(()=>{ const I=orderIdentOf(window._tnRow); return {I, why:identWhyNot(I), st:window._tnSt, smv:smVer()}; })()`);
  check('(1) orderIdentOf (the ident sent with an order): exactly sport, kind, name, stat, line, side, team, away, home, start, mkt "moneyline", period "full", smv',
    I && I.I && JSON.stringify(I.I)===JSON.stringify({sport:'TENNIS', kind:'moneyline', name:'Milos Karol to win', stat:'', line:null, side:'', team:'Milos Karol', away:'Milos Karol', home:'Ivan Ivanov', start:I.st, mkt:'moneyline', period:'full', smv:I.smv}) && I.why==='', I);
  const N=await ev(P,`(()=>{ const t=window._tnRow, k0=t.name; t.name='Novak Djokovic'; t.team='Novak Djokovic'; const a=orderIdentOf(t); t.name=k0; t.team=k0; const g0=t.game; t.game=t.matchup='Karol / Smith @ Ivanov / Jones'; t.name=t.team='Karol / Smith'; const d=orderIdentOf(t); t.game=t.matchup=g0; t.name=t.team=k0; return {a, d, back:!!orderIdentOf(t)}; })()`);
  check('(1) orderIdentOf: a player not in the matchup or doubles: null (nothing can be ordered)', N && N.a===null && N.d===null && N.back===true, N);

  /* (2) never automatic */
  const C=await ev(P,`(()=>{ const t=window._tnRow; for(const r of lastRows){ r._apQ={ref:'M', outcome:'O'}; r._apQAt=Date.now(); } const B=caPicksBody(); const tk=pxKey(t);
    const tp=B.picks.find(p=>p.key===tk), nv=B.picks.filter(p=>p.book==='Novig' && p.key!==tk); const c=apNovigCands(autoSentGet(), Date.now());
    return {tp:tp?{ap:tp.ap, id:!!tp.ident, manual:'manual' in tp}:null, others:nv.map(p=>({ap:p.ap})), anyManual:JSON.stringify(B).indexOf('"manual"')>=0, apOk:caApOk(t), inCands:c.some(r=>r===t), nCands:c.length, why:batWhyOut(t, autoSentGet(), Date.now()), old:caOldPxOk(t)}; })()`);
  check('(2) the Worker pick list: the tennis pick is listed but NOT marked for the Autopilot and carries no identity; the other Novig picks stay marked; no pick says manual',
    C && C.tp && C.tp.ap===false && C.tp.id===false && C.others.some(p=>p.ap===true) && C.anyManual===false, C);
  check('(2) caApOk and the Autopilot / Bet all approved now list (apNovigCands) leave tennis out; the others stay; caOldPxOk never takes tennis', C && C.apOk===false && C.inCands===false && C.nCands>=1 && C.old===false, C);
  check('(2) Bet all approved now says why: "'+TXT+'"', C && C.why===TXT, C && C.why);
  looks.length=0; let n0=posts.length;
  const A=await ev(P,`(async()=>{ const o=await apSend(window._tnRow); const o2=await apSend(window._tnRow, {toMs:5000}); return {o, o2}; })()`);
  check('(2) apSend without manual (the automatic callers) refuses tennis and sends nothing, no lookup', posts.length===n0 && looks.length===0 && A && A.o && A.o.ok===false && A.o.j.reason===TXT && A.o2.ok===false, {A, n:posts.length-n0, looks});
  n0=posts.length;
  const BT=await ev(P,`(async()=>{ apStatusLoad=async()=>({requireArm:true, armed:true, left:500, killed:false, systems:{autopilot:{killed:false, armed:true}}}); window._apBusy=false; await batOpen(); const box=document.getElementById('batBox'); const txt=box?box.textContent:''; const go=document.getElementById('batGo'); if(go){ await batPlace(); } return {txt, go:!!go}; })()`);
  const bp=posts.slice(n0);
  check('(2) Bet all approved now: the tennis pick is left out with the words, the others are placed, none tennis, none manual', BT && BT.txt.indexOf('Milos Karol')>=0 && BT.txt.indexOf(TXT)>=0 && BT.go && bp.length>=1 && bp.every(x=>!/TENNIS|ATP|WTA/.test(String(x.sport)) && !('manual' in x) && !/Karol/.test(String(x.name))), {txt:BT&&BT.txt.slice(0,400), bodies:bp.map(x=>({name:x.name, sport:x.sport, manual:x.manual}))});
  n0=posts.length;
  const AT=await ev(P,`(async()=>{ localStorage.removeItem('mbev.autoSent'); window.apTabSends=true; window._apBusy=false; let os=[]; for(let i=0;i<6;i++){ const o=await autoTick0(); os.push(o); if(o && o.skip) break; } window.apTabSends=false; return os; })()`);
  const ap=posts.slice(n0);
  check('(2) the Autopilot timer (autoTick): sends the others, never tennis, never manual', ap.length>=1 && ap.every(x=>!/Karol/.test(String(x.name)) && !('manual' in x) && !/TENNIS/.test(String(x.sport))), {AT, bodies:ap.map(x=>({name:x.name, manual:x.manual}))});
  const autoBody=ap[0]||bp[0]||null;

  /* (3) Place it for me on the tennis card */
  looks.length=0; n0=posts.length;
  const PL=await ev(P,`(async()=>{ window._fillOkStart=Date.now()+1; document.querySelectorAll('.fakeTn').forEach(x=>x.remove()); const w=document.createElement('div'); w.className='fakeTn'; w.innerHTML=placeCardHtml(window._tnRow,cfgRead(),{}); document.body.appendChild(w);
    const card=w.textContent, btn=w.querySelector('.sc-place'), note=(w.querySelector('.sc-tn')||{}).textContent||''; if(btn) btn.click(); await new Promise(z=>setTimeout(z,1200)); const say=btn?((btn.parentElement.querySelector('.sc-place-say')||{}).textContent||''):''; return {btn:!!btn, note, mapped:/not mapped/i.test(card+say), say, row:{p:window._tnRow.offeredProb, at:caLoadAt(window._tnRow), stake:window._tnRow.stake}}; })()`);
  const tb=posts.slice(n0), tl=looks.filter(d=>/:ord$/.test(d.id));
  check('(3) the tennis card has Place it for me and the line "'+TXT+'"; no "not mapped" words', PL && PL.btn && PL.note===TXT && PL.mapped===false, PL);
  check('(3) its Novig lookup: unique, forOrder, the players, the player bet on and the start', tl.length===1 && tl[0].unique===true && tl[0].forOrder===true && tl[0].book==='novig' && tl[0].sport==='TENNIS' && tl[0].kind==='moneyline' && tl[0].name==='Milos Karol to win' && tl[0].team==='Milos Karol' && tl[0].away==='Milos Karol' && tl[0].home==='Ivan Ivanov' && tl[0].start===I.st && tl[0].mkt==='moneyline', tl);
  check('(3) one /autobet body: ident (exact), cardPrice, cardAt, sport TENNIS, manual:true, the card stake', tb.length===1 && tb[0].manual===true && tb[0].sport==='TENNIS' && JSON.stringify(tb[0].ident)===JSON.stringify(I.I) && tb[0].cardPrice===PL.row.p && tb[0].cardAt===PL.row.at && tb[0].cardAt>0 && tb[0].stake===PL.row.stake && /^Placed at Novig/.test(PL.say), {tb, PL});

  /* (4) other sports: Place it for me and Jarvis Auto bet add manual:true, nothing else changes */
  n0=posts.length;
  const PN=await ev(P,`(async()=>{ window._fillOkStart=Date.now()+1; localStorage.removeItem('mbev.autoSent'); const r=lastRows.find(x=>LIVE_BOOK(x.book)==='novig' && scApproved(x) && !tnRow(x) && !scHeld(pxKey(x))); if(!r) return null; document.querySelectorAll('.fakeTn').forEach(x=>x.remove()); const w=document.createElement('div'); w.className='fakeTn'; w.innerHTML=placeCardHtml(r,cfgRead(),{}); document.body.appendChild(w);
    const btn=w.querySelector('.sc-place'), note=!!w.querySelector('.sc-tn'); if(btn) btn.click(); await new Promise(z=>setTimeout(z,1200)); return {name:r.name, sport:r.sport, note, p:r.offeredProb, at:caLoadAt(r)}; })()`);
  const nb=posts.slice(n0)[0]||null;
  const keysOf=o=>Object.keys(o||{}).filter(k=>k!=='manual').sort().join(',');
  check('(4) Place it for me on an NHL pick: manual:true, its own sport, ident, cardPrice, cardAt; no tennis line on the card', PN && nb && nb.manual===true && nb.sport===PN.sport && nb.ident && nb.ident.sport===PN.sport && nb.cardPrice===PN.p && nb.cardAt===PN.at && PN.note===false, {PN, nb});
  check('(4) apart from manual, its body has exactly the keys of an automatic body', !!autoBody && nb && keysOf(nb)===keysOf(autoBody) && !('manual' in autoBody), {place:keysOf(nb), auto:keysOf(autoBody)});
  const jvOpen=async()=>{ await ev(P,`(()=>{ window._fillOkStart=Date.now()+1; localStorage.removeItem('mbev.jarvisRun'); window._jvRunMem=null; jvClose(true); window._jvWasOpen=false; jvTick(); return 1; })()`); await P.waitForTimeout(300);
    return ev(P,`(()=>{ const b=document.querySelector('#jvPop .jv-auto'); return b?{txt:b.textContent.trim(), k:(window._jvCur||{}).k||null, held:(()=>{ try{ return !!scHeld(pxKey(jvCurRow(window._jvCur))); }catch(e){ return null; } })()}:null; })()`); };
  await ev(P,`(()=>{ try{ SC_HOLD&&SC_HOLD.clear&&SC_HOLD.clear(); }catch(e){} try{ window._fillOkAt=Date.now()+5; }catch(e){} return 1; })()`);
  const J0=await jvOpen(); n0=posts.length;
  if(J0){ await ev(P,`(()=>{ document.querySelector('#jvPop .jv-auto').click(); return 1; })()`); await P.waitForTimeout(1200); }
  const jb=posts.slice(n0)[0]||null;
  const jr=await ev(P,`(()=>{ const r=lastRows.find(x=>x.name && ${JSON.stringify(jb&&jb.name||'')}.indexOf(x.name)>=0); return r?{p:r.offeredProb, at:caLoadAt(r), sport:r.sport}:null; })()`);
  check('(4) Jarvis Auto bet: manual:true with ident, cardPrice and cardAt; no sport added for a non-tennis pick', !!J0 && jb && jb.manual===true && jb.ident && jr && jb.cardPrice===jr.p && jb.cardAt===jr.at && !('sport' in jb), {J0, jb, jr});
  check('(5) no page errors', errs.length===0, errs.slice(0,3));
  await X.p.context().close();
}catch(e){ fail++; console.log('FAIL crashed: '+(e&&e.stack||e)); } finally{ await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); } })();
