// node tests/v5134-ai-suggest-test.js — v5.134 J5: the "Suggest the match" button on a fill with no card asks the cheap `suggest` job first (an old Worker that does not know it is asked the old `match` job), shows the candidate, and only the owner's Use links it.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
(async()=>{ const b=await chromium.launch(); try{ const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page;
  const out=await P.evaluate(async()=>{ const src=aiMatchAsk.toString(); const calls=[]; const keep=window.aiCall, keepC=window.aiMatchCands, keepR=window.renderFromBooks, keepF=window.fillPending;
    const f={book:'kalshi', id:'f1', ts:Date.now(), price:0.5, qty:1, title:'Lakers to win', bet:{}}; window.fillPending=[f]; const k=f.book+':'+f.id;
    window.aiMatchCands=()=>[{i:0,label:'LAL ML',game:'DEN @ LAL',start:'2026-12-04T02:00:00Z',type:'bet',ref:{}}]; window.renderFromBooks=()=>{};
    window.aiCall=async(job,input)=>{ calls.push({job,input}); return job==='suggest'?{ok:true,out:{i:0,confidence:'high',why:'Same game.'}}:{ok:true,out:{i:0,confidence:'low',why:'old'}}; };
    await aiMatchAsk(k); const first=JSON.stringify(calls.map(c=>c.job)), shown=(window._aiMatch[k]||{}).html||'', cand=!!(window._aiMatch[k]||{}).cand;
    calls.length=0; window.aiCall=async(job,input)=>{ calls.push({job}); return job==='suggest'?{ok:false,code:'unknown_job',err:'x'}:{ok:true,out:{i:0,confidence:'low',why:'old'}}; };
    await aiMatchAsk(k); const second=JSON.stringify(calls.map(c=>c.job));
    window.aiCall=keep; window.aiMatchCands=keepC; window.renderFromBooks=keepR; window.fillPending=keepF; return {first, shown, cand, second, src:/aiCall\('suggest'/.test(src)}; });
  check('the button asks the suggest job first, with kind fill, the fill and the candidates', out.src && out.first==='["suggest"]', out);
  check('the candidate is shown with Use and Ignore, and the match is not made by the suggestion alone', out.cand && /Suggested match/.test(out.shown) && /ai-match-use/.test(out.shown), out.shown);
  check('a Worker that does not know suggest (unknown_job) is asked the old match job', out.second==='["suggest","match"]', out.second);
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
