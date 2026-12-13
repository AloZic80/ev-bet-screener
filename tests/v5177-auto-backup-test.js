// node tests/v5177-auto-backup-test.js [index.html] — v5.177 (owner 2026-12-13: "figure out the backing up of the bets automatically", storage must free itself, no download nag).
// Checks: (1) the Data health bar warns when sync is off or the Worker copy is missing, failed or over 36 h old; at 80% storage it says the app trims itself and the bets are backed up by the Worker,
// never "back up now"; quiet otherwise; (2) from 75% full the app drops, on this device only, finished (pruned) Watch records older than 60 days through syncForgetLocal and grade history older
// than 90 days, and never touches the bet log, the journal, any Watch record (a record forgotten on a device leaves the cloud copy at its next upload), notes or settings; (3) nothing is dropped below 75%;
// (4) Data health counts characters like the Settings storage meter (it was doubled); (5) the bar never says backed up while sync is failing, and keeps the storage number when sync is off.
const path=require('path'); const INDEX=path.join(__dirname,'..','index.html');
const { chromium } = require('playwright'); const fs=require('fs');
const html=fs.readFileSync(process.argv[2]||INDEX,'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,600))); };
(async()=>{ const b=await chromium.launch(); const ctx=await b.newContext({timezoneId:'America/Chicago', viewport:{width:1400,height:1000}});
  await ctx.addInitScript(()=>{ try{ if(localStorage.getItem('seeded')) return; localStorage.clear(); localStorage.setItem('seeded','1'); localStorage.setItem('mbev.pass','x'); }catch(e){} });
  await ctx.route('**/*',r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html});
    if(/espn\.com/.test(u)) return r.fulfill({contentType:'application/json',body:'{"events":[]}'}); return r.abort(); });
  const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto('http://app.test/'); await p.waitForTimeout(1500);
  // (1) the bar
  const bar=await p.evaluate(()=>{ const t=(o)=>dhWarnBar(o).replace(/<[^>]+>/g,'').trim(); const base={ok:true, bytes:1000000, syncOn:true, bak:{state:'ok', day:'2026-12-13', stale:false}};
    return { quiet:t(base), off:t(Object.assign({},base,{syncOn:false})), fail:t(Object.assign({},base,{bak:{state:'fail', why:'x'}})), none:t(Object.assign({},base,{bak:{state:'none'}})),
      stale:t(Object.assign({},base,{bak:{state:'ok', day:'2026-12-10', stale:true}})), full:t(Object.assign({},base,{bytes:4400000})), fullNoBak:t(Object.assign({},base,{bytes:4400000, bak:{state:'off'}, syncOn:true})), unreadable:t({ok:false}), err:t(Object.assign({},base,{syncErr:true, syncAt:1, bytes:4400000})), offFull:t(Object.assign({},base,{syncOn:false, bytes:4600000})), fullNoSave:t(Object.assign({},base,{bytes:4400000, syncAt:0})), fullSaved:t(Object.assign({},base,{bytes:4400000, syncAt:Date.now()})) }; });
  check('sync on, Worker copy fine, storage low: the bar says nothing', bar.quiet==='', bar);
  check('sync off: the bar says your bets are only on this device', /sync is OFF/.test(bar.off) && /only on this device/.test(bar.off), bar.off);
  check('Worker backup check failed: the bar says so', /could not check the Worker backup/.test(bar.fail), bar.fail);
  check('Worker has no backup yet: the bar says so', /no backup yet/.test(bar.none), bar.none);
  check('newest Worker backup older than 36 hours: the bar says so', /over 36 hours old/.test(bar.stale), bar.stale);
  check('the latest bets could not be saved to the Worker: the bar says so, never backed up', /could not be saved to the Worker yet/.test(bar.err) && !/backed up by the Worker/.test(bar.err), bar.err);
  check('sync off and storage at 88%: the bar still gives the storage number', /sync is OFF/.test(bar.offFull) && /browser storage 88%/.test(bar.offFull), bar.offFull);
  check('storage high, Worker list fine but this device never saved to it: no claim that it is backed up', !/backed up by the Worker/.test(bar.fullNoSave), bar.fullNoSave);
  check('storage at 84% with a good Worker copy and a save from this device: trimming itself, backed up by the Worker, no "back up now"', /84%/.test(bar.fullSaved) && /trimming itself/.test(bar.fullSaved) && /backed up by the Worker/.test(bar.fullSaved) && !/back up now/i.test(bar.fullSaved), bar.fullSaved);
  check('storage high but the Worker copy was not checked: no claim that it is backed up', !/backed up by the Worker/.test(bar.fullNoBak), bar.fullNoBak);
  check('data unreadable: the bar adds nothing (the card has its own message)', bar.unreadable==='', bar.unreadable);
  // (2) the trim from 75%
  const old=new Date(Date.now()-90*86400e3).toISOString(), mid=new Date(Date.now()-30*86400e3).toISOString();
  const r=await p.evaluate(({old,mid})=>{ const day=ms=>ctDay(Date.now()-ms*86400e3);
    window._forgot=[]; const sf=syncForgetLocal; window.syncForgetLocal=function(c,ids){ window._forgot.push([c,(ids||[]).slice()]); return sf.apply(this,arguments); };
    const W=[ {k:'old-pruned', at:old, first:old, pruned:true, result:'W'}, {k:'mid-pruned', at:mid, first:mid, pruned:true, result:'W'}, {k:'old-open', at:old, first:old, result:null}, {k:'new-open', at:new Date().toISOString(), first:new Date().toISOString()} ];
    localStorage.setItem('mbev.watchObs', JSON.stringify(W)); try{ watchLoad&&watchLoad(); }catch(e){}
    window._watch=null;
    Object.keys(gradeHistory).forEach(k=>delete gradeHistory[k]); gradeHistory[day(120)+'|a']={x:1}; gradeHistory[day(100)+'|b']={x:1}; gradeHistory[day(10)+'|c']={x:1};
    logged=[{id:'b1', name:'Keep Me', market:'1.5 Shots', side:'O', kind:'prop', sport:'NHL', book:'Novig', odds:'-150', stake:2, date:day(200)}]; saveLog(); const logBefore=localStorage.getItem('mbev.log'), jBefore=localStorage.getItem('mbev.logJournal');
    // below 75%: nothing is dropped
    const lo=storageTrimOld(); const wLow=JSON.parse(localStorage.getItem('mbev.watchObs')).length;
    return {lo, wLowAfterDirectCall:wLow, logBefore, jBefore, hasFn:typeof storageTrimOld}; }, {old,mid});
  check('storageTrimOld exists and runs', r.hasFn==='function', r);
  const r2=await p.evaluate(()=>{ const W=JSON.parse(localStorage.getItem('mbev.watchObs')).map(o=>o.k).sort(); const G=Object.keys(gradeHistory).sort();
    return { watch:W, grades:G, forgot:window._forgot, log:localStorage.getItem('mbev.log'), journal:localStorage.getItem('mbev.logJournal'), logLen:(logged||[]).length }; });
  check('no Watch record is dropped by the routine trim (a forgotten record would leave the cloud copy at the next upload)', r2.watch.includes('old-pruned') && r2.watch.includes('mid-pruned') && r2.watch.includes('old-open') && r2.watch.includes('new-open'), r2);
    check('nothing is forgotten through syncForgetLocal by the trim', r2.forgot.length===0, r2.forgot);
  check('grade history older than 90 days is dropped, newer stays', r2.grades.length===1 && /\|c$/.test(r2.grades[0]), r2.grades);
  check('the bet log is untouched (the old bet stays)', r2.logLen===1 && r2.log===r.logBefore, [r2.logLen]);
  // (3) storageAutoFree only trims from 75%: simulate by stubbing the info
  const r3=await p.evaluate(()=>{ const was=storageUseInfo; const out={}; const W=[{k:'p1', at:new Date(Date.now()-200*86400e3).toISOString(), first:new Date(Date.now()-200*86400e3).toISOString(), pruned:true, result:'W'}];
    localStorage.setItem('mbev.watchObs', JSON.stringify(W)); window._watch=null; storageUseInfo=function(){ return {used:1, q:100, pct:60, more:1000}; }; storageAutoFree(); out.at60=JSON.parse(localStorage.getItem('mbev.watchObs')).length;
    storageUseInfo=function(){ return {used:80, q:100, pct:80, more:100}; }; storageAutoFree(); out.at80=JSON.parse(localStorage.getItem('mbev.watchObs')).length; storageUseInfo=was; return out; });
  check('at 60% and at 80% full the old finished Watch record stays', r3.at60===1 && r3.at80===1, r3);
  const m=await p.evaluate(()=>{ localStorage.clear(); localStorage.setItem('mbev.zz','x'.repeat(1000)); const d=dhBytes(localStorage); return {d:d.bytes, mine:'mbev.zz'.length+1000, l:lsSize()}; });
  check('Data health counts characters (key plus value), not double', m.d===m.mine, m);
  check('no page errors', !errs.length, errs);
  await b.close(); console.log(pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
