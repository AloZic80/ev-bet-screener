// node tests/v5153-pm-publish-test.js [index.html] — v5.153 (owner 2026-12-07: "Build Polymarket", "turn on the icon on Autopilot"; Worker v3.171 shape): the screener publishes a Polymarket US pick NEXT TO an approved
// Novig Autopilot moneyline, never instead of it, never choosing between them (the Worker's cross-book lock sends only one). Only when: the Novig pick is ap:true (every Autopilot rule already passed: the same chance,
// floor and stake), the exact market is known (pmMatch), Polymarket is at or under its own "OK up to" (the same conservative chance after its own fee) and no worse than Novig after both fees, the stake is at least
// $2.50, and nothing in this game is already bet. The Novig picks are byte for byte the same with or without it; a NO side is never published; the pick list never grows past the Worker's 200 at a Novig pick's cost.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
(async()=>{ const b=await chromium.launch(); try{
  const A=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const P=A.page;
  const R=await P.evaluate(async()=>{ const R={}, W=window, now=Date.now();
    W.scApproved=()=>true; W.autoTabOk=()=>true; W.autoSportOk=()=>true; localStorage.setItem('mbev.autoSend','1');
    const startISO=new Date(now+6*3600e3).toISOString(), etDay=new Date(Date.parse(startISO)).toLocaleDateString('en-CA',{timeZone:'America/New_York'}), SLUG='aec-nba-lal-bos-'+etDay;
    const gi={startISO, teams:[{ha:'away', abbr:'LAL', loc:'Los Angeles', nick:'Lakers', name:'Los Angeles Lakers'},{ha:'home', abbr:'BOS', loc:'Boston', nick:'Celtics', name:'Boston Celtics'}]};
    const pmQ=o=>({q:Object.assign({ok:true, src:'poly', price:0.45, ref:SLUG, title:'Lakers vs. Celtics'}, o||{}), at:Date.now()});
    let ix=0; const ml=o=>Object.assign({idx:900+(ix++), kind:'moneyline', name:'Los Angeles Lakers', team:'LAL', market:'Moneyline', side:'', game:'LAL @ BOS', sport:'NBA', book:'Novig', apiKey:'', src:'', stake:5, fairProb:0.58, mktProb:0.5, offeredProb:0.47, offeredRaw:'+113', actProb:0.528, actNet:0.06, net:0.06, pass:true, gameInfo:JSON.parse(JSON.stringify(gi)), _apQ:{ref:'nv-mkt', outcome:'nv-out'}, _apQAt:now, _apPmQ:pmQ()}, o||{});
    const prop=o=>Object.assign(ml({kind:'prop', name:'Jayson Tatum', team:'', market:'27.5 Points', side:'O', _apQ:{ref:'nv-p', outcome:'nv-po'}}), o||{});
    const body=rows=>{ lastRows=rows; return JSON.parse(JSON.stringify(caPicksBody())); };
    const noPm=rows=>{ const k=W.caPmAdd; W.caPmAdd=(r,p)=>p; try{ return body(rows); } finally{ W.caPmAdd=k; } };   /* the list exactly as v5.152 built it */
    const pmOf=B=>B.picks.filter(p=>/polymarket/i.test(p.book));
    // 1. the exact match
    { const rows=[prop(), ml()], B=body(rows), O=noPm([prop(), ml()]), pm=pmOf(B), nv=B.picks.find(p=>p.book==='Novig' && p.kind==='moneyline'), r=rows[1];
      R.exact={n:pm.length, pm:pm[0], nv, sameNovig:JSON.stringify(B.picks.slice(0,2))===JSON.stringify(O.picks), last:B.picks.length===3 && B.picks[2]===undefined?false:/polymarket/i.test(B.picks[2].book), ok:maxPriceFor(okProbR(r),'Polymarket US',cfgRead().eMin), slug:SLUG}; }
    // 2. Novig unchanged when no market is found (and in every "no" case below)
    const noCases={ 'no Polymarket price read yet':{_apPmQ:null}, 'the Worker found no market':{_apPmQ:pmQ({ok:false, note:'Polymarket: game not found'})}, 'a slug of another game':{_apPmQ:pmQ({ref:'aec-nba-lal-nyk-'+etDay})},
      'the pick team is the NO side (second in the slug)':{_apPmQ:pmQ({ref:'aec-nba-bos-lal-'+etDay})}, 'the Worker answered NO':{_apPmQ:pmQ({title:'NO · Lakers vs. Celtics'})}, 'another day':{_apPmQ:pmQ({ref:'aec-nba-lal-bos-2026-01-01'})},
      'a start time 2 days off':{gameInfo:Object.assign(JSON.parse(JSON.stringify(gi)),{startISO:new Date(now+54*3600e3).toISOString()})}, /* v5.168: a Polymarket pick needs a stake of $1 or more (was $2.50), so the too-small stake is now $0.99 */ 'a stake of $0.99':{stake:0.99}, 'already bet (prior)':{prior:{name:'Los Angeles Lakers', stake:3}},
      'an order waiting':{waitOrder:{book:'poly', price:0.45}}, 'a bet on the other team of this game':{otherSideOf:{name:'Boston Celtics'}}, 'the same bet at another line':{moved:{name:'Los Angeles Lakers'}},
      'Polymarket costlier than Novig after both fees':{_apPmQ:pmQ({price:0.47})}, 'Polymarket above its own OK up to':{_apPmQ:pmQ({price:0.52}), offeredProb:0.6}, 'a price read over 10 minutes ago':{_apPmQ:Object.assign(pmQ(),{at:now-11*60e3})},
      'a Draw':{name:'Draw'}, 'a spread':{kind:'spread', market:'-3.5 Spread'}, 'a league Polymarket does not list':{sport:'EPL'}, 'the Novig pick was not approved for the Autopilot (no Novig market)':{_apQ:null}, 'a ProphetX card':{book:'ProphetX'} };
    R.no=Object.keys(noCases).map(k=>{ const B=body([prop(), ml(noCases[k])]), O=noPm([prop(), ml(noCases[k])]); return {k, pm:pmOf(B).length, same:JSON.stringify(B)===JSON.stringify(O)}; });
    // Automatic sending off: no Novig ap pick, so no Polymarket pick
    localStorage.setItem('mbev.autoSend','0'); { const B=body([ml()]); R.autoOff={pm:pmOf(B).length, ap:B.picks.filter(p=>p.ap).length}; } localStorage.setItem('mbev.autoSend','1');
    // a NO side is never published, whatever the input
    { const all=[]; for(let i=0;i<6;i++){ const B=body([ml({_apPmQ:pmQ({price:0.40+i*0.01})}), ml({name:'Boston Celtics', team:'BOS', _apPmQ:pmQ({price:0.40})})]); pmOf(B).forEach(p=>all.push(p)); } R.sides=all.map(p=>p.pmSide); R.teams=all.map(p=>p.team); }
    // 200: a full list of Novig picks is never cut for a Polymarket pick
    { const rows=[]; for(let i=0;i<199;i++) rows.push(prop({name:'P'+i})); rows.push(ml()); const B=body(rows); R.cap={n:B.picks.length, pm:pmOf(B).length, novigLast:B.picks[199]&&B.picks[199].book}; rows.pop(); rows.unshift(ml()); const B2=body(rows); R.cap2={n:B2.picks.length, pm:pmOf(B2).length}; }
    // the push: the Polymarket price is read only for the Novig moneylines the Autopilot may send; the body sent is the one above
    { const asked=[]; W.quoteFor=async(o,bk)=>{ asked.push(bk+':'+o.kind); return bk==='Polymarket US'?{ok:true, src:'poly', price:0.45, ref:SLUG, title:'Lakers vs. Celtics'}:{ok:true, ref:'nv-mkt', outcome:'nv-out'}; };
      let sent=null; W.apFetch=async(p,m,bd)=>{ if(p==='/ca/picks') sent=bd; return {j:{ok:true}}; }; W.apStatusLoad=async()=>{}; const keepSY=SY; SY={key:'k'};
      lastRows=[prop({_apQ:null}), ml({_apQ:null, _apPmQ:null}), ml({name:'Boston Celtics', team:'BOS', _apQ:null, _apPmQ:null, stake:0.99})]; window._caPSig=null; await caPicksPush(true); SY=keepSY;
      R.push={asked, pm:sent?pmOf(sent).map(p=>({team:p.team, pmSlug:p.pmSlug, pmSide:p.pmSide, ap:p.ap})):null, nv:sent?sent.picks.filter(p=>p.book==='Novig').length:null}; }
    return R; });
  const E=R.exact, pm=E.pm||{}, nv=E.nv||{};
  check('an exact market: one Polymarket pick next to the approved Novig moneyline', E.n===1 && nv.ap===true, E);
  check('its shape is the Worker v3.171 one: ap true, book Polymarket, pmSlug, pmSide "yes", team, okUpTo 0-1, stake, startISO, name, game, sport, league', pm.ap===true && pm.book==='Polymarket' && pm.pmSlug===E.slug && pm.pmSide==='yes' && pm.team==='Los Angeles Lakers' && pm.okUpTo>0 && pm.okUpTo<1 && pm.stake===5 && pm.startISO===nv.startISO && pm.name===nv.name && pm.game===nv.game && pm.sport==='NBA' && pm.league==='nba' && pm.kind==='moneyline', pm);
  check('the same stake, chance, edge and team as the Novig pick (no math changed); the team is the one the Novig pick carries, so the Worker lock sees one team', pm.stake===nv.stake && pm.chance===nv.chance && pm.edge===nv.edge && pm.team===nv.team, [pm,nv]);
  check('its own key ("pm|" + the Novig key: the lock compares two different picks), and okUpTo from the same conservative chance after Polymarket’s fee', pm.key==='pm|'+nv.key && Math.abs(pm.okUpTo-E.ok)<1e-12 && pm.okUpTo!==nv.okUpTo, [pm.key, nv.key, pm.okUpTo, E.ok, nv.okUpTo]);
  check('the Novig picks are byte for byte the list without Polymarket; the Polymarket pick comes after them', E.sameNovig && E.last, E);
  R.no.forEach(x=>check('no Polymarket pick when '+x.k+', and the whole list is byte for byte the v5.152 one', x.pm===0 && x.same, x));
  check('Automatic sending off: no Novig Autopilot pick, so no Polymarket pick', R.autoOff.pm===0 && R.autoOff.ap===0, R.autoOff);
  check('a NO side is never published: every Polymarket pick published is "yes" and on the first (YES) team', R.sides.length>0 && R.sides.every(s=>s==='yes') && R.teams.every(t=>t==='Los Angeles Lakers'), [R.sides,R.teams]);
  check('200 picks: a Polymarket pick is never added at a Novig pick’s cost (the list stays at 200, the 200th is Novig)', R.cap.n===200 && R.cap.pm===0 && R.cap.novigLast==='Novig' && R.cap2.n===200 && R.cap2.pm===0, [R.cap,R.cap2]);
  check('the push reads Polymarket only for the eligible Novig moneyline (not the prop, not the $0.99 one; v5.168: was $2) and publishes its pick', R.push.asked.filter(x=>/^Polymarket/.test(x)).length===1 && R.push.asked.includes('Polymarket US:moneyline') && R.push.pm && R.push.pm.length===1 && R.push.pm[0].pmSide==='yes' && R.push.pm[0].ap===true && R.push.nv===3, R.push);
  check('no page errors', A.errors.length===0, A.errors);
  await A.ctx.close();
} finally { await b.close(); } console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
