// node tests/v5168-approved-guard-test.js — v5.168 (owner 2026-12-09: "if ITS NOT APPROVED, I NEED IT TO SAY, NOT APPROVED"; two days with no bets because the saved odds range was 0 to 0).
// Checks: every Board card says APPROVED or NOT APPROVED by the Autopilot's own test (scApproved); a stale card is grey with its reason; the red "none is approved because" line; an impossible odds range is never read, saved or sent; the Chrome form restore (back/forward) can no longer scramble the boxes; apWhyNot names the row's own reason. At 390, 1000, 1280 and 1960 px.
const path=require('path'); const L=require('./v527-jarvis-lib.js'); const {chromium,open,ev}=L;
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
const STALE=(r)=>({orig:{book:r.book,offeredProb:r.offeredProb,offeredRaw:r.offeredRaw},at:Date.now()-13*60e3});
(async()=>{ const b=await chromium.launch(); try{
  for(const W of [390,1000,1280,1960]){ const X=await open(b,W);
    const a=await ev(X.p,()=>{ const cs=[...document.querySelectorAll('#placeCards .sc-card')]; const bad=cs.filter(c=>{ const r=lastRows.find(x=>String(x.idx)===c.dataset.idx); return r && !r.prior && scApproved(r)!==c.classList.contains('sc-appr'); }).length; return {cards:cs.length, ok:cs.filter(c=>c.querySelector('.sc-ok')).length, na:cs.filter(c=>c.querySelector('.sc-na')).length, bad, note:(document.getElementById('noApprNote')||{hidden:true}).hidden}; });
    check(W+'px: every card carries APPROVED or NOT APPROVED and it equals scApproved', a.cards>0 && a.bad===0 && a.ok+a.na===a.cards, a);
    check(W+'px: with something approved the red "none is approved" line stays hidden', a.note===true, a);
    const s=await ev(X.p,(f)=>{ const st=eval('('+f+')'); (lastRows||[]).forEach(r=>{ if(r.pass&&r.stake>0) r.swap=st(r); }); render(lastRows,cfgRead()); const c=document.querySelector('#placeCards .sc-card'), n=document.getElementById('noApprNote'), why=c&&c.querySelector('.sc-na'); return {cls:c&&c.className, why:why&&why.textContent, note:n&&!n.hidden?n.textContent:null, wide:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth}; }, STALE.toString());
    check(W+'px: a price read 13 minutes ago is NOT APPROVED, grey, with its reason', /sc-notappr/.test(s.cls||'') && /NOT APPROVED/.test(s.why||'') && /price is old/.test(s.why||''), s);
    check(W+'px: when none is approved a red line says how many and why', /bets? clear your screens but none is APPROVED/.test(s.note||'') && /price is old/.test(s.note||''), s.note);
    check(W+'px: no sideways scroll', s.wide<=s.cw+1, [s.wide,s.cw]);
    await X.p.context().close(); }
  { const X=await open(b,1280);
    const d=await ev(X.p,()=>{ const set=(id,v)=>{ const e=document.getElementById(id); e.value=v; e.dispatchEvent(new Event('input',{bubbles:true})); }, leave=()=>['oMin','oMax'].forEach(i=>document.getElementById(i).dispatchEvent(new Event('change',{bubbles:true})));
      set('oMin','0'); set('oMax','0'); const typing={read:[cfgRead().oMin,cfgRead().oMax], boxes:[oMin.value,oMax.value]}; leave(); const g=cfgRead(), st=JSON.parse(localStorage.getItem('mbev.cfg')||'{}'), m=document.getElementById('oddsZ1');
      const o={read:[g.oMin,g.oMax], boxes:[oMin.value,oMax.value], saved:[st.oMin,st.oMax], sent:[caSettingsBody().oMin,caSettingsBody().oMax], note:m&&m.textContent};
      set('oMin','500'); set('oMax','-300'); o.typing=typing; set('oMin','500'); set('oMax','-300'); leave(); o.flipped={read:[cfgRead().oMin,cfgRead().oMax]}; set('oMin','100'); set('oMax','400'); leave(); o.dogs={read:[cfgRead().oMin,cfgRead().oMax]}; return o; });
    check('odds range typed as 0 to 0 is never read, saved or sent: -300 to 500 stays, with a red note', d.read.join()==='-300,500' && d.boxes.join()==='-300,500' && d.saved.join()==='-300,500' && d.sent.join()==='-300,500' && /which no odds can be in/.test(d.note||''), d);
    check('while typing, the boxes are left alone (0 and 0 stay on screen) but the app already uses -300 to 500', d.typing.read.join()==='-300,500' && d.typing.boxes.join()==='0,0', d.typing);
    check('a flipped range (500 to -300) is refused too; a real underdog range (100 to 400) is accepted', d.flipped.read.join()==='-300,500' && d.dogs.read.join()==='100,400', d);
    const w=await ev(X.p,()=>{ const mk=(pass,stake,flags)=>({pass,stake,flags:flags||[],gameInfo:{state:'pre',startISO:new Date(Date.now()+36e5).toISOString()}}); return {out:apWhyNot(mk(false,0,[['out','odds outside 0 to 0']])), floor:apWhyNot(mk(false,0,[]))}; });
    check('apWhyNot names the row\'s own reason, and says "under your floor" only when no screen names one', w.out==='odds outside 0 to 0' && w.floor==='under your floor', w);
    await X.p.context().close(); }
  { const src=require('fs').readFileSync(path.join(__dirname,'..','index.html'),'utf8'); const i=src.indexOf('<input '), j=src.indexOf('<script',i), mk=src.slice(i,j);
    const ids=['oMin','oMax','shrink','mWeight','bank','sMin','sMax','gameCapPct','mkPoly','mkNovig','mkKalshi'];
    check('the settings boxes are not refilled by the browser (autocomplete off): '+ids.join(', '), ids.every(id=>new RegExp('<input[^>]*autocomplete="off"[^>]*id="'+id+'"').test(mk)), ids.filter(id=>!new RegExp('<input[^>]*autocomplete="off"[^>]*id="'+id+'"').test(mk))); }
  { const X=await open(b,1280); const url=await X.p.url();
    await X.p.evaluate(()=>{ const set=(id,v)=>{ const e=document.getElementById(id); e.value=v; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true})); }; set('bank','500'); set('sMin','2.5'); });
    await X.p.goto('about:blank'); await X.p.goBack(); await X.p.waitForTimeout(1500);
    const r=await X.p.evaluate(()=>({o:[+oMin.value,+oMax.value], s:+shrink.value, w:+mWeight.value, g:+gameCapPct.value}));
    check('after leaving the page and coming Back, the odds range, haircut, weight and game cap are not scrambled', r.o[0]===-300 && r.o[1]===500 && r.s===0.5 && r.w===0.35 && r.g===2, r);
    await X.p.context().close(); }
}catch(e){ fail++; console.log('FAIL the test itself crashed → '+String(e&&e.stack||e).slice(0,500)); } finally{ await b.close(); }
console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
