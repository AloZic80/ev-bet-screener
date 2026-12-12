// node tests/v5170-ca-brain-test.js — v5.170 (Rebuild Step 2, the Worker brain check, practice only: it places nothing): the pick list sent to the Worker (/ca/picks, caPicksBody)
// adds, data only: each pick's model (r.fairProb) and market (r.mktProb), a number 0..1 or left out; the body's app (SCREENER_VERSION) and rej, up to 300 {key, why} for rows
// the tab refused (key = the same pxKey the picks use, at most 160 characters; why at most 60). The whole body stays under 120,000 characters, rej trimmed first.
// The pick list itself is byte-identical to before apart from the two new fields: checked against the same function with the v5.170 additions switched off.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
(async()=>{ const b=await chromium.launch(); try{
  const A=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const P=A.page;
  const R=await P.evaluate(()=>{ const R={}, W=window, keep={scApproved:W.scApproved, caProbs:W.caProbs, caBrainAdd:W.caBrainAdd};
    const now=Date.now(), base=(lastRows&&lastRows[0])?JSON.parse(JSON.stringify(lastRows[0])):{};
    const mk=(i,o)=>Object.assign(JSON.parse(JSON.stringify(base)),{name:'Player '+i, market:'Over '+i+'.5 Points', side:'O', sport:'NBA', book:'Novig', apiKey:'k'+i, src:'api:NBA:props', stake:2, actNet:0.05, net:0.05, actProb:0.55, offeredProb:0.5, fairProb:0.58, mktProb:0.54, pass:true, outlier:false, gameInfo:{startISO:new Date(now+6*3600000).toISOString()}}, o||{});
    const old=()=>{ W.caProbs=()=>({}); W.caBrainAdd=(B)=>B; try{ return JSON.parse(JSON.stringify(caPicksBody())); } finally{ W.caProbs=keep.caProbs; W.caBrainAdd=keep.caBrainAdd; } };
    const strip=(B)=>{ const c=JSON.parse(JSON.stringify(B)); delete c.app; delete c.rej; c.picks=c.picks.map(p=>{ delete p.model; delete p.market; delete p.ident; delete p.cardPrice; delete p.cardAt; return p; }); /* v5.173: + ident, cardPrice, cardAt (new fields for the Worker identity check) */ return c; };
    /* 1: a small Board, half approved; odd rows refused for different reasons */
    const rows=[mk(1),mk(2,{fairProb:null}),mk(3,{mktProb:1.4}),mk(4,{fairProb:'x'}),mk(5,{pass:false}),mk(6,{prior:true}),mk(7,{stake:0}),mk(8,{removed:true}),mk(9),mk(10,{name:'Player 1', market:'Over 1.5 Points'})];
    const ok=new Set([rows[0],rows[1],rows[2],rows[3],rows[8]]); W.scApproved=r=>ok.has(r); lastRows=rows;
    const nw=caPicksBody(), od=old();
    R.app=nw.app===SCREENER_VERSION; R.ver=nw.app;
    R.same=JSON.stringify(strip(nw))===JSON.stringify(od); R.n=[nw.picks.length, od.picks.length];
    R.keysOrder=nw.picks.every((p,i)=>JSON.stringify(Object.keys(od.picks[i]))===JSON.stringify(Object.keys(p).filter(k=>k!=='model'&&k!=='market')));
    R.mm=nw.picks.map(p=>[p.name, 'model' in p ? p.model : '-', 'market' in p ? p.market : '-']);
    R.mmOk=JSON.stringify(R.mm)===JSON.stringify([['Player 1',0.58,0.54],['Player 2','-',0.54],['Player 3',0.58,'-'],['Player 4','-',0.54],['Player 9',0.58,0.54]].map(x=>{ const r=rows.find(q=>q.name===x[0]); return [jvPickTxt(r),x[1],x[2]]; }));
    const pk=new Set(nw.picks.map(p=>p.key));
    R.rej=nw.rej; R.rejOk=Array.isArray(nw.rej) && nw.rej.length<=300 && nw.rej.every(x=>typeof x.key==='string' && x.key.length>0 && x.key.length<=160 && typeof x.why==='string' && x.why.length<=60 && !pk.has(x.key));
    R.rejKeys=nw.rej.map(x=>x.key).sort().join(',')===[rows[4],rows[5],rows[6],rows[7]].map(r=>pxKey(r)).sort().join(',');   /* Player 10 has the same key as Player 1 (a pick): left out */
    R.why=Object.fromEntries(nw.rej.map(x=>[x.key.split('|')[1].replace(/ /g,''), x.why]));
    R.whyOk=R.why.player5==='not past the floor' && R.why.player6==='already bet' && R.why.player7==='no stake' && R.why.player8==='removed';
    /* 2: a large Board: rej at most 300, and the body under 120,000 characters with rej trimmed first, the picks never cut */
    const big=[]; for(let i=0;i<200;i++) big.push(mk(1000+i,{name:'Approved player number '+i+' '+'x'.repeat(30), game:'G'.repeat(50)+i}));
    const ref=[]; for(let i=0;i<900;i++) ref.push(mk(5000+i,{name:'Refused player number '+i+' '+'y'.repeat(150), pass:i%3!==0}));
    const okB=new Set(big); W.scApproved=r=>okB.has(r); lastRows=big.concat(ref);
    const nb=caPicksBody(), ob=old(), len=JSON.stringify(nb).length, lenOld=JSON.stringify(ob).length;
    R.big={len, lenOld, picks:nb.picks.length, rej:nb.rej.length, same:JSON.stringify(strip(nb))===JSON.stringify(ob), maxKey:Math.max(...nb.rej.map(x=>x.key.length)), firstPass:nb.rej.slice(0,5).map(x=>x.why)};
    lastRows=big.slice(0,20).concat(ref); W.scApproved=r=>okB.has(r); const nc=caPicksBody(); R.cap={rej:nc.rej.length, len:JSON.stringify(nc).length, nearFirst:nc.rej.slice(0,300).filter(x=>x.why==='not past the floor').length};
    W.scApproved=keep.scApproved; return R; });
  check('the body says its version (app = SCREENER_VERSION, '+R.ver+')', R.app, R.ver);
  check('the pick list is byte-identical to before apart from model and market (same picks, same order, same fields, same values)', R.same && R.n[0]===R.n[1] && R.n[0]===5 && R.keysOrder, R.n);
  check('model = r.fairProb and market = r.mktProb, each left out when it is not a number from 0 to 1', R.mmOk, R.mm);
  check('rej lists only refused rows, {key, why}, key = the pick key (pxKey) of that row, never a key that is in the picks', R.rejOk && R.rejKeys, R.rej);
  check('each why is the first refusal reason in short words', R.whyOk, R.why);
  check('a big Board: the picks are never cut and stay identical; rej is trimmed so the body is under 120,000 characters', R.big.same && R.big.picks===200 && R.big.len<120000 && R.big.rej<300 && R.big.maxKey<=160, R.big);
  check('rej holds at most 300 rows, the ones past the floor first', R.cap.rej===300 && R.cap.len<120000 && R.cap.nearFirst===0, R.cap);
  check('no page error', A.errors.length===0, A.errors);
  await A.ctx.close();
}catch(e){ fail++; console.log('FAIL crashed: '+(e&&e.stack||e)); } finally{ await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); } })();
