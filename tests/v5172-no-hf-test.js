// node tests/v5172-no-hf-test.js [index.html] — v5.172 (owner 2026-12-10: "RECHECK everything and make sure to remove anything related to Hands-free as we wont be using it").
// Hands-free (the retired automatic bettor, removed in v5.168) placed real bets from Nov 27 to Dec 9; an honest record keeps them. So:
// (1) with an empty Bet log, the Board, Auto, Bet log, Reports, Performance, Settings and Brain views and the control page say nothing about Hands-free, and no chooser offers it;
// (2) with a Bet log that holds one bet it placed, the name shows only as "Hands-free (retired)" (rows, tags, the CSV, the choosers, the control page), and every number for that bet
//     and for the totals is the number the same log showed before this change (v5.171), only the label changed.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
const CTL='file://'+path.join(__dirname,'..','control.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const HF='Hands-free (retired)';
/* every "Hands-free" that is not the retired label */
const bare=t=>(String(t).replace(/Retired · Hands-free \(/g,'').match(/hands[- ]?free(?! \(retired\))/gi)||[]).length;   /* v5.173: the owner’s "Retired · Hands-free (…)" line counts as the retired name */
/* one bet of each placer, fixed dates (Dec 1 and 2), so nothing depends on today. A $2 bet at +100: a win is +$2.00, a loss −$2.00. */
const SEED=()=>{ const mk=(id,sys,res,o)=>Object.assign({id, name:'Player '+id, sport:'NHL', market:'Over 1.5 Shots', side:'O', book:'Novig', odds:'+100', price:0.5, stake:2, kind:'prop', date:'2026-12-01', placedAt:'2026-12-01T18:00:00Z', start:'2026-12-01T23:00:00Z', result:res, snap:{act:0.52, actNet:0.04, at:'2026-12-01T18:00:00Z', cap:sys?{system:sys}:undefined}}, o||{});
  logged.length=0;
  logged.push(mk('hf1','handsfree','win',{pinFair:{p:0.48}}), mk('ap1','autopilot','loss'), mk('ap2','autopilot','win',{date:'2026-12-02', placedAt:'2026-12-02T18:00:00Z', start:'2026-12-02T23:00:00Z', snap:{act:0.55, actNet:0.05, at:'2026-12-02T18:00:00Z', cap:{system:'autopilot'}}}), mk('hand1','hand','loss'), mk('fill1','hand','win',{autoFrom:'novig'}));
  return logged.length; };
/* the numbers the same log showed on v5.171 (labels taken out: the Hands-free label is written HF here). Read once from v5.171 (git show 325c0f0:index.html) with this test's own capture
   (HF_BEFORE=1 node tests/v5172-no-hf-test.js <that file> prints them). The CSV is compared on its v5.171 columns only (later columns may be added at the end). */
const BEFORE={"who": [["HF", "1", "1–0–0", "$2.00", "+$2.00", "1", "1–0–0", "$2.00", "+$2.00", "+100.0%", "0"], ["Autopilot", "2", "1–1–0", "$4.00", "$0.00", "2", "1–1–0", "$4.00", "$0.00", "+0.0%", "0"], ["You, in total", "2", "1–1–0", "$4.00", "$0.00", "2", "1–1–0", "$4.00", "$0.00", "+0.0%", "0"], ["· By hand (from a card)", "1", "0–1–0", "$2.00", "−$2.00", "1", "0–1–0", "$2.00", "−$2.00", "−100.0%", "0"], ["· Book fill (no card)", "1", "1–0–0", "$2.00", "+$2.00", "1", "1–0–0", "$2.00", "+$2.00", "+100.0%", "0"], ["· Untagged (before 11/30)", "0", "0–0–0", "$0.00", "$0.00", "0", "0–0–0", "$0.00", "$0.00", "—", "0"], ["HF", "0", "0", "—", "—", "0", "0", "—", "—"], ["Autopilot", "0", "0", "—", "—", "0", "0", "—", "—"], ["You, in total", "0", "0", "—", "—", "0", "0", "—", "—"]], "whoDay": [["HF", "1", "1–0–0", "$2.00", "+$2.00", "0"], ["Autopilot", "2", "1–1–0", "$4.00", "$0.00", "0"], ["You, in total", "2", "1–1–0", "$4.00", "$0.00", "0"], ["· By hand (from a card)", "1", "0–1–0", "$2.00", "−$2.00", "0"], ["· Book fill (no card)", "1", "1–0–0", "$2.00", "+$2.00", "0"], ["· Untagged (before 11/30)", "0", "0–0–0", "$0.00", "$0.00", "0"]], "head": [["Autopilot", "2", "1–1–0", "$0.00", "+0.0%", "2 of 1,000", "0"], ["HF", "1", "1–0–0", "+$2.00", "+100.0%", "1 of 1,000", "0"], ["Both together", "3", "2–1–0", "+$2.00", "+33.3%", "3 of 1,000", "0"]], "autoBlocks": ["HF | Bets1 | Won–Lost–Push1–0–0 | Hit rate100.0% | Chance when placed48.0% | Wagered (settled)$2.00 | Profit+$2.00 | ROI+100.0% | Open$0.00 · 0 open", "Autopilot (the screener sent it) | Bets2 | Won–Lost–Push1–1–0 | Hit rate50.0% | Chance when placed53.5% | Wagered (settled)$4.00 | Profit$0.00 | ROI+0.0% | Open$0.00 · 0 open", "Both together | Bets3 | Won–Lost–Push2–1–0 | Hit rate66.7% | Chance when placed51.7% | Wagered (settled)$6.00 | Profit+$2.00 | ROI+33.3% | Open$0.00 · 0 open"], "settledHf": [["2026-12-01", "Player hf1Over Over 1.5 Shots", "Novig", "+100", "$2.00", "+$2.00", "won", "Just Above · La Contadora", "HF"]], "csvHf": ["2026-12-01,\"12/1/2026, 12:00:00 PM\",Player hf1,Over Over 1.5 Shots,NHL,prop,Novig,+100,50.0,2.00,,win,2.00,,,,,,\"12/1/2026, 5:00:00 PM\",,Over 1.5 Shots,Safe,,50–<52.5% Just Above,4.00,,52.0,,,,,,,yes,50–55% (derived),La Contadora,HF"], "csvHead": "﻿game day,placed,bet,pick,sport,type,book,odds,implied %,stake $,free bet,result,profit $,fair %,EV after fees %,closing,CLV %,game,kickoff (CT),legs,stat,mode (old),source,band,La Contadora EV %,market chance %,La Contadora chance %,policy,app version,listed tab,selection,classification,availability,in Scorecard,derived tab (tabs-v516),band source,placed by", "studyHfN": 1};
(async()=>{ const b=await chromium.launch(); try{
  /* ---------- (1) an empty Bet log ---------- */
  const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page; const errs=A.errors||[];
  const views=['v-board','v-auto','v-log','v-reports','v-perf','v-settings','v-brain'];
  const E=await P.evaluate(async(views)=>{ logged.length=0; try{ saveLog&&0; }catch(e){} const out={};
    for(const v of views){ const t=document.querySelector('.tab[data-view="'+v+'"]')||document.querySelector('[data-view="'+v+'"]'); if(t) t.click(); await new Promise(r=>setTimeout(r,250));
      try{ if(v==='v-reports') rpRender(); if(v==='v-perf') renderStudy(); }catch(e){}
      const el=document.getElementById(v); out[v]={shown:!!el && el.getBoundingClientRect().height>0, text:el?el.textContent:''}; }
    out.opts=['lcBandWho','studyWho'].map(id=>{ const s=document.getElementById(id); return id+':'+(s?[...s.options].map(o=>o.value+'='+o.textContent).join(','):'none'); });
    return out; }, views);
  views.forEach(v=>{ const hits=(E[v].text.match(/.{0,60}hands[- ]?free.{0,40}/gi)||[]); check('empty Bet log: the '+v+' view says nothing about Hands-free', E[v].shown && hits.length===0, {shown:E[v].shown, hits:hits.slice(0,4)}); });
  check('empty Bet log: neither chooser (Cover range Who, Bet result study Placed by) offers Hands-free', E.opts.every(s=>!/handsfree|hands-free/i.test(s)), E.opts);
  const ctl=async(saved)=>{ const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); await p.route(/api\.0xbeta\.dev\//,r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{"ok":true}'}));
    await p.addInitScript(s=>{ Object.keys(s||{}).forEach(k=>localStorage.setItem(k,s[k])); }, saved); await p.goto(CTL); await p.waitForTimeout(1200);
    const r=await p.evaluate(()=>{ document.querySelectorAll('details').forEach(d=>d.open=true); const t=document.getElementById('autoHeadT'), bd=document.body.cloneNode(true); bd.querySelectorAll('script,style').forEach(x=>x.remove()); return {text:bd.textContent, rows:t?[...t.rows].slice(1).map(r=>[...r.cells].map(c=>c.textContent.trim())):null, dayHead:[...document.querySelectorAll('.autoDayT thead th')].map(x=>x.textContent)}; }); await p.close(); return r; };
  /* the control page with what the screener saves for an empty log */
  const savedEmpty=await P.evaluate(()=>{ logged.length=0; try{ daySysWrite(); }catch(e){} const o={}; ['mbev.autoHead','mbev.daySys','mbev.sysBands','mbev.brake'].forEach(k=>{ const v=localStorage.getItem(k); if(v!=null) o[k]=v; }); return o; });
  const C0=await ctl(savedEmpty);
  check('empty Bet log: the control page says nothing about Hands-free', bare(C0.text)===0 && !/hands-free/i.test(C0.text), (C0.text.match(/.{0,60}hands[- ]?free.{0,40}/gi)||[]).slice(0,4));

  /* ---------- (2) a Bet log with one bet Hands-free placed ---------- */
  const R=await P.evaluate(async(a)=>{ const seed=new Function('return ('+a.seed+')')(); seed(); const out={};
    const clean=t=>String(t).replace(/\s+/g,' ').trim();
    const rows=sel=>[...document.querySelectorAll(sel+' tbody tr')].map(tr=>[...tr.cells].map(c=>clean(c.textContent)));
    document.querySelector('.tab[data-view="v-reports"]').click(); await new Promise(r=>setTimeout(r,200)); RP.per='all'; RP.f={}; RP.basis='game'; RP.all={open:true,set:true}; rpRender();
    out.who=rows('#rpWho'); out.whoDay=rows('#rpWhoDay'); out.head=rows('#rpAutoHead'); out.ret=((document.querySelector('#rpAutoHead .rp-hf-ret')||{}).textContent||'');   /* v5.173: the retired Hands-free is one grey line under the Autopilot row */
    out.autoBlocks=[...document.querySelectorAll('#rpAuto .rp-auto')].map(x=>clean(x.querySelector('b').textContent)+' | '+[...x.querySelectorAll(':scope > .rp-ks .rp-k')].map(k=>clean(k.textContent)).join(' | '));
    out.settled=rows('#rpSettled .rp-list');
    out.csv=logCsv('').split(/\r?\n/).filter(Boolean);
    out.who1=rpWhoTxt(logged[0]); out.grp=rpGroupKey?rpGroupKey(logged[0],'sys'):null;
    const views={}; for(const v of a.views){ const t=document.querySelector('.tab[data-view="'+v+'"]'); if(t) t.click(); await new Promise(r=>setTimeout(r,250)); try{ if(v==='v-reports'){ RP.per='all'; RP.f={}; RP.all={open:true,set:true}; rpRender(); } if(v==='v-perf') renderStudy(); }catch(e){} document.querySelectorAll('#'+v+' details').forEach(d=>d.open=true); views[v]=(document.getElementById(v)||{}).textContent||''; }
    out.views=views;
    out.opts=['lcBandWho','studyWho'].map(id=>{ const s=document.getElementById(id); return s?[...s.options].map(o=>o.value+'='+o.textContent).join(','):'none'; });
    const sw=document.getElementById('studyWho'); document.querySelector('.tab[data-view="v-perf"]').click(); sw.value='handsfree'; sw.dispatchEvent(new Event('change',{bubbles:true})); out.studyHf={sum:clean(document.getElementById('studySum').textContent), n:[...document.querySelectorAll('#studyRows tr')].reduce((t,x)=>t+(+((x.children[1]||{}).textContent)||0),0)}; sw.value='all'; sw.dispatchEvent(new Event('change',{bubbles:true}));
    try{ daySysWrite(); }catch(e){} const saved={}; ['mbev.autoHead','mbev.daySys','mbev.sysBands','mbev.brake'].forEach(k=>{ const v=localStorage.getItem(k); if(v!=null) saved[k]=v; }); out.saved=saved;
    return out; }, {seed:SEED.toString(), views});
  /* the numbers, with the label written HF */
  const lab=t=>String(t).replace(/Hands-free \(retired\)|Hands-free \(the Worker, tab closed\)|Hands-free \(old\)|Hands-free/g,'HF');
  const NOW={who:R.who, whoDay:R.whoDay, head:R.head, autoBlocks:R.autoBlocks, settledHf:R.settled.filter(r=>r.some(c=>/Player hf1/.test(c))), csvHf:R.csv.filter(l=>/Player hf1/.test(l)), csvHead:R.csv[0], studyHfN:R.studyHf.n};
  const now=JSON.parse(lab(JSON.stringify(NOW)));
  if(process.env.HF_BEFORE) console.log(JSON.stringify(now));
  const csvCut=(l,n)=>{ const o=[]; let cur='', q=false; for(const c of l){ if(c==='"') q=!q; if(c===',' && !q){ o.push(cur); cur=''; } else cur+=c; } o.push(cur); return o.slice(0,n).join(','); };   /* raw fields, quotes kept */
  const nCols=BEFORE.csvHead.split(',').length; now.csvHead=csvCut(now.csvHead,nCols); now.csvHf=now.csvHf.map(l=>csvCut(l,nCols));
  ['who','whoDay','head','autoBlocks','settledHf','csvHf','csvHead','studyHfN'].forEach(k=>{ const want=k==='head'?BEFORE.head.slice(0,1):BEFORE[k]; /* v5.173 (owner: "Remove the hands-free altogether ... its retired"): the headline keeps the Autopilot row only */ check('one Hands-free bet: '+k+' shows the same numbers as v5.171'+(k==='head'?' (v5.173: the Autopilot row only)':' (only the label changed)'), JSON.stringify(now[k])===JSON.stringify(want), {now:now[k], before:want}); });
  { const h=BEFORE.head[1]||[]; check('one Hands-free bet (v5.173): the retired line carries the v5.171 Hands-free numbers (settled, W–L–P, profit, ROI) and says it is not counted', R.ret.indexOf(': '+h[1]+' settled · '+h[2]+' · '+h[3]+' · '+h[4]+' ROI. Kept as a record only, not counted above.')>0 && /^Retired · Hands-free \(/.test(R.ret), {ret:R.ret, h}); }
  check('one Hands-free bet: who placed it reads "'+HF+'" (row word and the group-by word)', R.who1===HF && R.grp===HF, [R.who1,R.grp]);
  check('one Hands-free bet: the Settled row and the CSV say "'+HF+'"', R.settled.some(r=>r.indexOf(HF)>=0 && r.some(c=>/Player hf1/.test(c))) && NOW.csvHf.length===1 && NOW.csvHf[0].indexOf(HF)>=0, [NOW.settledHf, NOW.csvHf]);
  check('one Hands-free bet: the Who placed it tables and the headline name it "'+HF+'"', R.who.some(r=>r[0]===HF) && R.whoDay.some(r=>r[0]===HF) && /^Retired · Hands-free/.test(R.ret), [R.who.map(r=>r[0]), R.ret]);   /* v5.173: the headline names it on its retired line (owner wording: "Retired · Hands-free") */
  check('one Hands-free bet: both choosers list the retired option', R.opts.every(s=>s.indexOf('handsfree='+HF)>=0), R.opts);
  check('one Hands-free bet: the Bet result study for it counts its 1 bet and says "Placed by: '+HF+' only"', R.studyHf.n===1 && R.studyHf.sum.indexOf('Placed by: '+HF+' only')===0, R.studyHf);
  Object.keys(R.views).forEach(v=>{ const t=R.views[v], hits=(t.match(/.{0,60}hands[- ]?free(?! \(retired\)).{0,40}/gi)||[]); check('one Hands-free bet: the '+v+' view names it only as "'+HF+'"', bare(t)===0, hits.slice(0,4)); });
  const C1=await ctl(R.saved);
  check('control page with that log: it names it only as "'+HF+'"', bare(C1.text)===0 && C1.text.indexOf(HF)>=0, (C1.text.match(/.{0,60}hands[- ]?free(?! \(retired\)).{0,40}/gi)||[]).slice(0,4));
  check('control page with that log: the headline rows carry the same numbers as Reports', C1.rows && C1.rows.length===3 && C1.rows.slice(0,1).every((r,i)=>{ const a=R.head[i]; /* v5.173: Reports keeps the Autopilot row; the control page still shows its three */ return a && r[0]===a[0] && r[1]===a[1] && r[2]===a[2] && r[3]===a[3] && r[4]===a[4]; }), [C1.rows, R.head]);
  check('control page with that log: the daily table has the "'+HF+'" column', C1.dayHead.indexOf(HF)>=0, C1.dayHead);
  check('no page errors', errs.length===0, errs.slice(0,3));
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
