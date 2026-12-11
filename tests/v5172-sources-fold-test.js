// node tests/v5172-sources-fold-test.js — v5.172 (owner 2026-12-10: "if i dont touch an API on the Sources, where the bottom Bar is, remove it. If i get any, then leave.").
// The sources bar keeps a source's chip while he pressed it (chip or its Load) in the last 7 days, or it gave the Board rows in the last 7 days, or the Board holds its rows now.
// BettingPros and the Worker-calls chip always stay (other code reads them). Every other chip is drawn, still working, inside ONE closed "More sources (N)".
// Nothing is switched off: only where a chip is drawn. A broken saved value draws every chip on the bar as before. Saved key: mbev.srcSeen = {id:{press:ms, rows:ms}}.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const SRC=[{id:'bettingpros',name:'BettingPros',key:true,loads:true},{id:'pinnacle',name:'Pinnacle',key:true,loads:true},{id:'sgo',name:'SportsGameOdds',key:true,loads:true},
  {id:'sbapi',name:'Sportsbook API',key:true,loads:true},{id:'oddsapi',name:'The Odds API',key:true,loads:true}];
(async()=>{ const b=await chromium.launch(); const errs=[]; try{
  const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page; P.on('pageerror',e=>errs.push(String(e)));
  /* draw the bar with a given saved value and a given Board; returns what is on the bar and what is folded */
  const draw=(seen, boardSrcs)=>P.evaluate(({seen, boardSrcs, SRC})=>{
    if(seen===undefined) localStorage.removeItem('mbev.srcSeen'); else localStorage.setItem('mbev.srcSeen', typeof seen==='string'?seen:JSON.stringify(seen));
    srcInfo=SRC; const base=lastRows.filter(r=>r.name); lastRows=boardSrcs.map((s,i)=>Object.assign({}, base[i%base.length], {src:s}));
    paintSources(); const bar=document.getElementById('srcBar'), more=bar.querySelector('details.src-more');
    const ids=els=>[...els].map(c=>c.dataset.src);
    return {bar:ids(bar.querySelectorAll(':scope > .src-chip')), folded:more?ids(more.querySelectorAll('.src-chip')):[], all:ids(bar.querySelectorAll('.src-chip')),
      nMore:bar.querySelectorAll('details.src-more').length, open:more?more.open:null, sum:more?more.querySelector('summary').textContent.trim():'',
      wkOnBar:!!bar.querySelector(':scope > .src-chip.wk'), bpOnBar:!!bar.querySelector(':scope > .src-chip[data-src="bettingpros"]')}; }, {seen, boardSrcs, SRC});
  const ALL=['bettingpros','pinnacle','sgo','sbapi','oddsapi','oddspapi','plboard','worker'];
  const same=(a,b)=>JSON.stringify([...a].sort())===JSON.stringify([...b].sort());

  /* (1) first run, no saved key: sources with rows on the Board stay, the others fold */
  let d=await draw(undefined, ['api:NBA:props','api:sgo:NBA','api:sgo:NBA']);
  check('(1) no saved key: BettingPros, SportsGameOdds (rows on the Board) and the Worker chip stay on the bar', same(d.bar,['bettingpros','sgo','worker']), d);
  check('(1) the others fold into ONE closed "More sources (N)"', d.nMore===1 && d.open===false && same(d.folded,['pinnacle','sbapi','oddsapi','oddspapi','plboard']), d);
  check('(1) "More sources (N)": N matches the chips inside ('+d.folded.length+')', d.sum==='More sources ('+d.folded.length+')', d.sum);
  check('(1) nothing is deleted: every chip is still in #srcBar', same(d.all, ALL), d.all);
  /* (1b) a board with no rows at all: BettingPros and the Worker chip still stay */
  d=await draw(undefined, []);
  check('(1b) empty Board, no saved key: only BettingPros and the Worker chip stay', same(d.bar,['bettingpros','worker']) && d.bpOnBar && d.wkOnBar && d.sum==='More sources (6)', d);

  /* (2) a press brings a source back at the next draw */
  await P.evaluate(()=>{ const d=document.querySelector('#srcBar details.src-more'); d.open=true; });
  await P.click('#srcBar details.src-more .src-chip[data-src="oddsapi"]'); await P.waitForTimeout(250);
  const seenNow=await P.evaluate(()=>JSON.parse(localStorage.getItem('mbev.srcSeen')||'{}')); const pNow=()=>P.evaluate(()=>Date.now());   /* the practice page runs on its own clock */
  check('(2) pressing a folded chip still opens its panel', await P.evaluate(()=>{ const pn=document.getElementById('srcPanel'); return pn.style.display==='block' && pn.dataset.src==='oddsapi'; }), null);
  check('(2) the press is saved in mbev.srcSeen (oddsapi.press within the last minute)', seenNow.oddsapi && (await pNow())-seenNow.oddsapi.press<60e3, seenNow);
  d=await P.evaluate(()=>{ paintSources(); const bar=document.getElementById('srcBar'); return {bar:[...bar.querySelectorAll(':scope > .src-chip')].map(c=>c.dataset.src), sum:(bar.querySelector('details.src-more summary')||{}).textContent}; });
  check('(2) at the next draw The Odds API is back on the bar', d.bar.includes('oddsapi') && /More sources \(5\)/.test(d.sum), d);
  /* a Load button press counts too */
  await P.evaluate(()=>{ localStorage.removeItem('mbev.srcSeen'); });
  await P.evaluate(()=>{ const d=document.querySelector('#srcBar details.src-more'); if(d) d.open=true; });
  await P.click('#srcBar .src-chip[data-src="sbapi"]'); await P.waitForTimeout(250);
  await P.click('#sbLoad'); await P.waitForTimeout(400);
  const s2=await P.evaluate(()=>JSON.parse(localStorage.getItem('mbev.srcSeen')||'{}'));
  check('(2) the Sportsbook API Load button counts as a press', s2.sbapi && (await pNow())-s2.sbapi.press<60e3, s2);

  /* (3) rows that arrive are recorded (mergeRows) */
  const s3=await P.evaluate(()=>{ localStorage.removeItem('mbev.srcSeen'); const base=lastRows.filter(r=>r.name)[0]||{name:'X'}; mergeRows('api:oddspapi:NFL:x',[Object.assign({},base,{name:'Rows Test'})]); mergeRows('api:propline:NBA',[]); return JSON.parse(localStorage.getItem('mbev.srcSeen')||'{}'); });
  check('(3) a load that gives rows marks that source (OddsPapi), an empty load marks nothing (PropLine)', s3.oddspapi && (await pNow())-s3.oddspapi.rows<60e3 && !s3.plboard, s3);

  /* (4) 8 days later with no rows: folds again; 6 days: stays */
  const T0=await pNow(), ago=dd=>T0-dd*864e5;
  d=await draw({oddsapi:{press:ago(8)}, sgo:{rows:ago(8)}, sbapi:{press:ago(6)}, pinnacle:{rows:ago(1)}}, ['api:NBA:props']);
  check('(4) pressed 8 days ago and rows 8 days ago, none on the Board now: folded again (oddsapi, sgo)', d.folded.includes('oddsapi') && d.folded.includes('sgo') && !d.bar.includes('oddsapi') && !d.bar.includes('sgo'), d);
  check('(4) pressed 6 days ago, rows 1 day ago: stay on the bar (sbapi, pinnacle)', d.bar.includes('sbapi') && d.bar.includes('pinnacle'), d);
  check('(4) count matches: "More sources ('+d.folded.length+')"', d.sum==='More sources ('+d.folded.length+')' && same(d.all, ALL), d);
  d=await draw({sgo:{press:ago(30)}}, ['api:sgo:NFL']);
  check('(4) an old press but rows on the Board now: stays', d.bar.includes('sgo'), d);

  /* (5) a broken saved value draws every chip on the bar, as before */
  for(const bad of ['{not json', '"text"', '[1,2]', 'null']){
    d=await draw(bad, []);
    check('(5) broken saved value '+bad+': every chip on the bar, no fold', d.nMore===0 && same(d.bar, ALL), d);
  }
  const s5=await P.evaluate(()=>{ localStorage.setItem('mbev.srcSeen','{not json'); let ok=true; try{ srcSeenMark('sgo','press'); }catch(e){ ok=false; } return ok; });
  check('(5) a press with a broken saved value does not throw', s5, s5);
  /* storage that throws: still draws every chip */
  d=await P.evaluate(()=>{ const g=Storage.prototype.getItem; Storage.prototype.getItem=function(k){ if(k==='mbev.srcSeen') throw new Error('blocked'); return g.call(this,k); };
    try{ srcInfo=[{id:'bettingpros',name:'BettingPros',key:true},{id:'sgo',name:'SportsGameOdds',key:true}]; lastRows=[]; paintSources(); const bar=document.getElementById('srcBar');
      return {bar:[...bar.querySelectorAll(':scope > .src-chip')].map(c=>c.dataset.src), nMore:bar.querySelectorAll('details').length}; } finally { Storage.prototype.getItem=g; } });
  check('(5) storage that throws: every chip on the bar', d.nMore===0 && same(d.bar,['bettingpros','sgo','oddspapi','plboard','worker']), d);

  /* (6) the dock line still reads the BettingPros and Worker chips */
  d=await draw(undefined, []);
  const dock=await P.evaluate(()=>({bp:(document.querySelector('#srcBar .src-chip[data-src="bettingpros"] small')||{}).textContent||'', wk:(document.querySelector('#srcBar .src-chip.wk small')||{}).textContent||''}));
  check('(6) the BettingPros and Worker chips the dock reads are on the bar with their numbers', d.bpOnBar && d.wkOnBar && dock.wk.length>0, dock);
  /* (7) an open fold stays open across a redraw */
  await P.evaluate(()=>{ document.querySelector('#srcBar details.src-more').open=true; paintSources(); });
  check('(7) an open "More sources" stays open when the bar is drawn again', await P.evaluate(()=>document.querySelector('#srcBar details.src-more').open), null);
  check('no page errors', errs.length===0, errs);
} catch(e){ fail++; console.log('FAIL crashed: '+(e.stack||e)); } finally { await b.close(); }
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
