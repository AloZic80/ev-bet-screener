// node tests/v5147-placed-by-test.js [index.html] — v5.147 (owner 2026-12-06: "TELL ME WHICH ONE i bet manually or was it Hands-free or Autopilot"): who placed a bet is on every row of the Reports lists, a "placed by" column in the CSV, and a "Placed by" choice in Performance › Bet result study. Display only: betSysOf decides, nothing is guessed.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
// one bet of each placer, settled, plus an open Hands-free bet. A $2 bet at +100: a win is +$2.00, a loss −$2.00.
const SEED=()=>{ const mk=(id,sys,res,o)=>Object.assign({id, name:'Player '+id, sport:'NHL', market:'Over 1.5 Shots', side:'O', book:'Novig', odds:'+100', price:0.5, stake:2, kind:'prop', date:'2026-12-01', placedAt:'2026-12-01T18:00:00Z', start:'2026-12-01T23:00:00Z', result:res, snap:{act:0.52, actNet:0.04, at:'2026-12-01T18:00:00Z', cap:sys?{system:sys}:undefined}}, o||{});
  const bare=(id,sys,res,o)=>mk(id,sys,res,Object.assign({snap:{act:null, at:'2026-12-01T18:00:00Z', cap:sys?{system:sys}:undefined}},o||{}));
  logged.length=0;
  logged.push(bare('hf1','handsfree','loss',{pinFair:{p:0.46}}), bare('hf2','handsfree',undefined,{pinFair:{p:0.46}}),   /* Hands-free: banded by the Worker's Pinnacle chance (Near Even), one lost, one still open */
    mk('ap1','autopilot','win'), mk('hand1','hand','loss'), bare('fill1','hand','win',{autoFrom:'novig'}),                  /* Autopilot from a card; you from a card; a book fill with no card */
    mk('old1','', 'loss'));                                                                                                  /* saved before the tags existed */
  return logged.length; };
(async()=>{ const b=await chromium.launch(); try{ const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page; const errs=A.errors||[];
  // ---- 1. the helper and the Reports lists
  const r=await P.evaluate((seed)=>{ const save=logged.slice(); (new Function('return ('+seed+')()'))(); const out={};
    out.words=logged.map(x=>x.id+'='+rpWhoTxt(x)).join(' | ');
    document.querySelector('[data-view="v-reports"]').click(); RP.per='all'; RP.f={}; RP.basis='game'; RP.all={open:true,set:true}; rpRender();
    const rows=sel=>[...document.querySelectorAll(sel+' .rp-list tbody tr')].map(tr=>({bet:tr.querySelector('.rp-bet b').textContent, who:(tr.querySelector('td[data-l="Placed by"]')||{}).textContent||null, last:tr.lastElementChild.dataset.l, band:tr.children[7].dataset.l, n:tr.children.length}));
    out.set=rows('#rpSettled'); out.open=rows('#rpOpen');
    out.th=[...document.querySelectorAll('#rpSettled .rp-list thead th')].map(t=>t.textContent);
    out.thOpen=[...document.querySelectorAll('#rpOpen .rp-list thead th')].map(t=>t.textContent);
    // ---- 2. the CSV
    const parse=line=>{ const o=[]; let cur='', q=false; for(let i=0;i<line.length;i++){ const c=line[i]; if(q){ if(c==='"'){ if(line[i+1]==='"'){ cur+='"'; i++; } else q=false; } else cur+=c; } else if(c==='"') q=true; else if(c===','){ o.push(cur); cur=''; } else cur+=c; } o.push(cur); return o; };
    const csv=logCsv('').split(/\r?\n/).filter(Boolean).map(parse), head=csv[0], iw=head.indexOf('placed by'), ib=head.indexOf('bet');
    out.csvLast=head[head.length-2]; out.csvPrev=head[head.length-3]; /* v5.172: read from the BettingPros site is now the last column */ out.csvRows=csv.slice(1).map(x=>x[ib]+'='+x[iw]).sort().join(' | '); out.csvLen=csv.every(x=>x.length===head.length);
    const csv2=logCsv('', new Set(logged), {basis:'game day', range:'All time', filters:'none', at:'now', cancelled:[]}).split(/\r?\n/).filter(Boolean).map(parse), h2=csv2[0];
    out.csv2=h2.slice(-7,-1).join('|'); /* v5.172: read from the BettingPros site comes after the report columns */ out.csv2Len=csv2.every(x=>x.length===h2.length); out.csv2Who=csv2.slice(1).map(x=>x[h2.indexOf('placed by')]).sort().join(',');
    // ---- 3. the Bet result study
    const sw=document.getElementById('studyWho'), sc=document.getElementById('studyScope'); sc.value='all';
    const study=v=>{ sw.value=v; sw.dispatchEvent(new Event('change',{bubbles:true})); const tr=[...document.querySelectorAll('#studyRows tr')];
      return {n:tr.reduce((t,x)=>t+(+((x.children[1]||{}).textContent)||0),0), rows:tr.map(x=>x.children[0].textContent.replace(/\s+/g,' ').trim()+':'+(x.children[1]||{}).textContent+':'+(x.children[3]||{}).textContent).join(' | '), taps:document.querySelectorAll('#studyRows .lbf').length, sum:document.getElementById('studySum').textContent, entry:document.getElementById('entryRows').innerHTML}; };
    try{ renderStudy(); }catch(e){}   /* v5.172: the retired Hands-free choice is listed when the study draws and the Bet log holds one of its bets */
    out.opts=[...sw.options].map(o=>o.value+'='+o.textContent).join(' | ');
    out.sAll=study('all'); out.sHf=study('handsfree'); out.sAp=study('autopilot'); out.sMan=study('manual'); out.sBack=study('all');
    logged.length=0; save.forEach(x=>logged.push(x)); rpRender(); try{ renderStudy(); }catch(e){}
    return out; }, SEED.toString());
  check('the words: Hands-free, Autopilot, By hand (from a card), Book fill (no card), Untagged', r.words==='hf1=Hands-free (retired) | hf2=Hands-free (retired) | ap1=Autopilot | hand1=By hand (from a card) | fill1=Book fill (no card) | old1=Untagged', r.words);
  const who=Object.fromEntries(r.set.map(x=>[x.bet,x.who]));
  check('Reports › Settled bets: every row says who placed it', r.set.length===5 && who['Player hf1']==='Hands-free (retired)' && who['Player ap1']==='Autopilot' && who['Player hand1']==='By hand (from a card)' && who['Player fill1']==='Book fill (no card)' && who['Player old1']==='Untagged', r.set);
  check('Reports › Open bets: the open Hands-free bet says Hands-free', r.open.length===1 && r.open[0].bet==='Player hf2' && r.open[0].who==='Hands-free (retired)', r.open);
  check('the new cell is the last one, so no existing cell moved (Band is still the 8th), and both lists have the Placed by heading last', r.set.every(x=>x.last==='Placed by' && x.band==='Band' && x.n===9) && r.th[r.th.length-1]==='Placed by' && r.th[r.th.length-2]==='Band (source)' && r.thOpen[r.thOpen.length-1]==='Placed by', [r.th,r.thOpen,r.set[0]]);
  check('CSV: "placed by" is the last column, after "band source"; every row has every column', r.csvLast==='placed by' && r.csvPrev==='band source' && r.csvLen===true, [r.csvPrev,r.csvLast,r.csvLen]);
  check('CSV: each bet with its placer', r.csvRows==='Player ap1=Autopilot | Player fill1=Book fill (no card) | Player hand1=By hand (from a card) | Player hf1=Hands-free (retired) | Player hf2=Hands-free (retired) | Player old1=Untagged', r.csvRows);
  check('CSV of a report: "placed by" sits before the five report columns; every row has every column', r.csv2==='placed by|ticket id|report basis|report range|report filters|report generated' && r.csv2Len===true && r.csv2Who==='Autopilot,Book fill (no card),By hand (from a card),Hands-free (retired),Hands-free (retired),Untagged', [r.csv2,r.csv2Len,r.csv2Who]);
  check('Bet result study: the Placed by choice has All, Hands-free, Autopilot, You (by hand)', r.opts==='all=All | handsfree=Hands-free (retired) | autopilot=Autopilot | manual=You (by hand)', r.opts);
  check('All: the 6 singles, as before, and the bands can be tapped', r.sAll.n===6 && r.sAll.taps>0 && !/Placed by/.test(r.sAll.sum), r.sAll);
  check('Hands-free only: its 2 bets (0–1–0 and one pending), the line says so, and no band can be tapped (a tap would list every placer)', r.sHf.n===2 && /0–1–0/.test(r.sHf.rows) && /^Placed by: Hands-free \(retired\) only · /.test(r.sHf.sum) && r.sHf.taps===0, r.sHf);
  check('Autopilot only: its 1 bet (1–0–0)', r.sAp.n===1 && /1–0–0/.test(r.sAp.rows) && /^Placed by: Autopilot only · /.test(r.sAp.sum), r.sAp);
  check('You (by hand): from a card, the book fill with no card and the untagged one = 3', r.sMan.n===3 && /^Placed by: you \(by hand\) only · /.test(r.sMan.sum), r.sMan);
  check('the three add up to All, and All comes back as it was', r.sHf.n+r.sAp.n+r.sMan.n===r.sAll.n && r.sBack.rows===r.sAll.rows && r.sBack.taps===r.sAll.taps, [r.sHf.n,r.sAp.n,r.sMan.n,r.sAll.n]);
  check('the Entry-price panel keeps every placer whatever is picked', r.sHf.entry===r.sAll.entry && r.sMan.entry===r.sAll.entry, 0);
  // ---- 4. the four widths: nothing spills, the phone row labels the cell
  for(const w of [390,1000,1280,1960]){ await P.setViewportSize({width:w,height:900});
    const g=await P.evaluate((seed)=>{ const save=logged.slice(); (new Function('return ('+seed+')()'))(); document.querySelector('[data-view="v-reports"]').click(); RP.per='all'; RP.f={}; RP.all={open:true,set:true}; rpRender();
      const td=document.querySelector('#rpSettled td[data-l="Placed by"]'), tw=document.querySelector('#rpSettled .rp-tw'), o={page:document.documentElement.scrollWidth-innerWidth, wrap:tw.scrollWidth-tw.clientWidth, label:getComputedStyle(td,'::before').content, vis:td.getBoundingClientRect().width>20};
      const pv=document.querySelector('[data-view="v-perf"]')||document.querySelector('[data-view="v-performance"]'); if(pv) pv.click(); const sw=document.getElementById('studyWho'), r=sw.getBoundingClientRect(); o.sel=r.width>40 && r.right<=innerWidth+1 && r.left>=0; o.page2=document.documentElement.scrollWidth-innerWidth;
      logged.length=0; save.forEach(x=>logged.push(x)); rpRender(); return o; }, SEED.toString());
    check('at '+w+' px: the Reports list and the study bar fit the page'+(w<=640?', and the phone cell reads "Placed by: "':''), g.page<=1 && g.page2<=1 && g.vis && g.sel && (w>640 || /Placed by: /.test(g.label)), g); }
  check('no page errors', errs.length===0, errs.slice(0,3));
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
