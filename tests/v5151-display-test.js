// node tests/v5151-display-test.js [index.html] [control.html] — v5.151, three display-only changes:
// 1. 👀 Watch rows (the model liked them, the market-adjusted edge did not, never bet; and the long shots not offered) have their OWN tab on the Board.
//    Before, they were filed under 45–50% (and under 45%) whatever their chance, and those tabs' counts did not count them. Now each tab's count matches its list.
//    Nothing about which bets are offered or any stake changes (checked: the same decisions in every tab).
// 2. Both rulers labelled: the remaining places that showed a chance or a price without saying which (see the PR notes) say it in plain words.
// 3. The 1,000-bet test of the automatic bets counts from Nov 27 (the day the first automatic bet was placed) and says "since Nov 27" on screen.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright');
const INDEX=process.argv[2]||path.join(__dirname,'..','index.html'), CONTROL=process.argv[3]||path.join(__dirname,'..','control.html');
const html=fs.readFileSync(INDEX,'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const NOW=Date.parse('2026-11-10T19:00:00Z'), iso=ms=>new Date(ms).toISOString(), DAY='2026-11-10', KO=Date.parse('2026-11-11T01:15:00Z'), H=3600e3;
const T=(ha,abbr,loc,nick)=>({ha,id:abbr,abbr,name:loc+' '+nick,loc,nick,logo:'',rec:'',color:'333333',alt:'ffffff'});
const GI=(start,id,a,h)=>({state:'pre',startISO:iso(start),eventId:id,timeCT:'',detail:'',teams:[T('away',a[0],a[1],a[2]),T('home',h[0],h[1],h[2])]});
const G1=GI(KO,'401001',['BUF','Buffalo','Bills'],['MIN','Minnesota','Vikings']), G2=GI(KO+2*H,'401002',['NYI','New York','Islanders'],['SJ','San Jose','Sharks']), G3=GI(KO+H,'401003',['CAR','Carolina','Hurricanes'],['SEA','Seattle','Kraken']);
const am=p=>p>=0.5?String(Math.round(-100*p/(1-p))):'+'+Math.round(100*(1-p)/p);
const prop=(id,name,team,market,side,price,fair,mkt,gi,sport,extra)=>Object.assign({name,team,game:gi.teams[0].abbr+' @ '+gi.teams[1].abbr,matchup:gi.teams[0].abbr+' @ '+gi.teams[1].abbr,side,sport,market,kind:'prop',book:'Novig',
  offeredRaw:am(price),offeredProb:price,fairProb:fair,fairRaw:am(fair),mktProb:mkt,stars:4,evModel:'projection',projValue:10,gameInfo:gi,src:'api:'+sport+':props',apiKey:id,loadedAt:iso(NOW-60e3)},extra||{});
const ROWS=[
  prop('hmw','Stefon Diggs','BUF','99.5 Receiving Yards','O',0.20,0.21,0.19,G1,'NFL'),      // a long shot not offered (Watch)
  prop('hmn','Josh Allen','BUF','2.5 Rushing TDs','O',0.20,0.18,0.18,G1,'NFL'),              // a long shot not offered (Watch)
  prop('ls','Ty Smith','BUF','45.5 Receiving Yards','O',0.36,0.40,0.40,G1,'NFL'),           // approved long shot: under 45%
  prop('cf','Adam Boqvist','SJ','2.5 Shots','O',0.44,0.50,0.48,G2,'NHL'),                    // approved Coin Flip: 45–50%
  prop('lucky','Will Cuylle','SJ','1.5 Shots','O',0.535,0.5546,0.526,G2,'NHL'),              // a near-miss, chance about 53%: Watch (was listed under 45–50%)
  prop('hiw','Jordan Staal','CAR','0.5 Points','O',0.665,0.70,0.66,G3,'NHL'),                // the model likes it, with the market the edge is under the floor, chance about 67%: Watch (was listed under 45–50%)
  prop('mach','Seth Jarvis','CAR','0.5 Points','O',0.62,0.70,0.68,G3,'NHL')];                // 65–70%
async function open(b, W){ const ctx=await b.newContext({timezoneId:'America/Chicago',viewport:{width:W,height:900}, isMobile:W<500, hasTouch:W<500}); await ctx.clock.install({time:new Date(NOW)});
  await ctx.addInitScript(([R,d])=>{ try{ if(sessionStorage.getItem('s')) return; sessionStorage.setItem('s','1'); localStorage.clear(); localStorage.setItem('mbev.cfg',JSON.stringify({books:'Novig',bank:'500',cfgVer:3.03})); localStorage.setItem('mbev.cards','1');
    localStorage.setItem('mbev.board',JSON.stringify({v:1,savedAt:new Date().toISOString(),slate:d,rows:R})); }catch(e){} },[ROWS,DAY]);
  const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.route('**/*',r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html}); if(/0xbeta/.test(u)) return r.fulfill({contentType:'application/json',body:'{}'}); if(/espn/.test(u)) return r.fulfill({contentType:'application/json',body:'{"events":[]}'}); return r.abort(); });
  await p.addInitScript(()=>{ window._barOpen=true; }); await p.goto('http://app.test/'); await p.waitForTimeout(1300); return {ctx,p,errs}; }
const DEC=()=>JSON.stringify(lastRows.map(r=>({k:r.apiKey, pass:!!r.pass, stake:+(+r.stake||0).toFixed(2), tier:r.tier||'', xFit:r.xFit||'', xStake:r.xStake||0, act:r.actProb!=null?+r.actProb.toFixed(4):null, net:r.actNet!=null?+r.actNet.toFixed(4):null})).sort((a,b)=>a.k<b.k?-1:1));
// what a tab lists: the cards (bets to place) and the table rows, by player name; and the number on its button
const LOOK=()=>{ const on=document.querySelector('#modeBar button.on'), n=on&&on.querySelector('.mode-n');
  const names=sel=>[...document.querySelectorAll(sel)].map(x=>{ const m=['Stefon Diggs','Josh Allen','Ty Smith','Adam Boqvist','Will Cuylle','Jordan Staal','Seth Jarvis'].find(nm=>x.textContent.includes(nm)); return m||'?'; });
  return {mode:on?on.dataset.mode:null, n:n?+n.textContent.trim():null, cards:names('#placeCards .sc-card'), rows:names('#tbody tr:not(.group-row):not(.notes-row):not(.band-row)'), groups:[...document.querySelectorAll('#tbody tr.group-row:not(.band-row)')].map(g=>g.textContent.replace(/\s+/g,' ').trim()), contadora:(document.getElementById('contadora')||{}).textContent||'', title:on?on.title:'', empty:(document.getElementById('emptyMsg')||{}).textContent||''}; };
const WATCH=['Stefon Diggs','Josh Allen','Will Cuylle','Jordan Staal'];
(async()=>{ const b=await chromium.launch(); try{
  // ================= 1. the 👀 Watch tab =================
  for(const W of [390,1000,1280,1960]){ const S=await open(b,W), p=S.p;
    const decs={}, looks={};
    for(const m of ['boring','tranqui','safe','parejo','volado','dado','lucky','clair','old','awol','watch']){ await p.evaluate(m=>setMode(m), m); await p.waitForTimeout(350); decs[m]=await p.evaluate(DEC); looks[m]=await p.evaluate(LOOK); }
    const fam=await p.evaluate(()=>Object.fromEntries(lastRows.map(r=>[r.apiKey, modeFamOf(r)])));
    check(W+' px: the four Watch rows (two long shots not offered, the near-miss at about 53%, the 67% one under the floor) belong to 👀 Watch; the approved bets keep their chance tabs', fam.hmw==='watch' && fam.hmn==='watch' && fam.lucky==='watch' && fam.hiw==='watch' && fam.ls==='hail' && fam.cf==='lucky' && fam.mach==='safe', fam);
    const L=looks.watch, wl=[...L.cards, ...L.rows];
    check(W+' px: the 👀 Watch tab lists only the Watch rows, as table rows (no card, never a bet), and its button says 4, the same as its list and its group line', L.mode==='watch' && L.n===4 && !L.cards.length && L.rows.length===4 && WATCH.every(x=>L.rows.includes(x)) && L.groups.length===1 && /^👀 Watch · not offered as bets, never placed: .* · 4$/.test(L.groups[0]), L);
    check(W+' px: La Contadora’s line and the tab’s hover text say these are not offered, never placed, and that their chance to win can be anything', /never placed/.test(L.contadora) && /not in the chance tabs/.test(L.contadora) && /Not offered as bets, never placed \(4 now\)/.test(L.title) && /chance to win can be anything/.test(L.title), {c:L.contadora, t:L.title});
    for(const m of ['boring','tranqui','safe','parejo','volado','dado','lucky','clair','old','awol']){ const X=looks[m], all=[...X.cards, ...X.rows];
      check(W+' px: the '+m+' tab lists no Watch row, and its button count equals the bets it lists to place ('+X.cards.length+')', !all.some(x=>WATCH.includes(x)) && X.n===X.cards.length && !X.groups.some(g=>/Watch/.test(g)), X); }
    check(W+' px: 45–50% lists only the approved Coin Flip, under 45% only the approved long shot, 65–70% only its best bet', JSON.stringify(looks.lucky.cards)==='["Adam Boqvist"]' && !looks.lucky.rows.length && JSON.stringify(looks.clair.cards)==='["Ty Smith"]' && !looks.clair.rows.length && JSON.stringify(looks.safe.cards)==='["Seth Jarvis"]', {lucky:looks.lucky, clair:looks.clair, safe:looks.safe});
    const d0=decs.safe; check(W+' px: the same decisions, stakes and chances in every tab (a tab only lists; nothing is offered or sized differently)', Object.values(decs).every(d=>d===d0), Object.fromEntries(Object.entries(decs).filter(([k,d])=>d!==d0)));
    check(W+' px: no Watch row has a stake, a tier or an offer', JSON.parse(d0).filter(x=>['hmw','hmn','lucky','hiw'].includes(x.k)).every(x=>!x.pass && !x.stake && !x.tier && !x.xFit && !x.xStake), d0);
    // Show › 👀 Watch from another tab points to the new tab
    await p.evaluate(()=>{ setMode('safe'); const s=document.getElementById('boardView'); s.value='watch'; s.dispatchEvent(new Event('change',{bubbles:true})); }); await p.waitForTimeout(350);
    const E=await p.evaluate(LOOK); check(W+' px: Show › 👀 Watch in 65–70% lists nothing and says Watch bets have their own tab (4 now)', !E.cards.length && !E.rows.length && /Watch bets have their own tab: 👀 Watch, at the end of the tabs row \(4 now\)\./.test(E.empty), E);
    await p.evaluate(()=>{ setMode('watch'); }); await p.waitForTimeout(350);
    const E2=await p.evaluate(LOOK); check(W+' px: Show › 👀 Watch inside the Watch tab lists the same 4', E2.rows.length===4 && E2.n===4, E2);
    await p.evaluate(()=>{ const s=document.getElementById('boardView'); s.value='all'; s.dispatchEvent(new Event('change',{bubbles:true})); setMode('watch'); }); await p.waitForTimeout(350);
    // layout: the eleventh button fits, no sideways scroll
    const V=await p.evaluate(()=>{ const bar=document.getElementById('modeBar'), B=[...bar.querySelectorAll('button')], w=B.find(x=>x.dataset.mode==='watch'), r=w.getBoundingClientRect(), br=bar.getBoundingClientRect();
      const ov=B.some((x,i)=>B.some((y,j)=>{ if(j<=i) return false; const a=x.getBoundingClientRect(), c=y.getBoundingClientRect(); return a.left<c.right-1 && c.left<a.right-1 && a.top<c.bottom-1 && c.top<a.bottom-1; }));
      return {n:B.length, vis:r.width>0 && r.height>=28, inBar:r.left>=br.left-1 && r.right<=br.right+1 && r.right<=innerWidth, ov, sx:document.documentElement.scrollWidth-innerWidth, tb:(()=>{ const t=document.querySelector('#tbody'); const tr=t&&t.closest('table'); const sc=tr&&tr.parentElement; return sc?{sw:sc.scrollWidth, cw:sc.clientWidth}:null; })()}; });
    check(W+' px: eleven tab buttons, 👀 Watch on screen inside the tabs row, none overlapping, no sideways scroll of the page', V.n===11 && V.vis && V.inBar && !V.ov && V.sx<=0, V);
    await p.screenshot({path:path.join(require('os').tmpdir(),'v5151-watch-'+W+'.png'), fullPage:false});
    check(W+' px: no page errors', !S.errs.length, S.errs); await S.ctx.close(); }
  // ================= 2. both rulers labelled: the Board table (where the Watch rows are listed), the price hover text, the Why-this-play tiles =================
  { const S=await open(b,1280), p=S.p; await p.evaluate(()=>setMode('watch')); await p.waitForTimeout(400);
    const V=await p.evaluate(()=>{ const th=c=>document.querySelector('th[data-col="'+c+'"]'), r=lastRows.find(x=>x.apiKey==='hiw'), tr=[...document.querySelectorAll('#tbody tr')].find(x=>x.textContent.includes('Jordan Staal')), cv=tr&&tr.querySelector('span.cover'), im=tr&&tr.querySelector('.imp');
      const d=document.createElement('div'); d.innerHTML=impTagHtml(lastRows.find(x=>x.apiKey==='mach')); const t2=(d.firstChild||{}).title||'';
      return {cov:th('cover').textContent.trim(), covT:th('cover').title, oddsT:th('odds').title, cell:cv?cv.title:null, cellTxt:cv?cv.textContent:null, act:r?(r.actProb*100).toFixed(1)+'%':null, imp:im?im.textContent:null, impT:im?im.title:null, t2}; });
    check('the Board table’s chance column is headed "Chance to win" and its hover text says it is La Contadora’s chance, the tabs go by it, and it is not the price (no longer "BettingPros’ probability")', V.cov==='Chance to win' && /La Contadora’s/.test(V.covT) && /The tabs go by this number/.test(V.covT) && /Not the price/.test(V.covT) && !/BettingPros/.test(V.covT), V);
    check('the Odds column’s hover text says it is the price the book charges, not the chance to win', /The price the book charges/.test(V.oddsT) && /Not the chance to win/.test(V.oddsT), V.oddsT);
    check('a Watch row’s chance cell shows La Contadora’s chance with a hover text "chance to win … Not the price"', V.cellTxt===V.act && /^La Contadora’s chance to win/.test(V.cell||'') && /Not the price/.test(V.cell||''), V);
    check('the price tag’s hover text names the price as a price ("is a price of 62.0% … not the chance to win") and each chance as a chance (never "charges for a 62.0% chance")', /^-163 is a price of 62\.0% \(163 \/ \(163 \+ 100\)\): what the book charges, not the chance to win\. Chance to win: the model 70\.0%, the market 68\.0%, La Contadora 68\.7% \(the one the stake uses\); at Novig you can pay a price up to \d+\.\d% after its fee/.test(V.t2) && !/charges for a/.test(V.t2), V.t2);
    const T=await p.evaluate(async()=>{ setMode('safe'); await new Promise(z=>setTimeout(z,400)); const w=document.querySelector('#placeCards details.sc-why'); if(!w) return null; w.open=true; const tl=[...w.querySelectorAll('.sc-tile, .sc-grid2 > div')].map(x=>x.textContent.replace(/\s+/g,' ').trim()); return tl; });
    check('Why this play?: the Market tile says "the market’s chance", the OK up to tile says "the highest price to pay at Novig"', !!T && T.some(t=>/^Market\s*68\.0%\s*the market’s chance · consensus no-vig$/.test(t)) && T.some(t=>/^OK up to\s*\d+\.\d%\s*the highest price to pay at Novig$/.test(t)), T);
    check('no page errors (section 2)', !S.errs.length, S.errs); await S.ctx.close(); }
  // ================= 3. the automatic bets’ 1,000-bet test counts from Nov 27 =================
  { const S=await open(b,1280), p=S.p;
    const R=await p.evaluate(()=>{ const save=logged.slice(), mk=(id,sys,res,day)=>({id, name:'Player '+id, sport:'NBA', market:'Over 20.5 Points', side:'O', book:'Novig', odds:'+100', price:0.5, stake:2, kind:'prop', date:day, placedAt:day+'T18:00:00Z', start:day+'T23:00:00Z', result:res, snap:{act:0.55, at:day+'T18:00:00Z', cap:{system:sys}}});
      logged.length=0; logged.push(mk('pre1','autopilot','win','2026-11-26'), mk('pre2','handsfree','loss','2026-11-20'), mk('d1','autopilot','win','2026-11-27'), mk('d2','handsfree','loss','2026-12-01'), mk('d3','handsfree','win','2026-12-02'), mk('me','hand','loss','2026-11-20'));
      const head=autoHeadHtml(), only=autoOnlyHtml(), data=autoHeadData(); autoHeadWrite(); const saved=localStorage.getItem('mbev.autoHead');
      const el=document.createElement('div'); el.innerHTML=head; const txt=el.textContent.replace(/\s+/g,' '), o=document.createElement('div'); o.innerHTML=only; const otxt=o.textContent.replace(/\s+/g,' ');
      logged.length=0; save.forEach(x=>logged.push(x)); return {txt, otxt, data, saved, from:autoTrialFrom()}; });
    const both=R.data[2], ap=R.data[0], hf=R.data[1];
    check('the 1,000-bet test of the automatic bets counts from 2026-11-27: of five automatic bets, the two placed before (11/20, 11/26) are left out; 3 settled count (2–1), "3 of 1,000"', R.from==='2026-11-27' && both.done===3 && both.w===2 && both.l===1 && ap.done===1 && hf.done===2, R.data);
    check('Reports headline says "since Nov 27 (the first automatic bet)" and that 2 automatic bets placed before Nov 27 are left out', /Is the Autopilot profitable\? since Nov 27 \(the first automatic bet\)/.test(R.txt) && /2 automatic bets placed before Nov 27 are left out/.test(R.txt) && /1 of 1,000/.test(R.txt) && /Retired · Hands-free \([^)]*\): 2 settled/.test(R.txt) /* v5.173: the Autopilot row (1) and the retired Hands-free line (2) instead of Both (3) */, R.txt.slice(0,700));
    check('the Automated only section says "since Nov 27 (the day the first automatic bet was placed)", 2 left out, and counts the same 3 settled', /placed on their own, since Nov 27 \(the day the first automatic bet was placed\), not just the period above\. 2 placed before Nov 27 are left out\./.test(R.otxt) && /3 of 1,000 settled/.test(R.otxt), R.otxt.slice(0,600));
    await S.ctx.close();
    const cp=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); await cp.route(/api\.0xbeta\.dev\//,r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{"ok":true}'}));
    await cp.addInitScript(s=>{ localStorage.setItem('mbev.autoHead',s); }, R.saved); await cp.goto('file://'+CONTROL); await cp.waitForTimeout(1200);
    const C=await cp.evaluate(()=>({s:(document.getElementById('autoHeadS')||{}).textContent||'', rows:[...document.querySelectorAll('#autoHeadT tr')].slice(1).map(r=>r.cells[5]?r.cells[5].textContent:'')}));
    check('the control page says the same: "Settled bets only, since Nov 27 (the first automatic bet)", Both together 3 of 1,000', /Settled bets only, since Nov 27 \(the first automatic bet\)\./.test(C.s) && C.rows[2]==='3 of 1,000', C); await cp.context().close(); }
  // the control page: the props screen boxes and the match table name their number
  { const c=fs.readFileSync(CONTROL,'utf8');
    check('control page: the props screen boxes say "Lowest price to pay (%)" and "Highest price to pay (%)" (no "price (chance %)"); orders say "at a price up to" and "ordered at a price of" (v5.168: the Hands-free match table is gone)', /'Lowest price to pay \(%\)'/.test(c) && /'Highest price to pay \(%\)'/.test(c) && !/price \(chance %\)/.test(c) && !/'FAIR CHANCE %','NOVIG PRICE %'/.test(c) && /contracts at a price up to /.test(c) && /ordered at a price of /.test(c), null); }
}catch(e){ console.error(e); fail++; } finally { await b.close(); }
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
