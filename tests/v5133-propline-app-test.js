// node tests/v5133-propline-app-test.js — v5.133 (owner 2026-12-03, PropLine): the app reads the Worker's idle, burst and daily answers in plain words, keeps a book's resting size as a label (plSize), and works with an older Worker that sends none of them.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','index.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,500))); };
const start=new Date(Date.now()+6*3600e3).toISOString();
const GAME={id:'g1',home:'Boston Celtics',away:'New York Knicks',start,markets:[{kind:'h2h',line:null,fair:[0.60,0.40],pin:{dec:[1.65,2.4],at:null},books:{bovada:{dec:[1.80,2.10],at:new Date().toISOString(),link:null,size:[120.5,12]}, kalshi:{dec:[1.8,2.1],at:new Date().toISOString(),link:null}}}]};
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
  const seen={}; let mode='mixed';
  await p.route(/\/propline\/board/,r=>{ const u=new URL(r.request().url()), sp=u.searchParams.get('sport'); seen[sp]=(seen[sp]||0)+1; let body={ok:true,sport:sp,games:[],skipped:{}};
    if(mode==='mixed'){ if(sp==='basketball_nba') body={ok:true,sport:sp,games:[GAME],skipped:{}}; else if(sp==='hockey_nhl') body={ok:true,sport:sp,idle:true,why:'no_pinnacle_prices',games:[]}; else if(sp==='football_nfl') body=seen[sp]===1?{ok:false,code:'burst',retryAfter:1,error:'slow down'}:{ok:true,sport:sp,games:[],skipped:{}}; }
    if(mode==='daily'&&sp==='hockey_nhl') body={ok:false,code:'daily',retryAfter:null,error:'daily'};
    r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(body)}); });
  await p.goto(FILE); await p.waitForTimeout(900);
  await p.evaluate(()=>{ SY.key='abcdef'; openPlBoard(); }); await p.evaluate(()=>loadPlBoard()); await p.waitForTimeout(2500);
  const out=await p.evaluate(()=>document.getElementById('plbOut').textContent);
  check('an idle sport says "no games listed (no request spent)" and the loop goes on', /hockey nhl: no games listed \(no request spent\)/.test(out) && seen.football_nfl>=1 && seen.soccer_mls===1, [out, seen]);
  check('a burst answer waits and asks that sport once more (twice in all), then goes on', seen.football_nfl===2 && seen.baseball_mlb===1, seen);
  const rows=await p.evaluate(()=>lastRows.filter(r=>/^api:propline:/.test(r.src||'')));
  const bov=rows.find(r=>r.book==='Bovada'&&r.team==='Boston Celtics'), kal=rows.find(r=>r.book==='Kalshi'&&r.team==='Boston Celtics');
  check('the resting size becomes plSize on that side only (120.5 home); a book with no size has none', bov && bov.plSize===120.5 && kal && kal.plSize===undefined, [bov&&bov.plSize, kal&&kal.plSize]);
  const html=await p.evaluate(()=>[plSizeHtml({plSize:120.5}), plSizeHtml({plSize:12}), plSizeHtml({}), plSizeHtml({plSize:'x'})]);
  check('the card line says "About $121 offered" at $25 and over, "Thin" under $25, and nothing when absent', /About \$121 offered at this price/.test(html[0]) && /Thin: only about \$12 at this price/.test(html[1]) && html[2]==='' && html[3]==='', html);
  const keep=await p.evaluate(()=>slimRow({name:'x',plSize:50}).plSize); check('the saved board keeps plSize', keep===50, keep);
  const st=await p.evaluate(()=>{ const r=lastRows.find(x=>x.plSize>0); const before={pass:r.pass, stake:r.stake, actNet:r.actNet}; const c=cfgRead(); const r2=JSON.parse(JSON.stringify(r)); return before; });
  mode='daily'; for(const k of Object.keys(seen)) delete seen[k]; await p.evaluate(()=>loadPlBoard()); await p.waitForTimeout(1200);
  const d=await p.evaluate(()=>document.getElementById('plbOut').textContent);
  check('a daily answer stops the loop and says when it starts again', /daily limit is used up\. It starts again at 6:00 PM Central/.test(d) && !seen.soccer_mls && seen.basketball_nba===1, [d, seen]);
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
