// node tests/v5140-auto-switches-test.js — v5.140 (MONEY-adjacent): the total daily cap of automatic bets. At the default (0) the picks list and the Autopilot's send are exactly the old code path; with a cap, extras are dropped lowest score last and the screen says so. The per-type switches already exist (Automatic sending tick; Hands-free Mode Off / STOP) and are not duplicated.
const path=require('path'), fs=require('fs'), cp=require('child_process'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let oldHtml=''; try{ oldHtml=cp.execSync('git show b-h2:index.html',{cwd:path.join(__dirname,'..'),maxBuffer:1<<28}).toString(); }catch(e){}
if(!oldHtml){ try{ oldHtml=cp.execSync('git show 4d7ddee:index.html',{cwd:path.join(__dirname,'..'),maxBuffer:1<<28}).toString(); }catch(e){} }
const a=oldHtml.indexOf('function caPicksBody(){'), z=oldHtml.indexOf('\nfunction caDayUsed');
const oldFn=a>0&&z>a?oldHtml.slice(a,z).replace('function caPicksBody(){','function caPicksBodyOld(){'):'';
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,700))); };
(async()=>{ const b=await chromium.launch(); try{
  check('the old caPicksBody text was found in the commit before this change', oldFn.length>500 && !/caApOk|acCapKeys/.test(oldFn), oldFn.length);
  const A=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const P=A.page;
  const R=await P.evaluate(async(oldFn)=>{ const R={}; (0,eval)(oldFn);
    const save={lastRows:lastRows, logged:logged.slice()}; const t=ctDay(Date.now());
    const base=(lastRows&&lastRows[0])?JSON.parse(JSON.stringify(lastRows[0])):{};
    const mk=(i,net)=>Object.assign(JSON.parse(JSON.stringify(base)),{name:'Pick '+i, market:'Over '+i+'.5 Points', side:'O', sport:'NBA', book:'Novig', apiKey:'', src:'', stake:2, actNet:net, net:net, actProb:0.55, offeredProb:0.5, pass:true, gameInfo:{startISO:new Date(Date.now()+6*3600000).toISOString()}, _apQ:{ref:'ref'+i,outcome:'out'+i}, _apQAt:Date.now()});
    const rows=[mk(1,0.05),mk(2,0.12),mk(3,0.08),mk(4,0.02)]; lastRows=rows;
    const sA=scApproved, sT=autoTabOk, sS=autoSportOk; window.scApproved=()=>true; window.autoTabOk=()=>true; window.autoSportOk=()=>true; localStorage.setItem('mbev.autoSend','1'); localStorage.removeItem('mbev.autoCap'); localStorage.removeItem('mbev.autobet'); localStorage.removeItem('mbev.autoSent');
    logged.length=0;
    /* defaults: the new picks list is the old one, byte for byte */
    const nw=JSON.stringify(caPicksBody()), od=JSON.stringify(caPicksBodyOld()); R.same=nw===od; R.apN=JSON.parse(nw).picks.filter(p=>p.ap).length;
    R.cfgDef=JSON.stringify(acCfg()); R.planSame=(function(){ const c=apNovigCands(autoSentGet(),Date.now()); const pl=acApplyCands(c); return pl.keep===c && pl.held.length===0; })();
    /* cap 2, nothing placed: the two best marked, lowest dropped */
    localStorage.setItem('mbev.autoCap',JSON.stringify({cap:2,ap:true,hf:true})); let ap=JSON.parse(JSON.stringify(caPicksBody())).picks.filter(p=>p.ap).map(p=>p.name).sort(); R.cap2=ap; R.heldMsg=acLineHtml().replace(/<[^>]+>/g,'');
    /* one Autopilot bet already placed today (in the log) + one Hands-free: room 0 */
    const bet=(id,sys)=>({id, name:'X'+id, date:t, placedAt:new Date().toISOString(), wsys:sys, stake:1, kind:'prop'});
    logged.push(bet('a1','autopilot')); ap=caPicksBody().picks.filter(p=>p.ap).map(p=>p.name).sort(); R.afterOne=ap;
    logged.push(bet('h1','handsfree')); ap=caPicksBody().picks.filter(p=>p.ap).map(p=>p.name); R.afterTwo=ap;
    /* Hands-free not counted: room 1 again */
    localStorage.setItem('mbev.autoCap',JSON.stringify({cap:2,ap:true,hf:false})); R.hfOff=caPicksBody().picks.filter(p=>p.ap).map(p=>p.name);
    /* yesterday's bets do not count */
    logged.length=0; logged.push(Object.assign(bet('o1','autopilot'),{placedAt:new Date(Date.now()-30*3600000).toISOString(), date:'2000-01-01'})); localStorage.setItem('mbev.autoCap',JSON.stringify({cap:2,ap:true,hf:true})); R.yday=caPicksBody().picks.filter(p=>p.ap).length;
    /* the Autopilot's own send, default: sends the best pick; cap full: sends nothing and says why */
    const sent=[]; const rS=apSend, rSt=apStatusLoad; window.apSend=async r=>{ sent.push(r.name); return {ok:true,j:{ok:true,placed:true}}; }; window.apStatusLoad=async()=>({killed:false,requireArm:true,armed:true,left:50,budget:50,reserved:0,systems:null});
    localStorage.removeItem('mbev.autoCap'); logged.length=0; localStorage.removeItem('mbev.autoSent'); let o=await autoTick0(); R.defSend={o,sent:sent.slice()};
    sent.length=0; localStorage.removeItem('mbev.autoSent'); localStorage.setItem('mbev.autoCap',JSON.stringify({cap:1,ap:true,hf:true})); logged.push(bet('a2','autopilot')); o=await autoTick0(); R.fullSend={o,sent:sent.slice(), words:apLookWords(o)};
    localStorage.setItem('mbev.autoCap',JSON.stringify({cap:3,ap:true,hf:true})); localStorage.removeItem('mbev.autoSent'); sent.length=0; o=await autoTick0(); R.roomSend={o,sent:sent.slice()};
    R.report=apReportHtml().replace(/<[^>]+>/g,' '); R.line=acLineHtml().replace(/<[^>]+>/g,'');
    /* a bad saved value falls back to no cap */
    localStorage.setItem('mbev.autoCap','{{bad'); R.bad=acCfg(); localStorage.setItem('mbev.autoCap',JSON.stringify({cap:-5})); R.neg=acCfg().cap; localStorage.setItem('mbev.autoCap',JSON.stringify({cap:'abc'})); R.nan=acCfg().cap;
    /* the panel box exists */
    R.box=!!document.getElementById('acCap') && !!document.getElementById('acAp') && !!document.getElementById('acHf');
    localStorage.removeItem('mbev.autoCap'); window.scApproved=sA; window.autoTabOk=sT; window.autoSportOk=sS; window.apSend=rS; window.apStatusLoad=rSt; lastRows=save.lastRows; logged.length=0; save.logged.forEach(x=>logged.push(x));
    return R; }, oldFn);
  check('DEFAULT: the picks list (caPicksBody) is byte-for-byte the old code path on the fixture, and at least 3 picks are marked for the Autopilot (not vacuous)', R.same && R.apN>=3, [R.same,R.apN]);
  check('DEFAULT: settings are cap 0, both types counted; the candidate list is returned untouched (same array, nothing held)', R.cfgDef==='{"cap":0,"ap":true,"hf":true}' && R.planSame, [R.cfgDef,R.planSame]);
  check('cap 2, nothing placed: the two best scores are marked, the lowest two are not', R.cap2.length===2 && /^Pick 2/.test(R.cap2[0]) && /^Pick 3/.test(R.cap2[1]), R.cap2);
  check('cap 2 with one Autopilot bet placed today: only the best pick is marked', R.afterOne.length===1 && /^Pick 2/.test(R.afterOne[0]), R.afterOne);
  check('cap 2 with one Autopilot and one Hands-free bet today: none marked (Hands-free counts)', R.afterTwo.length===0, R.afterTwo);
  check('Hands-free not counted: one Autopilot placed leaves room for one', R.hfOff.length===1 && /^Pick 2/.test(R.hfOff[0]), R.hfOff);
  check('a bet placed yesterday does not count toward today', R.yday===2, R.yday);
  check('Autopilot send at the default: sends the best pick (Pick 2) and nothing is held', /^Pick 2/.test(R.defSend.sent[0]||'') && R.defSend.o.sent, R.defSend);
  check('Autopilot send with the cap used up: sends nothing, skip is cap, the words say your daily cap', R.fullSend.sent.length===0 && R.fullSend.o.skip==='cap' && /daily cap/.test(R.fullSend.words), R.fullSend);
  check('Autopilot send with room left: sends the best pick', /^Pick 2/.test(R.roomSend.sent[0]||''), R.roomSend);
  check('the screen says plainly what was held back: the Report line and the cap line', /Held back by your daily cap/.test(R.report) && /Held back by the cap/.test(R.line) && /Hands-free places its own bets/.test(R.line), [R.report,R.line]);
  check('a bad, negative or non-number saved cap means no cap', R.bad.cap===0 && R.neg===0 && R.nan===0, [R.bad,R.neg,R.nan]);
  check('the Autopilot panel has the cap box', R.box);
  { const cond=/ap=(autoOn\(\) && LIVE_BOOK[^;]*?startISO\));/.exec(html), fn=/function caApOk\(r\)\{ return (autoOn\(\)[^;]*?startISO\)); \}/.exec(html); check('caApOk is the same condition as the one inside caPicksBody', !!cond && !!fn && cond[1]===fn[1], [!!cond,!!fn]); }
  const src=html; check('no floor, stake, Kelly or fee code reads the cap (only caApOk, caPicksBody, autoTick0, Bet all)', (src.match(/acCfg\(|acPlan\(|acApplyCands\(|acCapKeys\(/g)||[]).length<20 && !/kellyFor[^\n]{0,200}acCfg/.test(src));
}catch(e){ fail++; console.log('FAIL exception '+e.stack); } finally{ await b.close(); }
console.log(pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
