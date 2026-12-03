// node tests/v5132-pinnacle-gap-test.js — v5.132 (owner 2026-12-03, "BUILD"): a new bet saves whether its market chance is Pinnacle's (snap.mktSharp); Reports > Automated only cuts results by the gap to that chance.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); try{ const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page;
  const out=await P.evaluate(()=>{ const save=logged.slice(), mk=(id,res,price,mkt,sharp,min)=>({id, name:'Player '+id, sport:'NBA', market:'Over 20.5 Points', side:'O', book:'Novig', odds:'+100', price, stake:2, kind:'prop', date:'2026-12-01', placedAt:'2026-12-01T18:00:00Z', start:'2026-12-01T23:00:00Z', result:res, snap:{act:0.55, actNet:0.04, at:'2026-12-01T18:00:00Z', market:mkt, mktSharp:sharp, cap:{system:'autopilot', minToKick:min}}});
    logged.length=0; logged.push(mk('p1','win',0.50,0.51,true,20), mk('p2','loss',0.50,0.53,true,90), mk('p3','win',0.50,0.56,true,200), mk('p4','loss',0.50,0.48,true,500), mk('c1','win',0.50,0.52,false,20), mk('o1','loss',0.50,undefined,undefined,20));
    const h=autoOnlyHtml(); logged.length=0; save.forEach(x=>logged.push(x));
    const n0=logged.length; addToLog({name:'Z Test', sport:'NBA', market:'Over 1.5 Shots', book:'Novig', offeredRaw:'+100', fairRaw:'+100', gross:1, net:0.02, stake:1, mktProb:0.52, fairProb:0.55, mktSharp:true, offeredProb:0.5, gameDay:'2026-12-03', src:'manual'}); const a=logged[logged.length-1];
    addToLog({name:'Z Test2', sport:'NBA', market:'Over 1.5 Shots', book:'Novig', offeredRaw:'+100', fairRaw:'+100', gross:1, net:0.02, stake:1, mktProb:0.52, fairProb:0.55, offeredProb:0.5, gameDay:'2026-12-03', src:'manual'}); const c=logged[logged.length-1];
    const r={a:a.snap.mktSharp, c:c.snap.mktSharp, hasKey:('mktSharp' in c.snap)}; logged.length=n0; return {h, r}; });
  check('a new bet from a Pinnacle-based row saves snap.mktSharp = true', out.r.a===true, out.r);
  check('a row with no flag saves nothing (not guessed)', out.r.c===undefined, out.r);
  check('Gap to Pinnacle counts only flagged-sharp bets: 4 of 6', /4 of 6<\/b> in this block/.test(out.h), out.h.slice(0,200));
  check('the gap bands show: under 0, 0 to 2, 2 to 4, 4+ points', /under 0 points/.test(out.h) && /0 to 2 points/.test(out.h) && /2 to 4 points/.test(out.h) && /4\+ points/.test(out.h));
  check('the market-chance table counts 5 of 6 and says 4 of them say which source', /5 of 6<\/b> bets have one/.test(out.h) && /5 of them also say which/.test(out.h), out.h.slice(0,200));
  check('minutes-to-kickoff, book and side cuts are there', /Minutes to kickoff when saved/.test(out.h) && />Book</.test(out.h) && />Side</.test(out.h));
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
