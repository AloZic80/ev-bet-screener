// node tests/v5173-reports-today-test.js [index.html] — v5.173 (owner 12/11: "first thing i want to see, is the Autopilot and manual bets for the day. Remove the hands-free altogether.
// we need the stat and loss, but its retired."; approved mockup mock-reports-top). Checks:
// (1) "Today · <day>" is the FIRST card on Reports (above the Reports panel); (2) its WHO PLACED IT rows: 🤖 Autopilot (betSysOf autopilot), ✋ By hand (by hand, book fill, untagged), Both;
// the retired Hands-free is in neither; (3) bets count by the Central day they were PLACED (saved time), across midnight Central, not the game day; (4) every number equals rpAgg over the same bets
// (Placed, W–L–P, Profit, ROI, Open, Risking; Net, Placed, Settled, In play); (5) the period switch (This week, All) and tapping a row lists its bets; (6) "Is the Autopilot profitable?" has the
// Autopilot row only and one grey retired line for Hands-free with its numbers; (7) 390, 1000, 1280, 1960 px: the page does not scroll sideways; (8) no page errors.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,700))); };
const SEED=`(()=>{ const today=ctDay(Date.now()), t0=Date.parse(today+'T00:00:00Z'); let mid=t0; for(let h=0;h<=14;h++){ if(ctDay(t0+h*3600e3)===today){ mid=t0+h*3600e3; break; } }
  const iso=ms=>new Date(ms).toISOString(), ago=Date.now()-3*864e5;
  const mk=(id,sys,res,at,o)=>Object.assign({id, name:'Player '+id, sport:'NBA', market:'Over 20.5 Points', side:'O', book:'Novig', odds:'+100', price:0.5, stake:2, kind:'prop', date:today, placedAt:iso(at), start:iso(Date.now()+6*3600e3), result:res, snap:Object.assign({act:0.55, at:iso(at)}, sys?{cap:{system:sys}}:{})}, o||{});
  logged.length=0; logged.push(mk('a1','autopilot','win',mid+30*60e3), mk('a2','autopilot',undefined,Date.now()-60e3,{stake:3}), mk('h1','hand','loss',Date.now()-120e3,{stake:5}), mk('f1','fill','win',Date.now()-180e3,{odds:'+150'}),
    mk('u1','', 'push', Date.now()-240e3), mk('hf1','handsfree','win',Date.now()-300e3), mk('hf2','handsfree','loss',ago,{date:ctDay(ago)}), mk('y1','autopilot','loss',mid-30*60e3) /* 11:30 PM Central yesterday, game day today */, mk('w1','hand','win',ago,{date:ctDay(ago)}));
  return today; })()`;
(async()=>{ const b=await chromium.launch(); try{
  const A=await openPractice(b,{html,width:1280,height:900,settleMs:1800}); const P=A.page; await P.clock.setSystemTime(new Date('2026-12-11T18:00:00Z')) /* after the Nov 27 start of the automatic bets' record */; const errs=[]; P.on('pageerror',e=>errs.push(String(e)));
  const today=await P.evaluate(SEED);
  const R=await P.evaluate(()=>{ document.querySelector('.tab[data-view="v-reports"]').click(); rpRender(); const card=document.getElementById('rpTodayCard'), view=document.getElementById('v-reports');
    const firstPanel=[...view.querySelectorAll('.panel')].find(p=>p.getClientRects().length);
    const rows=[...card.querySelectorAll('.rt-who tbody tr')].map(r=>[...r.cells].map(c=>c.textContent.replace(/\s+/g,' ').trim()));
    const tiles=[...card.querySelectorAll('.rt-k')].map(k=>[k.querySelector('.meta').textContent.trim(), k.querySelector('b').textContent.trim()]);
    const ids=x=>x.map(b=>b.id).sort().join();
    const A=logged.filter(b=>['a1','a2'].includes(b.id)), M=logged.filter(b=>['h1','f1','u1'].includes(b.id)), B=A.concat(M);
    const want=(lab,L)=>{ const x=rpAgg(L,[]); return [lab, String(x.n), x.w+'–'+x.l+'–'+x.p, lcUsd(x.profit), rpPct(x.roi), String(x.pend), '$'+(x.toPlay+x.inPlay).toFixed(2)]; };
    const bx=rpAgg(B,[]);
    return {first:firstPanel===card, title:card.querySelector('h2').textContent, rows, tiles, want:[want('🤖 Autopilot',A), want('✋ By hand',M), want('Both',B)], wantT:[['Net today',lcUsd(bx.profit)],['Placed',String(bx.n)],['Settled',String(bx.w+bx.l+bx.p)],['In play','$'+(bx.toPlay+bx.inPlay).toFixed(2)]],
      head:[...document.querySelectorAll('#rpAutoHead .rp-ahead tbody tr')].map(r=>r.cells[0].textContent.trim()), headTitle:(document.querySelector('#rpAutoHead .rp-autohead>b')||{}).textContent, ret:(document.querySelector('#rpAutoHead .rp-hf-ret')||{}).textContent||'',
      hfAgg:(()=>{ const H=logged.filter(b=>betSysOf(b)==='handsfree' && autoTrialIn(b)), x=rpAgg(H,[]); return (x.w+x.l+x.p)+' settled · '+x.w+'–'+x.l+'–'+x.p+' · '+lcUsd(x.profit)+' · '+rpPct(x.roi)+' ROI'; })() }; });
  check('(1) "Today · <day>" is the first card on Reports', R.first && /^Today · \w{3}, \w{3} \d+/.test(R.title) && /day each was saved, Central time/.test(R.title), R.title);
  check('(2)+(4) the rows are 🤖 Autopilot, ✋ By hand, Both, and every cell equals rpAgg over the same bets (Placed, W–L–P, Profit, ROI, Open, Risking)', JSON.stringify(R.rows)===JSON.stringify(R.want), {rows:R.rows, want:R.want});
  check('(2) By hand counts the by-hand, book-fill and untagged bets (3); the retired Hands-free is in no row (Both = 2 + 3)', R.rows[1] && R.rows[1][1]==='3' && R.rows[2][1]==='5', R.rows);
  check('(3) placed 12:30 AM Central today counts; placed 11:30 PM Central yesterday (game day today) does not (Autopilot = 2: one won, one open)', R.rows[0] && R.rows[0][1]==='2' && R.rows[0][2]==='1–0–0' && R.rows[0][5]==='1', R.rows[0]);
  check('(4) Net today, Placed, Settled, In play equal rpAgg over Both', JSON.stringify(R.tiles)===JSON.stringify(R.wantT), {tiles:R.tiles, want:R.wantT});
  check('(6) the headline is "Is the Autopilot profitable?" with the Autopilot row only', R.headTitle==='Is the Autopilot profitable?' && JSON.stringify(R.head)==='["Autopilot"]', [R.headTitle, R.head]);
  check('(6) one grey retired line for Hands-free with its own numbers, not counted above', /^Retired · Hands-free \(\w{3} \d+ – \w{3} \d+\): /.test(R.ret) && R.ret.indexOf(R.hfAgg+'. Kept as a record only, not counted above.')>0, [R.ret, R.hfAgg]);
  const S=await P.evaluate(()=>{ const card=document.getElementById('rpTodayCard'); const n=k=>{ const r=[...card.querySelectorAll('.rt-who tbody tr')].find(x=>x.dataset.rtw===k); return r?r.cells[1].textContent.trim():null; };
    card.querySelector('[data-rtp="week"]').click(); const wk={a:n('autopilot'), h:n('hand'), t:card.querySelector('h2').textContent};
    card.querySelector('[data-rtp="all"]').click(); const all={a:n('autopilot'), h:n('hand'), t:card.querySelector('h2').textContent};
    document.querySelector('#rpTodayCard [data-rtp="today"]').click(); document.querySelector('#rpTodayCard tr[data-rtw="hand"]').click(); const l1=[...document.querySelectorAll('#rpTodayCard .rt-list .rp-bet b')].map(x=>x.textContent).sort();
    document.querySelector('#rpTodayCard tr[data-rtw="hand"]').click(); const l2=document.querySelectorAll('#rpTodayCard .rt-list').length;
    rpRender(); const kept=document.querySelector('#rpTodayCard [data-rtp="today"]').classList.contains('on');
    return {wk, all, l1, l2, kept, saved:Object.keys(localStorage).filter(k=>/rtPer|rpToday/i.test(k))}; });
  check('(5) This week adds the bets placed 3 days ago (Autopilot 3, By hand 4); All the same here', S.wk.a==='3' && S.wk.h==='4' && /^This week/.test(S.wk.t) && S.all.a==='3' && S.all.h==='4' && /^All/.test(S.all.t), S);
  check('(5) tapping ✋ By hand lists exactly its bets; tapping again closes the list', S.l1.join()==='Player f1,Player h1,Player u1' && S.l2===0, S);
  check('(5) the switch is a view for this page only: nothing saved', S.saved.length===0 && S.kept, S);
  await A.ctx.close();
  for(const w of [390,1000,1280,1960]){ const B2=await openPractice(b,{html,width:w,height:900,settleMs:1500}); const Q=B2.page; await Q.clock.setSystemTime(new Date('2026-12-11T18:00:00Z')); Q.on('pageerror',e=>errs.push(String(e))); await Q.evaluate(SEED);
    const m=await Q.evaluate(()=>{ document.querySelector('.tab[data-view="v-reports"]').click(); rpRender(); const el=document.getElementById('rpTodayCard'), W=document.documentElement.clientWidth; return {sw:document.documentElement.scrollWidth<=W+1, over:[...el.querySelectorAll('*')].filter(e=>{ const r=e.getBoundingClientRect(); return r.right>W+1 && !e.closest('.rp-tw'); }).length, shown:el.getBoundingClientRect().height>0}; });
    try{ await Q.screenshot({path:'/tmp/claude-0/s/580766444162/scratchpad/v5173-reports-today-'+w+'.png'}); }catch(e){}
    check('(7) '+w+' px: the card shows and the page does not scroll sideways', m.shown && m.sw && m.over===0, m); await B2.ctx.close(); }
  check('(8) no page errors', errs.length===0, errs.slice(0,3));
}catch(e){ fail++; console.log('FAIL crashed: '+(e&&e.stack||e)); } finally{ await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); } })();
