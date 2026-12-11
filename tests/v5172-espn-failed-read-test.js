// node tests/v5172-espn-failed-read-test.js [index.html] — v5.172 (grading robustness): a failed ESPN read is not a finished empty day.
// Before v5.172 fetchScoreboardDay stored an empty list when ESPN answered 500 or the read failed; for a past day an empty list counts as "all final", so ONE failed read kept that day
// empty for the whole session and its bets were never graded until a reload. fetchScoreboard (today's or this week's slate) kept [] for the session the same way.
// Checks: (1) a 500, then a 200: the second call within 60 seconds asks nothing and keeps no empty list; after 60 seconds it asks again and gets the games; (2) a read that throws behaves
// the same, and an earlier good list is kept; (3) a 200 with no events is cached exactly as before (a past day is not asked again); (4) the same for fetchScoreboard; (5) the request URLs
// are, character for character, the ones v5.171 asked (a Worker test compares them with its own) for NFL, NCAAF, NBA and NCAAB.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const EV=id=>({id:String(id), status:{type:{state:'post', completed:true, name:'STATUS_FINAL'}}, competitions:[{competitors:[]}]});
(async()=>{ const b=await chromium.launch(); try{
  const A=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const P=A.page; const errs=A.errors||[];
  /* the ESPN answers, per request: a queue of 'fail500' | 'throw' | 'empty' | 'games'; every URL asked is kept */
  let Q=[]; const asked=[];
  await P.route(/site\.api\.espn\.com\/apis\/site\/v2\/sports\/.*\/scoreboard/, rt=>{ const u=rt.request().url(); asked.push(u); const m=Q.shift()||'empty';
    const h={'access-control-allow-origin':'*'};
    if(m==='throw') return rt.abort('failed');
    if(m==='fail500') return rt.fulfill({status:500, contentType:'text/html', headers:h, body:'<html>Internal error</html>'});
    if(m==='fail500json') return rt.fulfill({status:500, contentType:'application/json', headers:h, body:'{"code":500,"events":[]}'});
    const ev=m==='games'?[EV(1),EV(2)]:[]; return rt.fulfill({status:200, contentType:'application/json', headers:h, body:JSON.stringify({events:ev, week:{number:14}})}); });
  /* a clock the test moves: Date.now plus an offset */
  await P.evaluate(()=>{ const real=Date.now.bind(Date); window._off=0; Date.now=()=>real()+window._off; });
  const day=await P.evaluate(()=>{ const d=new Date(Date.now()-3*86400e3); return d.toLocaleDateString('en-CA',{timeZone:'America/Chicago'}); });   /* a past day */
  const call=(sport,d)=>P.evaluate(async([s,d])=>{ const evs=await fetchScoreboardDay(s,d); return evs.map(e=>e.id).join(','); },[sport,d]);
  const step=async(mode,ms)=>{ Q=mode?[mode]:[]; const n0=asked.length; await P.evaluate(m=>{ window._off+=m; }, ms||0); const ids=await call('NHL',day); return {ids, asked:asked.length-n0}; };

  /* ---------- (1) a 500, then a 200 ---------- */
  const a1=await step('fail500'), a2=await step('games',30e3), a2q=Q.length, a2k=await P.evaluate(k=>k in sbDayCache?JSON.stringify(sbDayCache[k]).slice(0,200):null,'NHL|'+day), a3=await step('games',31e3), a4=await step('games',5e3);
  check('(1) a 500 gives no games and asks ESPN once', a1.ids==='' && a1.asked===1, a1);
  check('(1) 30 seconds later: nothing is asked again (no hammering) and nothing is stored', a2.ids==='' && a2.asked===0 && a2q===1 && a2k===null, [a2,a2q,a2k]);
  check('(1) after 60 seconds the day is asked again and its games come in', a3.ids==='1,2' && a3.asked===1, a3);
  check('(1) a past day with every game final is then kept (not asked again)', a4.ids==='1,2' && a4.asked===0, a4);
  const j500=await P.evaluate(async d=>{ delete sbDayCache['NBA|'+d]; return 1; }, day);
  Q=['fail500json']; const n5=asked.length; const j1=await call('NBA',day);
  check('(1) a 500 whose body is JSON with an empty list is not stored as the day either', j1==='' && asked.length-n5===1 && await P.evaluate(k=>!(k in sbDayCache),'NBA|'+day), {j1});

  /* ---------- (2) a read that throws, with and without an earlier list ---------- */
  const t0=await P.evaluate(async d=>{ delete sbDayCache['NFL|'+d]; return 1; }, day);
  Q=['throw']; let n=asked.length; const t1=await call('NFL',day);
  check('(2) a read that fails (network) gives no games and stores nothing', t1==='' && asked.length-n===1 && await P.evaluate(k=>!(k in sbDayCache),'NFL|'+day), t1);
  const today=await P.evaluate(()=>ctDay(Date.now()));
  await P.evaluate(k=>{ delete sbDayCache[k]; },'NBA|'+today);
  Q=['games']; await P.evaluate(m=>{ window._off+=m; }, 61e3); n=asked.length; const g0=await call('NBA',today);
  await P.evaluate(m=>{ window._off+=m; }, 241e3); Q=['throw']; const g1=await call('NBA',today), g1n=asked.length-n;
  const kept=await P.evaluate(k=>sbDayCache[k]&&sbDayCache[k].evs.length,'NBA|'+today);
  check('(2) today: a failed read after a good one keeps the earlier list (2 games)', g0==='1,2' && g1==='1,2' && g1n===2 && kept===2, {g0,g1,g1n,kept});

  /* ---------- (3) a real empty day ---------- */
  await P.evaluate(async d=>{ delete sbDayCache['NCAAB|'+d]; }, day);
  Q=['empty']; n=asked.length; const e1=await call('NCAAB',day); Q=['games']; const e2=await call('NCAAB',day);
  check('(3) a 200 with no events is a real empty day: stored, and a past day is not asked again', e1==='' && e2==='' && asked.length-n===1 && await P.evaluate(k=>!!sbDayCache[k] && sbDayCache[k].evs.length===0,'NCAAB|'+day), {e1,e2,n:asked.length-n});
  Q=[];

  /* ---------- (4) fetchScoreboard ---------- */
  const sb=(s)=>P.evaluate(async s=>{ const evs=await fetchScoreboard(s); return evs.map(e=>e.id).join(','); }, s);
  await P.evaluate(()=>{ delete scoreboardCache.NHL; delete scoreboardCache.NFL; delete weekCache.NFL; });
  Q=['fail500']; n=asked.length; const s1=await sb('NHL'); Q=['games']; const s2=await sb('NHL'), s2n=asked.length-n;
  await P.evaluate(m=>{ window._off+=m; }, 61e3); const s3=await sb('NHL'), s3n=asked.length-n;
  check('(4) fetchScoreboard: a 500 is not kept as today’s empty slate; within 60 s nothing is asked, after 60 s the games come in', s1==='' && s2==='' && s2n===1 && s3==='1,2' && s3n===2, {s1,s2,s2n,s3,s3n});
  Q=['throw']; n=asked.length; const w1=await sb('NFL'); Q=['games','games']; await P.evaluate(m=>{ window._off+=m; }, 61e3); const w2=await sb('NFL');
  check('(4) fetchScoreboard (a week-based sport): a failed week read is not kept; after 60 s the week is read again', w1==='' && w2==='1,2' && asked.length-n===3, {w1,w2,n:asked.length-n});
  Q=[];

  /* ---------- (5) the URLs, exactly as v5.171 asked them ---------- */
  const U=await P.evaluate(async([day])=>{ const out={}; const got=[]; const of=window.fetch; window.fetch=async(u,o)=>{ got.push(String(u)); return new Response(JSON.stringify({events:[], week:{number:14}}),{status:200,headers:{'content-type':'application/json'}}); };
    try{ for(const s of ['NFL','NCAAF','NBA','NCAAB']){ delete scoreboardCache[s]; delete weekCache[s]; delete sbDayCache[s+'|'+day]; got.length=0; await fetchScoreboard(s); await fetchScoreboardDay(s, day); out[s]=got.slice(); } }finally{ window.fetch=of; }
    const d=new Date(), p=x=>String(x).padStart(2,'0'); out.ymd=''+d.getFullYear()+p(d.getMonth()+1)+p(d.getDate()); return out; }, [day]);
  const D=day.replace(/-/g,''), Y=U.ymd, E='https://site.api.espn.com/apis/site/v2/sports/';
  const WANT={
    NFL:[E+'football/nfl/scoreboard?dates='+Y, E+'football/nfl/scoreboard?week=14&seasontype=2&limit=300', E+'football/nfl/scoreboard?dates='+D+'&limit=300'],
    NCAAF:[E+'football/college-football/scoreboard?dates='+Y, E+'football/college-football/scoreboard?week=14&seasontype=2&groups=80&limit=400', E+'football/college-football/scoreboard?dates='+D+'&limit=300&groups=80'],
    NBA:[E+'basketball/nba/scoreboard?dates='+Y+'&limit=300', E+'basketball/nba/scoreboard?dates='+D+'&limit=300'],
    NCAAB:[E+'basketball/mens-college-basketball/scoreboard?dates='+Y+'&limit=300&groups=50', E+'basketball/mens-college-basketball/scoreboard?dates='+D+'&limit=300&groups=50']};
  Object.keys(WANT).forEach(s=>check('(5) '+s+': the ESPN URLs are the same as v5.171, character for character', JSON.stringify(U[s])===JSON.stringify(WANT[s]), {got:U[s], want:WANT[s]}));
  check('no page errors', errs.length===0, errs.slice(0,3));
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
