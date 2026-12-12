// node tests/v5138-auto-headline-test.js — v5.138 (owner 2026-12-05: "i need to know if my AUTOPILOT and HANDS-FREE are profitable ... on my report and performance"): the profit headline at the top of Reports and on the control page equals the "Automated only" section's totals.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
const CTL='file://'+path.join(__dirname,'..','control.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
(async()=>{ const b=await chromium.launch(); try{ const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page;
  const out=await P.evaluate(()=>{ const save=logged.slice(), mk=(id,sys,res,o)=>Object.assign({id, name:'Player '+id, sport:'NBA', market:'Over 20.5 Points', side:'O', book:'Novig', odds:'+100', price:0.5, stake:2, kind:'prop', date:'2026-12-01', placedAt:'2026-12-01T18:00:00Z', start:'2026-12-01T23:00:00Z', result:res, snap:{act:0.55, actNet:0.04, at:'2026-12-01T18:00:00Z', cap:{system:sys}}}, o||{});
    logged.length=0; logged.push(mk('h1','handsfree','win'), mk('h2','handsfree','loss'), mk('a1','autopilot','win'), mk('a2','autopilot','win'), mk('x1','hand','loss'), mk('f1','fill','win'), mk('o1','autopilot',undefined));
    const only=autoOnlyHtml(), head=autoHeadHtml(), data=autoHeadData(), bothSent=autoHeadSentence(data[2]); autoHeadWrite(); const saved=localStorage.getItem('mbev.autoHead');
    const el=document.createElement('div'); el.innerHTML=head; const rows=[...el.querySelectorAll('tbody tr')].map(r=>[...r.cells].map(c=>c.textContent.replace(/\s+/g,' ').trim()));
    const sent=(el.querySelector('.rp-ah-s')||{}).textContent, ret=(el.querySelector('.rp-hf-ret')||{}).textContent||'';   /* v5.173: the retired Hands-free line */
    const rpHost=!!document.getElementById('rpAutoHead'); let live=''; try{ rpRender(); live=document.getElementById('rpAutoHead').textContent; }catch(e){ live='ERR '+e; }
    const first=(()=>{ const h=document.getElementById('rpPanel'); const ids=[...h.querySelectorAll('[id]')].map(x=>x.id); return ids.indexOf('rpAutoHead')<ids.indexOf('rpHead'); })();
    logged.length=0; save.forEach(x=>logged.push(x)); return {only, rows, sent, ret, data, bothSent, saved, rpHost, live, first}; });
  // the Automated only section's three blocks, pulled apart
  const blk=k=>{ const i=out.only.indexOf('rp-auto"><b>'+k) /* v5.172: the block, not the intro sentence that also names it */; const j=out.only.indexOf('<div class="rp-box rp-auto">', i+5); const t=out.only.slice(i, j<0?undefined:j).replace(/<[^>]+>/g,' ').replace(/\s+/g,' '); return t; };
  const wlp=t=>(t.match(/Won–Lost–Push\s+(\d+–\d+–\d+)/)||[])[1], prof=t=>(t.match(/Profit\s+([+−]?\$[\d.]+)/)||[])[1], roi=t=>(t.match(/ROI\s+([+−][\d.]+%)/)||[])[1], done=t=>(t.match(/(\d+) of 1,000 settled/)||[])[1];
  const names=[['Autopilot (the screener sent it)','Autopilot'],['Hands-free (retired)','Hands-free (retired)'] /* v5.172: the retired label, one name everywhere */,['Both together','Both together']];
  /* v5.173 (owner 12/11: "Remove the hands-free altogether. we need the stat and loss, but its retired."): Reports keeps the Autopilot row; Hands-free is the retired line; Both together is no longer on the Reports headline (the control page keeps its three rows) */
  { const t=blk('Hands-free (retired)'); check('Hands-free (retired): the retired line carries the section\'s settled, W-L-P, profit and ROI', out.ret.indexOf(': '+done(t)+' settled · '+wlp(t)+' · '+prof(t)+' · '+roi(t)+' ROI.')>0, [out.ret, done(t), wlp(t), prof(t), roi(t)]); }
  check('the headline has one row, the Autopilot', out.rows.length===1 && out.rows[0][0]==='Autopilot', out.rows);
  names.slice(0,1).forEach(([blkName,rowName],i)=>{ const t=blk(blkName), r=out.rows[i]||[];
    check(rowName+': W-L-P equals the Automated only section ('+wlp(t)+')', r[0]===rowName && r[2]===wlp(t), [r,t.slice(0,200)]);
    check(rowName+': profit and ROI equal the section ('+prof(t)+', '+roi(t)+')', r[3]===prof(t) && r[4]===roi(t), [r,prof(t),roi(t)]);
    check(rowName+': "N of 1,000" equals the section ('+done(t)+' of 1,000)', r[1]===done(t) && r[5]===done(t)+' of 1,000', [r,done(t)]); });
  check('Autopilot 2 wins + 1 open (by hand and book fill are not counted)', out.rows[0][2]==='2–0–0' && out.rows[0][6]==='1', out.rows);
  check('the calm sentence (v5.173: the Autopilot alone): so far, N settled, M more before the 1,000-bet test', /^So far \+\$[\d.]+ over 2 settled bets; 998 more settled bets before the 1,000-bet test can say whether the edge is real or luck\./.test(out.sent||''), out.sent);
  check('Reports has the headline host, above the report head, filled in when the page draws', out.rpHost && out.first && /Is the Autopilot profitable\?/.test(out.live), [out.rpHost,out.first,out.live.slice(0,120)]);
  // control page
  const run=async(w,saved,shot)=>{ const p=await (await b.newContext({viewport:{width:w,height:900}})).newPage(); await p.route(/api\.0xbeta\.dev\//,r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{"ok":true}'}));
    await p.addInitScript(s=>{ if(s) localStorage.setItem('mbev.autoHead',s); }, saved); await p.goto(CTL); await p.waitForTimeout(1200); if(shot) try{ await p.screenshot({path:'/tmp/claude-0/s/580766444162/scratchpad/v5138-control-'+w+'.png'}); }catch(e){}
    return p.evaluate(()=>{ const t=document.getElementById('autoHeadT'); return {rows:t?[...t.rows].slice(1).map(r=>[...r.cells].map(c=>c.textContent.trim())):null, s:(document.getElementById('autoHeadS')||{}).textContent||'', scroll:document.documentElement.scrollWidth<=window.innerWidth+1, empty:(document.getElementById('autoHead')||{}).textContent, wide:[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>window.innerWidth+1).slice(0,6).map(e=>e.tagName+'#'+e.id+'.'+e.className)}; }); };
  const C=await run(1280,out.saved);
  check('control page: Autopilot, Hands-free, Both rows carry the same settled, W-L-P, profit, ROI as Reports', C.rows && C.rows.length===3 && C.rows.slice(0,1).every((r,i)=>{ const a=out.rows[i]; /* v5.173: Reports keeps the Autopilot row */ return r[0]===a[0] && r[1]===a[1] && r[2]===a[2] && r[3]===a[3] && r[4]===a[4]; }), [C.rows,out.rows]);
  { const both=out.data[2]; check('control page: its sentence (unchanged in v5.173, Autopilot and the retired Hands-free together, the Both row) is the same helper\'s', C.s.indexOf(out.bothSent.replace(/ One bet can lose; only many bets tell\.$/,''))===0, [C.s,out.bothSent]); }
  const N=await run(1280,null); check('control page with nothing saved yet: says to open the screener, no table', !N.rows && /Open the screener/.test(N.empty), N.empty);
  for(const w of [390,1000,1280,1960]){ const R=await run(w,out.saved,true); check('control page '+w+' px: no sideways scroll', R.scroll, R.wide); }
  for(const w of [390,1000,1280,1960]){ const B2=await openPractice(b,{html,width:w,height:900,settleMs:1500}); const Q=B2.page;
    const m=await Q.evaluate(()=>{ const mk=(id,sys,res)=>({id, name:'Player '+id, sport:'NBA', market:'Over 20.5 Points', side:'O', book:'Novig', odds:'+100', price:0.5, stake:2, kind:'prop', date:'2026-12-01', placedAt:'2026-12-01T18:00:00Z', start:'2026-12-01T23:00:00Z', result:res, snap:{act:0.55, at:'2026-12-01T18:00:00Z', cap:{system:sys}}});
      logged.length=0; logged.push(mk('1','autopilot','win'),mk('2','handsfree','loss'),mk('3','handsfree','win'),mk('4','autopilot',undefined)); document.querySelector('.tab[data-view="v-reports"]').click(); rpRender();
      const el=document.getElementById('rpAutoHead'), W=document.documentElement.clientWidth; el.scrollIntoView(); return {sw:document.documentElement.scrollWidth<=W+1, over:[...el.querySelectorAll('*')].filter(e=>{ const r=e.getBoundingClientRect(); return r.right>W+1 && !e.closest('.rp-tw'); }).length, shown:el.getBoundingClientRect().height>0}; });
    await Q.waitForTimeout(300); try{ await Q.screenshot({path:'/tmp/claude-0/s/580766444162/scratchpad/v5138-headline-'+w+'.png'}); }catch(e){}
    check('Reports '+w+' px: the headline shows and fits (the table scrolls inside its own box, the page does not)', m.shown && m.sw && m.over===0, m); }
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
