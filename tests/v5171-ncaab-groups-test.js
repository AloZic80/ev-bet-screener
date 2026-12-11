// node tests/v5171-ncaab-groups-test.js — v5.171: college basketball finds its games. ESPN's men's college basketball scoreboard answers a short list (14 games on
// 2026-12-12 in the main session's live check) unless the request adds &groups=50 (all of Division I: 102 games that day). The page asked without groups in
// fetchScoreboard (the Board's games), fetchScoreboardDay (a day's games for grading and + Add a bet) and histScoreboard (the grader's day read), so most games were never found.
// Here a fake ESPN answers the short list without groups=50 and the full list with it: an NCAAB row whose game is only in the full list gets its game, start time and state,
// both day reads return the full list, and the other sports' requests are unchanged (NCAAF keeps groups=80, NBA gets no groups).
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const START=new Date(Date.now()+5*3600e3).toISOString();
const ev=(id,away,home,date,state)=>({id, date, name:away+' at '+home, competitions:[{date, status:{type:{state:state||'pre', completed:false, detail:'later', shortDetail:'later'}}, competitors:[
  {homeAway:'home', team:{id:'h'+id, abbreviation:home, displayName:home+' U', shortDisplayName:home, name:home, location:home}, score:'0'},
  {homeAway:'away', team:{id:'a'+id, abbreviation:away, displayName:away+' U', shortDisplayName:away, name:away, location:away}, score:'0'}]}], status:{type:{state:state||'pre', completed:false, detail:'later', shortDetail:'later'}}});
const SMALL=[ev('9001','DUKE','UNC',START)], FULL=SMALL.concat([ev('9002','MERC','FUR',START)]);   /* MERC @ FUR is only in the Division I list */
(async()=>{ const b=await chromium.launch(); const errs=[]; try{
  const ctx=await b.newContext({timezoneId:'America/Chicago', viewport:{width:1280,height:900}}); const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(String(e)));
  const asked=[];
  await p.route('**/*', r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html', body:html});
    if(/site\.api\.espn\.com/.test(u) && /scoreboard/.test(u)){ asked.push(u.replace(/^https:\/\/site\.api\.espn\.com\/apis\/site\/v2\/sports\//,''));
      if(/mens-college-basketball\/scoreboard/.test(u)) return r.fulfill({contentType:'application/json', headers:{'access-control-allow-origin':'*'}, body:JSON.stringify({events:/[?&]groups=50(&|$)/.test(u)?FULL:SMALL})});
      return r.fulfill({contentType:'application/json', headers:{'access-control-allow-origin':'*'}, body:'{"events":[]}'}); }
    return r.abort(); });
  await p.goto('http://app.test/'); await p.waitForTimeout(1200);
  const R=await p.evaluate(async(start)=>{ delete scoreboardCache.NCAAB;
    const row={name:'Some Guard', game:'MERC @ FUR', matchup:'MERC @ FUR', side:'O', sport:'NCAAB', market:'14.5 Points', kind:'prop', book:'Novig', offeredRaw:'-110', fairProb:0.55, offeredProb:0.52};
    await attachGameInfo([row]);
    const day=ctDay(Date.parse(start)); for(const k in sbDayCache) delete sbDayCache[k];
    const dayEvs=await fetchScoreboardDay('NCAAB', day); const hist=await histScoreboard({}, new Set(), 'NCAAB', day);
    await fetchScoreboardDay('NCAAF', day); await fetchScoreboardDay('NBA', day);
    return {gi:row.gameInfo||null, day:dayEvs.map(e=>e.id), hist:hist.map(e=>e.id)}; }, START);
  check('an NCAAB row whose game is only in the Division I list gets its game, start time and state', !!R.gi && R.gi.eventId==='9002' && R.gi.startISO===new Date(START).toISOString() && R.gi.state==='pre', R.gi);
  check('fetchScoreboardDay (a day of games) reads the full list for NCAAB', R.day.join()==='9001,9002', R.day);
  check('histScoreboard (the grader’s day read) reads the full list for NCAAB', R.hist.join()==='9001,9002', R.hist);
  const nc=asked.filter(u=>/mens-college-basketball/.test(u)), nf=asked.filter(u=>/college-football/.test(u)), nb=asked.filter(u=>/basketball\/nba\//.test(u));
  check('every NCAAB request asks for groups=50; NCAAF keeps groups=80; NBA has no groups', nc.length>=3 && nc.every(u=>/[?&]groups=50(&|$)/.test(u)) && nf.length>=1 && nf.every(u=>/groups=80/.test(u) && !/groups=50/.test(u)) && nb.every(u=>!/groups=/.test(u)), {nc, nf, nb});
  check('no page errors', errs.length===0, errs);
}catch(e){ fail++; console.log('FAIL crashed: '+(e&&e.stack||e)); } finally{ await b.close(); }
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
