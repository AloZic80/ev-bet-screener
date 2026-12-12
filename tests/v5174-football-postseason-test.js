// node tests/v5174-football-postseason-test.js — v5.174 (owner: Kennesaw State @ Tulsa, Tue 12/15/2026 4:30 PM CT: "its game is not known"). The football week read
// (fetchScoreboard for NFL and NCAAF) learns ESPN's week from a dates= read, then asked scoreboard?week=N&seasontype=2. In bowl weeks and the NFL playoffs ESPN's week is
// a POSTSEASON week (season.type 3, week 1, 2 …), so the request read week 1 of the REGULAR season (August) and no bowl game was found. Now the season type comes from
// the same dates= answer: postseason asks seasontype=3; the regular season asks exactly as before (seasontype=2). Recorded-shape answers: top-level season {type, year}
// and week {number}, as ESPN's scoreboard gives them.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const BOWL=new Date(Date.now()+6*864e5).toISOString(), AUG='2026-08-29T23:00:00Z', REG=new Date(Date.now()+6*864e5).toISOString();   /* 6 days ahead: past the Board's day-by-day reads (today − 3 … + 4) */
const st={type:{state:'pre', completed:false, detail:'later', shortDetail:'later', name:'STATUS_SCHEDULED'}};
const team=(id,ab,nm)=>({id, abbreviation:ab, displayName:nm, shortDisplayName:nm, name:nm, location:nm});
const ev=(id,date,a,h)=>({id, date, name:a.displayName+' at '+h.displayName, status:st, competitions:[{date, status:st, competitors:[{homeAway:'home', team:h, score:'0'},{homeAway:'away', team:a, score:'0'}]}]});
const KENN=team('338','KENN','Kennesaw State'), TLSA=team('202','TLSA','Tulsa'), GT=team('59','GT','Georgia Tech'), CLEM=team('228','CLEM','Clemson');
const BUF=team('2','BUF','Bills'), MIA=team('15','MIA','Dolphins'), KC=team('12','KC','Chiefs'), DEN=team('7','DEN','Broncos');
function answer(u, mode){ const q=new URL(u).searchParams, cf=/college-football/.test(u), wk=q.get('week'), stp=q.get('seasontype');
  const meta=mode==='post'?{season:{type:3, year:2026}, week:{number:1}}:{season:{type:2, year:2026}, week:{number:cf?16:15}};
  if(q.get('dates')) return Object.assign({events:[]}, meta);   /* the day reads: nothing (the game is 6 days ahead) */
  if(mode==='post'){ if(wk==='1' && stp==='3') return {events:[cf?ev('401',BOWL,KENN,TLSA):ev('501',BOWL,MIA,BUF)]}; if(wk==='1' && stp==='2') return {events:[cf?ev('301',AUG,GT,CLEM):ev('302',AUG,KC,DEN)]}; return {events:[]}; }
  if(stp==='2' && wk===(cf?'16':'15')) return {events:[cf?ev('601',REG,GT,CLEM):ev('602',REG,KC,DEN)]}; return {events:[]}; }
async function run(b, mode){ const ctx=await b.newContext({timezoneId:'America/Chicago', viewport:{width:1280,height:900}}); const p=await ctx.newPage(); const errs=[], asked=[];
  p.on('pageerror',e=>errs.push(String(e)));
  await p.route('**/*', r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html', body:html});
    if(/site\.api\.espn\.com/.test(u) && /scoreboard/.test(u)){ if(/football\/(nfl|college-football)\//.test(u)) asked.push(u.replace(/^https:\/\/site\.api\.espn\.com\/apis\/site\/v2\/sports\//,''));
      const body=/football\/(nfl|college-football)\//.test(u)?answer(u,mode):{events:[]}; return r.fulfill({contentType:'application/json', headers:{'access-control-allow-origin':'*'}, body:JSON.stringify(body)}); }
    return r.abort(); });
  await p.goto('http://app.test/'); await p.waitForTimeout(1200);
  const R=await p.evaluate(async(mode)=>{ for(const k of ['NFL','NCAAF']){ delete scoreboardCache[k]; delete weekCache[k]; }
    const row=(sport,game)=>({name:game.split(' @ ')[1], team:game.split(' @ ')[1], game, matchup:game, side:'', sport, market:'Moneyline', kind:'moneyline', book:'Novig', offeredRaw:'-110', fairProb:0.55, offeredProb:0.52});
    const rows=mode==='post'?{cf:row('NCAAF','KENN @ TLSA'), nfl:row('NFL','MIA @ BUF')}:{cf:row('NCAAF','GT @ CLEM'), nfl:row('NFL','KC @ DEN')};
    await attachGameInfo(Object.values(rows));
    return {cf:rows.cf.gameInfo&&rows.cf.gameInfo.eventId||null, nfl:rows.nfl.gameInfo&&rows.nfl.gameInfo.eventId||null, wk:{NFL:weekCache.NFL, NCAAF:weekCache.NCAAF}}; }, mode);
  await ctx.close(); return {R, asked:asked.filter(u=>/[?&]week=/.test(u)), errs}; }
(async()=>{ const b=await chromium.launch(); const errs=[]; try{
  const P=await run(b,'post'); errs.push(...P.errs);
  check('bowl week: Kennesaw State @ Tulsa (6 days ahead) is found by the week read (postseason week 1)', P.R.cf==='401', P);
  check('NFL playoffs: Dolphins @ Bills is found the same way', P.R.nfl==='501', P);
  check('postseason: the week reads ask seasontype=3 with ESPN’s week (1), never seasontype=2', P.asked.length>=2 && P.asked.every(u=>/[?&]week=1&seasontype=3(&|$)/.test(u)), P.asked);
  check('the week number kept for the rest of the app is ESPN’s own (1)', P.R.wk.NFL===1 && P.R.wk.NCAAF===1, P.R.wk);
  const G=await run(b,'reg'); errs.push(...G.errs);
  check('regular season: the games are found as before', G.R.cf==='601' && G.R.nfl==='602', G);
  check('regular season: the week URLs are unchanged: week=N&seasontype=2, NCAAF with &groups=80&limit=400, NFL with &limit=300', G.asked.some(u=>/^football\/college-football\/scoreboard\?week=16&seasontype=2&groups=80&limit=400$/.test(u)) && G.asked.some(u=>/^football\/nfl\/scoreboard\?week=15&seasontype=2&limit=300$/.test(u)), G.asked);
  check('no page errors', errs.length===0, errs);
}catch(e){ fail++; console.log('FAIL crashed: '+(e&&e.stack||e)); } finally{ await b.close(); }
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
