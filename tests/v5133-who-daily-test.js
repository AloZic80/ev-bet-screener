// node tests/v5133-who-daily-test.js — v5.133 (owner 2026-12-03: "a daily report on that and a ongoing one as well"): Reports > "Who placed it": this period and all time, by Hands-free, Autopilot and you in total; Automated only keeps its old text with no argument.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); try{ const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page;
  const out=await P.evaluate(()=>{ const save=logged.slice(), mk=(id,sys,res,day,o)=>Object.assign({id, name:'Player '+id, sport:'NBA', market:'Over 20.5 Points', side:'O', book:'Novig', odds:'+100', price:0.5, stake:2, kind:'prop', date:day, placedAt:day+'T18:00:00Z', start:day+'T23:00:00Z', result:res, snap:{act:0.55, actNet:0.04, at:day+'T18:00:00Z', cap:{system:sys}}}, o||{});
    logged.length=0; logged.push(mk('h1','handsfree','win','2026-12-01'), mk('h2','handsfree','loss','2026-12-02'), mk('a1','autopilot','win','2026-12-01'), mk('x1','hand','loss','2026-12-01'), mk('f1','fill','win','2026-12-02'), mk('u1','', 'win','2026-12-02'));
    const per=logged.filter(b=>b.date==='2026-12-01'), Sp={R:{lo:'2026-12-01',hi:'2026-12-01',lab:'Mon, Dec 1'}, L:per, Rm:[]};
    const d=document.createElement('div'); d.innerHTML=whoPlacedHtml(Sp); const rows={}; d.querySelectorAll('tbody tr').forEach(tr=>{ rows[tr.cells[0].textContent.trim()]=[...tr.cells].map(c=>c.textContent.trim()); });
    const old=autoOnlyHtml(), withS=autoOnlyHtml(Sp), all=whoPlacedHtml({R:{lo:'0000-00-00',hi:'9999-99-99',lab:'all time'}, L:logged.slice(), Rm:[]}); const d2=document.createElement('div'); d2.innerHTML=all; const rows2={}; d2.querySelectorAll('tbody tr').forEach(tr=>{ rows2[tr.cells[0].textContent.trim()]=[...tr.cells].map(c=>c.textContent.trim()); });
    logged.length=0; save.forEach(x=>logged.push(x)); return {rows, rows2, old, withS}; });
  const R=out.rows;
  check('Hands-free row: period 1 bet, ongoing 2 bets', R['Hands-free (retired)'] && R['Hands-free (retired)'][1]==='1' && R['Hands-free (retired)'][5]==='2', R['Hands-free (retired)']);   /* v5.172: the retired label */
  check('Autopilot row: period 1, ongoing 1', R['Autopilot'] && R['Autopilot'][1]==='1' && R['Autopilot'][5]==='1', R['Autopilot']);
  check('"You, in total" = hand + fill + untagged (period 1, ongoing 3)', R['You, in total'] && R['You, in total'][1]==='1' && R['You, in total'][5]==='3', R['You, in total']);
  const parts=['· By hand (from a card)','· Book fill (no card)','· Untagged (before 11/30)'];
  check('its three parts add up to it, ongoing', parts.reduce((t,k)=>t+(+((R[k]||[])[5])||0),0)===3, parts.map(k=>R[k]&&R[k][5]));
  check('with All time as the period, both groups show the same numbers', Object.keys(out.rows2).every(k=>out.rows2[k][1]===out.rows2[k][5] && out.rows2[k][4]===out.rows2[k][8]), out.rows2);
  check('autoOnlyHtml() with no argument keeps the v5.131 words and has no period line', /Both together<\/b> <span class="meta">all time · 3 bets/.test(out.old) && !/This period \(/.test(out.old), 0);
  check('autoOnlyHtml(S) has a This period line and says ongoing', /This period \(Mon, Dec 1\)/.test(out.withS) && /ongoing · all time/.test(out.withS), 0);
  // 390 px: Reports opens, the section is drawn, nothing scrolls sideways
  const B=await openPractice(b,{html,width:390,height:800,settleMs:2000}); const Q=B.page;
  await Q.evaluate(()=>{ document.querySelector('.tab[data-view="v-reports"]').click(); }); await Q.waitForTimeout(500);
  const w=await Q.evaluate(()=>({sw:document.documentElement.scrollWidth, has:!!document.querySelector('#rpWho table')||!!document.getElementById('rpWho')}));
  check('rpWho exists and nothing scrolls sideways at 390 px', w.has && w.sw<=390, w);
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
