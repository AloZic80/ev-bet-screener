// node tests/v5114-plboard-test.js — v5.114 (owner 2026-12-01: PropLine rows for the books that do not Autobet, all sports): the Sources chip, the book boxes, one request per sport with the sync header, Bovada rows on the Board with Pinnacle's no-vig as the fair price, nothing placed.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','index.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,400))); };
const start=new Date(Date.now()+6*3600e3).toISOString();
const BOARD={ok:true,sport:'basketball_nba',books:['bovada'],games:[{id:'g1',home:'Boston Celtics',away:'New York Knicks',start,markets:[
  {kind:'h2h',line:null,fair:[0.60,0.40],pin:{dec:[1.65,2.4],at:null},books:{bovada:{dec:[1.80,2.10],at:new Date().toISOString(),link:'https://bovada.example/g1'}}},
  {kind:'totals',line:220.5,fair:[0.5,0.5],pin:{dec:[1.9,1.9],at:null},books:{bovada:{dec:[1.95,1.87],at:new Date().toISOString(),link:null}}},
  {kind:'spreads',line:-4.5,fair:[0.51,0.49],pin:{dec:[1.9,1.9],at:null},books:{bovada:{dec:[1.91,1.91],at:new Date().toISOString(),link:null}}}]}]};
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[], calls=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.route(/\/propline\/board/,r=>{ const u=new URL(r.request().url()); calls.push({sport:u.searchParams.get('sport'),books:u.searchParams.get('books'),sync:!!r.request().headers()['x-sync-key']}); const body=u.searchParams.get('sport')==='basketball_nba'?BOARD:{ok:true,sport:u.searchParams.get('sport'),games:[],skipped:{}}; r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(body)}); });
  await p.goto(FILE); await p.waitForTimeout(900);
  const rows=await p.evaluate((j)=>plbToRows(j),BOARD);
  check('a game becomes 2 moneyline, 2 total and 2 spread rows for Bovada (6)', rows.length===6 && rows.every(r=>r.book==='Bovada'), rows.length);
  const ml=rows.find(r=>r.kind==='moneyline'&&r.team==='Boston Celtics');
  check('the home moneyline row: price from Bovada (1.80 = about -125), fair = Pinnacle no-vig 60%, sharp flagged, game named away @ home', ml && Math.abs(ml.offeredProb-1/1.8)<1e-9 && ml.fairProb===0.6 && ml.mktSharp===true && ml.game==='New York Knicks @ Boston Celtics' && ml.sport==='NBA', ml);
  const sp=rows.filter(r=>r.kind==='spread').map(r=>r.market).sort();
  check('the spread rows carry the signed line for each team (-4.5 and +4.5)', JSON.stringify(sp)===JSON.stringify(['+4.5 Spread','-4.5 Spread']), sp);
  const tt=rows.filter(r=>r.kind==='total').map(r=>r.side+r.market).sort(); check('the total rows are Over and Under 220.5', JSON.stringify(tt)===JSON.stringify(['O220.5 Total','U220.5 Total']), tt);
  check('a started game gives no rows', (await p.evaluate(()=>plbToRows({sport:'tennis',games:[{id:'x',home:'A',away:'B',start:new Date(Date.now()-3600e3).toISOString(),markets:[{kind:'h2h',fair:[0.5,0.5],books:{bovada:{dec:[2,2]}}}]}]}).length))===0);
  check('the Sources bar has a PropLine books chip', await p.evaluate(()=>{ try{ paintSources(); }catch(e){} return !!document.querySelector('.src-chip[data-src="plboard"]'); }));
  await p.evaluate(()=>openPlBoard()); const boxes=await p.$$eval('.plbBk',els=>els.filter(e=>e.checked).map(e=>e.value));
  check('the default books are still the five (v5.128: Novig and ProphetX have boxes too, but start unchecked; Hard Rock has none)', JSON.stringify(boxes)===JSON.stringify(['bovada','heritage','betus','kalshi','polymarket_us']) && !!(await p.$('.plbBk[value="novig"]')) && !!(await p.$('.plbBk[value="prophetx"]')) && !(await p.$('.plbBk[value="hardrock"]')), boxes);
  await p.evaluate(()=>{ SY.key='abcdef'; }); await p.evaluate(()=>loadPlBoard()); await p.waitForTimeout(600);
  check('one request per sport (15), each with the books and the sync header', calls.length===15 && calls.every(c=>c.sync && c.books==='bovada,heritage,betus,kalshi,polymarket_us') && calls[0].sport==='basketball_nba', [calls.length,calls[0]]);
  const n=await p.evaluate(()=>lastRows.filter(r=>/^api:propline:/.test(r.src||'')).length); check('the rows are on the Board under their own source key', n===6, n);
  const msg=await p.textContent('#plbMsg'); check('the message says how many rows are on the Board and how many La Contadora would place', /✓ 6 rows on the Board, \d+ La Contadora would place/.test(msg), msg);
  const placed=await p.evaluate(()=>lastRows.filter(r=>/^api:propline:/.test(r.src||'')).every(r=>r.apiKey&&!r.placed)); check('nothing is placed or marked bet by loading', placed);
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
