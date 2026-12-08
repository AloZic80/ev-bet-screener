// node tests/v5162-storage-trim-test.js — v5.162 (owner 2026-12-08, storage 97%: "figure out how to do it automatically"): when clearing the caches is not enough (85% or more still used), the app trims audit sightings of graded watch records and grade history older than 90 days (then 45); nothing else
const L=require('./v527-jarvis-lib.js'); const {chromium,check,open,ev,safe}=L;
(async()=>{ const b=await chromium.launch(); const X=await open(b,1280);
  await safe('trim', async()=>{
    const lo=await ev(X.p,()=>{ const r=storageAutoTrim(); return {r, pct:storageUseInfo().pct}; });
    check('below 85% nothing is trimmed', lo.r===0 && lo.pct<85, lo);
    const o=await ev(X.p,()=>{
      const day=n=>ctDay(Date.now()-n*86400e3);
      gradeHistory={}; gradeHistory[day(200)+'|old']={a:1}; gradeHistory[day(60)+'|mid']={a:2}; gradeHistory[day(5)+'|new']={a:3};
      localStorage.setItem('mbev.gradehistory', lsPack(JSON.stringify(gradeHistory)));
      window._watch=[]; for(let i=0;i<60;i++) window._watch.push({k:'k'+i, result:(i%2?'won':null), sig:Array.from({length:400},(_,j)=>({t:j,p:'x'.repeat(40)})), at:day(1)});
      localStorage.setItem('mbev.watchObs', JSON.stringify(window._watch));
      localStorage.setItem('mbev.notesAll','my notes'); localStorage.setItem('mbev.theme','dark');
      const used=lsSize(); localStorage.setItem('mbev.filler','f'.repeat(Math.max(0,Math.floor(5242880*0.995)-used)));
      const pct0=storageUseInfo().pct, freed=storageAutoTrim(), pct1=storageUseInfo().pct;
      const W=JSON.parse(localStorage.getItem('mbev.watchObs')), G=JSON.parse(lsPlain('mbev.gradehistory'));
      return {pct0,pct1,freed, gradedSig:W.filter(x=>x.result&&x.sig).length, openSig:W.filter(x=>!x.result&&x.sig).length, nW:W.length, gk:Object.keys(G).map(k=>k.slice(11)).sort().join(), notes:localStorage.getItem('mbev.notesAll'), theme:localStorage.getItem('mbev.theme')}; });
    check('at 85% or more it frees space', o.pct0>=85 && o.freed>0, o);
    check('graded watch records lose their sightings; open ones keep them; none is deleted', o.gradedSig===0 && o.openSig===30 && o.nW===60, o);
    check('grade history older than 90 days is dropped; recent days stay', o.gk==='mid,new' || o.gk==='new', o.gk);
    check('notes and settings are untouched', o.notes==='my notes' && o.theme==='dark', o);
  });
  check('no page errors', X.errs.length===0, X.errs.slice(0,3));
  await b.close(); const r=L.res(); console.log('\n'+r.pass+' passed, '+r.fail+' failed'); process.exit(r.fail?1:0); })();
