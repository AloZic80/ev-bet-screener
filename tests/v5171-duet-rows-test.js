// node tests/v5171-duet-rows-test.js — v5.171 (owner 2026-12-10: "let our screener put the amounts on the bets, if it passes"; "if it passes, and we havent bet on it on Novig, then go for it").
// The rows the owner's browsing agent reads from the BettingPros site (format duet-rows-1) are pasted in Paste a board and Run board. The reader decides nothing: each good row goes
// through apiRowToInternal (the converter the BettingPros API rows use) and is judged by La Contadora like any API row.
// (1) a good paste gets the SAME pass, stake, OK up to and conservative EV as the same numbers loaded from a fake /props answer; (2) the market chance is the Worker's rule;
// (3) every whole-paste refusal and row refusal says why; (4) hostile text never reaches the page; (5) first-party wins at paste time and when the API row arrives later;
// (6) rows read over 3 hours ago are gone after a reload; (7) with automatic sending on, an approved Novig row read from the site is sent (ap true, src api:duet:NBA:<paste id>, load time = read time),
// a row already bet is not, and a PropLine row is still not marked; (8) the two old page formats read as before; (9) More shows Paste a board at 390 and 1280 px.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8').replace(/("bk_(?:assists|rebounds)": \{[^}]*"novig": \[)\]/g, '$1"TEST_FIXTURE_CODE"]');   /* v5.173 review: only a stat with a Novig market code is marked for an order; the fixture's Assists and Rebounds rows get a test code so these Board checks still reach the order path */
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
/* Worker's market chance (prop-bet-api src/index.js), written out again here independently */
const wImp=o=>o>0?100/(o+100):Math.abs(o)/(Math.abs(o)+100);
const wMkt=(a,b)=>{ if(a==null||b==null) return null; const x=wImp(a), y=wImp(b), s=x+y; return (x>0&&y>0&&s>0.98&&s<1.25)?+(x/s).toFixed(4):null; };
const ROWS=[   /* GS @ LAL is a pre-game NBA game in the practice ESPN fixtures (00:30 UTC the next day) */
  {player:'Duet Alpha', team:'LAL', game:'GS @ LAL', market:'Points', line:24.5, side:'over', book:'Novig', odds:-102, prob:0.58, consensus_odds:-130, consensus_other_odds:110, consensus_line:24.5, consensus_other_line:24.5, proj:26.1},
  {player:'Duet Bravo', team:'GS', game:'GS @ LAL', market:'Rebounds', line:7.5, side:'under', book:'DraftKings', odds:-110, prob:0.56, consensus_odds:-125, consensus_other_odds:105, consensus_line:7.5, consensus_other_line:7.5, proj:6.8},
  {player:'Duet Charlie', team:'LAL', game:'GS @ LAL', market:'Assists', line:5.5, side:'over', book:'Novig', odds:105, prob:0.55}];   /* no consensus: model only */
const asProps=rows=>({date:'x', sport:'NBA', count:rows.length, source_count:rows.length, debug:{}, props:rows.map((x,i)=>({key:null, player:x.player, team:x.team||null, game:x.game, game_alt:x.game.split(' @ ').reverse().join(' @ '), market:x.market, side:x.side, line:x.line, odds:x.odds, book:x.book, prob:x.prob, consensus_odds:x.consensus_odds!=null?x.consensus_odds:null, consensus_other_odds:x.consensus_other_odds!=null?x.consensus_other_odds:null, mkt_prob:wMkt(x.consensus_odds!=null?x.consensus_odds:null, x.consensus_other_odds!=null?x.consensus_other_odds:null), proj:x.proj!=null?x.proj:null, ev:null, ev_model:'market'}))});
(async()=>{ const b=await chromium.launch(); const errs=[]; try{
  const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page; P.on('pageerror',e=>errs.push(String(e)));
  let PROPS=asProps(ROWS), propsHits=0;
  await P.route(/\/props\?/, r=>{ const nba=/[?&]sport=NBA(&|$)/.test(r.request().url()); if(nba) propsHits++; r.fulfill({status:200, contentType:'application/json', headers:{'access-control-allow-origin':'*'}, body:JSON.stringify(nba?PROPS:asProps([]))}); });   /* only the NBA load gets the rows */
  const paste=async(obj)=>P.evaluate(async(t)=>{ const tb=document.querySelector('.tab[data-view="v-paste"]'); tb.click(); document.getElementById('input').value=t; document.getElementById('run').click(); await new Promise(r=>setTimeout(r,700)); return {diag:document.getElementById('diag').innerText.replace(/\s+/g,' '), view:(document.querySelector('.view.on')||{}).id||document.body.dataset.view}; }, typeof obj==='string'?obj:JSON.stringify(obj));
  const doc=(rows,o)=>Object.assign({format:'duet-rows-1', read_at:null, sport:'NBA', rows}, o||{});
  const nowIso=async(ms)=>P.evaluate(m=>new Date(Date.now()+m).toISOString(), ms||0);
  const snap=()=>P.evaluate(async()=>{ await attachGameInfo(lastRows); const c=cfgRead(); audit(lastRows,c);   /* the games first: a per-game cap needs them */ return lastRows.filter(r=>/^Duet /.test(r.name)).map(r=>({name:r.name, src:r.src, pass:!!r.pass, stake:r.stake, ok:jvMax(r), actNet:r.actNet!=null?+r.actNet.toFixed(6):null, actProb:r.actProb!=null?+r.actProb.toFixed(6):null, mktProb:r.mktProb, fairProb:r.fairProb, offeredRaw:r.offeredRaw, market:r.market, book:r.book, side:r.side, priceAt:r.priceAt, duet:!!r.duet})).sort((a,b)=>a.name<b.name?-1:1); });

  /* ---------- (1) + (5): paste, then the same numbers from the API ---------- */
  await P.evaluate(()=>{ lastRows=lastRows.filter(r=>r.src!=='api:NBA:props'); });   /* a load drops the earlier rows of its own source: start both runs from the same Board */
  const readAt=await nowIso(-60e3);
  const R1=await paste(doc(ROWS,{read_at:readAt}));
  const D=await snap();
  check('(1) a good paste puts the 3 rows on the Board, source api:duet:NBA:<paste id>, price time = the read time', D.length===3 && D.every(r=>/^api:duet:NBA:[a-z0-9]+$/.test(r.src) && r.duet && r.priceAt===readAt), D);
  check('(g) the message says how many rows were read and put on the Board, and the Board is shown', /Read 3 rows from the BettingPros site \(NBA\) · 3 put on the Board/.test(R1.diag) && R1.view==='v-board', R1);
  check('(f) the all-day cycle does not count these rows as BettingPros rows', await P.evaluate(()=>{ const n=ldcRowsOf('bettingpros').rows, m=lastRows.filter(r=>/^api:/.test(r.src||'') && !/^api:(propline|sbapi|duet):/.test(r.src||'')).length; return n===m; }), null);
  const L=await P.evaluate(async()=>{ window._loadAnyway='NBA'; const s=await loadApi(true,'NBA'); return {s, duetLeft:lastRows.filter(r=>/^api:duet:/.test(r.src||'')).length}; });
  const Dapi=await snap();
  check('(5) when the same bets arrive from the API, the rows read from the site are removed (first-party wins)', propsHits>=1 && L.duetLeft===0 && Dapi.length===3 && Dapi.every(r=>r.src==='api:NBA:props'), {L, Dapi, propsHits});
  const cmp=['pass','stake','ok','actNet','actProb','mktProb','fairProb','offeredRaw','market','book','side'];
  const diffs=[]; D.forEach((d,i)=>cmp.forEach(k=>{ if(JSON.stringify(d[k])!==JSON.stringify(Dapi[i]&&Dapi[i][k])) diffs.push([d.name,k,d[k],Dapi[i]&&Dapi[i][k]]); }));
  check('(1) each row read from the site gets the SAME pass, stake, OK up to, conservative chance and EV, market chance and price as the same numbers from the API', diffs.length===0 && D.some(r=>r.pass), {diffs, D});
  const R5=await paste(doc(ROWS,{read_at:await nowIso(-30e3)}));
  check('(5) pasted again while the API rows are on the Board: all 3 left out as already on the Board, and the API rows stay', /0 put on the Board/.test(R5.diag) && /3 already on the Board from an API load/.test(R5.diag) && (await snap()).map(r=>r.src).join()==='api:NBA:props,api:NBA:props,api:NBA:props', [R5.diag, await snap()]);

  /* ---------- (5b) v5.171 (review fix): first-party wins across spellings (accent, period, Jr.), at paste time, when the API row arrives later, and inside one paste ---------- */
  const F5=await P.evaluate(async(t)=>{ const mk=(name,odds,prob)=>({player:name, team:'LAL', game:'GS @ LAL', market:'Points', line:10.5, side:'over', book:'Novig', odds:odds, prob:prob});
    const api=(name,odds,prob)=>{ const r=apiRowToInternal(Object.assign(mk(name,odds,prob),{game_alt:'LAL @ GS', consensus_odds:null, consensus_other_odds:null, mkt_prob:null, proj:null, ev:null, ev_model:'market', key:null}),'NBA'); return r; };
    const fold=()=>lastRows.filter(r=>/^Fold /.test(r.name||''));
    const dg=()=>document.getElementById('diag').innerText.replace(/\s+/g,' ');
    mergeRows('api:NBA:foldtest', [api('Fold José Álvarez Jr.',-102,0.56)]);
    duetRun(JSON.stringify({format:'duet-rows-1', read_at:t, sport:'NBA', rows:[mk('Fold Jose Alvarez',-102,0.575)]}));
    const a={duet:fold().filter(isDuetRow).length, api:fold().filter(r=>!isDuetRow(r)).length, diag:dg()};
    lastRows=lastRows.filter(r=>r.src!=='api:NBA:foldtest');
    duetRun(JSON.stringify({format:'duet-rows-1', read_at:t, sport:'NBA', rows:[mk('Fold Jose Alvarez',-102,0.575)]}));
    const b0=fold().filter(isDuetRow).length;
    mergeRows('api:NBA:foldtest', [api('Fold José Álvarez Jr.',-108,0.56)]);   /* another price: only duetPrune can remove the pasted row */
    const b={before:b0, duet:fold().filter(isDuetRow).length, api:fold().filter(r=>!isDuetRow(r)).map(r=>r.offeredRaw)};
    lastRows=lastRows.filter(r=>!/^Fold /.test(r.name||''));
    const R=duetRead(JSON.stringify({format:'duet-rows-1', read_at:t, sport:'NBA', rows:[mk('Fold Renée Name Jr.',-102,0.57), mk('Fold Renee Name',-102,0.58)]}));
    return {a, b, c:{n:R.rows.length, out:R.out}}; }, await nowIso(-20e3));
  check('(5b) a pasted "Jose Alvarez" is left out while the API row "José Álvarez Jr." is on the Board', F5.a.duet===0 && F5.a.api===1 && /1 already on the Board from an API load/.test(F5.a.diag), F5.a);
  check('(5b) the pasted "Jose Alvarez" gives way when the API row "José Álvarez Jr." arrives at another price', F5.b.before===1 && F5.b.duet===0 && F5.b.api.join()==='-108', F5.b);
  check('(5b) "Renée Name Jr." and "Renee Name" in one paste count as the same bet twice', F5.c.n===1 && F5.c.out.dup===1, F5.c);

  /* ---------- (3b) v5.171 (review fix): a second paste of the same sport keeps the first; a paste with nothing kept changes nothing; a newer read of the same bet replaces the older one and says so ---------- */
  const F3=await P.evaluate(async(t)=>{ const mk=(name,odds)=>({player:name, team:'LAL', game:'GS @ LAL', market:'Points', line:12.5, side:'over', book:'Novig', odds:odds, prob:0.55});
    const many=(pre,n)=>Array.from({length:n},(_,i)=>mk(pre+' '+String.fromCharCode(65+(i%26))+String.fromCharCode(65+Math.floor(i/26)),-110));
    const n=()=>lastRows.filter(r=>/^Many /.test(r.name||'') && isDuetRow(r)).length, dg=()=>document.getElementById('diag').innerText.replace(/\s+/g,' '), run=rows=>duetRun(JSON.stringify({format:'duet-rows-1', read_at:t, sport:'NBA', rows}));
    run(many('Many First',300)); const a=n();
    run(many('Many Second',150)); const b=n();
    run([mk('Many Bad',99)]); const c=n(), cd=dg();
    run([mk('Many First AA',-120)]); const d=n(), dd=dg(), dOdds=lastRows.filter(r=>r.name==='Many First AA').map(r=>r.offeredRaw);
    lastRows=lastRows.filter(r=>!/^Many /.test(r.name||''));
    return {a,b,c,cd,d,dd,dOdds}; }, await nowIso(-20e3));
  check('(3b) a second paste of the same sport (150 rows) keeps the 300 rows of the first', F3.a===300 && F3.b===450, F3);
  check('(3b) a paste whose rows are all refused removes nothing from the Board', F3.c===450 && /0 put on the Board/.test(F3.cd) && !/replaced/.test(F3.cd), F3);
  check('(3b) a newer read of a bet already pasted replaces the older one (one row, the new price) and the message says so', F3.d===450 && F3.dOdds.join()==='-120' && /1 earlier read of the same bet replaced/.test(F3.dd), F3);

  /* ---------- (5c) v5.171 (review fix): first-party wins when the API row arrives at ANOTHER price (mergeRows' same-price rule cannot remove the pasted row; only duetPrune can) ---------- */
  await P.evaluate(()=>{ lastRows=lastRows.filter(r=>r.src!=='api:NBA:props' && !/^Duet /.test(r.name||'')); });
  await paste(doc([ROWS[0]],{read_at:await nowIso(-60e3)}));
  const c5b=await P.evaluate(()=>lastRows.filter(r=>r.name==='Duet Alpha' && isDuetRow(r)).map(r=>r.offeredRaw));
  PROPS=asProps([Object.assign({},ROWS[0],{odds:-108, prob:0.575})]);
  const C5=await P.evaluate(async()=>{ window._loadAnyway='NBA'; await loadApi(true,'NBA'); await attachGameInfo(lastRows); localStorage.setItem('mbev.autoSend','1'); const c=cfgRead(); audit(lastRows,c);
    const al=lastRows.filter(r=>r.name==='Duet Alpha'); al.forEach(r=>{ r._apQ={ref:'NV-'+r.name, outcome:'out-1'}; r._apQAt=Date.now(); });
    const B=caPicksBody(), txt=al.length?jvPickTxt(al[0]):null, picks=B.picks.filter(p=>p.name===txt).map(p=>({src:p.src, ap:p.ap, stake:p.stake}));
    localStorage.removeItem('mbev.autoSend');
    return {rows:al.map(r=>({src:r.src, odds:r.offeredRaw})), picks}; });
  PROPS=asProps(ROWS);
  check('(5c) the pasted -102 row gives way when the API sends the same bet at -108: only the API row is left, and any pick for it comes from the API row', c5b.join()==='-102' && C5.rows.length===1 && C5.rows[0].src==='api:NBA:props' && C5.rows[0].odds==='-108' && C5.picks.every(p=>p.src==='api:NBA:props'), {c5b, C5});
  await P.evaluate(()=>{ lastRows=lastRows.filter(r=>!/^Duet /.test(r.name||'')); });

  /* ---------- (2): the market chance ---------- */
  const T2=await P.evaluate(()=>{ const pairs=[[-130,110],[-110,-110],[100,100],[-105,-105],[-200,170],[-300,250],[150,-170],[-108,null],[null,-108],[null,null]];
    /* sums 0.97, 0.99, 1.24 and 1.26 built from odds whose implied chances are exact */
    const toAm=p=>p>=0.5?-Math.round(100*p/(1-p)):Math.round(100*(1-p)/p);
    return {pairs:pairs.map(x=>[x[0],x[1],duetMkt(x[0],x[1])]), sums:[[0.485,0.485],[0.495,0.495],[0.62,0.62],[0.63,0.63]].map(([a,c])=>{ const o1=toAm(a), o2=toAm(c); return [o1,o2,duetImp(o1)+duetImp(o2),duetMkt(o1,o2)]; })}; });
  const badPairs=T2.pairs.filter(x=>x[2]!==wMkt(x[0],x[1])), badSums=T2.sums.filter(x=>x[3]!==wMkt(x[0],x[1]));
  check('(2) the market chance equals the Worker rule on a table of consensus pairs, a missing side gives none', badPairs.length===0 && T2.pairs.slice(-3).every(x=>x[2]===null), {badPairs, T2});
  check('(2) a sum near 0.97 and 1.26 gives none, near 0.99 and 1.24 gives a chance (as the Worker)', badSums.length===0 && T2.sums[0][3]===null && T2.sums[1][3]!=null && T2.sums[2][3]!=null && T2.sums[3][3]===null && Math.abs(T2.sums[0][2]-0.97)<0.006 && Math.abs(T2.sums[3][2]-1.26)<0.006, T2.sums);
  const T2b=await P.evaluate(()=>{ const t=new Date(Date.now()-60e3).toISOString(); const R=duetRead(JSON.stringify({format:'duet-rows-1', read_at:t, sport:'NBA', rows:[{player:'Mkt Test', team:'LAL', game:'GS @ LAL', market:'Points', line:10.5, side:'over', book:'Novig', odds:-110, prob:0.6, consensus_odds:-120, mkt_prob:0.99}]})); return R.rows[0] && R.rows[0].mktProb; });
  check('(2) a mkt_prob given in the paste is ignored (one consensus side only: model only)', T2b===null, T2b);
  /* v5.171 (review fix, BLOCKER): the Worker computes a market chance only when both consensus sides are quoted at the offered line (src/index.js); a paste must say so with consensus_line and consensus_other_line */
  const T2c=await P.evaluate(()=>{ const t=new Date(Date.now()-60e3).toISOString(); const one=o=>{ const R=duetRead(JSON.stringify({format:'duet-rows-1', read_at:t, sport:'NBA', rows:[Object.assign({player:'Line Test', team:'LAL', game:'GS @ LAL', market:'Points', line:24.5, side:'over', book:'Novig', odds:-102, prob:0.58, consensus_odds:-130, consensus_other_odds:110}, o)]})); return R.rows[0] ? R.rows[0].mktProb : 'refused'; };
    return {none:one({}), other:one({consensus_line:23.5, consensus_other_line:23.5}), half:one({consensus_line:24.5}), mixed:one({consensus_line:24.5, consensus_other_line:25.5}), text:one({consensus_line:'24.5', consensus_other_line:'24.5'}), same:one({consensus_line:24.5, consensus_other_line:24.5})}; });
  check('(2) both consensus sides given but no consensus line, another line, one line only, or a line as text: no market chance (model only, as the Worker)', T2c.none===null && T2c.other===null && T2c.half===null && T2c.mixed===null && T2c.text===null, T2c);
  check('(2) both consensus sides at the offered line: the Worker rule', T2c.same===wMkt(-130,110) && T2c.same!=null, T2c);

  /* ---------- (3): refusals ---------- */
  const before=await P.evaluate(()=>lastRows.length);
  const whole=[
    ['not valid JSON', '{"format":"duet-rows-1", rows:[', /not valid JSON/],
    ['another format', JSON.stringify({format:'duet-rows-2', read_at:readAt, sport:'NBA', rows:ROWS}), /not in the duet-rows-1 format/],
    ['an unknown sport', JSON.stringify(doc(ROWS,{read_at:readAt, sport:'CRICKET'})), /sport is not one the app loads/],
    ['read_at missing', JSON.stringify(doc(ROWS,{read_at:undefined})), /missing or cannot be read/],
    ['read_at unreadable', JSON.stringify(doc(ROWS,{read_at:'yesterday-ish'})), /missing or cannot be read/],
    ['read_at 31 minutes old', JSON.stringify(doc(ROWS,{read_at:await nowIso(-31*60e3)})), /more than 30 minutes ago/],
    ['read_at 3 minutes in the future', JSON.stringify(doc(ROWS,{read_at:await nowIso(3*60e3)})), /in the future/],
    ['rows not a list', JSON.stringify(doc({a:1},{read_at:readAt})), /no rows/],
    ['rows empty', JSON.stringify(doc([],{read_at:readAt})), /no rows/],
    ['301 rows', JSON.stringify(doc(Array.from({length:301},(_,i)=>Object.assign({},ROWS[0],{player:'Many Rows '+i})),{read_at:readAt})), /More than 300 rows/]];
  for(const [n,t,re] of whole){ const r=await paste(t); const after=await P.evaluate(()=>lastRows.length); check('(3) whole paste refused, nothing on the Board: '+n, re.test(r.diag) && /Nothing put on the Board/.test(r.diag) && after===before, {diag:r.diag, before, after}); }
  const good=(o)=>Object.assign({player:'Row Check', team:'LAL', game:'GS @ LAL', market:'Steals', line:1.5, side:'over', book:'Novig', odds:120, prob:0.5}, o);
  const rowCases=[['player',{player:'X'}],['player',{player:''}],['game',{game:'GS at LAL'}],['game',{game:'gs @ lal'}],['market',{market:'Points;'}],['line',{line:'24.5'}],['line',{line:2001}],['line',{line:-1}],['side',{side:'Over'}],['book',{book:'MyBook'}],['book',{book:'PrizePicks'}],
    ['odds',{odds:-110.5}],['odds',{odds:99}],['odds',{odds:5001}],['odds',{odds:'-110'}],['prob',{prob:0.02}],['prob',{prob:0.98}],['prob',{prob:'0.5'}],['started',{start:'2026-01-01T00:00:00Z'}],['row','just text'],
    ['team',{team:undefined}],['team',{team:null}],['team',{team:'BOS'}],['team',{team:'lal'}],['team',{team:7}],['team',{team:'<b>LAL</b>'}],
    ['stat',{market:'1st Quarter Points'}],['stat',{market:'Points (1st Half)'}],['stat',{market:'Fantasy Points'}],['stat',{market:'Steals + Blocks'}],['stat',{market:'Pts+Rebs+Asts'}],['stat',{market:'3-Point Attempts'}],['stat',{market:'Alt Points'}],['stat',{market:'Goals'}],['stat',{market:'Moneyline'}]];   /* v5.171 (money, review fix 11): only a full-game player prop on the list of the sport */   /* v5.171 (money review, BLOCKER): team is required and must be one of the two codes of the game */
  const R3=await P.evaluate(([cases,t])=>{ const out=[]; for(const [why,o] of cases){ const row=typeof o==='string'?o:Object.assign({player:'Row Check', team:'LAL', game:'GS @ LAL', market:'Steals', line:1.5, side:'over', book:'Novig', odds:120, prob:0.5}, o); const R=duetRead(JSON.stringify({format:'duet-rows-1', read_at:t, sport:'NBA', rows:[row]})); out.push([why, R.ok, R.rows.length, JSON.stringify(R.out)]); } return out; }, [rowCases, readAt]);
  const bad3=R3.filter(([why,ok,n,out])=>!(ok && n===0 && JSON.parse(out)[why]===1));
  check('(3) each bad row is left out with its own reason (player, game, market, line, side, book, odds, chance, started, not a row, team missing or not in the game, market not on the list)', bad3.length===0, bad3);
  const R3b=await paste(doc([good({}), good({player:'Too Short X', odds:99}), good({player:'Started Row', start:'2020-01-01T00:00:00Z'}), good({})],{read_at:readAt}));
  check('(3) the message counts each reason in plain words', /Read 4 rows/.test(R3b.diag) && /1 put on the Board/.test(R3b.diag) && /1 odds not a whole number from 100 to 5000/.test(R3b.diag) && /1 the game has started/.test(R3b.diag) && /1 the same bet twice in the paste/.test(R3b.diag), R3b.diag);
  const R3c=await P.evaluate((t)=>{ const R=duetRead(JSON.stringify({format:'duet-rows-1', read_at:t, sport:'NBA', rows:[{player:'Optional Bad', team:'LAL', game:'GS @ LAL', market:'Points', line:10.5, side:'over', book:'novig', odds:110, prob:0.5, start:'not a time', proj:'x', consensus_odds:-110.5, consensus_other_odds:99999, url:'http://www.bettingpros.com/x'}]})); const r=R.rows[0]; return r?{team:r.team, book:r.book, proj:r.projValue, co:r.consOdds, cx:r.consOtherOdds, mkt:r.mktProb, url:r.duetUrl||null}:null; }, readAt);
  check('(3) bad optional fields are left out and the row kept: start, proj, consensus odds and a url off the BettingPros site; the book name is the app’s own (novig -> Novig); the team is kept', R3c && R3c.team==='LAL' && R3c.book==='Novig' && R3c.proj===null && R3c.co===null && R3c.cx===null && R3c.mkt===null && R3c.url===null, R3c);

  /* ---------- (4): hostile text ---------- */
  const H=['<img src=x onerror="window.__pwn=1">', "it'); window.__pwn=1; //", '<script>window.__pwn=1</script>', 'javascript:window.__pwn=1', 'A"><b id=pwnb>x</b>'];
  const hostRows=[]; H.forEach((h,i)=>{ ['player','game','market','book','side'].forEach(f=>hostRows.push(good({[f]:h, player:f==='player'?h:'Hostile '+String.fromCharCode(65+i)+f}))); hostRows.push(good({player:'Hostile Team '+String.fromCharCode(65+i), team:h})); hostRows.push(good({player:'Hostile Url '+String.fromCharCode(65+i), url:'https://www.bettingpros.com/'+h, start:h})); });   /* v5.171 (money review): a hostile team now refuses the row */
  const n0=await P.evaluate(()=>document.querySelectorAll('img,script,b#pwnb').length);
  const R4=await paste(doc(hostRows,{read_at:readAt}));
  const H4=await P.evaluate(()=>({pwn:window.__pwn||null, els:document.querySelectorAll('img,script,b#pwnb').length, onBoard:lastRows.filter(r=>/Hostile|onerror|script|javascript|pwn/i.test([r.name,r.game,r.market,r.book,r.team,r.duetUrl].join(' '))).map(r=>({name:r.name, team:r.team, url:r.duetUrl||null})), diag:document.getElementById('diag').innerHTML}));
  check('(4) hostile text in a required field (team included) refuses the row: none of the 30 reaches the Board', H4.onBoard.every(r=>/^Hostile Url /.test(r.name)) && H4.onBoard.length===5, H4.onBoard);
  check('(4) a hostile url or start is left out of the row (no url); the team is the checked code', H4.onBoard.every(r=>r.team==='LAL' && (r.url===null || (r.url.indexOf('https://www.bettingpros.com/')===0 && !/[<>"\'\s]/.test(r.url)))), H4.onBoard);
  check('(4) nothing ran and no element was made from the paste; the message holds no pasted text', H4.pwn===null && H4.els===n0 && !/onerror|script|pwn|javascript/i.test(H4.diag), {pwn:H4.pwn, els:H4.els, n0, diag:H4.diag});

  /* ---------- (7): the Autopilot list ---------- */
  await P.evaluate(()=>{ lastRows=lastRows.filter(r=>!/^Duet |^Row Check|^Hostile/.test(r.name||'')); });
  const readAt7=await nowIso(-45e3);
  await paste(doc([ROWS[0], Object.assign({},ROWS[2],{player:'Duet Delta', odds:-102, prob:0.58, consensus_odds:-130, consensus_other_odds:110, consensus_line:5.5, consensus_other_line:5.5}),
    {player:'Duet Echo', team:'GS', game:'GS @ LAL', market:'Blocks', line:1.5, side:'over', book:'Novig', odds:-102, prob:0.58, consensus_odds:-130, consensus_other_odds:110}],{read_at:readAt7}));   /* v5.171 (review fix): Echo gives both consensus sides but no consensus line */
  await P.waitForTimeout(800);
  const R7=await P.evaluate((ra)=>{ localStorage.setItem('mbev.autoSend','1'); const c=cfgRead(); audit(lastRows,c);
    const duet=lastRows.filter(r=>/^api:duet:/.test(r.src||'')); duet.forEach(r=>{ r._apQ={ref:'NV-'+r.name, outcome:'out-1'}; r._apQAt=Date.now(); });
    const a=duet.find(r=>r.name==='Duet Alpha'), d=duet.find(r=>r.name==='Duet Delta'), e=duet.find(r=>r.name==='Duet Echo');
    const st={a:{appr:scApproved(a), pass:a.pass, stake:a.stake, tab:autoTabOk(a), start:a.gameInfo&&a.gameInfo.startISO}, d:{appr:scApproved(d), prior:!!d.prior}, e:{mkt:e?e.mktProb:'missing', noMkt:e?!!e.noMkt:null, stake:e?e.stake:null}};
    const pl=Object.assign(JSON.parse(JSON.stringify(a)), {name:'Duet PropLine', apiKey:'plb-1-prop-0-novig', src:'api:propline:NBA'}); pl._apQ={ref:'NV-pl', outcome:'out-1'}; lastRows.push(pl);
    const find=(B,n)=>B.picks.find(p=>p.name===jvPickTxt(lastRows.find(r=>r.name===n)))||null;
    const B0=caPicksBody(), pa=find(B0,'Duet Alpha'), pd0=find(B0,'Duet Delta'), pe=find(B0,'Duet Echo'), pp=find(B0,'Duet PropLine');
    lastRows=lastRows.filter(r=>r!==pl);
    /* v5.171 (review fix): the already-bet match itself, not a prior set by hand. (a) the bet is in the Bet log */
    const n0=logged.length; addToLog(d);
    audit(lastRows,c); const priorLog=!!d.prior, pdLog=find(caPicksBody(),'Duet Delta');
    logged.splice(n0); try{ saveLog(); }catch(x){}
    /* (b) not in the Bet log, only a Novig fill read from the book */
    const F0=window._myFills; window._myFills=[{id:'t-fill-1', book:'novig', bet:{kind:'prop', sport:'NBA', player:'Duet Delta', statText:'Assists', line:5.5, side:d.side, start:d.gameInfo&&d.gameInfo.startISO}, price:0.5, cost:5}];   /* the shape a Novig fill takes (betMatches) */
    audit(lastRows,c); const priorFill=!!d.prior, pdFill=find(caPicksBody(),'Duet Delta');
    window._myFills=F0; audit(lastRows,c); localStorage.removeItem('mbev.autoSend');
    return {st, pa, pd0:pd0?{ap:pd0.ap}:null, pe:pe?{ap:pe.ap, stake:pe.stake}:null, priorLog, pdLog, priorFill, pdFill, pp:pp?{ap:pp.ap, src:pp.src}:null, ra:Date.parse(ra)}; }, readAt7);
  check('(7) the row read from the site is approved by La Contadora (pass, a stake, an allowed tab, a start time from ESPN)', R7.st.a.appr && R7.st.a.tab && !!R7.st.a.start, R7.st);
  check('(7) with automatic sending on, the approved Novig row read from the site is in the pick list with ap true, src api:duet:NBA and load time = the read time', !!R7.pa && R7.pa.ap===true && /^api:duet:NBA:/.test(R7.pa.src) && R7.pa.loadAt===R7.ra && R7.pa.ref==='NV-Duet Alpha' && R7.pa.stake>0 && R7.pa.okUpTo>0, R7.pa);
  check('(7) before it is bet, Duet Delta is approved and in the pick list with ap true (so the checks below are not empty)', R7.st.d.appr && !R7.st.d.prior && !!R7.pd0 && R7.pd0.ap===true, {st:R7.st.d, pd0:R7.pd0});
  check('(7) once the bet is in the Bet log, the already-bet match marks the row read from the site and it leaves the pick list', R7.priorLog && !R7.pdLog, {priorLog:R7.priorLog, pdLog:R7.pdLog});
  check('(7) once a Novig fill of the bet is read (not in the Bet log), the row read from the site is marked and leaves the pick list', R7.priorFill && !R7.pdFill, {priorFill:R7.priorFill, pdFill:R7.pdFill});
  check('(7) a row whose consensus has no line is model only (no market chance) and is not sent at a full stake', R7.st.e.mkt===null && R7.st.e.noMkt===true && !(R7.pe && R7.pe.ap===true && R7.pe.stake>R7.pa.stake/2), {e:R7.st.e, pe:R7.pe});
  check('(7) a PropLine row is still not marked for the Autopilot', !R7.pp || R7.pp.ap===false, R7.pp);
  const TG=await P.evaluate(async()=>{ const a=lastRows.find(r=>r.name==='Duet Alpha'); setMode(passFam(a)); const out={};
    for(const cards of ['1','0']){ localStorage.setItem('mbev.cards',cards); refresh(); await new Promise(r=>setTimeout(r,300)); out[cards]=[...document.querySelectorAll('.tag.t-duet')].map(x=>x.textContent); }
    localStorage.setItem('mbev.cards','1'); refresh(); return out; });
  check('(f) the card and the table row say "read from the BettingPros site" with the time read (Central)', ['1','0'].every(k=>TG[k].length>=1 && TG[k].length<=3 /* Alpha, Delta and Echo, each once */ && TG[k].every(x=>/^read from the BettingPros site · (Today|Yesterday) \d{1,2}:\d{2} [AP]M CT$/.test(x))), TG);

  /* ---------- (6): read over 3 hours ago: gone after a reload ---------- */
  const R6=await P.evaluate(()=>{ const old=new Date(Date.now()-3*3600e3-60e3).toISOString(); lastRows.filter(r=>r.name==='Duet Alpha').forEach(r=>{ r.priceAt=old; r.duetAt=old; }); autoSaveBoard(); const p=JSON.parse(lsPlain('mbev.board')); return {saved:p.rows.filter(r=>r.name==='Duet Alpha').length, src:(p.rows.find(r=>r.name==='Duet Alpha')||{}).src}; });
  await P.reload(); await P.waitForTimeout(2500);
  const R6b=await P.evaluate(()=>({alpha:lastRows.filter(r=>r.name==='Duet Alpha').length, delta:lastRows.filter(r=>r.name==='Duet Delta').length}));
  check('(6) a row read more than 3 hours ago is saved with its source, and is gone after a reload; a fresh one stays', R6.saved===1 && /^api:duet:NBA:/.test(R6.src||'') && R6b.alpha===0 && R6b.delta===1, {R6, R6b});

  /* ---------- (f): the bet saved from such a card keeps where it came from ---------- */
  const F=await P.evaluate(()=>{ const r=lastRows.find(x=>x.name==='Duet Delta'); const n=logged.length; addToLog(r); const L=logged[logged.length-1]; const out={siteRead:L.siteRead, srcType:L.srcType, snapSame:!!L.snap}; logged.splice(n); return out; });
  check('(f) the bet saved from a card read from the site keeps siteRead (the read time); srcType stays api', typeof F.siteRead==='string' && !isNaN(Date.parse(F.siteRead)) && F.srcType==='api', F);
  await A.ctx.close();

  /* ---------- (A) v5.171 (MONEY; owner 12/10 named Novig): a row read from the site is placed automatically at Novig only. At ProphetX and Polymarket it stays in the pick list for hand betting, never marked or sent; the same rows from the API path are marked as before ---------- */
  { const SA=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const PA=SA.page; PA.on('pageerror',e=>errs.push('A: '+String(e)));
    const RA=await PA.evaluate(async()=>{ const W=window, now=Date.now(), R={}, t=new Date(now-30e3).toISOString();   /* the page clock */
      W.scApproved=()=>true; W.autoTabOk=()=>true; W.autoSportOk=()=>true; localStorage.setItem('mbev.autoSend','1'); localStorage.setItem('mbev.autoSendPx','1');   /* the switches the code reads: Automatic sending (Novig and Polymarket) and the ProphetX box */
      const startISO=new Date(now+6*3600e3).toISOString(), etDay=new Date(Date.parse(startISO)).toLocaleDateString('en-CA',{timeZone:'America/New_York'}), SLUG='aec-nba-lal-bos-'+etDay;
      const gi={startISO, teams:[{ha:'away', abbr:'LAL', loc:'Los Angeles', nick:'Lakers', name:'Los Angeles Lakers'},{ha:'home', abbr:'BOS', loc:'Boston', nick:'Celtics', name:'Boston Celtics'}]};
      const pmQ=o=>({q:Object.assign({ok:true, src:'poly', price:0.45, ref:SLUG, title:'Lakers vs. Celtics'}, o||{}), at:Date.now()});
      let ix=0; const ml=o=>Object.assign({idx:900+(ix++), kind:'moneyline', name:'Los Angeles Lakers', team:'LAL', market:'Moneyline', side:'', game:'LAL @ BOS', sport:'NBA', book:'Novig', apiKey:'', src:'', stake:5, fairProb:0.58, mktProb:0.5, offeredProb:0.47, offeredRaw:'+113', actProb:0.528, actNet:0.06, net:0.06, pass:true, gameInfo:JSON.parse(JSON.stringify(gi))}, o||{});
      const body=rows=>{ lastRows=rows; return JSON.parse(JSON.stringify(caPicksBody())); };
      const DU='api:duet:NBA:t1', SRC={api:'api:NBA:props', duet:DU};
      for(const k of ['api','duet']){
        { const B=body([ml({book:'ProphetX', src:SRC[k]})]), p=B.picks.find(x=>/prophetx/i.test(x.book)); R['px_'+k]={inList:!!p, ap:p?p.ap:null, pxq:p?(p.pxq||''):null}; }
        { const B=body([ml({book:'Polymarket US', src:SRC[k], offeredProb:0.45, _apPmQ:pmQ()})]), p=B.picks.find(x=>x.src===SRC[k] && !/^pm\|/.test(x.key)); R['pm_'+k]={inList:!!p, pm:B.picks.filter(x=>/^pm\|/.test(x.key)).length}; }
        { const B=body([ml({book:'Novig', src:SRC[k], _apQ:{ref:'nv-mkt', outcome:'nv-out'}, _apQAt:now, _apPmQ:pmQ()})]), nv=B.picks.find(x=>x.book==='Novig'); R['nvpm_'+k]={nvAp:nv?nv.ap:null, pm:B.picks.filter(x=>/^pm\|/.test(x.key)).length}; } }
      /* the tab's own ProphetX send (autoTick0, when this tab is the sender) */
      { const sent=[]; W.apTabSends=true; W.apStatusLoad=async()=>({books:{autopilot:{prophetx:true}}, systems:{}}); W.apGate=()=>({ok:true}); W.pxProved=()=>true; W.acApplyCands=x=>({keep:x, held:[], done:[]}); W.apSendPx=async r=>{ sent.push(r.src); return {ok:true, j:{}}; };
        localStorage.setItem('mbev.autoSend','0');
        for(const k of ['duet','api']){ localStorage.removeItem('mbev.autoSent'); lastRows=[ml({book:'ProphetX', src:SRC[k]})]; const o=await autoTick0(); R['tab_'+k]=o.sent?'sent':(o.skip||o.error||'?'); }
        R.tabSent=sent; W.apTabSends=false; localStorage.setItem('mbev.autoSend','1'); }
      /* real pasted rows: Novig, ProphetX and Polymarket, read from the site and judged (approval held true here) */
      lastRows=[]; const mk=(n,bk)=>({player:n, team:'LAL', game:'GS @ LAL', market:'Points', line:20.5, side:'over', book:bk, odds:-102, prob:0.58, consensus_odds:-130, consensus_other_odds:110, consensus_line:20.5, consensus_other_line:20.5});
      duetRun(JSON.stringify({format:'duet-rows-1', read_at:t, sport:'NBA', rows:[mk('Duet Nv','Novig'), mk('Duet Px','ProphetX'), mk('Duet Pm','Polymarket US')]}));
      await attachGameInfo(lastRows); audit(lastRows, cfgRead()); lastRows.forEach(r=>{ r._apQ={ref:'NV-'+r.name, outcome:'out-1'}; r._apQAt=Date.now(); r._apPmQ=pmQ(); });
      { const B=JSON.parse(JSON.stringify(caPicksBody())), f=n=>{ const r=lastRows.find(x=>x.name===n); return r?B.picks.find(p=>p.key===pxKey(r))||null:null; };
        const nv=f('Duet Nv'), px=f('Duet Px'), pm=f('Duet Pm'); R.paste={n:lastRows.filter(isDuetRow).length, nv:nv&&{ap:nv.ap}, px:px&&{ap:px.ap, pxq:px.pxq||''}, pm:pm&&{ap:pm.ap}, pmRef:B.picks.filter(p=>/^pm\|/.test(p.key)).length}; }
      return R; });
    check('(A) API path unchanged: an approved ProphetX row is marked for the Worker (ap true, a pxq); a Polymarket US row and a Polymarket pick next to an approved Novig row are published (pm|)', RA.px_api.ap===true && !!RA.px_api.pxq && RA.pm_api.pm===1 && RA.nvpm_api.nvAp===true && RA.nvpm_api.pm===1, RA);
    check('(A) an approved ProphetX row read from the site is in the pick list but not marked (ap false, no pxq)', RA.px_duet.inList && RA.px_duet.ap===false && RA.px_duet.pxq==='', RA.px_duet);
    check('(A) an approved Polymarket US row read from the site is in the pick list but no Polymarket pick (pm|) is made for it', RA.pm_duet.inList && RA.pm_duet.pm===0, RA.pm_duet);
    check('(A) an approved Novig row read from the site stays ap true, and no Polymarket pick is added next to it', RA.nvpm_duet.nvAp===true && RA.nvpm_duet.pm===0, RA.nvpm_duet);
    check('(A) the tab’s own ProphetX send skips a row read from the site and still sends the API row', RA.tab_duet==='nothing new' && RA.tab_api==='sent' && RA.tabSent.join()==='api:NBA:props', {duet:RA.tab_duet, api:RA.tab_api, sent:RA.tabSent});
    check('(A) real pasted rows: Novig ap true; ProphetX in the list with no px and an empty pxq; Polymarket with no pm: pick', RA.paste.n===3 && RA.paste.nv && RA.paste.nv.ap===true && RA.paste.px && RA.paste.px.ap===false && RA.paste.px.pxq==='' && RA.paste.pm && RA.paste.pm.ap===false && RA.paste.pmRef===0, RA.paste);
    await SA.ctx.close(); }

  /* ---------- (B) v5.171: rows read from the site leave the Board 3 hours after the read even when nothing loads: the minute timer that publishes the pick list, the Autopilot list (apNovigCands: its timer and Bet all approved now) and Place it for me ---------- */
  { const SB=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const PB=SB.page; PB.on('pageerror',e=>errs.push('B: '+String(e)));
    const mkB=(n)=>({player:n, team:'LAL', game:'GS @ LAL', market:'Points', line:21.5, side:'over', book:'Novig', odds:-102, prob:0.58, consensus_odds:-130, consensus_other_odds:110, consensus_line:21.5, consensus_other_line:21.5});
    const pasteB=n=>PB.evaluate(r=>{ duetRun(JSON.stringify({format:'duet-rows-1', read_at:new Date().toISOString(), sport:'NBA', rows:[r]})); return lastRows.filter(isDuetRow).map(x=>x.name); }, mkB(n));
    await PB.evaluate(()=>{ window.scApproved=()=>true; window.autoTabOk=()=>true; window.autoSportOk=()=>true; localStorage.setItem('mbev.autoSend','1'); });   /* approval held true: the rows would be in the pick list */
    const b0=await pasteB('Duet Old');
    await PB.clock.fastForward('02:00');   /* 2 minutes later another read */
    const b1=await pasteB('Duet Young');
    const before=await PB.evaluate(()=>{ const B=caPicksBody(); return {board:lastRows.filter(isDuetRow).map(r=>r.name).sort(), picks:B.picks.filter(p=>/^api:duet:/.test(p.src)).length}; });
    await PB.clock.fastForward('02:59:00');   /* no reload: Old was read 3 h 01 min ago, Young 2 h 59 min ago; the minute timers run */
    await PB.waitForTimeout(300);
    const after=await PB.evaluate(()=>{ const B=caPicksBody(), sv=JSON.parse(lsPlain('mbev.board')||'{"rows":[]}'); return {board:lastRows.filter(isDuetRow).map(r=>r.name).sort(), picks:B.picks.filter(p=>/^api:duet:/.test(p.src)).map(p=>p.name), saved:(sv.rows||[]).filter(r=>/^Duet /.test(r.name||'')).map(r=>r.name).sort(), dom:/Duet Old/.test(document.getElementById('v-board') ? document.getElementById('v-board').innerText : document.body.innerText)}; });
    check('(B) before: both rows read from the site are on the Board and in the pick list', b0.join()==='Duet Old' && b1.length===2 && before.board.join()==='Duet Old,Duet Young' && before.picks===2, {b0, b1, before});
    check('(B) clock 3 h 01 min past the first read, no reload: after the minute timer it is gone from the Board, the pick list, the saved Board and the screen; the row read 2 h 59 min ago stays', after.board.join()==='Duet Young' && after.picks.length===1 && /Duet Young/.test(after.picks[0]) && after.saved.join()==='Duet Young' && !after.dom, after);
    const RB=await PB.evaluate(()=>{ const old=new Date(Date.now()-3*3600e3-60e3).toISOString(), age=n=>lastRows.filter(r=>r.name===n).forEach(r=>{ r.duetAt=old; r.priceAt=old; });
      const R={}; age('Duet Young'); const c=apNovigCands(autoSentGet(), Date.now()); R.cands={inList:c.some(r=>r.name==='Duet Young'), board:lastRows.filter(r=>r.name==='Duet Young').length, saved:(JSON.parse(lsPlain('mbev.board')||'{"rows":[]}').rows||[]).filter(r=>r.name==='Duet Young').length};
      return R; });
    check('(B) the Autopilot list (apNovigCands, used by its timer and Bet all approved now) removes a row read over 3 hours ago from the Board first, and saves the Board', !RB.cands.inList && RB.cands.board===0 && RB.cands.saved===0, RB);
    const b2=await pasteB('Duet Press');
    const RP=await PB.evaluate(async()=>{ const old=new Date(Date.now()-3*3600e3-60e3).toISOString(), r=lastRows.find(x=>x.name==='Duet Press'); r.duetAt=old; r.priceAt=old;
      const box=document.createElement('div'), bt=document.createElement('button'); bt.className='act sm sc-place'; bt.dataset.idx=String(r.idx); bt.dataset.pck=pxKey(r) /* as the card draws it */; box.appendChild(bt); document.body.appendChild(box);
      let asked=0; const keepC=window.confirm; window.confirm=()=>{ asked++; return false; }; bt.click(); await new Promise(z=>setTimeout(z,50)); window.confirm=keepC;
      const say=(box.querySelector('.sc-place-say')||{}).textContent||''; box.remove(); return {board:lastRows.filter(x=>x.name==='Duet Press').length, asked, say}; });
    check('(B) Place it for me on a row read over 3 hours ago: the row leaves the Board before any order is built, and nothing is sent', b2.indexOf('Duet Press')>=0 && RP.board===0 && RP.asked===0 && /^Not sent/.test(RP.say), RP);
    await SB.ctx.close(); }
  /* ---------- (G) v5.171 (money review, BLOCKER): Place it for me acts on the pressed row or on nothing. The prune at the press removes and renumbers rows, so the row is found first by its number AND its own pick key ---------- */
  { const SG=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const PG=SG.page; PG.on('pageerror',e=>errs.push('G: '+String(e)));
    const RG=await PG.evaluate(async()=>{ window.scApproved=()=>true; try{ SY.on=true; SY.key='g-test-key'; }catch(e){} window.autoTabOk=()=>true; window.autoSportOk=()=>true;
      const mk=n=>({player:n, team:'LAL', game:'GS @ LAL', market:'Points', line:21.5, side:'over', book:'Novig', odds:-102, prob:0.58, consensus_odds:-130, consensus_other_odds:110, consensus_line:21.5, consensus_other_line:21.5});
      const api=n=>apiRowToInternal({player:n, team:'LAL', game:'GS @ LAL', game_alt:'LAL @ GS', market:'Rebounds', side:'over', line:7.5, odds:-105, book:'Novig', prob:0.58, consensus_odds:-130, consensus_other_odds:110, mkt_prob:0.5427, proj:null, ev:null, ev_model:'market', key:null}, 'NBA');
      const stage=()=>{ lastRows=lastRows.filter(r=>!/^Gee /.test(r.name||'')); duetRun(JSON.stringify({format:'duet-rows-1', read_at:new Date().toISOString(), sport:'NBA', rows:[mk('Gee Sited')]})); mergeRows('api:NBA:gtest', [api('Gee Pressed'), api('Gee Next')]); const c=cfgRead(); render(audit(lastRows,c),c); };
      const age=()=>{ const old=new Date(Date.now()-3*3600e3-60e3).toISOString(); lastRows.filter(r=>r.name==='Gee Sited').forEach(r=>{ r.duetAt=old; r.priceAt=old; }); };
      const row=n=>lastRows.find(r=>r.name===n);
      const press=async(idx,pck,ok)=>{ const box=document.createElement('div'), bt=document.createElement('button'); bt.className='act sm sc-place'; bt.dataset.idx=String(idx); if(pck!=null) bt.dataset.pck=pck; box.appendChild(bt); document.body.appendChild(box);
        const kt=document.getElementById('kalToast'); if(kt){ kt.hidden=true; kt.textContent=''; }
        const asked=[], sent=[]; const kC=window.confirm, kS=window.apSend; window.confirm=m=>{ asked.push(m); return !!ok; }; window.apSend=async r=>{ sent.push(pxKey(r)); return {ok:false, j:{reason:'test'}}; };
        bt.click(); await new Promise(z=>setTimeout(z,60)); window.confirm=kC; window.apSend=kS;
        const t=document.getElementById('kalToast'), vis=!!t && !t.hidden && t.getBoundingClientRect().height>0 && getComputedStyle(t).display!=='none';
        const out={asked, sent, say:(box.querySelector('.sc-place-say')||{}).textContent||'', toast:t?t.textContent:'', toastVis:vis}; box.remove(); return out; };
      const R={};
      /* the card draws its own pick key on the button */
      stage(); { const p=row('Gee Pressed'), d=document.createElement('div'); d.innerHTML=placeCardHtml(p,cfgRead(),{}); const el=d.querySelector('.sc-place[data-idx="'+p.idx+'"]'); R.drawn={has:!!el, pck:el?el.getAttribute('data-pck'):null, want:pxKey(p)}; }
      /* (a) press B (an approved Novig row after A); A is now over 3 hours old and the minute timer has not run */
      stage(); { const p=row('Gee Pressed'), idx0=p.idx, k=pxKey(p), want=jvPickTxt(p); age(); const o=await press(idx0, k, true); R.a=Object.assign(o,{want, k, nextTxt:jvPickTxt(row('Gee Next')), sitedLeft:!!row('Gee Sited')}); }
      /* (b) press the button of the row the prune removes */
      stage(); { const a=row('Gee Sited'); const idx0=a.idx, k=pxKey(a); age(); R.b=await press(idx0, k, true); R.b.left=!!row('Gee Sited'); }
      /* (c) a button whose stored key no longer matches its number (rows reordered while the draw was held) */
      stage(); { const p=row('Gee Pressed'), q=row('Gee Next'); R.c=await press(p.idx, pxKey(q), true); }
      /* (c2) a button with no key at all */
      stage(); { const p=row('Gee Pressed'); R.c2=await press(p.idx, null, true); }
      lastRows=lastRows.filter(r=>!/^Gee /.test(r.name||'')); return R; });
    check('(G) the card writes the row’s own pick key on its Place it for me button', RG.drawn.has && RG.drawn.pck===RG.drawn.want, RG.drawn);
    check('(G a) press B after A (read over 3 hours ago) and before the minute timer: the confirm names B and the order is for B’s key', RG.a.asked.length===1 && RG.a.asked[0].indexOf(RG.a.want)>=0 && RG.a.asked[0].indexOf(RG.a.nextTxt)<0 && RG.a.sent.join()===RG.a.k && !RG.a.sitedLeft, RG.a);
    check('(G b) press the row the prune removes: no confirm, no order, and the calm toast says it was read over 3 hours ago', RG.b.asked.length===0 && RG.b.sent.length===0 && !RG.b.left && RG.b.toastVis && RG.b.toast==='Not sent: this row was read from the site over 3 hours ago.', RG.b);
    check('(G c) a button whose stored key no longer matches its number: no confirm, no order, the Board changed is said', RG.c.asked.length===0 && RG.c.sent.length===0 && RG.c.toastVis && RG.c.toast==='Not sent: the Board changed. Find the card again.', RG.c);
    check('(G c) a button with no pick key: no confirm, no order', RG.c2.asked.length===0 && RG.c2.sent.length===0, RG.c2);
    await SG.ctx.close(); }

  /* ---------- (J) v5.171 (money review): the Jarvis pop-up's Auto bet resolves its row, then prunes; a row read from the site over 3 hours ago sends nothing ---------- */
  { const SJ=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const PJ=SJ.page; PJ.on('pageerror',e=>errs.push('J: '+String(e)));
    const RJ=await PJ.evaluate(async()=>{ window.scApproved=()=>true; try{ SY.on=true; SY.key='j-test-key'; }catch(e){} const R={};
      const mk=n=>({player:n, team:'LAL', game:'GS @ LAL', market:'Points', line:19.5, side:'over', book:'Novig', odds:-102, prob:0.58, consensus_odds:-130, consensus_other_odds:110, consensus_line:19.5, consensus_other_line:19.5});
      const one=async(old)=>{ lastRows=lastRows.filter(r=>!/^Jay /.test(r.name||'')); duetRun(JSON.stringify({format:'duet-rows-1', read_at:new Date().toISOString(), sport:'NBA', rows:[mk('Jay Pick')]})); const c=cfgRead(); render(audit(lastRows,c),c);
        const r=lastRows.find(x=>x.name==='Jay Pick'); window._jvCur={k:pxKey(r), near:false}; jvShow(r,false);
        if(old){ const t=new Date(Date.now()-3*3600e3-60e3).toISOString(); r.duetAt=t; r.priceAt=t; }
        const kt=document.getElementById('kalToast'); if(kt){ kt.hidden=true; kt.textContent=''; }
        const asked=[], posts=[]; const kC=window.confirm, kF=window.fetch, kQ=window.quoteFor; window.confirm=m=>{ asked.push(m); return false; }; window.fetch=async(u,o)=>{ if(/autobet/.test(String(u))) posts.push(o&&o.body); return kF(u,o); }; window.quoteFor=async()=>({ok:false});
        const bt=document.querySelector('#jvPop .jv-auto'); const had=!!bt; if(bt) bt.click(); await new Promise(z=>setTimeout(z,80)); window.confirm=kC; window.fetch=kF; window.quoteFor=kQ;
        const t=document.getElementById('kalToast'); return {had, asked:asked.length, posts:posts.length, left:lastRows.some(x=>x.name==='Jay Pick'), toast:t&&!t.hidden?t.textContent:'', msg:(document.querySelector('#jvPop .jv-msg')||{}).textContent||''}; };
      R.fresh=await one(false); R.old=await one(true); try{ jvClose(true); }catch(e){} lastRows=lastRows.filter(r=>!/^Jay /.test(r.name||'')); return R; });
    check('(J) a fresh row read from the site: Auto bet asks its confirm as before (cancelled here, nothing sent)', RJ.fresh.had && RJ.fresh.asked===1 && RJ.fresh.posts===0 && RJ.fresh.left, RJ.fresh);
    check('(J) a row read over 3 hours ago: Auto bet asks nothing, sends nothing, the row leaves the Board and the toast says it was read over 3 hours ago', RJ.old.had && RJ.old.asked===0 && RJ.old.posts===0 && !RJ.old.left && RJ.old.toast==='Not sent: this row was read from the site over 3 hours ago.', RJ.old);
    await SJ.ctx.close(); }
  /* ---------- (H) v5.171 (money review, BLOCKER): a pasted row must name its team, so it gets the same weighted game cap as the same API row. Another bet on a player of that team is already logged for the game ---------- */
  { const SH=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const PH=SH.page; PH.on('pageerror',e=>errs.push('H: '+String(e)));
    const RH=await PH.evaluate(async()=>{ const R={}, t=()=>new Date(Date.now()-30e3).toISOString();
      const mk=(n,o)=>Object.assign({player:n, team:'LAL', game:'GS @ LAL', market:'Points', line:21.5, side:'over', book:'Novig', odds:-102, prob:0.60, consensus_odds:-130, consensus_other_odds:110, consensus_line:21.5, consensus_other_line:21.5}, o||{});
      const api=x=>apiRowToInternal({player:x.player, team:x.team, game:x.game, game_alt:'LAL @ GS', market:x.market, side:x.side, line:x.line, odds:x.odds, book:x.book, prob:x.prob, consensus_odds:x.consensus_odds, consensus_other_odds:x.consensus_other_odds, mkt_prob:duetMkt(x.consensus_odds, x.consensus_other_odds), proj:null, ev:null, ev_model:'market', key:null}, 'NBA');
      lastRows=[]; mergeRows('api:NBA:htest', [api(mk('Hach Logged',{market:'Rebounds', line:7.5}))]); await attachGameInfo(lastRows); let c=cfgRead(); audit(lastRows,c);
      const lr=lastRows.find(r=>r.name==='Hach Logged'); lr.stake=Math.max(lr.stake||0, c.gameCap*0.85); const n0=logged.length; addToLog(lr); R.logged=logged.length-n0;
      const one=async(how)=>{ lastRows=[]; if(how==='api') mergeRows('api:NBA:htest', [api(mk('Hach Target'))]); else duetRun(JSON.stringify({format:'duet-rows-1', read_at:t(), sport:'NBA', rows:[mk('Hach Target')]}));
        await attachGameInfo(lastRows); const c2=cfgRead(); audit(lastRows,c2); const r=lastRows.find(x=>x.name==='Hach Target'); return r?{src:r.src, team:r.team, pass:!!r.pass, stake:r.stake, gw:r.gameWeighted||null, flags:(r.flags||[]).map(f=>f[1]).filter(x=>/game cap/.test(x))}:null; };
      R.paste=await one('paste'); R.api=await one('api');
      lastRows=[]; const D=duetRead(JSON.stringify({format:'duet-rows-1', read_at:t(), sport:'NBA', rows:[mk('Hach None',{team:undefined}), mk('Hach Third',{team:'BOS'}), mk('Hach Ok')]})); R.read={kept:D.rows.map(r=>r.name), out:D.out, why:duetWhy('team')};
      logged.splice(n0); try{ saveLog(); }catch(e){} lastRows=[]; return R; });
    check('(H) the same numbers pasted and loaded from the API give the same stake and game cap when a bet on a player of that team is logged for the game', RH.logged===1 && RH.paste && RH.api && /^api:duet:/.test(RH.paste.src) && RH.paste.team==='LAL' && RH.paste.stake===RH.api.stake && JSON.stringify(RH.paste.gw)===JSON.stringify(RH.api.gw) && JSON.stringify(RH.paste.flags)===JSON.stringify(RH.api.flags), RH);
    check('(H) a row with no team and a row with a third team are left out and counted: "team missing or not one of the two in the game"', RH.read.kept.join()==='Hach Ok' && RH.read.out.team===2 && RH.read.why==='team missing or not one of the two in the game', RH.read);
    await SH.ctx.close(); }
  /* ---------- (N) v5.171 (money review): the per-game cap weights a bet on the same team and side 1.5x. The same team is now recognised across spellings (BettingPros writes GSW, ESPN writes GS), so a pasted row that spells its team the other way is never sized bigger than the same API row. Only the 1.5 is given across spellings; the 0.75 for opposite sides still needs the same spelling, as before, so a stake can only get smaller ---------- */
  { const SN=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const PN=SN.page; PN.on('pageerror',e=>errs.push('N: '+String(e)));
    const RN=await PN.evaluate(async()=>{ const R={}, t=()=>new Date(Date.now()-30e3).toISOString();
      const mk=(n,o)=>Object.assign({player:n, team:'GSW', game:'GSW @ LAL', market:'Points', line:21.5, side:'over', book:'Novig', odds:-102, prob:0.60, consensus_odds:-130, consensus_other_odds:110, consensus_line:21.5, consensus_other_line:21.5}, o||{});
      const api=x=>apiRowToInternal({player:x.player, team:x.team, game:x.game, game_alt:x.game.split(' @ ').reverse().join(' @ '), market:x.market, side:x.side, line:x.line, odds:x.odds, book:x.book, prob:x.prob, consensus_odds:x.consensus_odds, consensus_other_odds:x.consensus_other_odds, mkt_prob:duetMkt(x.consensus_odds, x.consensus_other_odds), proj:null, ev:null, ev_model:'market', key:null}, 'NBA');
      /* a bet on another GSW player, Over, is logged for the game in the BettingPros spelling */
      lastRows=[]; mergeRows('api:NBA:ntest', [api(mk('Enn Logged',{market:'Rebounds', line:7.5}))]); await attachGameInfo(lastRows); let c=cfgRead(); audit(lastRows,c);
      const lr=lastRows.find(r=>r.name==='Enn Logged'); lr.stake=Math.max(lr.stake||0, c.gameCap*0.85); const n0=logged.length; addToLog(lr); R.logged=logged.length-n0; R.loggedTeam=logged[logged.length-1].team; R.ls=+lr.stake;
      const one=async(how,o)=>{ lastRows=[]; const x=mk('Enn Target',o); if(how==='api') mergeRows('api:NBA:ntest', [api(x)]); else duetRun(JSON.stringify({format:'duet-rows-1', read_at:t(), sport:'NBA', rows:[x]}));
        await attachGameInfo(lastRows); const c2=cfgRead(); audit(lastRows,c2); const r=lastRows.find(z=>z.name==='Enn Target'); return r?{site:isDuetRow(r), team:r.team, stake:r.stake, gw:r.gameWeighted!=null?+(+r.gameWeighted).toFixed(4):null, flags:(r.flags||[]).map(f=>f[1]).filter(z=>/game cap/.test(z))}:null; };
      R.apiSame=await one('api'); R.pasteSame=await one('paste'); R.pasteAlias=await one('paste',{game:'GS @ LAL', team:'GS'}); R.apiAlias=await one('api',{game:'GS @ LAL', team:'GS'});
      R.apiOpp=await one('api',{side:'under'}); R.pasteAliasOpp=await one('paste',{game:'GS @ LAL', team:'GS', side:'under'}); R.pasteOther=await one('paste',{team:'LAL'});
      logged.splice(n0); try{ saveLog(); }catch(e){} lastRows=[];
      /* Board rows among themselves (applyGameCaps): A is taken first (better EV), B gets what is left of a $10 game cap */
      const cap2=(team,side)=>{ const A={name:'Enn A', stake:6, team:'GSW', side:'O', game:'GSW @ LAL', gameInfo:{eventId:'n77'}, actNet:0.09, mktProb:0.5, flags:[], book:'Novig'}, B={name:'Enn B', stake:6, team:team, side:side, game:'GS @ LAL', gameInfo:{eventId:'n77'}, actNet:0.05, mktProb:0.5, flags:[], book:'Novig'}; applyGameCaps([A,B], Object.assign({}, cfgRead(), {gameCap:10, sMin:1})); return A.stake+'/'+B.stake; };
      R.caps={same:cap2('GSW','O'), alias:cap2('GS','O'), lower:cap2('gs','O'), aliasOpp:cap2('GS','U'), sameOpp:cap2('GSW','U'), other:cap2('LAL','O'), none:cap2(null,'O'), num:cap2(7,'O')};
      return R; });
    const w15=+(RN.ls*1.5).toFixed(4), w1=+(RN.ls*1).toFixed(4), w075=+(RN.ls*0.75).toFixed(4), eqN=(a,b)=>!!a && !!b && a.stake===b.stake && a.gw===b.gw && JSON.stringify(a.flags)===JSON.stringify(b.flags);
    check('(N) a bet logged as GSW: the row pasted as "GS @ LAL", team GS, same side, gets the 1.5x weight and the same stake and game cap as the API row GSW (and as an API row spelled GS)', RN.logged===1 && RN.loggedTeam==='GSW' && RN.pasteAlias && RN.pasteAlias.site===true && RN.pasteAlias.team==='GS' && RN.apiSame.gw===w15 && eqN(RN.pasteAlias, RN.apiSame) && eqN(RN.pasteSame, RN.apiSame) && eqN(RN.apiAlias, RN.apiSame), RN);
    check('(N) the opposite side: the 0.75 only with the same spelling (as before); across spellings the weight stays 1, never lower; another team stays 1', RN.apiOpp.gw===w075 && RN.pasteAliasOpp.gw===w1 && RN.pasteOther.gw===w1, {apiOpp:RN.apiOpp, pasteAliasOpp:RN.pasteAliasOpp, pasteOther:RN.pasteOther, ls:RN.ls});
    check('(N) Board rows among themselves, $10 game cap, A $6 first: B on the same team and side is cut to $1 whether it is spelled GSW, GS or gs; every other case keeps $4 (opposite side, another team, no team, a team that is not text)', RN.caps.same==='6/1' && RN.caps.alias==='6/1' && RN.caps.lower==='6/1' && RN.caps.aliasOpp==='6/4' && RN.caps.sameOpp==='6/4' && RN.caps.other==='6/4' && RN.caps.none==='6/4' && RN.caps.num==='6/4', RN.caps);
    await SN.ctx.close(); }
  /* ---------- (K) v5.171 (review): first-party wins when the market is worded differently (the already-bet match: propSame and its stat family), at paste time and when the API row arrives later ---------- */
  { const SK=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const PK=SK.page; PK.on('pageerror',e=>errs.push('K: '+String(e)));
    const RK=await PK.evaluate(async()=>{ const R={}, t=new Date(Date.now()-30e3).toISOString();
      const mk=(n,m,o)=>Object.assign({player:n, team:'LAL', game:'GS @ LAL', market:m, line:30.5, side:'over', book:'Novig', odds:-102, prob:0.58}, o||{});
      const api=(n,m,bk)=>apiRowToInternal({player:n, team:'LAL', game:'GS @ LAL', game_alt:'LAL @ GS', market:m, side:'over', line:30.5, odds:-105, book:bk||'Novig', prob:0.57, consensus_odds:null, consensus_other_odds:null, mkt_prob:null, proj:null, ev:null, ev_model:'market', key:null}, 'NBA');
      const run=rows=>duetRun(JSON.stringify({format:'duet-rows-1', read_at:t, sport:'NBA', rows}));
      const kay=()=>lastRows.filter(r=>/^Kay /.test(r.name||'')).map(r=>(isDuetRow(r)?'duet:':'api:')+r.name+':'+r.market+':'+r.book).sort();
      lastRows=lastRows.filter(r=>!/^Kay /.test(r.name||''));
      mergeRows('api:NBA:ktest', [api('Kay Word','Pts + Reb'), api('Kay Three','Threes Made')]);   /* v5.171 (review fix 11): the pasted row now carries the name of the list ("Points + Rebounds", "3-Pointers Made"), so the API rows here are worded another way: only the stat family match can find them */
      run([mk('Kay Word','Points + Rebounds'), mk('Kay Three','3PM'), mk('Kay Word','Pts + Ast'), mk('Kay Word','Pts + Reb',{book:'DraftKings'})]);
      R.a={rows:kay(), board:(document.getElementById('diag').innerText.match(/(\d+) already on the Board from an API load/)||[])[1]||'0'};
      lastRows=lastRows.filter(r=>!/^Kay /.test(r.name||''));
      run([mk('Kay Later','Points + Rebounds')]); R.b0=kay(); mergeRows('api:NBA:ktest2', [api('Kay Later','Pts + Reb')]); R.b=kay();
      lastRows=lastRows.filter(r=>!/^Kay /.test(r.name||'')); return R; });
    check('(K) pasted "Points + Rebounds" and "3PM" are left out while the API rows "Pts + Reb" and "Threes Made" are on the Board at the same book; another stat or another book stays (in the spelling of the list)', RK.a.board==='2' && RK.a.rows.join()==='api:Kay Three:30.5 Threes Made:Novig,api:Kay Word:30.5 Pts + Reb:Novig,duet:Kay Word:30.5 Points + Assists:Novig,duet:Kay Word:30.5 Points + Rebounds:DraftKings', RK.a);
    check('(K) a pasted "Points + Rebounds" gives way when the API row "Pts + Reb" arrives later', RK.b0.join()==='duet:Kay Later:30.5 Points + Rebounds:Novig' && RK.b.join()==='api:Kay Later:30.5 Pts + Reb:Novig', RK);
    await SK.ctx.close(); }
  /* ---------- (M) v5.171 (money, review fix 11): the market of a pasted row must be a full-game player prop on the list of its sport, and the row carries the spelling of the list, never the pasted text. Why: the Worker finds the Novig market by player, line and stat family only; "Pts+Rebs+Asts", "PP Points", "Fantasy Points" and "1st Quarter Points" all read there as Points, "Steals + Blocks" as Steals ---------- */
  { const SM=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const PM=SM.page; PM.on('pageerror',e=>errs.push('M: '+String(e)));
    const fnM=(html.match(/function duetStat\(sport, t\)\{[\s\S]*?return null; \}\n/)||[''])[0];
    const tabM=L=>{ const mm=fnM.match(new RegExp('\\b'+L+'=\\{([^}]*)\\}')), o=[]; if(mm) mm[1].replace(/'([^']+)':'([^']+)'/g,(_,n,v)=>{ o.push([n,v.split(' ')]); return ''; }); return o; };
    /* each name on the list with the stat family it must read as (the page and the Worker share this table of families; checked against the Worker's own statFam when this was written) */
    const FAM={B:{'Points':'pts','Rebounds':'reb','Assists':'ast','3-Pointers Made':'threes','Points + Rebounds + Assists':'pra','Points + Rebounds':'pr','Points + Assists':'pa','Rebounds + Assists':'ra','Steals':'stl','Blocks':'blk','Turnovers':'tov'},
      H:{'Points':'pts','Goals':'goals','Assists':'ast','Shots on Goal':'sog','Saves':'saves','Power Play Points':'ppp','Blocked Shots':'blkshots'},
      F:{'Passing Yards':'passyds','Passing Touchdowns':'passtd','Pass Attempts':'passatt','Completions':'passcmp','Interceptions':'int','Rushing Yards':'rushyds','Rush Attempts':'rushatt','Receiving Yards':'recyds','Receptions':'rec','Rushing + Receiving Yards':'rushrec','Passing + Rushing Yards':'passrush'},
      M:{'Strikeouts':'k','Hits':'hits','Total Bases':'tb','Earned Runs Allowed':'er','Hits Allowed':'hitsallowed','Outs Recorded':'outs','Walks Allowed':'bb','Hits + Runs + RBIs':'hrr','Runs':'runs','RBIs':'rbi','Home Runs':'hr','Stolen Bases':'sb'}};
    const SPM={B:'NBA',H:'NHL',F:'NFL',M:'MLB'}, namesM=[]; for(const g of ['B','H','F','M']) for(const [n,keys] of tabM(g)) namesM.push([g,SPM[g],n,keys]);
    const RM=await PM.evaluate(async(names)=>{ const R={}, t=new Date(Date.now()-30e3).toISOString();
      R.fam=names.map(([g,sp,n,keys])=>[g,n,statFam(n),duetStat(sp,n),keys.every(k=>duetStat(sp,k)===n)]);
      const mk=(n,m)=>({player:n, team:'LAL', game:'GS @ LAL', market:m, line:20.5, side:'over', book:'Novig', odds:-102, prob:0.58});
      const rd=(sport,rows)=>duetRead(JSON.stringify({format:'duet-rows-1', read_at:t, sport, rows}));
      const ok=[['NBA','Pts + Reb + Ast','Points + Rebounds + Assists'],['NBA','PRA','Points + Rebounds + Assists'],['NBA','Threes','3-Pointers Made'],['NBA','Points and Rebounds','Points + Rebounds'],['NBA','Reb & Ast','Rebounds + Assists'],['NBA','Pts/Reb/Ast','Points + Rebounds + Assists'],['NBA','pts','Points'],['NBA','P ts + Reb','Points + Rebounds'],['WNBA','Rebounds','Rebounds'],['NHL','Shots','Shots on Goal'],['NHL','Power Play Points','Power Play Points'],['NFL','Rush + Rec Yards','Rushing + Receiving Yards'],['NFL','Carries','Rush Attempts'],['MLB','Hits + Runs + RBIs','Hits + Runs + RBIs']];
      R.ok=ok.map(([sp,m,want],i)=>{ const D=rd(sp,[mk('Em Ok '+String.fromCharCode(65+i),m)]), r=D.ok?D.rows[0]:null, d=r?liveDesc(rowAsBet(Object.assign({idx:1},r))):null; return [sp,m,want,r?r.market:null,d?d.stat:null,d?d.line:null]; });
      const no=[['NBA','1st Quarter Points'],['NBA','Points (1st Half)'],['NBA','First Half Points'],['NBA','Q1 Points'],['NBA','Fantasy Points'],['NBA','Steals + Blocks'],['NBA','Pts+Rebs+Asts'],['NBA','3-Point Attempts'],['NBA','Alt Points'],['NBA','Goals'],['NBA','Double Double'],['NHL','PP Points'],['NHL','1st Period Shots'],['NHL','Rebounds'],['NFL','Points'],['NFL','Longest Reception'],['NFL','Rushing TDs'],['NFL','Anytime TD'],['MLB','H + R + RBI'],['MLB','F5 Strikeouts'],['MLS','Shots'],['MLS','Goals']];
      R.no=no.map(([sp,m],i)=>{ const D=rd(sp,[mk('Em No '+String.fromCharCode(65+i),m)]); return [sp,m,D.ok,D.ok?D.rows.length:-1,D.ok?(D.out.stat||0):0]; });
      R.why=duetWhy('stat'); R.odd=[duetStat('constructor','Points'), duetStat('NBA',''), duetStat('NBA','+'), duetStat('NBA',null), duetStat(null,'Points')];
      document.querySelector('.tab[data-view="v-paste"]').click(); document.getElementById('input').value=JSON.stringify({format:'duet-rows-1', read_at:t, sport:'NBA', rows:[mk('Em Kept','Pts'), mk('Em Quarter','1st Quarter Points'), mk('Em Half','Points (1st Half)')]}); document.getElementById('run').click(); await new Promise(r=>setTimeout(r,700));
      R.diag=document.getElementById('diag').innerText.replace(/\s+/g,' '); R.board=lastRows.filter(r=>/^Em /.test(r.name||'')).map(r=>r.name+':'+r.market+':'+(isDuetRow(r)?'site':'other'));
      lastRows=lastRows.filter(r=>!/^Em /.test(r.name||'')); return R; }, namesM);
    const badFam=RM.fam.filter(([g,n,fam,self,keysOk])=>!(FAM[g] && FAM[g][n]===fam && self===n && keysOk));
    check('(M) the list holds 41 names (11 basketball, 7 hockey, 11 football, 12 baseball); each reads as its own stat family, reads back as itself, and every listed spelling gives that name', namesM.length===41 && RM.fam.length===41 && badFam.length===0 && ['B','H','F','M'].map(g=>tabM(g).length).join()==='11,7,11,12' && ['B','H','F','M'].every(g=>new Set(Object.values(FAM[g])).size===Object.keys(FAM[g]).length), {n:namesM.length, badFam});
    const badOk=RM.ok.filter(([sp,m,want,mkt,stat,line])=>!(mkt==='20.5 '+want && stat===want && line===20.5));
    check('(M) an accepted spelling goes on the row, and into the price lookup for Novig, in the spelling of the list (the pasted text never travels on)', badOk.length===0 && RM.ok.length===14, badOk);
    const badNo=RM.no.filter(([sp,m,ok,n,st])=>!(ok===true && n===0 && st===1));
    check('(M) a quarter, half, period, first-five, alternate, fantasy, attempts or combined market, a touchdown or longest market, a name of another sport and a sport with no list (MLS) are all left out, each with the reason', badNo.length===0 && RM.no.length===22 && RM.why==='market not on the list of full-game player props', {badNo, why:RM.why});
    check('(M) odd input gives no name (a sport word of the language, empty text, a lone plus, nothing)', RM.odd.every(x=>x===null), RM.odd);
    check('(M) the note counts them in fixed words and only the listed market reaches the Board', /Read 3 rows/.test(RM.diag) && /1 put on the Board/.test(RM.diag) && /2 market not on the list of full-game player props/.test(RM.diag) && RM.board.join()==='Em Kept:20.5 Points:site', {diag:RM.diag, board:RM.board});
    await SM.ctx.close(); }
  /* ---------- (C) v5.171: ev_pct (BettingPros' own EV in percent) is passed on as the API's ev, so the label comparing it with the app's own EV shows on a pasted row as on an API row ---------- */
  { const SC=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const PC=SC.page; PC.on('pageerror',e=>errs.push('C: '+String(e)));
    const RC=await PC.evaluate(()=>{ const t=new Date(Date.now()-30e3).toISOString(), c=cfgRead(), R={};
      const mk=(n,o)=>Object.assign({player:n, team:'LAL', game:'GS @ LAL', market:'Points', line:22.5, side:'over', book:'Novig', odds:-102, prob:0.58}, o||{});
      const run=rows=>duetRun(JSON.stringify({format:'duet-rows-1', read_at:t, sport:'NBA', rows}));
      const lab=r=>((r&&r.flags)||[]).map(f=>f[1]).filter(x=>/^screener said /.test(x));
      run([mk('Ev Base')]); audit(lastRows,c); const g=lastRows.find(r=>r.name==='Ev Base').gross; R.g=g;
      const far=+(g*100+5).toFixed(1), near=+(g*100+0.4).toFixed(1);
      const Rd=run([mk('Ev Far',{ev_pct:far}), mk('Ev Near',{ev_pct:near}), mk('Ev Text',{ev_pct:'6.8'}), mk('Ev Big',{ev_pct:150}), mk('Ev Low',{ev_pct:-100.5}), mk('Ev NaN',{ev_pct:null})]);
      const api=apiRowToInternal({player:'Ev Api', team:null, game:'GS @ LAL', game_alt:'LAL @ GS', market:'Points', side:'over', line:22.5, odds:-102, book:'Novig', prob:0.58, consensus_odds:null, consensus_other_odds:null, mkt_prob:null, proj:null, ev:far/100, ev_model:'market', key:null}, 'NBA');
      mergeRows('api:NBA:evtest', [api]); audit(lastRows,c);
      const F=n=>lastRows.find(r=>r.name===n);
      R.kept=['Ev Far','Ev Near','Ev Text','Ev Big','Ev Low','Ev NaN'].filter(n=>!!F(n)); R.out=Rd.out;
      R.far=lab(F('Ev Far')); R.near=lab(F('Ev Near')); R.api=lab(F('Ev Api')); R.bad=['Ev Text','Ev Big','Ev Low','Ev NaN'].map(n=>[n, F(n)?F(n).screenerEV:'missing', lab(F(n)).length]);
      return R; });
    check('(C) a pasted row whose ev_pct is more than 1.5 points from the app’s EV shows the label, with the same words as the same API row', RC.far.length===1 && RC.api.length===1 && RC.far[0]===RC.api[0], RC);
    check('(C) a pasted row whose ev_pct agrees with the app’s EV shows no label', RC.near.length===0, RC);
    check('(C) an ev_pct that is text, above 100, below -100 or null drops the field (no label), not the row', RC.kept.length===6 && Object.keys(RC.out||{}).length===0 && RC.bad.every(x=>x[1]===null && x[2]===0), RC);
    await SC.ctx.close(); }

  /* ---------- (D) v5.171: three reader edges: 1 to 9 fraction digits in read_at and start; a game naming one team twice; a player with at least two letters ---------- */
  { const SD=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const PD=SD.page; PD.on('pageerror',e=>errs.push('D: '+String(e)));
    const RD=await PD.evaluate(()=>{ const now=Date.now(), iso=ms=>new Date(ms).toISOString(), frac=(ms,d)=>iso(ms).replace(/\.\d{3}Z$/, '.'+(String(ms%1000).padStart(3,'0')+'1234567').slice(0,d)+'Z'), R={};
      const mk=(n,o)=>Object.assign({player:n, team:'LAL', game:'GS @ LAL', market:'Points', line:23.5, side:'over', book:'Novig', odds:-102, prob:0.58}, o||{});
      const rd=(ra,rows)=>duetRead(JSON.stringify({format:'duet-rows-1', read_at:ra, sport:'NBA', rows:rows||[mk('Frac Row')]}));
      const ra=now-60e3; R.ra={};
      for(const d of [1,3,6,9,10]){ const x=rd(frac(ra,d)); R.ra[d]={ok:x.ok, at:x.ok?Date.parse(x.readAt):null, want:Math.floor(ra/1000)*1000+Math.floor((ra%1000)/Math.pow(10,Math.max(0,3-d)))*Math.pow(10,Math.max(0,3-d))}; }
      const rs=rd(frac(ra,3),[mk('Start Past',{start:frac(now-3600e3,6)}), mk('Start Future',{start:frac(now+3600e3,9)}), mk('Start Ten',{start:frac(now-3600e3,10)})]);
      R.start={kept:rs.ok?rs.rows.map(r=>r.name):['refused'], out:rs.out||{}};
      const rg=rd(frac(ra,3),[mk('Same Team',{game:'LAL @ LAL'}), mk('Two Teams')]); R.game={kept:rg.ok?rg.rows.map(r=>r.name):['refused'], out:rg.out||{}, why:duetWhy('sameteam')};
      const rp=rd(frac(ra,3),[mk('A1'),mk('J.'),mk('7 X'),mk('Al'),mk('J. 9')]); R.player={kept:rp.ok?rp.rows.map(r=>r.name):['refused'], out:rp.out||{}};
      document.querySelector('.tab[data-view="v-paste"]').click(); duetRun(JSON.stringify({format:'duet-rows-1', read_at:frac(ra,3), sport:'NBA', rows:[mk('Same Team',{game:'LAL @ LAL'})]})); R.diag=document.getElementById('diag').innerText.replace(/\s+/g,' ');
      return R; });
    check('(D) read_at with 1, 3, 6 or 9 fraction digits is read (to the millisecond); 10 digits is refused', [1,3,6,9].every(d=>RD.ra[d].ok && RD.ra[d].at===RD.ra[d].want) && RD.ra[10].ok===false, RD.ra);
    check('(D) start with 6 or 9 fraction digits is read: an hour ago is left out as started, an hour ahead is kept; 10 digits is not a time (row kept, no start read)', RD.start.kept.join()==='Start Future,Start Ten' && RD.start.out.started===1, RD.start);
    check('(D) a game whose two codes are the same is left out: "the game names one team twice"', RD.game.kept.join()==='Two Teams' && RD.game.out.sameteam===1 && RD.game.why==='the game names one team twice' && /1 the game names one team twice/.test(RD.diag), RD.game);
    check('(D) a player needs at least two letters: "A1", "J.", "7 X" and "J. 9" are left out, "Al" is kept', RD.player.kept.join()==='Al' && RD.player.out.player===4, RD.player);
    await SD.ctx.close(); }

  /* ---------- (E) v5.171: after a paste with rows left out, the same count of reasons is said in the calm toast and in the Board's own note line (the one a load writes to), and the BettingPros panel stays closed, at 390 and 1280 px ---------- */
  for(const w of [390,1280]){ const SE=await openPractice(b,{html,width:w,height:900,settleMs:1500}); const PE=SE.page; PE.on('pageerror',e=>errs.push('E '+w+': '+String(e)));
    const RE=await PE.evaluate(async()=>{ const t=new Date(Date.now()-30e3).toISOString(), mk=(n,o)=>Object.assign({player:n, team:'LAL', game:'GS @ LAL', market:'Points', line:25.5, side:'over', book:'Novig', odds:-102, prob:0.58}, o||{});
      document.querySelector('.tab[data-view="v-paste"]').click(); document.getElementById('input').value=JSON.stringify({format:'duet-rows-1', read_at:t, sport:'NBA', rows:[mk('Note Kept'), mk('Note Odds',{odds:99}), mk('Note Odds Two',{odds:5001}), mk('Note Side',{side:'Over'}), mk('<b>Note Hostile</b>')]});
      document.getElementById('run').click(); await new Promise(r=>setTimeout(r,800));
      /* v5.171 (review): the count is said in the calm toast and written to the Board's note line; the BettingPros panel stays closed (on a phone it covered the Board) */
      const st=document.getElementById('apiStatus'), tt=document.getElementById('kalToast'), bx=tt?tt.getBoundingClientRect():{}, cs=tt?getComputedStyle(tt):{}, lh=parseFloat(cs.lineHeight)||parseFloat(cs.fontSize)*1.3, sh=document.getElementById('apiSheet'), dbp=document.getElementById('dockBp');
      return {view:(document.querySelector('.view.on')||{}).id||null, note:st.textContent.replace(/\s+/g,' '), text:tt?tt.textContent.replace(/\s+/g,' '):'', html:tt?tt.innerHTML:'', noteHtml:st.innerHTML, vis:!!tt && !tt.hidden && bx.width>0 && bx.height>0 && cs.display!=='none' && cs.visibility!=='hidden', lines:Math.round(bx.height/lh), right:bx.right, left:bx.left, iw:innerWidth, sx:document.documentElement.scrollWidth-innerWidth, ownX:tt?tt.scrollWidth-tt.clientWidth:9, ws:cs.whiteSpace,
        panelClosed:!window._dockOpen && (!sh || sh.hidden) && (!dbp || dbp.hidden)}; });
    check('(E) '+w+' px: the view is the Board; the calm toast and the Board’s note line say the paste’s count with each reason left out', RE.view==='v-board' && RE.text===RE.note && /^From the BettingPros site \(NBA\): 1 put on the Board · left out: /.test(RE.text) && /2 odds not a whole number from 100 to 5000/.test(RE.text) && /1 side not over or under/.test(RE.text) && /1 player name not readable/.test(RE.text), RE);
    check('(E) '+w+' px: the toast is visible, wraps inside the screen and nothing scrolls sideways; no pasted text and no markup in it or in the note line', RE.vis && RE.left>=0 && RE.right<=RE.iw+0.5 && RE.sx<=1 && RE.ownX<=1 && RE.ws!=='nowrap' && (w>=1000 || RE.lines>=2) && !/Hostile|<b>/.test(RE.html) && !/Hostile|<b>/.test(RE.noteHtml), RE);
    check('(E) '+w+' px: the BettingPros panel stays closed after the paste', RE.panelClosed, RE);
    await SE.ctx.close(); }

  /* ---------- (8): the two old page formats ---------- */
  const B8=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const Q=B8.page; Q.on('pageerror',e=>errs.push(String(e)));
  const R8=await Q.evaluate(async()=>{ document.querySelector('.tab[data-view="v-paste"]').click(); document.getElementById('demo').click(); await new Promise(r=>setTimeout(r,600)); const n=lastRows.filter(r=>/^paste/.test(r.src||'')).length; return {n, diag:document.getElementById('diag').innerText.replace(/\s+/g,' '), mev:looksLikeMarketEV('Market Based EV') && !duetLooks('Market Based EV'), cheat:!duetLooks(document.getElementById('input').value)}; });
  check('(8) the Sample (Prop Bet Cheat Sheet) still reads its rows through the page parser, not the reader', R8.n>0 && /Read \d+ props from \d+ lines/.test(R8.diag) && !/BettingPros site/.test(R8.diag) && R8.cheat && R8.mev, R8);
  await B8.ctx.close();

  /* ---------- (9): More lists Paste a board at 390 and 1280 px ---------- */
  for(const w of [390,1280]){ const S=await openPractice(b,{html,width:w,height:900,settleMs:1500}); S.page.on('pageerror',e=>errs.push(w+': '+String(e)));
    const M=await S.page.evaluate(async()=>{ boardMorePaint(); const bm=document.getElementById('boardMore'); bm.open=true; await new Promise(r=>setTimeout(r,200)); const items=[...document.querySelectorAll('#boardMoreList button')]; const it=items.find(x=>/Paste a board/.test(x.textContent)); const vis=!!(it && it.getBoundingClientRect().width>0); if(it) it.click(); await new Promise(r=>setTimeout(r,300)); return {vis, closed:!bm.open, open:document.getElementById('pastePanel').open, input:!!document.getElementById('input').offsetParent, sx:document.documentElement.scrollWidth-innerWidth}; });
    check('(9) '+w+' px: More lists Paste a board; it opens the panel, More closes, nothing scrolls sideways', M.vis && M.closed && M.open && M.input && M.sx<=1, M); await S.ctx.close(); }
  check('no page errors', errs.length===0, errs);
}catch(e){ fail++; console.log('FAIL crashed: '+(e&&e.stack||e)); } finally{ await b.close(); }
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
