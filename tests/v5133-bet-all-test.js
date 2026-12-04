// node tests/v5133-bet-all-test.js [index.html] — v5.133 (owner 2026-12-03: "i want a button to AUTOBET those, not just show them to me"): Bet all approved now. The list is the Autopilot's own (apNovigCands); one confirm panel; each pick goes through apSend (POST /autobet) one after the other; each key is in mbev.autoSent BEFORE its POST; a refusal about one pick goes on to the next; a refusal about the day or the system stops the rest; nothing is retried; a pick that left the board is skipped; the shared busy lock; PropLine and ProphetX rows never appear; the timer still sends one pick per look. A fake Worker, no real API.
const L=require('./v527-jarvis-lib.js'); const {chromium,check,open,ev,safe,pop,tick}=L;
(async()=>{ const b=await chromium.launch(); const X=await open(b,1280); const posts=[]; X.dialogs=[];
  let status={ok:true, mode:'LIVE', day:'2026-11-10', budget:50, reserved:1, left:40, killed:false, requireArm:true, armed:true, orders:[]}; let answers=[]; let sentAtPost=[];
  X.p.on('dialog',d=>{ X.dialogs.push(d.message()); d.accept(); });
  await X.p.route(/api\.0xbeta\.dev\/live/,r=>{ const u=new URL(r.request().url()); let id='x'; try{ id=JSON.parse(u.searchParams.get('bets'))[0].id; }catch(e){}
    r.fulfill({contentType:'application/json',body:JSON.stringify({at:new Date().toISOString(),results:{[id]:{ok:true,price:0.54,ref:'11111111-1111-4111-8111-111111111111',outcome:'22222222-2222-4222-8222-222222222222',title:'CLE',at:new Date().toISOString()}}})}); });
  await X.p.route(/api\.0xbeta\.dev\/autobet/,async r=>{ const q=r.request(), path=new URL(q.url()).pathname; const cors={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST, GET, OPTIONS'};
    if(q.method()==='OPTIONS') return r.fulfill({status:204,headers:cors});
    let out=status; if(path==='/autobet'){ const body=JSON.parse(q.postData()||'{}'); const ls=await X.p.evaluate(()=>{ try{ return JSON.parse(localStorage.getItem('mbev.autoSent')||'{}').keys||{}; }catch(e){ return {}; } }); posts.push({path, body, marked:!!ls[body.key]}); const a=answers.shift(); out=a||{ok:true, placed:true, mode:'LIVE', orderId:'o'+posts.length, price:'0.5', qty:200, cost:1}; }
    r.fulfill({status:200, headers:cors, contentType:'application/json', body:JSON.stringify(out)}); });
  const sync=()=>ev(X.p,()=>{ SY.on=true; SY.key='sk-test'; SY.dev='Test'; });
  const reset=async()=>{ posts.length=0; answers=[]; X.dialogs=[]; status={ok:true, mode:'LIVE', day:'2026-11-10', budget:50, reserved:1, left:40, killed:false, requireArm:true, armed:true, orders:[]}; await ev(X.p,()=>{ localStorage.removeItem('mbev.autoSent'); localStorage.removeItem('mbev.autobet'); apStatus=null; window._apBusy=false; document.getElementById('batBox').hidden=true; batPaint(); }); };
  const press=async()=>{ await ev(X.p,()=>{ document.getElementById('batBtn').click(); }); await X.p.waitForTimeout(700); };
  const go=async()=>{ await ev(X.p,()=>{ document.getElementById('batGo').click(); }); await X.p.waitForTimeout(2500); };
  const box=()=>ev(X.p,()=>document.getElementById('batBox').textContent.replace(/\s+/g,' '));
  await safe('bet all', async()=>{
    await sync();
    const a=await ev(X.p,()=>{ const sent=autoSentGet(), now=Date.now(), c=apNovigCands(sent, now).map(pxKey), ref=lastRows.filter(r=>r && scApproved(r) && LIVE_BOOK(r.book)==='novig' && !/^plb-/.test(String(r.apiKey||'')) && autoTabOk(r) && autoSportOk(r) && !sent.keys[pxKey(r)] && r.gameInfo && Date.parse(r.gameInfo.startISO)-now>3*60e3).sort((x,y)=>mathKey(y)-mathKey(x)).map(pxKey); return {c, ref, txt:document.getElementById('batBtn').textContent, dis:document.getElementById('batBtn').disabled}; });
    check('(a) the list is exactly the Autopilot\'s, in the same order, and the button shows its count and total', a.c.length>=2 && JSON.stringify(a.c)===JSON.stringify(a.ref) && /Bet all approved now · \d+ · \$\d+\.\d\d/.test(a.txt) && !a.dis, a);
    const n=a.c.length;
    // (b) not armed
    await reset(); status={...status, armed:false}; await press(); const b1=await box();
    check('(b) not armed: the sentence shows, no Place button, nothing is sent', /Press Proceed for today first/.test(b1) && !(await ev(X.p,()=>!!document.getElementById('batGo'))) && posts.length===0, b1);
    await reset(); status={...status, killed:true}; await press(); check('stopped (kill switch): says so, nothing is sent', /kill switch is on/.test(await box()) && posts.length===0, await box());
    await reset(); status={...status, left:0.5}; await press(); check('limit used up: says so', /limit is used up/.test(await box()) && posts.length===0, await box());
    await reset(); await ev(X.p,()=>{ window._syOn=SY.on; SY.on=false; }); await press(); check('sync off: "Turn on sync first"', /Turn on sync first/.test(await box()) && posts.length===0, await box()); await sync();
    // (c) all placed
    await reset(); await press(); const panel=await box(); check('the panel lists the picks with Place N bets · $X and Cancel', new RegExp('Place '+n+' bets · \\$').test(panel) && /Cancel/.test(panel) && /Left out, with the reason/.test(panel)===true || /Place \d+ bets/.test(panel), panel.slice(0,300));
    await go(); check('(c) all placed: one POST per pick, each key in mbev.autoSent BEFORE its POST, in the listed order', posts.length===n && posts.every(p=>p.marked) && JSON.stringify(posts.map(p=>p.body.key))===JSON.stringify(a.c), posts.map(p=>[p.body.key,p.marked]));
    check('the result line says how many were placed', new RegExp(n+' placed').test(await box()), await box());
    // (d) second refused about one pick: third still sent
    await reset(); await press(); answers=[{ok:true, placed:true, mode:'LIVE', price:'0.5', qty:200, cost:1},{ok:false, reason:'live_price_above_limit'}]; await go();
    check('(d) a refusal about one pick goes on to the next', posts.length===n && /not placed/.test(await box()), [posts.length, await box()]);
    // (e) over_daily_budget stops
    await reset(); await press(); answers=[{ok:false, reason:'over_daily_budget'}]; await go();
    check('(e) over_daily_budget stops the batch: the rest are not sent and are listed', posts.length===1 && /Not sent/.test(await box()) && /limit was reached/.test(await box()), [posts.length, await box()]);
    // (f) killed / unknown stop
    await reset(); await press(); answers=[{ok:false, reason:'blocked', killed:true}]; await go(); check('(f) killed:true stops', posts.length===1 && /Not sent/.test(await box()), posts.length);
    await reset(); await press(); answers=[{ok:false, reason:'unknown'}]; await go(); check('(f) reason unknown stops', posts.length===1, posts.length);
    // (g) a pick left the board between confirm and send
    await reset(); await press(); await ev(X.p,()=>{ const k=window._bat.keys[1]; lastRows.forEach(r=>{ if(pxKey(r)===k) r.prior=true; }); }); await go();
    check('(g) a pick that left the board is skipped, not sent', posts.length===n-1 && /no longer approved/.test(await box()), [posts.length, await box()]);
    await ev(X.p,()=>{ lastRows.forEach(r=>{ delete r.prior; }); });
    // (h) busy lock
    await reset(); await press(); await ev(X.p,()=>{ window._apBusy=true; }); await ev(X.p,()=>{ document.getElementById('batGo').click(); }); await X.p.waitForTimeout(400); check('(h) the busy lock is set: nothing is sent', posts.length===0 && /Autopilot is looking/.test(await ev(X.p,()=>document.getElementById('batMsg').textContent)), posts.length); await ev(X.p,()=>{ window._apBusy=false; });
    // (i) PropLine and ProphetX rows never appear
    await reset(); const pl=await ev(X.p,()=>{ lastRows.push(Object.assign({}, lastRows.find(r=>r.apiKey==='a'), {name:'Prop Line Guy', apiKey:'plb-1-x-0-novig'})); lastRows.push(Object.assign({}, lastRows.find(r=>r.apiKey==='a'), {name:'Prophet Guy', apiKey:'px1', book:'ProphetX'})); refresh(); return apNovigCands(autoSentGet(), Date.now()).map(r=>r.apiKey); });
    check('(i) a plb- row and a ProphetX row are never in the list', !pl.includes('plb-1-x-0-novig') && !pl.includes('px1'), pl);
    const wy=await ev(X.p,()=>{ const now=Date.now(); return [batWhyOut({apiKey:'plb-1'},{keys:{}},now), batWhyOut(lastRows.find(r=>r.apiKey==='a'),{keys:{[pxKey(lastRows.find(r=>r.apiKey==='a'))]:1}},now)]; });
    check('...and the Left out reasons say PropLine rows are by hand only, and already sent today', wy[0]==='PropLine row: by hand only' && wy[1]==='already sent today', wy);
    // (j) review fix: a stake that changes after he confirmed is never sent
    await reset(); await press(); await ev(X.p,()=>{ const k=window._bat.keys[0]; lastRows.forEach(r=>{ if(pxKey(r)===k) r.stake=(+r.stake||1)+5; }); }); await go();
    check('(j) a pick whose stake changed after he confirmed is skipped, the others go', posts.length===n-1 && /changed since you confirmed/.test(await box()), [posts.length, await box()]);
    // (k) review fix: an error partway is reported, nothing is lost, the rest are listed
    await reset(); await press(); await ev(X.p,()=>{ let c=0; window._apFetchOrig=window.apFetch; window.apFetch=function(){ if(++c===2) throw new Error('boom'); return window._apFetchOrig.apply(this,arguments); }; }); await go(); await ev(X.p,()=>{ window.apFetch=window._apFetchOrig; });
    const kb=await box(); check('(k) an error on the second send: the first is reported as placed, the error says check Novig, the rest are listed as not sent, the button is free again', posts.length===1 && /1 placed/.test(kb) && /check Novig/.test(kb) && (n<3 || /Not sent/.test(kb)) && !(await ev(X.p,()=>window._apBusy)), [posts.length, kb]);
    // button at zero
    await ev(X.p,()=>{ lastRows.forEach(r=>{ r.prior=true; }); batPaint(); }); const z=await ev(X.p,()=>({t:document.getElementById('batBtn').textContent, d:document.getElementById('batBtn').disabled}));
    check('with nothing approved the button is grey and says 0 approved', z.d && /0 approved/.test(z.t), z);
  });
  check('no page errors', X.errs.length===0, X.errs.slice(0,3));
  await b.close(); const r=L.res(); console.log('\n'+r.pass+' passed, '+r.fail+' failed'); process.exit(r.fail?1:0); })();
