// node tests/v5138-load-cycle-test.js — v5.138 (owner 2026-12-05: an all-day automatic load cycle that is predictable, visible and cannot overspend an API allowance).
// Part 1 (no browser): ldcDue, the pure decision, is checked over simulated days of one-minute ticks: it never presses a source more than its per-day count or its hard ceiling (also with corrupt settings and a corrupt saved state),
// never when the calls left are at the reserve, never inside a break window, never inside the minimum gap, never with Stop all, never with the master off; the rotation order is BettingPros, Sentinels, Sportsbook API, PropLine Books.
// Part 2 (browser): the cycle presses the four existing loads in that order; dry-run presses and writes nothing and says "would load"; Stop all halts it; alTick (the older auto-load) presses nothing while the cycle is on; the settings start OFF + dry-run.
const fs=require('fs'), path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
const m=html.match(/\/\* ldc-pure:start[\s\S]*?\/\* ldc-pure:end \*\//);
if(!m){ check('the pure load-cycle code (ldc-pure) is in index.html', false); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(1); }
const P=new Function(m[0]+'; return {ldcDue, ldcClamp, ldcStateNorm, LDC_ORDER, LDC_HARD, LDC_DEF, ldcDeadAt};')();
const T0=Date.parse('2026-12-05T00:00:00Z'), MIN=60e3, ST={armed:true,killed:false,requireArm:true};
// one simulated day of one-minute ticks; applies each go like the page does (count first, then remember the time and move the rotation)
function simulate(cfg, o){ o=o||{}; let st=o.state, n={}, order=[], left=Object.assign({bettingpros:50,sbapi:80}, o.left||{}), pressedAt=[]; P.LDC_ORDER.forEach(k=>n[k]=0);
  for(let t=T0+(o.fromMin||0)*MIN; t<T0+24*60*MIN; t+=MIN){ const d=P.ldcDue(cfg, st, t, {status:o.status||ST, left:Object.assign({},left), busy:false}); if(!d.go) continue;
    const s=P.ldcStateNorm(st, t); s.n[d.source]++; s.last[d.source]=t; s.pos=(P.LDC_ORDER.indexOf(d.source)+1)%P.LDC_ORDER.length; st=s; n[d.source]++; order.push(d.source); pressedAt.push([d.source,t]); if(d.source==='bettingpros') left.bettingpros--; if(d.source==='sbapi') left.sbapi--; }
  return {n, order, left, pressedAt}; }
const ON={on:true, dry:false};
let r=simulate(ON);
check('defaults: BettingPros never above 90 a day and the calls left never go under the reserve of 10 (50 left to start: 40 presses at most)', r.n.bettingpros<=90 && 50-r.n.bettingpros>=10 && r.n.bettingpros===40, r.n);
check('Sportsbook API: never above 140 a day, never under its reserve 10 (80 left to start: 70 presses at most)', r.n.sbapi<=140 && 80-r.n.sbapi>=10, r.n);
check('PropLine Books never above 100 a day; the Sentinels only by their gap (10 minutes apart)', r.n.propline<=100 && r.n.sentinels<=144, r.n);
check('the order repeats BettingPros, Sentinels, Sportsbook API, PropLine Books (the first cycle)', JSON.stringify(r.order.slice(0,4))==='["bettingpros","sentinels","sbapi","propline"]', r.order.slice(0,8));
check('every source waits its own minimum gap between two presses', ['bettingpros','sentinels','sbapi','propline'].every(k=>{ const g=P.ldcClamp(ON).src[k].gap*MIN, ts=r.pressedAt.filter(x=>x[0]===k).map(x=>x[1]); return ts.every((t,i)=>i===0||t-ts[i-1]>=g); }), 0);
// plenty of calls left, big settings: the per-day count is the lock
const BIG={on:true, dry:false, src:{bettingpros:{perDay:90,reserve:0,gap:10}, sbapi:{perDay:140,reserve:0,gap:10}, propline:{perDay:100,reserve:0,gap:10}, sentinels:{perDay:7,reserve:0,gap:5}}};
r=simulate(BIG,{left:{bettingpros:9999,sbapi:9999}});
check('with plenty of calls left the per-day count stops each source (90, 140 or fewer, 100, and the Sentinels 7)', r.n.bettingpros<=90 && r.n.sbapi<=140 && r.n.propline<=100 && r.n.sentinels===7, r.n);
// corrupt settings: every limit is clamped when read
const BAD=[{on:true,dry:false,src:{bettingpros:{perDay:1e9,reserve:-5,gap:0},sbapi:{perDay:'9999',gap:-1},propline:{perDay:Infinity,gap:NaN},sentinels:{perDay:'x',gap:1}}}, {on:true,dry:false,src:'oops',dead:'no'}, {on:true,dry:false,src:{bettingpros:{perDay:{}, gap:[]}}}, {on:true,dry:false,src:{bettingpros:{perDay:null,reserve:null,gap:null}}}, {on:'yes',dry:false}, null, 'text', 42, [], {on:true,dry:false,src:{bettingpros:{perDay:-50}}}];
let worst=0, allOk=true; BAD.forEach(c=>{ const x=simulate(c,{left:{bettingpros:9999,sbapi:9999}}); P.LDC_ORDER.forEach(k=>{ if(x.n[k]>P.LDC_HARD[k]) allOk=false; }); worst=Math.max(worst,x.n.bettingpros); });
check('corrupt settings (huge, negative, text, null, Infinity, a list) never press a source past its hard ceiling (100, 1000, 150, 200) in a day', allOk && worst<=100, worst);
check('settings that are not on at all (on:"yes", null, text) press nothing: the master must be exactly true', [BAD[4],BAD[5],BAD[6],BAD[7],BAD[8]].every(c=>Object.values(simulate(c).n).every(v=>v===0)), 0);
check('a negative perDay is held to 0 and presses nothing for that source', simulate(BAD[9]).n.bettingpros===0, simulate(BAD[9]).n);
// corrupt saved counters never read as zero
const t1=T0+12*3600e3, due=(st)=>P.ldcDue(ON, st, t1, {status:ST, left:{}, busy:false});
check('a saved state that cannot be read presses nothing (counts as used up), not as zero', due('unreadable').go===false && due([1,2]).go===false && due(7).go===false, [due('unreadable'),due(7)]);
check('a saved count that is text or negative counts as used up for that source', due({day:'2026-12-05',n:{bettingpros:'x',sentinels:-1,sbapi:'y',propline:NaN}}).go===false, due({day:'2026-12-05',n:{bettingpros:'x',sentinels:-1,sbapi:'y',propline:NaN}}));
check('a saved day that is not a date counts as corrupt (nothing presses); a real old day starts fresh', due({day:'garbage',n:{}}).go===false && due({day:'2026-12-04',n:{bettingpros:90,sentinels:1000,sbapi:140,propline:100}}).go===true, 0);
check('the count restarts on the UTC day: at 23:59 UTC all used, at 00:00 UTC (6 PM Central) fresh', P.ldcDue(ON,{day:'2026-12-05',n:{bettingpros:90,sentinels:1000,sbapi:140,propline:100},last:{},pos:0},T0+23*3600e3+59*MIN,{status:ST}).go===false && P.ldcDue(ON,{day:'2026-12-05',n:{bettingpros:90,sentinels:1000,sbapi:140,propline:100},last:{},pos:0},T0+24*3600e3,{status:ST}).go===true, 0);
// the gates, one by one (all with plenty of everything else)
const base=(c,x)=>P.ldcDue(Object.assign({on:true,dry:false},c||{}), undefined, t1, Object.assign({status:ST,left:{},busy:false},x||{}));
check('master off says no ("off"); Stop all says no; no Worker answer says no; the kill switch says no; not armed says no', base({on:false}).go===false && base({stop:true}).go===false && base({stop:true}).why==='Stop all is on' && base({},{status:null}).go===false && base({},{status:{killed:true}}).go===false && base({},{status:{requireArm:true,armed:false}}).go===false && base({},{status:{requireArm:false,armed:false}}).go===true, 0);
check('busy (an editor open or a load running) says no', base({},{busy:true}).go===false, 0);
check('the calls left at the reserve says no for BettingPros (10 of reserve 10), 11 is fine, unknown is fine', base({},{left:{bettingpros:10}}).source!=='bettingpros' && base({},{left:{bettingpros:11}}).source==='bettingpros' && base({},{left:{}}).source==='bettingpros', [base({},{left:{bettingpros:10}}), base({},{left:{bettingpros:11}})]);
// a break window: 10:00 to 14:00 Central. 2026-12-05 is CST: 14:00 Z = 8 AM CT... use real Central hours
const DEADCFG={dead:[{from:10,to:14}]};
const at=(h)=>Date.parse('2026-12-05T'+String((h+6)%24).padStart(2,'0')+':30:00Z')+((h+6)>=24?86400e3:0);   // h:30 Central (CST = UTC-6)
const inDead=P.ldcDue(Object.assign({on:true,dry:false},DEADCFG), undefined, at(11), {status:ST}), outDead=P.ldcDue(Object.assign({on:true,dry:false},DEADCFG), undefined, at(14), {status:ST}), edge=P.ldcDue(Object.assign({on:true,dry:false},DEADCFG), undefined, at(10), {status:ST});
check('a break window 10 to 14 Central: 11:30 no, 10:30 no (the start is inside), 2:30 PM yes (the end is outside)', inDead.go===false && /break/.test(inDead.why) && edge.go===false && outDead.go===true, [inDead,edge,outDead]);
const wrap=[{from:22,to:6}]; check('a break window that crosses midnight (22 to 6) covers 11 PM and 5 AM, not noon', P.ldcDeadAt(wrap,23) && P.ldcDeadAt(wrap,5) && !P.ldcDeadAt(wrap,12) && !P.ldcDeadAt(wrap,6), 0);
{ const x=simulate(Object.assign({on:true,dry:false},{dead:[{from:0,to:24}]})); check('a break window that covers the whole day presses nothing', Object.values(x.n).every(v=>v===0), x.n); }
// dry-run
check('dry-run is the default when the setting is missing, and the decision says so (dry:true) so nothing is pressed', P.ldcClamp({on:true}).dry===true && P.ldcDue({on:true}, undefined, t1, {status:ST}).dry===true && P.ldcDue({on:true,dry:false}, undefined, t1, {status:ST}).dry===false, 0);
check('the shipped defaults are master OFF, dry-run ON, Stop all off, no break windows, 90/140/100 a day', P.LDC_DEF.on===false && P.LDC_DEF.dry===true && P.LDC_DEF.stop===false && P.LDC_DEF.dead.length===0 && P.LDC_DEF.src.bettingpros.perDay===90 && P.LDC_DEF.src.sbapi.perDay===140 && P.LDC_DEF.src.sbapi.reserve===10 && P.LDC_DEF.src.propline.perDay===100, P.LDC_DEF);

// ---- part 2: the page
const L=require('./v527-jarvis-lib.js'); const {chromium, ev, safe, open}=L; const bcheck=L.check;
(async()=>{ const b=await chromium.launch(); const X=await open(b,1280);
  await safe('cycle in the page', async()=>{
    const R=await ev(X.p,async()=>{ const o={}; const calls=[]; window._bpLeft=60; localStorage.removeItem('mbev.loadCycle'); localStorage.removeItem('mbev.loadCycle.state'); localStorage.removeItem('mbev.autoLoad');
      loadApi=async()=>{ calls.push('bettingpros'); return 'test pull'; }; shopExchanges=async()=>{ calls.push('sentinels'); }; loadSbapi=async()=>{ calls.push('sbapi'); }; loadPlBoard=async()=>{ calls.push('propline'); };
      apStatusLoad=async()=>({armed:true,killed:false,requireArm:true}); boardEditorOpen=()=>false; logEditorOpen=()=>false;
      o.def=ldcCfg(); await ldcTick(); o.offCalls=calls.length;
      ldcCfgSave({on:true,dry:true}); await ldcTick(); o.dryCalls=calls.length; o.dryNote=_ldcNote; o.dryState=localStorage.getItem('mbev.loadCycle.state');
      ldcCfgSave({on:true,dry:false,stop:true}); await ldcTick(); o.stopCalls=calls.length;
      ldcCfgSave({on:true,dry:false}); await alTick(); o.alCalls=calls.length;
      for(let i=0;i<6;i++) await ldcTick(); o.order=calls.slice(); o.state=JSON.parse(localStorage.getItem('mbev.loadCycle.state')); o.line=document.getElementById('ldcLine').textContent;
      localStorage.setItem('mbev.loadCycle.state','{not json'); const before=calls.length; await ldcTick(); o.corruptCalls=calls.length-before; return o; });
    L.check('the setting starts OFF with dry-run ON, and an off cycle presses nothing', R.def.on===false && R.def.dry===true && R.offCalls===0, [R.def,R.offCalls]);
    L.check('dry-run says "would load BettingPros now" and presses nothing and writes no counters', R.dryCalls===0 && /would load BettingPros now/.test(R.dryNote||'') && R.dryState===null, [R.dryCalls,R.dryNote,R.dryState]);
    L.check('Stop all presses nothing at once', R.stopCalls===0, R.stopCalls);
    L.check('alTick (the older auto-load) presses nothing while the cycle is on (no double loads)', R.alCalls===0, R.alCalls);
    L.check('the four real presses go in order: BettingPros, Sentinels, Sportsbook API, PropLine Books, and then the gaps hold the next ones back', JSON.stringify(R.order)==='["bettingpros","sentinels","sbapi","propline"]', R.order);
    L.check('each press is counted in calls (BettingPros: the pages setting; PropLine: up to 15 requests; the others 1) with its time, and the line says when each source last ran and that loads only happen while the tab is open', R.state && R.state.n.bettingpros>=2 && R.state.n.propline===15 && R.state.n.sbapi===1 && R.state.last.sbapi>0 && /Last ran/.test(R.line) && /while this tab is open/.test(R.line), [R.state,R.line]);
    L.check('a saved state that cannot be read presses nothing', R.corruptCalls===0, R.corruptCalls);
    const A=await ev(X.p,async()=>{ localStorage.removeItem('mbev.loadCycle.state'); ldcCfgSave({on:false}); let n=0; loadApi=async()=>{ n++; return 'x'; }; apStatusLoad=async()=>({armed:true,killed:false,requireArm:true}); window._bpLeft=30; localStorage.setItem('mbev.autoLoad', JSON.stringify({on:true,max:5,res:10,from:0,to:24})); await alTick(); return n; });
    L.check('with the cycle OFF the older alTick still presses Load as before', A===1, A);
  });
  L.check('no page errors', X.errs.length===0, X.errs.slice(0,3));
  await b.close(); const r2=L.res(); console.log('\n'+(pass+r2.pass)+' passed, '+(fail+r2.fail)+' failed'); process.exit((fail+r2.fail)?1:0); })();
