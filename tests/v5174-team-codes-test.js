// node tests/v5174-team-codes-test.js — v5.174 (team codes): ESPN college codes with & or - (M-OH, TA&M, W&M, B&SA, L-MD) were not read by the game finder
// (findGame, findGameAny, teamsOf read [A-Z]{2,4} only), and the pro code fixes ran for every sport: UTA → UTAH (the Jazz) made UT Arlington (UTA) match Utah (UTAH),
// KCC → KC (the Chiefs) made Kansas Christian (KCC) match Kansas City (KC). Now the codes are read, the pro fixes run only outside college (each ESPN event carries
// its sport), and when one code pair matches games of two different teams no game is taken. The NBA (UTA = the Jazz) and NFL (KCC = the Chiefs) keep the old reading.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const START=new Date(Date.now()+5*3600e3).toISOString();
const ev=(id,away,home,an,hn)=>({id, date:START, name:away+' at '+home, competitions:[{date:START, status:{type:{state:'pre', completed:false, detail:'later', shortDetail:'later'}}, competitors:[
  {homeAway:'home', team:{id:'t'+(hn||home), abbreviation:home, displayName:hn||home, shortDisplayName:hn||home, name:hn||home, location:hn||home}, score:'0'},
  {homeAway:'away', team:{id:'t'+(an||away), abbreviation:away, displayName:an||away, shortDisplayName:an||away, name:an||away, location:an||away}, score:'0'}]}], status:{type:{state:'pre', completed:false, detail:'later', shortDetail:'later'}}});
const NCAAB=[ev('1','M-OH','TA&M','Miami (OH)','Texas A&M'), ev('2','W&M','L-MD','William & Mary','Loyola Maryland'), ev('3','B&SA','OMA','Bethune-SA','Omaha'),
  ev('4','UTA','TCU','UT Arlington','TCU'), ev('5','UTAH','BYU','Utah','BYU'), ev('6','KCC','NEB','Kansas Christian','Nebraska'), ev('7','KC','DEN','Kansas City','Denver'),
  ev('8','KC','IOWA','Kansas City','Iowa'), ev('9','KC','IOWA','Kansas Christian','Iowa')];   /* 8 and 9: one code, two different teams, the same opponent */
const NBA=[ev('20','UTAH','LAL','Utah Jazz','Lakers')], NFL=[ev('30','KC','DEN','Chiefs','Broncos')];
(async()=>{ const b=await chromium.launch(); const errs=[]; try{
  const ctx=await b.newContext({timezoneId:'America/Chicago', viewport:{width:1280,height:900}}); const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(String(e)));
  await p.route('**/*', r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html', body:html});
    if(/site\.api\.espn\.com/.test(u) && /scoreboard/.test(u)){ const L=/mens-college-basketball/.test(u)?NCAAB:/basketball\/nba/.test(u)?NBA:/football\/nfl/.test(u)?NFL:[];
      return r.fulfill({contentType:'application/json', headers:{'access-control-allow-origin':'*'}, body:JSON.stringify({events:L, week:{number:15}})}); }
    return r.abort(); });
  await p.goto('http://app.test/'); await p.waitForTimeout(1200);
  const R=await p.evaluate(async()=>{ for(const k of ['NCAAB','NBA','NFL']) delete scoreboardCache[k];
    const row=(sport,game,kind,team)=>({name:team||'Some Guard', team:team||undefined, game, matchup:game, side:kind==='prop'?'O':'', sport, market:kind==='prop'?'14.5 Points':'Moneyline', kind:kind||'prop', book:'Novig', offeredRaw:'-110', fairProb:0.55, offeredProb:0.52});
    const rows={moh:row('NCAAB','M-OH @ TA&M'), wm:row('NCAAB','W&M @ L-MD'), bsa:row('NCAAB','B&SA @ OMA'), uta:row('NCAAB','UTA @ TCU'), utaWrong:row('NCAAB','UTA @ BYU'), utah:row('NCAAB','UTAH @ BYU'),
      kcc:row('NCAAB','KCC @ NEB'), kcNeb:row('NCAAB','KC @ NEB'), kcDen:row('NCAAB','KC @ DEN'), kcIowa:row('NCAAB','KC @ IOWA'), glMoh:row('NCAAB','M-OH vs TA&M','moneyline','M-OH'),
      nbaUta:row('NBA','UTA @ LAL'), nflKcc:row('NFL','KCC @ DEN')};
    await attachGameInfo(Object.values(rows));
    const out={}; for(const [k,r] of Object.entries(rows)) out[k]=r.gameInfo&&r.gameInfo.eventId||null;
    out.teamsOf=[teamsOf('M-OH @ TA&M'), teamsOf('W&M vs L-MD'), teamsOf('LAL @ BOS'), teamsOf('BOS-LAL'), teamsOf('UTA @ LAL')];
    const E=await fetchScoreboardDay('NCAAB', ctDay(Date.now()+5*3600e3));
    out.any=[findGameAny(E,'W&M - L-MD'), findGameAny(E,'UTAH vs BYU'), findGameAny(E,'UTA vs BYU'), findGameAny(E,'KC vs IOWA')].map(e=>e&&e.id||null);
    return out; });
  check('codes with & or - are read: M-OH @ TA&M, W&M @ L-MD, B&SA @ OMA find their games', R.moh==='1' && R.wm==='2' && R.bsa==='3', R);
  check('teamsOf reads them too, and plain codes as before (LAL @ BOS, BOS-LAL, UTA → UTAH outside college)', JSON.stringify(R.teamsOf)==='[["M-OH","TA&M"],["W&M","L-MD"],["LAL","BOS"],["BOS","LAL"],["UTAH","LAL"]]', R.teamsOf);
  check('NCAAB: UTA @ TCU is UT Arlington; UTA @ BYU does NOT take Utah’s game; UTAH @ BYU is Utah', R.uta==='4' && R.utaWrong===null && R.utah==='5', R);
  check('NCAAB: KCC @ NEB is Kansas Christian; KC @ NEB does NOT take it; KC @ DEN is Kansas City', R.kcc==='6' && R.kcNeb===null && R.kcDen==='7', R);
  check('NCAAB: KC @ IOWA matches two different teams with one code: no game is taken', R.kcIowa===null, R);
  check('a game line named "M-OH vs TA&M" (no @) finds its game', R.glMoh==='1', R);
  check('findGameAny: W&M - L-MD found; UTAH vs BYU is Utah; UTA vs BYU and KC vs IOWA find nothing', JSON.stringify(R.any)==='["2","5",null,null]', R.any);
  check('NBA keeps UTA = the Jazz (UTAH); NFL keeps KCC = the Chiefs (KC)', R.nbaUta==='20' && R.nflKcc==='30', R);
  check('no page errors', errs.length===0, errs);
}catch(e){ fail++; console.log('FAIL crashed: '+(e&&e.stack||e)); } finally{ await b.close(); }
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
