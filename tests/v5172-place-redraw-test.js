// node tests/v5172-place-redraw-test.js — v5.172 (money path, display and a guard that can only refuse): ▶ Place it for me after a Board redraw.
// While "await apSend(r)" runs, a redraw (duetPruneNow, a load, a timer) replaces the card. Before v5.172 "Placed" or "Not placed" was written into the old card, which is no longer on
// the page, and the redrawn button could be pressed again while the first order was still being sent. Checks: (1) with a slow order route and a redraw during the wait, "Placed" is on the
// card that is on the page and its button stays off; (2) a second press of the same pick during the wait sends nothing and says "Already sending this one."; (3) a refused order, with a
// redraw during the wait, says "Not placed" on the live card and leaves its button on; (4) the refusals before the confirm still refuse and send nothing; (5) no page errors.
const L=require('./v527-jarvis-lib.js'); const {chromium,open,ev}=L;
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
(async()=>{ const b=await chromium.launch(); try{
  const X=await open(b,1280); const P=X.p; const errs=[]; P.on('pageerror',e=>errs.push(String(e)));
  const posts=[]; let gate=null, answer={ok:true,placed:true,qty:5,price:0.5,cost:2.5};
  await P.route(/\/autobet$/,async rt=>{ const q=rt.request(); posts.push(JSON.parse(q.postData()||'{}')); if(gate) await gate.p; rt.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(answer)}); });
  const hold=()=>{ let r; const p=new Promise(z=>r=z); gate={p, go:()=>{ r(); }}; return gate; };
  P.on('dialog',d=>d.accept());
  const setup=await ev(P,`(()=>{ SY.on=true; SY.key=SY.key||'k'; window.quoteFor=async()=>({ok:true,ref:'M1',outcome:'O1'}); render(lastRows,cfgRead()); const x=document.querySelector('#placeCards .sc-place'); if(!x) return null; window._pk=x.dataset.pck; window._b0=x; return {pk:x.dataset.pck, n:document.querySelectorAll('#placeCards .sc-place').length}; })()`);
  check('setup: an approved Novig card with ▶ Place it for me is on the Board', !!(setup && setup.pk), setup);
  const live=`(()=>{ let f=null; document.querySelectorAll('.sc-place').forEach(x=>{ if(!f && x.dataset.pck===window._pk) f=x; }); return f; })()`;
  const liveSay=`(()=>{ const x=${live}; return x?{say:((x.parentElement.querySelector('.sc-place-say')||{}).textContent||''), off:x.disabled, same:x===window._b0}:null; })()`;

  /* ---------- (1): a slow placed order and a redraw during the wait ---------- */
  const g1=hold();
  await P.click('#placeCards .sc-place'); await P.waitForTimeout(400);
  const mid=await ev(P,`(()=>{ render(lastRows,cfgRead()); const x=${live}; return {oldGone:!window._b0.isConnected, liveIsNew:!!x && x!==window._b0}; })()`);
  check('(1) setup: the order request is out and waiting, and the redraw replaced the card', posts.length===1 && mid.oldGone && mid.liveIsNew, {posts:posts.length, mid});
  g1.go(); gate=null; await P.waitForTimeout(800);
  const after=await ev(P,liveSay);
  check('(1) "Placed at Novig" is written on the card that is on the page, and its button is off', after && /^Placed at Novig: \$/.test(after.say) && after.off===true && after.same===false, after);

  /* ---------- (2): a second press of the same pick while the first is being sent ---------- */
  const synced=()=>ev(P,`(()=>{ window._fillOkStart=Date.now()+1; return 1; })()`);   /* v5.173: Placed holds the button until the next read of your fills; each scenario below starts after one */
  await synced();
  const g2=hold(), n2=posts.length;
  await ev(P,`(()=>{ render(lastRows,cfgRead()); window._b0=${live}; window._b0.click(); return 1; })()`); await P.waitForTimeout(400);
  await ev(P,`(()=>{ render(lastRows,cfgRead()); const x=${live}; x.disabled=false; x.click(); return 1; })()`); await P.waitForTimeout(400);
  const second=await ev(P,liveSay);
  check('(2) a second press of the same pick while the first is being sent sends nothing and says "Already sending this one."', posts.length===n2+1 && second && /Already sending this one\./.test(second.say), {posts:posts.length-n2, second});
  g2.go(); gate=null; await P.waitForTimeout(800);
  check('(2) the order was sent once, and the live card then says Placed', posts.length===n2+1 && /^Placed at Novig/.test((await ev(P,liveSay)).say), posts.length-n2);

  /* ---------- (3): a refused order with a redraw during the wait ---------- */
  await synced();
  answer={ok:true, placed:false, reason:'price_moved'}; const g3=hold();
  await ev(P,`(()=>{ render(lastRows,cfgRead()); window._b0=${live}; window._b0.click(); return 1; })()`); await P.waitForTimeout(400);
  await ev(P,`(()=>{ render(lastRows,cfgRead()); const x=${live}; x.disabled=true; return 1; })()`);   /* the redrawn button as if it had been switched off while sending */
  g3.go(); gate=null; await P.waitForTimeout(800);
  const ref=await ev(P,liveSay);
  check('(3) a refused order says "Not placed" on the live card and switches its button back on', posts.length===n2+2 && ref && /^Not placed: /.test(ref.say) && ref.off===false && ref.same===false, {posts:posts.length, ref});
  const again=await ev(P,`(async()=>{ const x=${live}; x.click(); await new Promise(z=>setTimeout(z,500)); return 1; })()`);
  check('(3) after a refusal the same pick can be pressed again (the key was let go)', posts.length===n2+3, posts.length-n2);
  answer={ok:true,placed:true,qty:5,price:0.5,cost:2.5};

  /* ---------- (4): the refusals before the confirm still refuse ---------- */
  await synced();
  const n0=posts.length;
  const notAp=await ev(P,`(async()=>{ render(lastRows,cfgRead()); const x=${live}, r=lastRows.find(y=>String(y.idx)===x.dataset.idx); r.removed=true; x.click(); await new Promise(z=>setTimeout(z,300)); const s=(x.parentElement.querySelector('.sc-place-say')||{}).textContent||''; r.removed=false; return s; })()`);
  check('(4) a card that stopped being approved sends nothing and says so', posts.length===n0 && /not APPROVED/.test(notAp), {n:posts.length-n0, notAp});
  const noSync=await ev(P,`(async()=>{ render(lastRows,cfgRead()); const on=SY.on; SY.on=false; const x=${live}; x.click(); await new Promise(z=>setTimeout(z,300)); SY.on=on; return (x.parentElement.querySelector('.sc-place-say')||{}).textContent||''; })()`);
  check('(4) with sync off it sends nothing and says to turn on sync', posts.length===n0 && /turn on sync first/.test(noSync), {n:posts.length-n0, noSync});
  const old=await ev(P,`(async()=>{ render(lastRows,cfgRead()); const x=${live}, r=lastRows.find(y=>String(y.idx)===x.dataset.idx), sv=r.loadedAt; r.loadedAt=new Date(Date.now()-4*3600e3).toISOString(); const was=caLoadAt(r); x.click(); await new Promise(z=>setTimeout(z,300)); r.loadedAt=sv; return {s:(x.parentElement.querySelector('.sc-place-say')||{}).textContent||'', age:Date.now()-was}; })()`);
  check('(4) a Board loaded over 3 hours ago sends nothing and says so', posts.length===n0 && (old.age<=10800000 || /more than 3 hours ago/.test(old.s)), {n:posts.length-n0, old});
  const gone=await ev(P,`(async()=>{ render(lastRows,cfgRead()); const x=${live}; x.dataset.pck='not-this-pick'; x.click(); await new Promise(z=>setTimeout(z,300)); return 1; })()`);
  check('(4) a button whose pick key no longer matches its row sends nothing', posts.length===n0, posts.length-n0);
  check('(5) no page errors', errs.length===0, errs.slice(0,3));
  await X.p.context().close();
}catch(e){ fail++; console.log('FAIL crashed: '+(e&&e.stack||e)); } finally{ await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); } })();
