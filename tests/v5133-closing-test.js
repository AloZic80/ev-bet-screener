// node tests/v5133-closing-test.js — v5.133 A11: Reports "Against Pinnacle’s close" (b.pclose beside the snap). Edge = fair × price − 1, before fees; bets with no reading are counted, never averaged in; clv(b), b.closing and snap are not touched; an old Worker (404) changes nothing.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); try{ const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page;
  const out=await P.evaluate(async()=>{ const save=logged.slice(), mk=(id,sys,o)=>Object.assign({id, name:'Team '+id, sport:'NBA', market:'Moneyline', side:'home', kind:'moneyline', book:'Novig', odds:'+100', stake:10, date:'2026-12-01', result:'win', snap:{cap:{system:sys}, act:0.5}, closing:'7|3'}, o||{});
    logged.length=0; logged.push(mk('a','handsfree',{pclose:{fair:0.55,lineType:'main',push:false,at:'x',minToStart:5}}), mk('b','handsfree',{pclose:{fair:0.45,lineType:'main',push:false,at:'x',minToStart:5}}), mk('c','autopilot',{pclose:{unread:'game not listed',at:'x'}}), mk('d','hand',{}), mk('e','hand',{pclose:{fair:0.6,lineType:'alt',push:false,at:'x',minToStart:4}}));
    const snap0=JSON.stringify(logged.map(x=>x.snap)), cl0=logged.map(x=>x.closing).join(','), clv0=clv(logged[0]);
    const Sp={R:{lo:'2026-12-01',hi:'2026-12-01',lab:'Mon, Dec 1'}, L:logged.slice(), Rm:[]};
    const d=document.createElement('div'); d.innerHTML=pcloseHtml(Sp); const rows={}; d.querySelectorAll('tbody tr').forEach(tr=>{ rows[tr.cells[0].textContent.trim()]=[...tr.cells].map(c=>c.textContent.trim()); });
    const edge0=pcloseEdge(logged[0]), edgeNone=pcloseEdge(logged[3]), edgeUn=pcloseEdge(logged[2]);
    // arriving closes: matched by id or by the proven order number; a bet snap and closing are not touched
    logged[3].wsysBy='ORD9'; const n=pcloseApply([{id:'zzz',close:{fair:0.5}},{id:'x',orderId:'ORD9',close:{fair:0.52,lineType:'main',push:false,at:'t',minToStart:6}},{id:'nomatch',close:{fair:0.99}},{id:'a',close:{unread:'bad'}} ,{id:'junk',close:null}]);
    const after={n, d:logged[3].pclose, snapSame:JSON.stringify(logged.map(x=>x.snap))===snap0, closSame:logged.map(x=>x.closing).join(',')===cl0, clvSame:clv(logged[0])===clv0};
    // an old Worker (404): nothing changes, no throw
    window.SY=window.SY||{}; const keep=window.apFetch; let r404=null; try{ SY.on=true; SY.key='k'; _pcTry=0; window.apFetch=async()=>({status:404,j:null}); r404=await pcloseLoad(); }catch(e){ r404='threw '+e; } window.apFetch=keep;
    const text=d.textContent; logged.length=0; save.forEach(x=>logged.push(x)); return {rows, edge0, edgeNone, edgeUn, after, r404, text}; });
  const R=out.rows;
  check('fair 0.55 taken at +100 shows +10.0%', Math.abs(out.edge0-0.10)<1e-9, out.edge0);
  check('a bet with no reading, or an unread one, has no edge (null, never 0)', out.edgeNone===null && out.edgeUn===null, [out.edgeNone,out.edgeUn]);
  check('Hands-free: 2 with a reading, 1 beat it, average -0.0%… (+10% and -10%) shown', R['Hands-free (retired)'] && R['Hands-free (retired)'][1]==='2' && R['Hands-free (retired)'][2]==='1' && /0\.0%/.test(R['Hands-free (retired)'][3]), R['Hands-free (retired)']);   /* v5.172: the retired label */
  check('Autopilot: 0 readings, the unread one is counted with its reason', R['Autopilot'] && R['Autopilot'][1]==='0' && /1 not read \(game not listed\)/.test(R['Autopilot'][4]) && R['Autopilot'][3]==='—', R['Autopilot']);
  check('You, in total: 1 with a reading (+20.0%), the bet with no reading is not averaged in', R['You, in total'] && R['You, in total'][1]==='1' && R['You, in total'][2]==='1' && /\+20\.0%/.test(R['You, in total'][3]), R['You, in total']);
  check('the words: not the true closing price, before fees', /Not the true closing price/.test(out.text) && /before fees/.test(out.text), out.text.slice(0,200));
  check('a close is matched by the order number; unknown and empty ones are ignored (two applied)', out.after.n===2 && out.after.d && out.after.d.fair===0.52, out.after);
  check('snap, b.closing and clv(b) are unchanged by a close arriving', out.after.snapSame && out.after.closSame && out.after.clvSame, out.after);
  check('an old Worker (404) changes nothing and throws nothing', out.r404===0, out.r404);
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
