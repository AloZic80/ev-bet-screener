// node tests/v5172-site-read-tag-test.js [index.html] — v5.172 (display): a bet logged from a row read from the BettingPros site (the owner's browsing agent, format duet-rows-1, v5.171)
// carries siteRead (addToLog keeps it, with the time it was read). Before v5.172 nothing showed it. Checks: (1) the Bet log row shows a small tag "read from the BettingPros site";
// (2) so does its Reports row; (3) the CSV has ONE new column at the very END ("read from the BettingPros site"), so every existing column keeps its place, in the plain export and in the
// Reports export; (4) a bet without siteRead shows nothing new and its column is empty; (5) a bet saved through addToLog from a site row keeps siteRead and shows the tag; no page errors.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const TAG='read from the BettingPros site';
(async()=>{ const b=await chromium.launch(); try{ const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page; const errs=A.errors||[];
  const R=await P.evaluate((TAG)=>{ const save=logged.slice(); const out={};
    const mk=(id,o)=>Object.assign({id, name:'Player '+id, sport:'NBA', market:'Over 20.5 Points', side:'O', book:'Novig', odds:'+100', price:0.5, stake:2, kind:'prop', date:'2026-12-01', placedAt:'2026-12-01T18:00:00Z', start:'2026-12-01T23:00:00Z', result:'win', srcType:'api', snap:{act:0.55, at:'2026-12-01T18:00:00Z', cap:{system:'hand'}}}, o||{});
    logged.length=0; logged.push(mk('site1',{siteRead:'2026-12-01T17:40:00Z'}), mk('plain1'), mk('site2',{siteRead:true}));
    /* (1) the Bet log */
    document.querySelector('.tab[data-view="v-log"]').click(); logDayFilter='2026-12-01'; renderLog();
    const logRow=nm=>{ const r=[...document.querySelectorAll('#logBody tr')].find(tr=>tr.textContent.indexOf(nm)>=0); return r?r.textContent.replace(/\s+/g,' '):null; };
    out.log={site1:logRow('Player site1'), plain1:logRow('Player plain1'), site2:logRow('Player site2')};
    out.logTitle=(()=>{ const r=[...document.querySelectorAll('#logBody tr')].find(tr=>tr.textContent.indexOf('Player site1')>=0), t=r&&[...r.querySelectorAll('.src-tag')].find(x=>x.textContent===TAG); return t?t.title:null; })();
    logDayFilter=null;
    /* (2) Reports */
    document.querySelector('.tab[data-view="v-reports"]').click(); RP.per='all'; RP.f={}; RP.basis='game'; RP.all={open:true,set:true}; rpRender();
    const rpRow=nm=>{ const r=[...document.querySelectorAll('#rpSettled .rp-list tbody tr')].find(tr=>tr.textContent.indexOf(nm)>=0); return r?{t:r.textContent.replace(/\s+/g,' '), n:r.children.length, last:r.lastElementChild.dataset.l}:null; };
    out.rp={site1:rpRow('Player site1'), plain1:rpRow('Player plain1')};
    /* (3) the CSV */
    const parse=line=>{ const o=[]; let cur='', q=false; for(let i=0;i<line.length;i++){ const c=line[i]; if(q){ if(c==='"'){ if(line[i+1]==='"'){ cur+='"'; i++; } else q=false; } else cur+=c; } else if(c==='"') q=true; else if(c===','){ o.push(cur); cur=''; } else cur+=c; } o.push(cur); return o; };
    const csv=logCsv('').split(/\r?\n/).filter(Boolean).map(parse), h=csv[0];
    out.csv={head:h, rows:csv.slice(1).map(x=>[x[h.indexOf('bet')], x[x.length-1]]), len:csv.every(x=>x.length===h.length)};
    const csv2=logCsv('', new Set(logged), {basis:'game day', range:'All time', filters:'none', at:'now', cancelled:[]}).split(/\r?\n/).filter(Boolean).map(parse), h2=csv2[0];
    out.csv2={tail:h2.slice(-7), rows:csv2.slice(1).map(x=>[x[h2.indexOf('bet')], x[x.length-1], x[h2.indexOf('ticket id')]]), len:csv2.every(x=>x.length===h2.length)};
    logged.length=0; save.forEach(x=>logged.push(x)); try{ rpRender(); renderLog(); }catch(e){}
    return out; }, TAG);
  check('(1) the Bet log row of a bet read from the site shows the tag "'+TAG+'"', R.log.site1 && R.log.site1.indexOf(TAG)>=0 && R.log.site2 && R.log.site2.indexOf(TAG)>=0, R.log);
  check('(1) the tag says when it was read (12/1, 11:40 AM Central) in its hover text', /11:40/.test(R.logTitle||''), R.logTitle);
  check('(4) the Bet log row of a bet not read from the site shows no such tag', R.log.plain1 && R.log.plain1.indexOf(TAG)<0, R.log.plain1);
  check('(2) its Reports row shows the tag, and no cell was added (Placed by is still the last of 9)', R.rp.site1 && R.rp.site1.t.indexOf(TAG)>=0 && R.rp.site1.n===9 && R.rp.site1.last==='Placed by', R.rp.site1);
  check('(4) a Reports row of a bet not read from the site shows no such tag', R.rp.plain1 && R.rp.plain1.t.indexOf(TAG)<0 && R.rp.plain1.n===9, R.rp.plain1);
  const H=R.csv.head;
  check('(3) CSV: one new column, at the very end, after "placed by", and every row has every column', H[H.length-1]===TAG && H[H.length-2]==='placed by' && H.length===38 && R.csv.len, [H.slice(-3), H.length, R.csv.len]);
  const rows=Object.fromEntries(R.csv.rows);
  check('(3)(4) CSV: the site bets say yes (with the time when it is known); the other bet is empty', /^yes/.test(rows['Player site1']||'') && /12\/1\/2026/.test(rows['Player site1']||'') && rows['Player site2']==='yes' && rows['Player plain1']==='', rows);
  check('(3) CSV of a report: the five report columns keep their place, the new column comes after them, every row has every column', JSON.stringify(R.csv2.tail)===JSON.stringify(['placed by','ticket id','report basis','report range','report filters','report generated',TAG]) && R.csv2.len && R.csv2.rows.every(r=>/^site/.test(r[0].replace('Player ',''))?/^yes/.test(r[1]):r[1]==='') && R.csv2.rows.every(r=>r[2]===r[0].replace('Player ','')), R.csv2);
  /* (5) the real path: a row read from the site, saved through addToLog */
  const S=await P.evaluate(()=>{ const save=logged.slice(); let out=null; try{ const r=lastRows.find(x=>x && x.kind==='prop' && x.book); if(!r) return {err:'no row'}; const c=Object.assign({}, r, {duet:true, duetAt:'2026-12-01T17:40:00Z', src:'api:duet:NBA:t1'});
      const n0=logged.length; let ok=true; try{ addToLog(c, cfgRead()); }catch(e){ ok=String(e); } const b=logged[logged.length-1]; out={ok, added:logged.length-n0, siteRead:b&&b.siteRead, isDuet:typeof isDuetRow==='function'?isDuetRow(c):null, tag:b?srcTagHtml(b).indexOf('read from the BettingPros site')>=0:false}; }catch(e){ out={err:String(e)}; } logged.length=0; save.forEach(x=>logged.push(x)); return out; });
  check('(5) a bet saved from a row read from the site keeps siteRead and shows the tag', S && S.added===1 && S.siteRead && S.tag, S);
  check('no page errors', errs.length===0, errs.slice(0,3));
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
