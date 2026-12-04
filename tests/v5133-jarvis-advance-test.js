// node tests/v5133-jarvis-advance-test.js [index.html] — v5.133 (owner 2026-12-03: "after i Autobet, i cant even X it, and have to wait and some other bets are waiting behind it"): a placed Auto bet marks the pick done and shows the next pick within 3 seconds; the X closes the pick shown (snoozes an unplaced one 30 minutes); a refused order leaves the pick open. A fake Worker, no real API.
const L=require('./v527-jarvis-lib.js'); const {chromium,check,open,ev,safe,pop,tick}=L;
(async()=>{ const b=await chromium.launch(); const X=await open(b,1280); let answer={status:200, body:{ok:true, placed:true, mode:'LIVE', orderId:'o1', price:'0.5', qty:200, cost:1, reservedAfter:1}}; const posts=[];
  X.p.on('dialog',d=>d.accept());
  await X.p.route(/api\.0xbeta\.dev\/live/,r=>{ const u=new URL(r.request().url()); let id='x'; try{ id=JSON.parse(u.searchParams.get('bets'))[0].id; }catch(e){}
    r.fulfill({contentType:'application/json',body:JSON.stringify({at:new Date().toISOString(),results:{[id]:{ok:true,price:0.54,ref:'11111111-1111-4111-8111-111111111111',outcome:'22222222-2222-4222-8222-222222222222',title:'CLE',at:new Date().toISOString()}}})}); });
  await X.p.route(/api\.0xbeta\.dev\/autobet/,r=>{ const q=r.request(); const cors={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST, GET, OPTIONS'};
    if(q.method()==='OPTIONS') return r.fulfill({status:204,headers:cors});
    posts.push(JSON.parse(q.postData()||'{}')); r.fulfill({status:answer.status, headers:cors, contentType:'application/json', body:JSON.stringify(answer.body)}); });
  const cur=()=>ev(X.p,()=>window._jvCur?window._jvCur.k:null);
  await safe('advance', async()=>{
    await ev(X.p,()=>{ localStorage.removeItem('mbev.jarvisRun'); window._jvRunMem=null; jvClose(true); window._jvWasOpen=false; });
    await tick(X.p); await pop(X.p); await ev(X.p,()=>{ SY.on=true; SY.key='sk-test-key'; SY.dev='Test'; });
    const k1=await cur(); check('a pick is showing with an X in its header', !!k1 && (await ev(X.p,()=>!!document.querySelector('#jvPop .jv-h .jv-x'))), k1);
    check('the X is at least 44 px to tap', (await ev(X.p,()=>{ const r=document.querySelector('#jvPop .jv-x').getBoundingClientRect(); return r.width>=43.5 && r.height>=43.5; })), 0);
    // refused: stays open, not done
    answer={status:200, body:{ok:false, reason:'live_price_above_limit'}}; await ev(X.p,()=>{ document.querySelector('#jvPop .jv-auto').click(); }); await X.p.waitForTimeout(3500);
    check('a refused order leaves the pick open and not done', (await cur())===k1 && !(await ev(X.p,(k)=>jvRun().done[k],k1)), [await cur(), k1]);
    // placed: done, next pick within 3 s
    answer={status:200, body:{ok:true, placed:true, mode:'LIVE', orderId:'o1', price:'0.5', qty:200, cost:1, reservedAfter:1}}; await ev(X.p,()=>{ document.querySelector('#jvPop .jv-auto').click(); }); await X.p.waitForTimeout(3300);
    const k2=await cur(), done=await ev(X.p,(k)=>jvRun().done[k],k1);
    check('placed: the pick is done and the next pick shows within 3 seconds', done===1 && k2 && k2!==k1, [done,k1,k2]);
    // X on an unplaced pick: snooze and the next pick (or none)
    const x=await ev(X.p,()=>{ const k=window._jvCur&&window._jvCur.k; document.querySelector('#jvPop .jv-x').click(); const R=jvRun(); return {k, sn:R.snooze[k], done:R.done[k]}; }); await X.p.waitForTimeout(300);
    check('X on an unplaced pick snoozes it about 30 minutes and moves on', x.k && x.sn>0 && !x.done && (await cur())!==x.k, [x, await cur()]);
    check('only the placed pick went to the Worker once; the X sent nothing', posts.length===2, posts.length);
  });
  check('no page errors', X.errs.length===0, X.errs.slice(0,3));
  await b.close(); const r=L.res(); console.log('\n'+r.pass+' passed, '+r.fail+' failed'); process.exit(r.fail?1:0); })();
