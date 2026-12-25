// node tests/v5185-px-question-test.js — v5.185 (owner 2026-12-25: "fix the ProphetX pick"): the question the Worker gets for a ProphetX bet. The teams are shaped as the app really builds them from ESPN's schedule
// (name = the SHORT name, "Steelers"; loc and nick apart), not as the older tests shaped them (name = the full name). ProphetX lists the full name, so the question now carries both spellings (home, away, team as before; hf, af new)
// and the two team codes (hc, ac), plus the code of the pick's own team (tc). The pick the screener publishes carries the same question. Nothing here places an order.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
(async()=>{ const b=await chromium.launch(); try{
  const A=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const P=A.page; const errs=[]; P.on('pageerror',e=>errs.push(String(e)));
  const R=await P.evaluate(async()=>{ const R={}, W=window, now=Date.now();
    // ESPN's own fields for a team, as gameStatusOf keeps them: name = shortDisplayName, loc = location, nick = name
    const T=(ha,abbr,short,loc,nick)=>({ha, id:abbr, abbr, name:short, loc, nick});
    const startISO=new Date(now+30*3600e3).toISOString();
    const nfl={startISO, teams:[T('away','CAR','Panthers','Carolina','Panthers'), T('home','PIT','Steelers','Pittsburgh','Steelers')]};
    const nba={startISO, teams:[T('away','PHX','Suns','Phoenix','Suns'), T('home','HOU','Rockets','Houston','Rockets')]};
    const epl={startISO, teams:[T('away','SUN','Sunderland','Sunderland','Sunderland'), T('home','NEW','Newcastle','Newcastle United','Newcastle United')]};
    const ncaa={startISO, teams:[T('away','TA&M','Texas A&M','Texas A&M','Aggies'), T('home','LSU','LSU','LSU','Tigers')]};
    const bare={startISO, teams:[{ha:'away', abbr:'AAA', name:'Alpha'}, {ha:'home', abbr:'BBB', name:'Beta'}]};
    const q=o=>{ const s=pxSlipQs(o); return s==null?null:Object.fromEntries(new URLSearchParams(s)); };
    R.spread=q({kind:'spread', sport:'NFL', name:'Carolina Panthers', team:'CAR', market:'-3 Spread', gameInfo:nfl});
    R.spreadRaw=pxSlipQs({kind:'spread', sport:'NFL', name:'Carolina Panthers', team:'CAR', market:'-3 Spread', gameInfo:nfl});
    R.home=q({kind:'spread', sport:'NFL', name:'Pittsburgh Steelers', team:'PIT', market:'+3 Spread', gameInfo:nfl});
    R.ml=q({kind:'moneyline', sport:'NBA', name:'Houston Rockets', team:'HOU', market:'Moneyline', gameInfo:nba});
    R.total=q({kind:'total', sport:'NFL', name:'Over', side:'O', market:'45.5 Total', gameInfo:nfl});
    R.prop=q({kind:'prop', sport:'NBA', name:'Jabari Smith Jr.', side:'O', market:'1.5 Assists', gameInfo:nba, start:nba.startISO});
    R.soccer=q({kind:'spread', sport:'EPL', name:'Newcastle United', team:'NEW', market:'-0.5', gameInfo:epl});
    R.college=q({kind:'spread', sport:'NCAAF', name:'Texas A&M', team:'TA&M', market:'-6.5', gameInfo:ncaa});
    R.bare=q({kind:'total', sport:'NBA', name:'Over', side:'O', market:'210.5', gameInfo:bare});
    R.full=[pxFullName({loc:'Pittsburgh', nick:'Steelers'}), pxFullName({loc:'Newcastle United', nick:'Newcastle United'}), pxFullName({loc:'LA', nick:'LA Clippers'}), pxFullName({loc:'Inter Miami CF', nick:'Miami'}), pxFullName({loc:'', nick:'Steelers'}), pxFullName({loc:'Pittsburgh'}), pxFullName(null)];
    // the pick the screener publishes for the Worker
    W.scApproved=()=>true; W.autoTabOk=()=>true; W.autoSportOk=()=>true; localStorage.setItem('mbev.autoSend','1'); localStorage.setItem('mbev.autoSendPx','1');
    const row=Object.assign({idx:950, kind:'spread', name:'Carolina Panthers', team:'CAR', market:'-3 Spread', side:'', game:'CAR @ PIT', sport:'NFL', book:'ProphetX', apiKey:'', src:'', stake:3.66, fairProb:0.53, mktProb:0.5, offeredProb:0.4878, offeredRaw:'+105', actProb:0.5105, actNet:0.03, net:0.03, pass:true, gameInfo:JSON.parse(JSON.stringify(nfl))});
    const k=W.caPmAdd; W.caPmAdd=(r,p)=>p; try{ lastRows=[row]; const B=JSON.parse(JSON.stringify(caPicksBody())); const p=B.picks.find(x=>/prophetx/i.test(x.book)); R.pick=p?{ap:p.ap, name:p.name, game:p.game, teams:p.teams, pxq:p.pxq, len:String(p.pxq||'').length, okRe:/^[A-Za-z0-9%+&=*._-]{1,600}$/.test(String(p.pxq||''))}:null; } finally{ W.caPmAdd=k; }
    return R; });
  const S=R.spread||{};
  check('an NFL spread: the short names stay where they were (home, away, team), and the line', S.home==='Steelers' && S.away==='Panthers' && S.team==='Panthers' && S.line==='-3' && S.kind==='spread', S);
  check('... and the question now also carries the full names ProphetX lists (hf, af), the two team codes (hc, ac) and the code of the pick’s own team (tc)', S.hf==='Pittsburgh Steelers' && S.af==='Carolina Panthers' && S.hc==='PIT' && S.ac==='CAR' && S.tc==='CAR', S);
  check('the home team’s spread says the home code', R.home && R.home.team==='Steelers' && R.home.tc==='PIT' && R.home.line==='3', R.home);
  check('a moneyline: the same words, no line', R.ml && R.ml.team==='Rockets' && R.ml.tc==='HOU' && R.ml.hf==='Houston Rockets' && R.ml.af==='Phoenix Suns' && R.ml.hc==='HOU' && R.ml.ac==='PHX' && !('line' in R.ml), R.ml);
  check('a game total names no team (no team, no tc) and still carries both spellings and both codes', R.total && !('team' in R.total) && !('tc' in R.total) && R.total.side==='O' && R.total.line==='45.5' && R.total.hf==='Pittsburgh Steelers' && R.total.af==='Carolina Panthers' && R.total.hc==='PIT' && R.total.ac==='CAR', R.total);
  check('a player prop carries them too', R.prop && R.prop.kind==='prop' && R.prop.player==='Jabari Smith Jr.' && R.prop.hf==='Houston Rockets' && R.prop.af==='Phoenix Suns' && R.prop.hc==='HOU' && R.prop.ac==='PHX' && !('tc' in R.prop), R.prop);
  check('a club whose place and name are the same words is said once, never twice', R.soccer && R.soccer.hf==='Newcastle United' && R.soccer.af==='Sunderland' && R.soccer.home==='Newcastle', R.soccer);
  check('a college: the school and its nickname ("Texas A&M Aggies"), the code with its & kept', R.college && R.college.af==='Texas A&M Aggies' && R.college.hf==='LSU Tigers' && R.college.ac==='TA&M' && R.college.tc==='TA&M' && R.college.away==='Texas A&M', R.college);
  check('teams with only a name: no full names are made up, the codes are still sent', R.bare && !('hf' in R.bare) && !('af' in R.bare) && R.bare.hc==='BBB' && R.bare.ac==='AAA', R.bare);
  check('pxFullName: place + nickname; one inside the other is said once; a missing part gives nothing', JSON.stringify(R.full)===JSON.stringify(['Pittsburgh Steelers','Newcastle United','LA Clippers','Inter Miami CF','','','']), R.full);
  check('the question is still plain query text the Worker keeps whole (letters, digits, % + & = * . _ -), far under 600 characters', typeof R.spreadRaw==='string' && /^[A-Za-z0-9%+&=*._-]{1,600}$/.test(R.spreadRaw) && R.spreadRaw.length<300, [R.spreadRaw, (R.spreadRaw||'').length]);
  const K=R.pick||{}, kq=Object.fromEntries(new URLSearchParams(K.pxq||''));
  check('the published pick: marked for sending, named by its code ("CAR -3"), its game codes beside it', K.ap===true && K.name==='CAR -3' && K.game==='CAR @ PIT' && JSON.stringify(K.teams)===JSON.stringify(['CAR','PIT']), K);
  check('... and its question says the same game and team by code, with both spellings of each name', kq.hc==='PIT' && kq.ac==='CAR' && kq.tc==='CAR' && kq.hf==='Pittsburgh Steelers' && kq.af==='Carolina Panthers' && kq.team==='Panthers' && kq.line==='-3' && K.okRe===true && K.len<300, [kq, K.len]);
  check('no page errors', errs.length===0, errs.slice(0,3));
  await A.ctx.close();
} finally { await b.close(); }
console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })().catch(e=>{ console.error(e); process.exit(1); });
