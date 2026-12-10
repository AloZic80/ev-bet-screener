// node tests/v5168-place-btn-test.js — v5.168 (money; owner 2026-12-09: "i want a button to Press so it can do on its own").
// Checks: ▶ Place it for me is on APPROVED Novig cards only; one press and a confirm send ONE order request (POST /autobet) with the card's stake and OK up to, marked by hand (not the Worker's device); a card that stopped being approved sends nothing; Cancel sends nothing; at 390 and 1280 px with no sideways scroll.
const L=require('./v527-jarvis-lib.js'); const {chromium,open,ev}=L;
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); try{
  for(const W of [390,1280]){ const X=await open(b,W);
    const posts=[]; await X.p.route(/\/autobet$/,async rt=>{ const q=rt.request(); posts.push({body:JSON.parse(q.postData()||'{}'), dev:q.headers()['x-sync-device']||''}); rt.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({ok:true,placed:true,qty:5,price:0.5,cost:2.5})}); });
    let answer=true; X.p.on('dialog',d=>{ answer?d.accept():d.dismiss(); });
    const a=await ev(X.p,`(()=>{ SY.on=true; SY.key=SY.key||'k'; window.quoteFor=async()=>({ok:true,ref:'M1',outcome:'O1'}); render(lastRows,cfgRead()); const btns=[...document.querySelectorAll('#placeCards .sc-place')]; const bad=btns.filter(x=>{ const r=lastRows.find(y=>String(y.idx)===x.dataset.idx); return !(r && scApproved(r) && LIVE_BOOK(r.book)==='novig') || x.closest('#naDrawer'); }); const nv=lastRows.filter(r=>scApproved(r)&&LIVE_BOOK(r.book)==='novig'&&document.querySelector('#placeCards .sc-card[data-idx="'+r.idx+'"]')); return {n:btns.length, bad:bad.length, nv:nv.length, wide:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth}; })()`);
    check(W+'px: the button is on every approved Novig card on screen and on no other card', a.n>0 && a.n===a.nv && a.bad===0 && a.wide<=a.cw+1, a);
    answer=false; await X.p.click('#placeCards .sc-place'); await X.p.waitForTimeout(300);
    check(W+'px: Cancel in the confirm box sends nothing', posts.length===0, posts);
    answer=true; const want=await ev(X.p,`(()=>{ const x=document.querySelector('#placeCards .sc-place'), r=lastRows.find(y=>String(y.idx)===x.dataset.idx); return {stake:+r.stake, lim:jvMax(r)}; })()`);
    await X.p.click('#placeCards .sc-place'); await X.p.waitForTimeout(800);
    const said=await ev(X.p,`(document.querySelector('.sc-place-say')||{}).textContent||''`);
    check(W+'px: one press sends ONE order with the card stake and its OK up to, by hand (not the Worker device), and says it was placed', posts.length===1 && posts[0].body.stake===want.stake && posts[0].body.limit===want.lim && posts[0].dev!=='autopilot-worker' && /^Placed at Novig/.test(said), {posts, want, said});
    const s=await ev(X.p,`(async()=>{ const x=document.querySelector('#placeCards .sc-place'), r=lastRows.find(y=>String(y.idx)===x.dataset.idx); r.removed=true; x.disabled=false; x.click(); await new Promise(z=>setTimeout(z,300)); return (x.parentElement.querySelector('.sc-place-say')||{}).textContent||''; })()`);
    check(W+'px: a card that stopped being approved sends nothing and says so', posts.length===1 && /not APPROVED/.test(s), {n:posts.length, s});
    await X.p.context().close(); }
}catch(e){ fail++; console.log('FAIL crashed: '+(e&&e.stack||e)); } finally{ await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); } })();
