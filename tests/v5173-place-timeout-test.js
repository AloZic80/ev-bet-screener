// node tests/v5173-place-timeout-test.js [index.html] — v5.173 (money path, review of v5.172): ▶ Place it for me gets a time limit on each request.
// (a) Novig's price read never answers: after the limit nothing is sent to /autobet, the card says Not placed, the in-flight lock SC_SENDING is let go and the button comes back on.
// (b) the order request never answers: after the limit the lock is let go, the card says it may have been placed (never "refused"), and the button stays off ("Sent, no answer") until the next sync.
// (c) after Placed, a redraw keeps the button off and reading "Placed" until the next read of your fills (window._fillOkAt), then it is back. (d) no page errors.
// (e) a fills read that started before the press does not release the hold (the read's START time counts).
// The limit is SC_TO_MS (10 s in the app); the test sets it to 700 ms so it runs quickly.
const L=require('./v527-jarvis-lib.js'); const {chromium,open,ev}=L;
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
(async()=>{ const b=await chromium.launch(); try{
  const X=await open(b,1280); const P=X.p; const errs=[]; P.on('pageerror',e=>errs.push(String(e)));
  const posts=[]; let hangLive=false, hangOrder=false, answer={ok:true,placed:true,qty:5,price:0.5,cost:2.5};
  await P.route(/\/autobet$/,async rt=>{ const q=rt.request(); posts.push(JSON.parse(q.postData()||'{}')); if(hangOrder) return; rt.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(answer)}); });
  await P.route(/\/live\?/,async rt=>{ if(hangLive) return; const u=new URL(rt.request().url()); let bets=[]; try{ bets=JSON.parse(u.searchParams.get('bets')||'[]'); }catch(e){} const R={}; bets.forEach(d=>{ R[d.id]={ok:true, src:'novig', price:0.6, ref:'M1', outcome:'O1', at:new Date().toISOString(), fetchedAt:new Date().toISOString(), ageMs:0}; });
    rt.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({at:new Date().toISOString(), results:R})}); });
  P.on('dialog',d=>d.accept());
  const setup=await ev(P,`(()=>{ SY.on=true; SY.key=SY.key||'k'; try{ SC_TO_MS=700; }catch(e){} render(lastRows,cfgRead()); const x=document.querySelector('#placeCards .sc-place'); if(!x) return null; window._pk=x.dataset.pck; return {pk:x.dataset.pck, to:(typeof SC_TO_MS!=='undefined')?SC_TO_MS:null}; })()`);
  check('setup: an approved Novig card with ▶ Place it for me, and the time limit SC_TO_MS exists (set to 700 ms here)', !!(setup && setup.pk) && setup.to===700, setup);
  const live=`(()=>{ let f=null; document.querySelectorAll('.sc-place').forEach(x=>{ if(!f && x.dataset.pck===window._pk) f=x; }); return f; })()`;
  const st=`(()=>{ const x=${live}; return x?{say:((x.parentElement.querySelector('.sc-place-say')||{}).textContent||''), off:x.disabled, txt:x.textContent.trim(), lock:(typeof SC_SENDING!=='undefined')?SC_SENDING.size:-1}:null; })()`;

  /* (a) the price read hangs */
  hangLive=true; const n0=posts.length;
  await ev(P,`(()=>{ render(lastRows,cfgRead()); ${live}.click(); return 1; })()`); await P.waitForTimeout(250);
  const a0=await ev(P,st);
  check('(a) setup: while the price read is out, the lock holds the pick', a0 && a0.lock===1 && /Sending/.test(a0.say), a0);
  await P.waitForTimeout(1400);
  const a1=await ev(P,st);
  check('(a) Novig gives no price within the limit: nothing is sent to /autobet', posts.length===n0, posts.length-n0);
  check('(a) … the lock SC_SENDING is let go and the button is back on', a1 && a1.lock===0 && a1.off===false, a1);
  check('(a) … and the card says Not placed, no price in time', a1 && /^Not placed: /.test(a1.say) && /no price/i.test(a1.say), a1);
  hangLive=false;

  /* (b) the order request hangs */
  hangOrder=true; const n1=posts.length;
  await ev(P,`(()=>{ render(lastRows,cfgRead()); ${live}.click(); return 1; })()`); await P.waitForTimeout(1800);
  const b1=await ev(P,st);
  check('(b) the order request went out once', posts.length===n1+1, posts.length-n1);
  check('(b) no answer within the limit: the lock SC_SENDING is let go', b1 && b1.lock===0, b1);
  check('(b) … the card says it may have been placed (not "Not placed"), and the button stays off', b1 && /may have been placed/.test(b1.say) && !/^Not placed/.test(b1.say) && b1.off===true, b1);
  const b2=await ev(P,`(()=>{ render(lastRows,cfgRead()); return ${st}; })()`);
  check('(b) a redraw keeps it off ("Sent, no answer") until the next sync', b2 && b2.off===true && /Sent, no answer/.test(b2.txt), b2);
  hangOrder=false;
  const b3=await ev(P,`(()=>{ window._fillOkStart=Date.now()+1; render(lastRows,cfgRead()); return ${st}; })()`);
  check('(b) after the next sync the button is back on', b3 && b3.off===false && /Place it for me/.test(b3.txt), b3);

  /* (c) Placed holds until the next sync */
  const n2=posts.length;
  await ev(P,`(()=>{ render(lastRows,cfgRead()); ${live}.click(); return 1; })()`); await P.waitForTimeout(900);
  const c1=await ev(P,st);
  check('(c) Placed: the order went out and the card says Placed at Novig', posts.length===n2+1 && c1 && /^Placed at Novig/.test(c1.say) && c1.lock===0, {n:posts.length-n2, c1});
  const c2=await ev(P,`(()=>{ render(lastRows,cfgRead()); return ${st}; })()`);
  check('(c) after a redraw the button stays off and reads "Placed" (it used to come back on)', c2 && c2.off===true && c2.txt==='Placed', c2);
  const c3=await ev(P,`(()=>{ window._fillOkStart=Date.now()+1; render(lastRows,cfgRead()); return ${st}; })()`);
  check('(c) after the next read of your fills it is back as ▶ Place it for me', c3 && c3.off===false && /Place it for me \$/.test(c3.txt), c3);
  /* (e) review: a fills read that started BEFORE the press but answers after it does not release the hold; the next read does */
  let fgate=null; await P.route(/\/mine\/fills/,async rt=>{ if(fgate) await fgate; rt.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({fills:[],settlements:[]})}); });
  let rel; fgate=new Promise(z=>rel=z);
  await ev(P,`(()=>{ window._fillOkStart=Date.now()+1; window._fillOkAt=0; render(lastRows,cfgRead()); window._fs1=syncFills(true); return 1; })()`); await P.waitForTimeout(300);
  await ev(P,`(()=>{ ${live}.click(); return 1; })()`); await P.waitForTimeout(900);
  rel(); fgate=null; await P.waitForTimeout(200); const e1=await ev(P,`(async()=>{ await window._fs1; render(lastRows,cfgRead()); return Object.assign(${st}, {okAt:window._fillOkAt>0}); })()`);
  check('(e) a fills read sent before the press, answered after it: the button still reads Placed', e1 && e1.okAt && e1.off===true && e1.txt==='Placed', e1);
  const e2=await ev(P,`(async()=>{ await new Promise(z=>setTimeout(z,20)); await syncFills(true); render(lastRows,cfgRead()); return ${st}; })()`);
  check('(e) the next fills read (started after the press) releases it', e2 && e2.off===false && /Place it for me \$/.test(e2.txt), e2);
  check('(d) no page errors', errs.length===0, errs.slice(0,3));
  await X.p.context().close();
}catch(e){ fail++; console.log('FAIL crashed: '+(e&&e.stack||e)); } finally{ await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); } })();
