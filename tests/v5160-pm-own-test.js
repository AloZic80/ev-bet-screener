// node tests/v5160-pm-own-test.js — v5.160 (owner 2026-12-08: Polymarket US must bet any approved pick on its own, not only next to an approved Novig moneyline): an approved Polymarket US moneyline row is published for the Worker's Autopilot by itself (book Polymarket, ap:true, YES on its team), under the same rules as the pick next to a Novig one.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
(async()=>{ const b=await chromium.launch(); try{
  const A=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const P=A.page;
  const R=await P.evaluate(async()=>{ const R={}, W=window, now=Date.now();
    W.scApproved=()=>true; W.autoTabOk=()=>true; W.autoSportOk=()=>true; localStorage.setItem('mbev.autoSend','1');
    const startISO=new Date(now+6*3600e3).toISOString(), etDay=new Date(Date.parse(startISO)).toLocaleDateString('en-CA',{timeZone:'America/New_York'}), SLUG='aec-nba-lal-bos-'+etDay;
    const gi={startISO, teams:[{ha:'away', abbr:'LAL', loc:'Los Angeles', nick:'Lakers', name:'Los Angeles Lakers'},{ha:'home', abbr:'BOS', loc:'Boston', nick:'Celtics', name:'Boston Celtics'}]};
    const pmQ=o=>({q:Object.assign({ok:true, src:'poly', price:0.45, ref:SLUG, title:'Lakers vs. Celtics'}, o||{}), at:Date.now()});
    let ix=0; const row=o=>Object.assign({idx:900+(ix++), kind:'moneyline', name:'Los Angeles Lakers', team:'LAL', market:'Moneyline', side:'', game:'LAL @ BOS', sport:'NBA', book:'Polymarket US', apiKey:'', src:'', stake:5, fairProb:0.58, mktProb:0.5, offeredProb:0.45, offeredRaw:'+122', actProb:0.528, actNet:0.06, net:0.06, pass:true, gameInfo:JSON.parse(JSON.stringify(gi)), _apPmQ:pmQ()}, o||{});
    const body=rows=>{ lastRows=rows; return JSON.parse(JSON.stringify(caPicksBody())); };
    const pmOf=B=>B.picks.filter(p=>/polymarket/i.test(p.book) && p.ap===true);
    { const B=body([row()]), pm=pmOf(B); R.on={n:pm.length, p:pm[0], all:B.picks.length}; }
    const no={ 'no quote read':{_apPmQ:null}, 'the Worker found no market':{_apPmQ:pmQ({ok:false})}, 'the NO side (second in the slug)':{_apPmQ:pmQ({ref:'aec-nba-bos-lal-'+etDay})}, 'a quote over 10 minutes old':{_apPmQ:Object.assign(pmQ(),{at:now-11*60e3})},
      'price above OK up to':{_apPmQ:pmQ({price:0.60})}, 'stake $0.99 (v5.168: the smallest bet is $1)':{stake:0.99}, 'already bet':{prior:{name:'x', stake:3}}, 'an order waiting':{waitOrder:{book:'poly', price:0.45}}, 'the other team bet':{otherSideOf:{name:'Boston Celtics'}}, 'a Draw':{name:'Draw'}, 'a spread':{kind:'spread', market:'-3.5 Spread'}, 'a league Polymarket does not list':{sport:'EPL'}, 'a PropLine card':{apiKey:'plb-1'}, 'a Kalshi row with a fresh Polymarket quote':{book:'Kalshi'}, 'a Novig row with no Novig quote but a fresh Polymarket quote':{book:'Novig'}, 'a Polymarket answer titled NO':{_apPmQ:pmQ({title:'NO · Lakers vs. Celtics'})}, 'no start time':{gameInfo:Object.assign(JSON.parse(JSON.stringify(gi)),{startISO:''})} };
    R.no=Object.keys(no).map(k=>({k, n:pmOf(body([row(no[k])])).length}));
    W.autoTabOk=()=>false; R.badTab=pmOf(body([row()])).length; W.autoTabOk=()=>true;
    W.scApproved=()=>false; R.notApproved=pmOf(body([row()])).length; W.scApproved=()=>true;
    localStorage.setItem('mbev.autoSend','0'); R.autoOff=pmOf(body([row()])).length; localStorage.setItem('mbev.autoSend','1');
    { const k=W.acCapKeys; W.acCapKeys=()=>new Set(); R.withCap=pmOf(body([row()])).length; W.acCapKeys=k; }
    { const B=body([row({book:'Novig', _apQ:{ref:'nv-mkt', outcome:'nv-out'}, _apQAt:now})]); R.novigStill={nv:B.picks.filter(p=>p.book==='Novig'&&p.ap).length}; }
    { const asked=[]; W.quoteFor=async(o,bk)=>{ asked.push(bk); return {ok:true, src:'poly', price:0.45, ref:SLUG, title:'Lakers vs. Celtics'}; }; let sent=null; W.apFetch=async(p,m,bd)=>{ if(p==='/ca/picks') sent=bd; return {j:{ok:true}}; }; W.apStatusLoad=async()=>{}; const keepSY=SY; SY={key:'k'};
      lastRows=[row({_apPmQ:null})]; window._caPSig=null; await caPicksPush(true); SY=keepSY; R.push={asked:asked.slice(), pm:sent?pmOf(sent).length:-1}; }
    return R; });
  const p=R.on.p||{};
  check('an approved Polymarket US moneyline row is published by itself: book Polymarket, ap:true, YES, its team and slug', R.on.n===1 && p.pmSide==='yes' && /Lakers/.test(p.team) && /^aec-nba-lal-bos-/.test(p.pmSlug) && p.kind==='moneyline', R.on);
  check('... with the row stake, chance and edge, and OK up to at or above the price', p.stake===5 && p.okUpTo>0.45 && p.okUpTo<1 && p.price===0.45 && p.chance>0 && /^pm\|/.test(p.key), p);
  check('every "no" case publishes nothing', R.no.every(x=>x.n===0), R.no.filter(x=>x.n!==0));
  check('tab not allowed, not approved, Automatic sending off, or the daily cap on: nothing', R.badTab===0 && R.notApproved===0 && R.autoOff===0 && R.withCap===0, [R.badTab,R.notApproved,R.autoOff,R.withCap]);
  check('a Novig row is unchanged (still marked by its own rules)', R.novigStill.nv===1, R.novigStill);
  check('the push asks Polymarket US for the quote of a Polymarket row and sends the pick', R.push.asked.indexOf('Polymarket US')>=0 && R.push.pm===1, R.push);
} finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
