// node tests/v5133-removed-dropdown-test.js — v5.133 (owner 2026-12-03: "Removed / Cancelled in Dropdown"): the Bet log's Removed / cancelled panel are drop-downs, closed by default, counts on the bar.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
const tag=(id)=>{ const m=html.match(new RegExp('<details[^>]*id="'+id+'"[^>]*>')); return m?m[0]:''; };
const inner=(id)=>{ const i=html.indexOf('id="'+id+'"'); const j=html.indexOf('</details>',i); return html.slice(i,j); };
(async()=>{ const b=await chromium.launch(); try{
  check('#removedFold: closed, total in the summary, body inside', /^<details/.test(tag('removedFold')) && !/\sopen[\s>]/.test(tag('removedFold')) && /<summary>[^]*id="removedTotal"[^]*<\/summary>/.test(inner('removedFold')) && /id="removedBody"/.test(inner('removedFold')), tag('removedFold'));
  const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page;
  // Removed / cancelled
  await P.evaluate(()=>{ document.querySelector('.tab[data-view="v-log"]').click(); removedBets.length=0; removedBets.push({id:'r1',name:'Gone One',stake:2,lost:0,removedAt:'2026-12-01T10:00:00Z',market:'x',book:'novig'},{id:'r2',name:'Gone Two',stake:3,lost:0,removedAt:'2026-12-01T11:00:00Z',market:'x',book:'novig'}); renderRemoved(); });
  const r1=await P.evaluate(()=>({open:document.getElementById('removedFold').open, tot:document.getElementById('removedTotal').textContent, vis:document.getElementById('removedBody').checkVisibility({contentVisibilityAuto:true})}));
  check('closed bar reads "2 bets · lost $0.00 cancelling" and the rows are hidden', !r1.open && /2 bets · lost \$0\.00 cancelling/.test(r1.tot) && !r1.vis, r1);
  await P.click('#removedFold>summary'); await P.waitForTimeout(150);
  await P.evaluate(()=>{ document.querySelector('#removedBody button.rm-forget').click(); });
  const r2=await P.evaluate(()=>({open:document.getElementById('removedFold').open, n:removedBets.length, tot:document.getElementById('removedTotal').textContent}));
  check('after "forget" on an open list it is still open and the count is 1', r2.open && r2.n===1 && /1 bet ·/.test(r2.tot), r2);
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
