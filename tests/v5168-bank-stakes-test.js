// node tests/v5168-bank-stakes-test.js — v5.168 (money; owner 2026-12-09: "floor $1 and Ceiling $5" at a $500 bankroll, then "follow the bankroll").
// Checks: Largest bet = 1% and Smallest bet = 0.2% of the bankroll, nearest $0.50, never under $1; the two boxes cannot be typed in and follow the Bankroll box; a restored or saved box value is never used; the Worker copy follows too.
const L=require('./v527-jarvis-lib.js'); const {chromium,open,ev}=L;
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); try{
  const X=await open(b,1280);
  const t=await ev(X.p,()=>[100,250,500,800,1000,1234,2000,0].map(k=>{ const s=bankStakes(k); return [k,s.sMin,s.sMax]; }));
  const want=[[100,1,1],[250,1,2.5],[500,1,5],[800,1.5,8],[1000,2,10],[1234,2.5,12.5],[2000,4,20],[0,1,1]];
  check('the bankroll gives the floor and the ceiling: $500 → $1 to $5, $1,000 → $2 to $10, $2,000 → $4 to $20, never under $1', JSON.stringify(t)===JSON.stringify(want), t);
  const r=await ev(X.p,()=>{ const bk=document.getElementById('bank'); bk.value='500'; bk.dispatchEvent(new Event('input')); const a=[document.getElementById('sMin').value, document.getElementById('sMax').value];
    document.getElementById('sMin').value='9'; document.getElementById('sMax').value='99'; const c=cfgRead(), w=caSettingsBody();
    return {a, ro:document.getElementById('sMin').readOnly && document.getElementById('sMax').readOnly, cfg:[c.sMin,c.sMax], ca:[w.sMin,w.sMax]}; });
  check('typing a $500 bankroll shows $1.00 and $5.00 in the two boxes, which cannot be typed in', r.a[0]==='1.00' && r.a[1]==='5.00' && r.ro, r);
  check('a box changed behind the app (restore, old save) is ignored: the app and the Worker copy use $1 and $5', JSON.stringify(r.cfg)==='[1,5]' && JSON.stringify(r.ca)==='[1,5]', r);
  const k=await ev(X.p,()=>{ document.getElementById('bank').value='2000'; document.getElementById('bank').dispatchEvent(new Event('input')); const c=cfgRead(); return [c.sMin,c.sMax, kellyFor(c, 0.20, 0.5)]; });
  check('at $2,000 the stake is capped at $20, not the old box value', k[0]===4 && k[1]===20 && Math.abs(k[2]-20)<1e-9, k);
  await X.p.context().close();
}catch(e){ fail++; console.log('FAIL crashed: '+(e&&e.stack||e)); } finally{ await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); } })();
