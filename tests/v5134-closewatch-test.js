// node tests/v5134-closewatch-test.js — v5.134 (queue item 22): the app posts the Worker's own shape to /close/watch: {watches:[{id,who,league,home,away,startMs,kind,line,side,orderId?}]}; a spread line is the HOME point; a bet whose game, side or line cannot be told is not sent.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
(async()=>{ const b=await chromium.launch(); try{ const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page;
  const out=await P.evaluate(async()=>{ const save=logged.slice(), fut=new Date(Date.now()+6*3600e3).toISOString(), mk=(id,o)=>Object.assign({id, name:'x', sport:'NBA', game:'Los Angeles Lakers @ Boston Celtics', start:fut, book:'Novig', odds:'+100', stake:5, date:'2026-12-04', snap:{cap:{system:'hand'}}}, o||{});
    logged.length=0; logged.push(
      mk('ml-home',{kind:'moneyline',market:'Moneyline',team:'Boston Celtics',side:''}),
      mk('sp-away',{kind:'spread',market:'+3.5 Spread',team:'Los Angeles Lakers',side:''}),
      mk('sp-home',{kind:'spread',market:'-6.5 Spread',team:'Boston Celtics',side:''}),
      mk('tot-under',{kind:'total',market:'224.5 Total',side:'U',name:'Los Angeles Lakers @ Boston Celtics'}),
      mk('fill-ord',{kind:'moneyline',market:'Moneyline',team:'Los Angeles Lakers',snap:{cap:{system:'hand'}},wsysBy:'ORD7'}),
      mk('no-game',{kind:'moneyline',market:'Moneyline',team:'Boston Celtics',game:'Boston Celtics'}),
      mk('no-team',{kind:'spread',market:'+3.5 Spread',team:'Miami Heat'}));
    window.SY=window.SY||{}; SY.on=true; SY.key='k'; _pcWatchSent.clear(); const keep=window.apFetch; let url=null, method=null, body=null; window.apFetch=async(u,m,bd)=>{ url=u; method=m; body=bd; return {status:200,j:{ok:true}}; };
    let n=null; try{ n=await pcloseWatch(); }catch(e){ n='threw '+e; } window.apFetch=keep; const sent=[..._pcWatchSent];
    logged.length=0; save.forEach(x=>logged.push(x)); return {n, url, method, body, sent}; });
  const W=(out.body&&out.body.watches)||[], by=id=>W.find(w=>w.id===id)||{};
  check('posted to /close/watch with a watches array (not watch)', out.url==='/close/watch' && out.method==='POST' && Array.isArray(W) && W.length>0 && !('watch' in (out.body||{})), out);
  check('five good bets sent, the two it cannot place (no game, team not in game) left out and not marked sent', out.n===5 && W.length===5 && out.sent.length===5 && !out.sent.includes('no-game') && !out.sent.includes('no-team'), [out.n, W.map(w=>w.id), out.sent]);
  check('moneyline at home: kind h2h, side home, league NBA, teams, startMs a number, no line', by('ml-home').kind==='h2h' && by('ml-home').side==='home' && by('ml-home').league==='NBA' && by('ml-home').home==='Boston Celtics' && by('ml-home').away==='Los Angeles Lakers' && typeof by('ml-home').startMs==='number' && !('line' in by('ml-home')), by('ml-home'));
  check('away spread +3.5 is line -3.5, side away (the HOME point)', by('sp-away').kind==='spreads' && by('sp-away').line===-3.5 && by('sp-away').side==='away', by('sp-away'));
  check('home spread -6.5 stays -6.5, side home', by('sp-home').line===-6.5 && by('sp-home').side==='home', by('sp-home'));
  check('an Under: kind totals, line 224.5, side under', by('tot-under').kind==='totals' && by('tot-under').line===224.5 && by('tot-under').side==='under', by('tot-under'));
  check('who is hand or fill, and the proven order number goes as orderId', by('fill-ord').who==='hand' && by('fill-ord').orderId==='ORD7' && by('fill-ord').side==='away', by('fill-ord'));
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
