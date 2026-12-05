// node tests/v5138-review-fixes-test.js — v5.138, the independent review's nine fixes, one check each (each fails on the first v5.138 code):
// 1 BettingPros counts CALLS (the pages setting) per press and the calls-left is refreshed before every decision; 2 the manual Load greys only when the Worker says 0 left; 3 PropLine counts REQUESTS (Worker cap minus used, reserve 40);
// 4 the older auto-load still works in dry-run; 5 the shadow rows dedupe inside one POST and a missing line is null; 6 the shown number is what the cycle can spend, break windows add only to "hand";
// 7 the shadow push waits while the Autopilot is looking; 8 a saved count that is text, null or a list counts as used up; 9 Sportsbook API's calls-left is read by the UTC day.
const fs=require('fs'), path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'), m=html.match(/\/\* ldc-pure:start[\s\S]*?\/\* ldc-pure:end \*\//);
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
const P=new Function(m[0]+'; return {ldcDue, ldcClamp, ldcStateNorm, allowanceOf, ldcManualGrey, LDC_DEF};')();
const T0=Date.parse('2026-12-05T12:00:00Z'), ST={armed:true,killed:false,requireArm:true}, ON={on:true,dry:false};
// 1 (pure): one press costs `cost` calls: with 3 calls a press and a reserve of 10, 12 left is not enough, 13 is
check('1: a BettingPros press costing 3 calls with 12 left (reserve 10) is held back; with 13 left it goes', P.ldcDue(ON,undefined,T0,{status:ST,left:{bettingpros:12},cost:{bettingpros:3}}).source!=='bettingpros' && P.ldcDue(ON,undefined,T0,{status:ST,left:{bettingpros:13},cost:{bettingpros:3}}).source==='bettingpros');
check('1: the day\'s count is in calls: 89 of 90 used and a 2-call press is held back', P.ldcDue(ON,{day:'2026-12-05',n:{bettingpros:89}},T0,{status:ST,cost:{bettingpros:2}}).source!=='bettingpros' && P.ldcDue(ON,{day:'2026-12-05',n:{bettingpros:88}},T0,{status:ST,cost:{bettingpros:2}}).source==='bettingpros');
// 3 (pure)
check('3: PropLine Books: a press of up to 15 requests with 54 left (reserve 40) is held back, with 55 left it goes; the default reserve is 40', P.LDC_DEF.src.propline.reserve===40 && P.ldcDue(ON,{day:'2026-12-05',n:{bettingpros:100,sentinels:1000,sbapi:150}},T0,{status:ST,left:{propline:54},cost:{propline:15}}).go===false && P.ldcDue(ON,{day:'2026-12-05',n:{bettingpros:100,sentinels:1000,sbapi:150}},T0,{status:ST,left:{propline:55},cost:{propline:15}}).source==='propline');
// 8
const used=s=>P.ldcDue(ON,s,T0,{status:ST}).go===false;
check('8: a saved state with today\'s date but n as text, null or a list counts as used up (nothing presses)', used({day:'2026-12-05',n:'5'}) && used({day:'2026-12-05',n:null}) && used({day:'2026-12-05',n:[1,2]}) && P.ldcDue(ON,{day:'2026-12-05'},T0,{status:ST}).go===true, 0);
// 2
check('2: the cycle\'s own 90 of 90 never greys the manual Load; only a fresh Worker 0 does', P.ldcManualGrey(ON,{day:'2026-12-05',n:{bettingpros:90}},T0,10).grey===false && P.ldcManualGrey(ON,{day:'2026-12-05',n:{}},T0,0).grey===true);
// 6
check('6: the shown number is the smaller of the day\'s count left and the minutes left; a break window adds only "hand"', P.allowanceOf('bettingpros',{now:Date.parse('2026-12-05T23:00:00Z'),cost:2}).n===6 && P.allowanceOf('bettingpros',{now:T0,cfg:{on:true,dead:[{from:0,to:6}]}}).n===P.allowanceOf('bettingpros',{now:T0,cfg:{on:true}}).n);
check('9: loadSbapi saves the UTC day with its calls left', /localStorage\.setItem\('mbev\.sbq', JSON\.stringify\(\{left:\+left, limit:\+lim\|\|150, day:todayCT\(\), utc:/.test(html));

const L=require('./v527-jarvis-lib.js'); const {chromium, ev, safe, open}=L;
(async()=>{ const b=await chromium.launch(); const X=await open(b,1280);
  await safe('review fixes in the page', async()=>{
    const R=await ev(X.p,async()=>{ const o={}; localStorage.removeItem('mbev.loadCycle.state'); localStorage.removeItem('mbev.autoLoad'); localStorage.removeItem('mbev.loadCycle.shadow');
      SY={on:false,key:'',dev:'t'}; let loads=0, refreshes=0, order=[]; window._bpLeft=40; const sel=document.getElementById('apiPages'); if(sel){ sel.innerHTML='<option value="3" selected>3</option>'; sel.value='3'; }
      loadApi=async()=>{ loads++; order.push('load'); return 'ok'; }; refreshBudget=async()=>{ refreshes++; order.push('refresh'); window._bpLeft=12; };   /* the Worker now says 12 left: the stale 40 must not be used */
      apStatusLoad=async()=>({armed:true,killed:false,requireArm:true}); boardEditorOpen=()=>false; logEditorOpen=()=>false; shopExchanges=async()=>{}; loadSbapi=async()=>{}; loadPlBoard=async()=>{ window._plbReq=4; };
      ldcCfgSave({on:true,dry:false,src:{bettingpros:{perDay:90,reserve:10,gap:10}}}); await ldcTick(); o.loadsAfterStale=loads; o.refreshes=refreshes;   /* 12 left, 3 a press, reserve 10: held back, so no BettingPros press */
      window._bpLeft=null; refreshBudget=async()=>{ refreshes++; window._bpLeft=60; }; const s0=ldcStateRead(Date.now()); s0.last.bettingpros=0; ldcStateSave(s0); s0.pos=0; ldcStateSave(s0);
      await ldcTick(); o.n1=ldcStateRead(Date.now()).n.bettingpros; o.loads=loads;
      // 3: propline requests, corrected to what was really asked
      const s1=ldcStateRead(Date.now()); s1.pos=3; ldcStateSave(s1); window._ldcPl={at:Date.now(), day:ldcUtcDay(Date.now()), left:200, cap:200, used:0}; apFetch=async()=>({status:200,j:{ok:true,cap:200,usedToday:0}}); await ldcTick(); o.pl=ldcStateRead(Date.now()).n.propline;
      // 4: dry-run keeps the older auto-load working
      localStorage.removeItem('mbev.loadCycle.state'); ldcCfgSave({on:true,dry:true}); let al=0; loadApi=async()=>{ al++; return 'x'; }; window._bpLeft=30; localStorage.setItem('mbev.autoLoad', JSON.stringify({on:true,max:5,res:10,from:0,to:24})); await alTick(); o.alDry=al;
      ldcCfgSave({on:true,dry:false}); localStorage.setItem('mbev.autoLoad', JSON.stringify({on:true,max:5,res:10,from:0,to:24})); await alTick(); o.alLive=al;
      // 5: shadow rows: duplicates inside one batch, and a missing line
      const mk=(extra)=>Object.assign({sport:'NBA',name:'Same Player',side:'O',market:'Points',kind:'prop',book:'Novig',offeredProb:0.45,fairProb:0.6,mktProb:0.5,net:0.3,stake:5,outlier:true,gameInfo:{startISO:'2026-12-06T01:00:00Z'}},extra||{});
      const D=ldcShadowRows([mk({book:'Novig',line:12.5}), mk({book:'Kalshi',line:13.5}), mk({line:undefined}), mk({line:null})], Date.now(), {}, 0.15, 0.08, ()=>false); o.dupRows=D.rows.length; o.dupKeys=new Set(D.rows.map(r=>r.key)).size; o.line=D.rows[0].line;
      // 7: the shadow push waits while the Autopilot is looking
      let posts=0; SY={on:true,key:'k',dev:'t'}; apFetch=async(p)=>{ if(/outliers/.test(p)) posts++; return {status:200,j:{ok:true}}; }; lastRows.forEach(r=>{ r.outlier=true; r.net=0.3; delete r.prior; }); window._apBusy=true; await ldcShadowPush(Date.now()); o.busyPosts=posts; o.pending=window._ldcShadowPending; window._apBusy=false; await ldcShadowPush(Date.now()); o.freePosts=posts;
      // 9: Sportsbook API left only from the same UTC day
      const u=ldcUtcDay(Date.now()), y=ldcUtcDay(Date.now()-86400e3); localStorage.setItem('mbev.sbq', JSON.stringify({left:7,limit:150,day:todayCT(),utc:u})); o.sbToday=ldcLeft().sbapi; localStorage.setItem('mbev.sbq', JSON.stringify({left:7,limit:150,day:todayCT(),utc:y})); o.sbOld=ldcLeft().sbapi; localStorage.setItem('mbev.sbq', JSON.stringify({left:7,limit:150,day:todayCT()})); o.sbNoUtc=ldcLeft().sbapi;
      return o; });
    L.check('1: the calls left is refreshed before the decision (the stale 40 is replaced by the Worker\'s 12, so a 3-call press is held back)', R.refreshes>=1 && R.loadsAfterStale===0, R);
    L.check('1: with 60 left a BettingPros press counts 3 calls (the pages setting), not 1', R.n1===3 && R.loads===1, [R.n1,R.loads]);
    L.check('3: a PropLine press is counted as 15 requests before it runs and corrected to the 4 really asked', R.pl===4, R.pl);
    L.check('4: with the cycle on in dry-run the older auto-load still presses Load; with the cycle really on it does not', R.alDry===1 && R.alLive===1, [R.alDry,R.alLive]);
    L.check('5: four rows with the same key (book and line left out of it) go once, and a missing line is null, not 0', R.dupRows===1 && R.dupKeys===1 && R.line===12.5, R);
    L.check('7: while the Autopilot is looking the shadow push waits (nothing posted, marked pending) and goes when it is free', R.busyPosts===0 && R.pending===true && R.freePosts===1, R);
    L.check('9: Sportsbook API\'s calls left count only when saved on the same UTC day (old or undated ones do not)', R.sbToday===7 && R.sbOld===null && R.sbNoUtc===null, [R.sbToday,R.sbOld,R.sbNoUtc]);
    const N=await ev(X.p,()=>{ const D=ldcShadowRows([{sport:'NBA',name:'A',side:'O',market:'P',book:'N',offeredProb:0.4,fairProb:0.6,mktProb:0.5,net:0.3,stake:1,outlier:true,line:undefined}], Date.now(), {}, 0.15, 0.08, ()=>false); return D.rows[0].line; });
    L.check('5: a missing line is sent as null', N===null, N);
  });
  L.check('no page errors', X.errs.length===0, X.errs.slice(0,3));
  await b.close(); const r=L.res(); console.log('\n'+(pass+r.pass)+' passed, '+(fail+r.fail)+' failed'); process.exit((fail+r.fail)?1:0); })();
