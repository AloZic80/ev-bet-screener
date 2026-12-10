// node tests/v5168-drawer-test.js — v5.168 (owner 2026-12-09: "this app is or was made to ONLY SHOW APPROVED").
// Checks: the Board's card list shows only APPROVED cards; every other one is in the closed grey "Not approved" drawer with its reason; the counts match what is listed; at 390, 1000, 1280 and 1960 px with no sideways scroll.
const L=require('./v527-jarvis-lib.js'); const {chromium,open,ev}=L;
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
const look=()=>{ const box=document.getElementById('placeCards'), d=document.getElementById('naDrawer');
  const out=[...box.querySelectorAll('.sc-card')].filter(c=>!c.closest('#naDrawer')), inn=d?[...d.querySelectorAll('.sc-card')]:[];
  const head=box.querySelector('.pc-head'), m=head?/Place these[^·]*· (\d+)/.exec(head.textContent):null, sm=d?/Not approved · (\d+)/.exec(d.querySelector('summary').textContent):null;
  return {out:out.length, outAppr:out.filter(c=>c.classList.contains('sc-appr')).length, inn:inn.length, innNa:inn.filter(c=>c.classList.contains('sc-notappr')&&/NOT APPROVED/.test(c.textContent)).length,
    open:d?d.open:null, innVisible:inn.filter(c=>c.checkVisibility()).length, headN:m?+m[1]:null, drawerN:sm?+sm[1]:null, wide:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth}; };
(async()=>{ const b=await chromium.launch(); try{
  for(const W of [390,1000,1280,1960]){ const X=await open(b,W);
    const a=await ev(X.p,`(${look})()`);
    check(W+'px: the card list shows only APPROVED cards, and its count matches', a.out>0 && a.out===a.outAppr && a.headN===a.out, a);
    const s=await ev(X.p,`(()=>{ const c=[...document.querySelectorAll('#placeCards .sc-card.sc-appr')][0], t=(lastRows||[]).find(r=>String(r.idx)===c.dataset.idx); t.swap={orig:{book:t.book,offeredProb:t.offeredProb,offeredRaw:t.offeredRaw},at:Date.now()-13*60e3}; render(lastRows,cfgRead()); return (${look})(); })()`);
    check(W+'px: a card whose price turns old leaves the list for the closed drawer, which says NOT APPROVED with its reason; both counts match', s.out===a.out-1 && s.inn===a.inn+1 && s.innNa===s.inn && s.open===false && s.innVisible===0 && s.drawerN===s.inn && (s.headN||0)===s.out, s);
    const o=await ev(X.p,`(()=>{ const d=document.getElementById('naDrawer'); d.open=true; d.dispatchEvent(new Event('toggle')); render(lastRows,cfgRead()); return (${look})(); })()`);
    check(W+'px: opened, the drawer shows its cards and stays open after a redraw; no sideways scroll', o.open===true && o.innVisible===o.inn && o.wide<=o.cw+1, o);
    await X.p.context().close(); }
}catch(e){ fail++; console.log('FAIL crashed: '+(e&&e.stack||e)); } finally{ await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); } })();
