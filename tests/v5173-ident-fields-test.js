// node tests/v5173-ident-fields-test.js [index.html] — v5.173 (money safety, with Worker v3.203): the identity fields the Worker needs to check each automatic order.
// (1) caPicksBody: every Novig pick carries ident (sport, kind, name, stat, line, side, team, away, home, start, mkt from statCanon, period from statPeriod, smv = STAT_MAP_V), price = the card's
//     offeredProb (raw 0..1), priceAt (ms, when the Board loaded it) and smv (Worker v3.203 contract); a pick whose market the stat table cannot name is NOT marked ap (still listed, nothing else changes);
// (2) caApQuotes: the lookup that can lead to an order sends unique:true, forOrder:true, mkt, period and smv; a market not in the table is not looked up;
// (3) Place it for me: its lookup sends unique and forOrder, and the /autobet body carries ident, cardPrice and cardAt; the stake and limit are the card's;
// (6) Jarvis Auto bet: the same lookup, identity, card price, refusal and 10 s limit.
// (4) Place it for me on a market not in the table sends nothing and says "This market is not in the app’s table: place it by hand."; (5) no page errors.
const L=require('./v527-jarvis-lib.js'); const {chromium,open,ev}=L;
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const IDF=['sport','kind','name','stat','line','side','team','away','home','start','mkt','period','smv'];
(async()=>{ const b=await chromium.launch(); try{
  const X=await open(b,1280); const P=X.p; const errs=[]; P.on('pageerror',e=>errs.push(String(e)));
  const posts=[], looks=[];
  let hangOrder=false;
  await P.route(/\/autobet$/,async rt=>{ if(rt.request().method()==='OPTIONS') return rt.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST, GET, OPTIONS'}}); posts.push(JSON.parse(rt.request().postData()||'{}')); if(hangOrder) return; rt.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({ok:true,placed:true,qty:5,price:0.5,cost:2.5})}); });
  await P.route(/\/live\?/,async rt=>{ const u=new URL(rt.request().url()); let bets=[]; try{ bets=JSON.parse(u.searchParams.get('bets')||'[]'); }catch(e){} bets.forEach(d=>looks.push(d)); const R={}; bets.forEach(d=>{ R[d.id]={ok:true, src:'novig', price:0.6, ref:'M-'+d.name, outcome:'O-'+d.name, at:new Date().toISOString(), fetchedAt:new Date().toISOString(), ageMs:0}; });
    rt.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({at:new Date().toISOString(), results:R})}); });
  P.on('dialog',d=>d.accept());
  const S=await ev(P,`(()=>{ SY.on=true; SY.key=SY.key||'k'; localStorage.setItem('mbev.autoSend','1'); localStorage.setItem('mbev.autoTabs', JSON.stringify(autoTabIds())); render(lastRows,cfgRead());
    const nv=lastRows.filter(r=>LIVE_BOOK(r.book)==='novig' && scApproved(r)); return {n:nv.length, auto:autoOn(), smv:(typeof STAT_MAP_V!=='undefined')?STAT_MAP_V:null, names:nv.map(r=>r.name+' · '+r.market)}; })()`);
  check('setup: approved Novig picks on the Board, Automatic sending on, the stat table version known', S && S.n>=1 && S.auto===true && !!S.smv, S);

  /* (1) the pick list */
  const B=await ev(P,`(()=>{ for(const r of lastRows){ r._apQ={ref:'M', outcome:'O'}; r._apQAt=Date.now(); } const B=caPicksBody(); const nv=B.picks.filter(p=>p.book==='Novig');
    return {picks:nv.map(p=>{ const r=lastRows.find(x=>pxKey(x)===p.key); return {key:p.key, ap:p.ap, ident:p.ident||null, cardPrice:p.price, cardAt:p.priceAt, smv:p.smv, price:p.price, rowP:r?r.offeredProb:null, rowLoad:r?caLoadAt(r):null, stake:p.stake, rowStake:r?r.stake:null, canon:r?statCanon(r.sport, String(r.market).replace(/^[+-]?[\\d.]+\\s+/,'')):null}; })}; })()`);
  const nv=(B&&B.picks)||[];
  check('(1) every Novig pick carries ident with sport, kind, name, stat, line, side, team, away, home, start, mkt, period and smv', nv.length>=1 && nv.every(p=>p.ident && IDF.every(k=>k in p.ident) && p.ident.sport && p.ident.away && p.ident.home && !isNaN(Date.parse(p.ident.start)) && p.ident.smv===S.smv), nv);
  check('(1) ident.mkt is statCanon of the row (null only when the table cannot name it), ident.period is statPeriod', nv.every(p=>p.ident && p.ident.mkt===p.canon && typeof p.ident.period==='string'), nv.map(p=>[p.ident&&p.ident.mkt, p.canon, p.ident&&p.ident.period]));
  check('(1) price is the card\'s raw offeredProb, priceAt (ms) is when the Board loaded it, smv and ident.smv are STAT_MAP_V; the stake is unchanged', nv.every(p=>p.cardPrice===p.rowP && p.cardAt===p.rowLoad && p.cardAt>0 && p.smv===S.smv && p.ident && p.ident.smv===S.smv && p.stake===p.rowStake), nv);
  check('(1) a pick whose market the table names is marked for the Autopilot as before', nv.some(p=>p.ap===true && p.ident && p.ident.mkt), nv.map(p=>[p.key, p.ap, p.ident&&p.ident.mkt]));
  const NM=await ev(P,`(()=>{ const r=lastRows.find(x=>LIVE_BOOK(x.book)==='novig' && scApproved(x)); const k0=pxKey(r), m0=r.market; r.market=m0.replace(/^([+-]?[\\d.]+)\\s+.*$/,'$1 Totally Unknown Stat'); const k1=pxKey(r);
    r._apQ={ref:'M', outcome:'O'}; r._apQAt=Date.now(); const ok=scApproved(r); const B=caPicksBody(), p=B.picks.find(x=>x.key===k1); r.market=m0; return {ok, p:p?{ap:p.ap, mkt:p.ident?p.ident.mkt:'no ident', stake:p.stake}:null}; })()`);
  check('(1) a market the table cannot name: still in the list (still approved), NOT marked for the Autopilot (and so it carries no identity)', NM && NM.ok===true && NM.p && NM.p.ap===false && (NM.p.mkt===null || NM.p.mkt==='no ident') && NM.p.stake>0, NM);

  /* (2) caApQuotes */
  looks.length=0;
  const Q=await ev(P,`(async()=>{ const r=lastRows.find(x=>LIVE_BOOK(x.book)==='novig' && scApproved(x)), m0=r.market; const r2=lastRows.filter(x=>LIVE_BOOK(x.book)==='novig' && scApproved(x))[1]||null; const m2=r2?r2.market:null;
    for(const x of lastRows){ x._apQ=null; x._apQAt=0; } if(r2) r2.market=m2.replace(/^([+-]?[\\d.]+)\\s+.*$/,'$1 Totally Unknown Stat'); await caApQuotes(); if(r2) r2.market=m2; return {name:r.name, bad:r2?r2.name:null}; })()`);
  const ql=looks.filter(d=>/^q:/.test(d.id));
  check('(2) the Autopilot lookup sends unique:true, forOrder:true, mkt, period and smv', ql.length>=1 && ql.every(d=>d.unique===true && d.forOrder===true && d.mkt && typeof d.period==='string' && d.smv===S.smv && /:ord$/.test(d.id)), ql);
  check('(2) a market not in the table is not looked up', !Q.bad || !ql.some(d=>d.name===Q.bad), {Q, names:ql.map(d=>d.name)});

  /* (3) Place it for me */
  looks.length=0; const n0=posts.length;
  await ev(P,`(()=>{ render(lastRows,cfgRead()); document.querySelector('#placeCards .sc-place').click(); return 1; })()`); await P.waitForTimeout(1200);
  const body=posts[n0]||null, pl=looks.filter(d=>/:ord$/.test(d.id));
  const rowF=await ev(P,`(()=>{ const r=lastRows.find(x=>pxKey(x)===${JSON.stringify(body&&body.key||'')}); return r?{p:r.offeredProb, at:caLoadAt(r), stake:r.stake, lim:jvMax(r)}:null; })()`);
  check('(3) Place it for me: its Novig lookup sends unique and forOrder with the identity', pl.length===1 && pl[0].unique===true && pl[0].forOrder===true && pl[0].mkt && pl[0].smv===S.smv, pl);
  check('(3) the /autobet body carries ident (every field), cardPrice and cardAt; stake and limit are the card\'s', body && body.ident && IDF.every(k=>k in body.ident) && body.ident.mkt && rowF && body.cardPrice===rowF.p && body.cardAt===rowF.at && body.stake===rowF.stake && body.limit===rowF.lim, {body, rowF});

  /* (4) not in the table */
  const n1=posts.length;
  const NT=await ev(P,`(async()=>{ window._fillOkStart=Date.now()+1; render(lastRows,cfgRead()); const x=document.querySelector('#placeCards .sc-place'), r=lastRows.find(y=>String(y.idx)===x.dataset.idx), m0=r.market;
    r.market=m0.replace(/^([+-]?[\\d.]+)\\s+.*$/,'$1 Totally Unknown Stat'); x.dataset.pck=pxKey(r); x.click(); await new Promise(z=>setTimeout(z,600)); const s=(x.parentElement.querySelector('.sc-place-say')||{}).textContent||''; r.market=m0; return s; })()`);
  check('(4) a market not in the table: Place it for me sends nothing and says to place it by hand', posts.length===n1 && NT==='This market is not in the app’s table: place it by hand.', {n:posts.length-n1, NT});
  /* (6) Jarvis "Auto bet" (a real-order path): the same identity, refusal and time limit as Place it for me */
  const jvOpen=async()=>{ await ev(P,`(()=>{ window._fillOkStart=Date.now()+1; localStorage.removeItem('mbev.jarvisRun'); window._jvRunMem=null; jvClose(true); window._jvWasOpen=false; jvTick(); return 1; })()`); await P.waitForTimeout(300);
    return ev(P,`(()=>{ const b=document.querySelector('#jvPop .jv-auto'); return b?{txt:b.textContent.trim(), k:(window._jvCur||{}).k||null}:null; })()`); };
  const jvMsg=`(()=>({msg:(document.querySelector('#jvPop .jv-msg')||{}).textContent||'', off:!!(document.querySelector('#jvPop .jv-auto')||{}).disabled, lock:SC_SENDING.size}))()`;
  const J0=await jvOpen();
  check('(6) setup: the Jarvis pop-up shows Auto bet for an approved Novig pick', !!(J0 && /^Auto bet/.test(J0.txt)), J0);
  looks.length=0; const n6=posts.length;
  await ev(P,`(()=>{ document.querySelector('#jvPop .jv-auto').click(); return 1; })()`); await P.waitForTimeout(1200);
  const jb=posts[n6]||null, jl=looks.filter(d=>/:ord$/.test(d.id));
  const jr=await ev(P,`(()=>{ const r=jvCurRow(window._jvCur)||lastRows.find(x=>x.name && ${JSON.stringify(jb&&jb.name||'')}.indexOf(x.name)>=0); return r?{p:r.offeredProb, at:caLoadAt(r)}:null; })()`);
  check('(6) Jarvis Auto bet: its Novig lookup sends unique and forOrder with the identity', jl.length===1 && jl[0].unique===true && jl[0].forOrder===true && jl[0].mkt && jl[0].smv===S.smv, jl);
  check('(6) its /autobet body carries ident (every field), cardPrice, cardAt and smv', jb && jb.ident && IDF.every(k=>k in jb.ident) && jb.ident.mkt && jb.smv===S.smv && jr && jb.cardPrice===jr.p && jb.cardAt===jr.at && jb.cardAt>0, {jb, jr});
  await jvOpen(); const n7=posts.length;
  const J7=await ev(P,`(async()=>{ const keep=window.statCanon; window.statCanon=()=>null; try{ document.querySelector('#jvPop .jv-auto').click(); await new Promise(z=>setTimeout(z,500)); } finally { window.statCanon=keep; } return ${jvMsg}; })()`);
  check('(6) a market not in the table: Auto bet sends nothing and says to place it by hand', posts.length===n7 && J7 && /This market is not in the app’s table: place it by hand\./.test(J7.msg), {n:posts.length-n7, J7});
  await jvOpen(); hangOrder=true; const n8=posts.length;
  await ev(P,`(()=>{ try{ SC_TO_MS=700; }catch(e){} document.querySelector('#jvPop .jv-auto').click(); return 1; })()`); await P.waitForTimeout(1800);
  const J8=await ev(P,jvMsg); hangOrder=false; await ev(P,`(()=>{ try{ SC_TO_MS=10000; }catch(e){} return 1; })()`);
  check('(6) the order gets no answer in time: the lock is let go, it says it may have been placed, the button stays off', posts.length===n8+1 && J8 && J8.lock===0 && /may have been placed/.test(J8.msg) && J8.off===true, {n:posts.length-n8, J8});
  /* (6b) review: Jarvis and Place it for me share ONE lock and ONE hold, by the pick key */
  const fk=`((pk)=>{ document.querySelectorAll('.fakeCardX').forEach(x=>x.remove()); const r=lastRows.find(x=>pxKey(x)===pk); const w=document.createElement('div'); w.className='fakeCardX'; w.innerHTML=placeCardHtml(r,cfgRead(),{}); document.body.appendChild(w); return w.querySelector('.sc-place'); })`;
  const J9=await ev(P,`(()=>{ const k=pxKey(jvCurRow(window._jvCur)); const b=${fk}(k); return {k, off:b?b.disabled:null, txt:b?b.textContent.trim():null}; })()`);
  check('(6b) after the Jarvis timeout, Place it for me for the same pick is held too ("Sent, no answer") until the next sync', J9 && J9.off===true && J9.txt==='Sent, no answer', J9);
  await jvOpen(); hangOrder=true; const n10=posts.length;
  const J10=await ev(P,`(async()=>{ try{ SC_TO_MS=1500; }catch(e){} const k=pxKey(jvCurRow(window._jvCur)); const b=${fk}(k); b.click(); await new Promise(z=>setTimeout(z,400)); document.querySelector('#jvPop .jv-auto').click(); await new Promise(z=>setTimeout(z,300)); const m=(document.querySelector('#jvPop .jv-msg')||{}).textContent||''; return {k, m}; })()`);
  await P.waitForTimeout(1800); hangOrder=false; await ev(P,`(()=>{ try{ SC_TO_MS=10000; }catch(e){} return 1; })()`);
  check('(6b) while Place it for me is sending a pick, Jarvis Auto bet for the same pick sends nothing ("Already sending this one.")', posts.length===n10+1 && J10 && /Already sending this one\./.test(J10.m), {n:posts.length-n10, J10});
  /* (8) review: the 120,000-character trim: a pick that loses its identity is never left marked */
  const T8=await ev(P,`(()=>{ const B={picks:[{key:'a', book:'Novig', ap:true, ident:{name:'x'.repeat(70000)}, priceAt:1, smv:'sm1'}, {key:'b', book:'ProphetX', ap:true, ident:{name:'y'.repeat(70000)}, priceAt:1, smv:'sm1'}]}; const keep=lastRows; let R; try{ lastRows=[]; R=caBrainAdd(B, []); } finally { lastRows=keep; } return {len:JSON.stringify(R).length, a:{ap:R.picks[0].ap, id:!!R.picks[0].ident}, b:{ap:R.picks[1].ap, id:!!R.picks[1].ident, pa:'priceAt' in R.picks[1]}}; })()`);
  check('(8) over the limit: the last pick loses ident, priceAt and smv AND its ap mark (any book); the first keeps both; the body fits', T8 && T8.len<120000 && T8.a.ap===true && T8.a.id===true && T8.b.ap===false && T8.b.id===false && T8.b.pa===false, T8);
  /* (7) review: only what the Worker can order is marked: a prop whose stat has no Novig market code stays bettable by hand */
  const n9=posts.length;
  const K=await ev(P,`(async()=>{ window._fillOkStart=Date.now()+1; const keep=STAT_MAP.fb_rec_yds.novig.slice(); STAT_MAP.fb_rec_yds.novig.length=0; try{
      for(const r of lastRows){ r._apQ={ref:'M', outcome:'O'}; r._apQAt=Date.now(); } const B=caPicksBody(); const nv=B.picks.filter(p=>p.book==='Novig').map(p=>({key:p.key, ap:p.ap, id:!!p.ident, stake:p.stake}));
      const rj=lastRows.find(x=>/Jefferson/.test(x.name)); const w=document.createElement('div'); w.id='fakeCardJ'; w.innerHTML=placeCardHtml(rj,cfgRead(),{}); document.body.appendChild(w); const btn=w.querySelector('.sc-place'); let said=null, has=!!btn;
      if(btn){ btn.click(); await new Promise(z=>setTimeout(z,600)); said=(btn.parentElement.querySelector('.sc-place-say')||{}).textContent||''; }
      const r=lastRows.find(x=>/Jefferson/.test(x.name)); return {nv, has, said, approved:scApproved(r), btns:[...document.querySelectorAll('.sc-place')].map(x=>x.dataset.pck), prior:r.prior, cards:document.querySelectorAll('#placeCards .sc-card').length}; } finally { STAT_MAP.fb_rec_yds.novig.push(...keep); } })()`);
  const jf=(K.nv||[]).find(p=>/jefferson/.test(p.key)), pa=(K.nv||[]).find(p=>/panarin/.test(p.key));
  check('(7) a prop whose stat has no Novig code (NFL Receiving Yards): not marked for the Autopilot, no identity, stake and approval unchanged', jf && jf.ap===false && jf.id===false && jf.stake>0 && K.approved===true, K);
  check('(7) a prop whose stat has a Novig code (NHL Points): still marked, with its identity', pa && pa.ap===true && pa.id===true, pa);
  check('(7) Place it for me on it: the button is still there, sends nothing, and says Novig has not confirmed the market type', K.has && posts.length===n9 && K.said==='Novig has not confirmed this market type yet: place it by hand.', {K, n:posts.length-n9});
  check('(5) no page errors', errs.length===0, errs.slice(0,3));
  await X.p.context().close();
}catch(e){ fail++; console.log('FAIL crashed: '+(e&&e.stack||e)); } finally{ await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); } })();
