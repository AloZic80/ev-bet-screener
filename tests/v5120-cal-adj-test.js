// node tests/v5120-cal-adj-test.js — v5.120 (owner 2026-12-02: "put the missing days ... different color to separate"): the empty cells before the 1st and after the last day of the calendar month show the neighbouring month's days in a different, dimmer style, with their bets when they have any.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','index.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,400))); };
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.goto(FILE); await p.waitForTimeout(900);
  const r=await p.evaluate(()=>{ try{ document.querySelector('.tab[data-view="v-perf"]').click(); }catch(e){} calMonth='2026-12'; calView='grid'; try{ renderCal(); }catch(e){ return {err:String(e)}; }
    const cells=[...document.querySelectorAll('#calBody .cal-c, .cal-g .cal-c')]; const adj=cells.filter(c=>c.classList.contains('adj')).map(c=>(c.dataset.day||'')+':'+c.querySelector('.d').textContent); const own=cells.filter(c=>!c.classList.contains('adj')&&!c.classList.contains('blank')).length; return {adj, own, blanks:cells.filter(c=>c.classList.contains('blank')).length, total:cells.length}; });
  check('December 2026 (starts on a Tuesday, 31 days): Nov 29 and 30 before it and Jan 1 and 2 after it are drawn as neighbour-month cells', r.adj && JSON.stringify(r.adj)===JSON.stringify(['2026-11-29:29','2026-11-30:30','2027-01-01:1','2027-01-02:2']), r);
  check('the month itself keeps its 31 normal cells and no empty blank cells are left', r.own===31 && r.blanks===0 && r.total===35, r);
  const st=await p.evaluate(()=>{ const c=document.querySelector('.cal-c.adj'); const s=getComputedStyle(c); const o=document.querySelector('.cal-c:not(.adj):not(.blank)'); return {adjBorder:s.borderStyle, ownBorder:getComputedStyle(o).borderStyle, adjBg:s.backgroundColor, ownBg:getComputedStyle(o).backgroundColor}; });
  check('they look different from the month days (dashed border, no fill)', st.adjBorder==='dashed' && st.ownBorder!=='dashed' && st.adjBg!==st.ownBg, st);
  const q=await p.evaluate(()=>{ calMonth='2026-02'; renderCal(); const adj=[...document.querySelectorAll('.cal-c.adj')].map(c=>c.dataset.day); return adj; });
  check('February 2026 (starts on a Sunday, 28 days) needs no neighbour days', q.length===0, q);
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
