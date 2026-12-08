// node tests/v5159-px-publish-test.js — v5.159 (owner 2026-12-08: ProphetX bets from the Worker): the screener marks an approved ProphetX pick for the Worker's Autopilot (ap:true) and gives the Worker its lookup question (pxq), only while the ProphetX box is ticked and every rule the tab's own ProphetX send uses passes. The Novig picks are byte for byte the same; nothing here places an order.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
(async()=>{ const b=await chromium.launch(); try{
  const A=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const P=A.page;
  const R=await P.evaluate(async()=>{ const R={}, W=window, now=Date.now();
    W.scApproved=()=>true; W.autoTabOk=()=>true; W.autoSportOk=()=>true; localStorage.setItem('mbev.autoSend','1');
    const startISO=new Date(now+6*3600e3).toISOString();
    const gi={startISO, teams:[{ha:'away', abbr:'LAL', loc:'Los Angeles', nick:'Lakers', name:'Los Angeles Lakers'},{ha:'home', abbr:'BOS', loc:'Boston', nick:'Celtics', name:'Boston Celtics'}]};
    let ix=0; const ml=o=>Object.assign({idx:900+(ix++), kind:'moneyline', name:'Los Angeles Lakers', team:'LAL', market:'Moneyline', side:'', game:'LAL @ BOS', sport:'NBA', book:'ProphetX', apiKey:'', src:'', stake:5, fairProb:0.58, mktProb:0.5, offeredProb:0.47, offeredRaw:'+113', actProb:0.528, actNet:0.06, net:0.06, pass:true, gameInfo:JSON.parse(JSON.stringify(gi))}, o||{});
    const body=rows=>{ lastRows=rows; return JSON.parse(JSON.stringify(caPicksBody())); };
    const noPm=rows=>{ const k=W.caPmAdd; W.caPmAdd=(r,p)=>p; try{ return body(rows); } finally{ W.caPmAdd=k; } };
    const pxOf=B=>B.picks.find(p=>/prophetx/i.test(p.book));
    localStorage.setItem('mbev.autoSendPx','1');
    { const B=noPm([ml()]), p=pxOf(B); R.on={ap:p&&p.ap, pxq:p&&p.pxq, key:p&&p.key, book:p&&p.book, okUpTo:p&&p.okUpTo, stake:p&&p.stake, startISO:p&&p.startISO}; }
    localStorage.setItem('mbev.autoSendPx','0');
    { const B=noPm([ml()]), p=pxOf(B); R.off={ap:p&&p.ap, hasPxq:!!(p&&p.pxq)}; }
    localStorage.setItem('mbev.autoSendPx','1');
    { const B=noPm([ml({apiKey:'plb-1'})]), p=pxOf(B); R.plb={ap:p&&p.ap, hasPxq:!!(p&&p.pxq)}; }
    { const B=noPm([ml({stake:0})]), p=pxOf(B); R.nostake={ap:p&&p.ap}; }
    { const B=noPm([ml({gameInfo:Object.assign(JSON.parse(JSON.stringify(gi)),{startISO:''})})]), p=pxOf(B); R.nostart={ap:p&&p.ap}; }
    { W.scApproved=()=>false; const B=noPm([ml()]); R.notApproved=B.picks.length; W.scApproved=()=>true; }
    { W.autoTabOk=()=>false; const B=noPm([ml()]), p=pxOf(B); R.badTab=(p&&p.ap)||false; W.autoTabOk=()=>true; }
    { const nv=ml({book:'Novig', _apQ:{ref:'nv-mkt', outcome:'nv-out'}, _apQAt:now}), B=noPm([nv]), p=B.picks.find(x=>x.book==='Novig'); R.novig={ap:p&&p.ap, hasPxq:!!(p&&p.pxq), ref:p&&p.ref}; }
    return R; });
  check('ProphetX box ticked: an approved ProphetX moneyline is marked ap:true for the Worker', R.on.ap===true, R.on);
  check('... and carries the lookup question (pxq) with the team, start and kind the Worker reads', typeof R.on.pxq==='string' && /kind=moneyline/.test(R.on.pxq) && /start=/.test(R.on.pxq), R.on.pxq);
  check('... with the same key, Board stake, OK-up-to and start the tab sends', !!R.on.key && R.on.stake===5 && R.on.okUpTo>0 && !!R.on.startISO, R.on);
  check('ProphetX box NOT ticked: not marked for the Worker, no question', R.off.ap===false && R.off.hasPxq===false, R.off);
  check('a row from the PropLine board (plb-) is never marked', R.plb.ap===false && R.plb.hasPxq===false, R.plb);
  check('no stake, no start time, not approved, tab not allowed: never marked', R.nostake.ap===false && R.nostart.ap===false && R.notApproved===0 && !R.badTab, R);
  check('a Novig pick is unchanged: marked by its own rules, no pxq', R.novig.ap===true && R.novig.hasPxq===false && R.novig.ref==='nv-mkt', R.novig);
} finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
