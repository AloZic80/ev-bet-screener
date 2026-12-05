// node tests/v5140-restore-test.js — v5.140: Restore from a backup file (reads kind mbev-local-copy). Fake storage; asks first; safety copy; never writes secret-looking keys; throwing setItem reported.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
(async()=>{ const b=await chromium.launch(); try{
  const A=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const P=A.page;
  const R=await P.evaluate(()=>{ const R={};
    const fake=(m,thr)=>({ get length(){ return Object.keys(m).length; }, key:i=>Object.keys(m)[i], getItem:k=>(k in m?m[k]:null), setItem(k,v){ if(thr&&thr(k)) throw new Error('quota'); m[k]=String(v); }, removeItem(k){ delete m[k]; }, _m:m });
    const mk=(id,date)=>({id, name:'P'+id, sport:'NBA', date, stake:2, snap:{act:0.55,fair:0.5}});
    const bets=[mk('1','2026-11-30'),mk('2','2026-12-01')];
    const src=fake({'mbev.log':JSON.stringify(bets),'mbev.theme':'dark','mbev.pass':'PW','mbev.syncKey':'SK','other':'x'});
    // round trip: download -> restore into an empty storage
    const f=dhBackup(src,'2026-12-05T10:00:00Z','v5.140'); const text=JSON.stringify(f,null,1);
    const rd=dhRestoreRead(text); R.rd={ok:rd.ok,n:rd.n,newest:rd.newest,saved:rd.savedAt};
    const empty=fake({}); const cmp=dhRestoreCompare(rd,empty); R.cmpEmpty=cmp;
    const ap=dhRestoreApply(rd.file,empty); R.ap=ap; R.sameBets=empty._m['mbev.log']===src._m['mbev.log']; R.theme=empty._m['mbev.theme']; R.noSecret=!('mbev.pass' in empty._m)&&!('mbev.syncKey' in empty._m)&&!('other' in empty._m);
    R.snapIntact=JSON.stringify(JSON.parse(empty._m['mbev.log']))===JSON.stringify(bets);
    R.before=JSON.parse(empty._m['mbev.beforeRestore']).kind;
    // a file that smuggles a secret-named key is not written
    const evil=JSON.stringify({kind:'mbev-local-copy',v:1,keys:{'mbev.log':'[]','mbev.pass':'EVIL','mbev.apiToken':'EVIL2','mbev.x':'1'}}); const rE=dhRestoreRead(evil), st2=fake({}); dhRestoreApply(rE.file,st2); R.evil=Object.keys(st2._m).filter(k=>k!=='mbev.beforeRestore').sort();
    // bad file, wrong kind, no keys
    R.bad=dhRestoreRead('not json {').ok; R.wrong=dhRestoreRead(JSON.stringify({kind:'other',keys:{}})); R.nokeys=dhRestoreRead(JSON.stringify({kind:'mbev-local-copy'})).ok; R.badLog=dhRestoreRead(JSON.stringify({kind:'mbev-local-copy',keys:{'mbev.log':'{{'}})).ok;
    // newer log on the device
    const dev=fake({'mbev.log':JSON.stringify(bets.concat([mk('3','2026-12-04')])),'mbev.theme':'light'}); R.newerMore=dhRestoreCompare(rd,dev).newer;
    const dev2=fake({'mbev.log':JSON.stringify([mk('9','2026-12-04')])}); R.newerLater=dhRestoreCompare(rd,dev2).newer;
    R.notNewer=dhRestoreCompare(rd,fake({'mbev.log':JSON.stringify([mk('1','2026-11-30')])})).newer;
    // throwing setItem: the safety copy fails -> nothing changed
    const t1=fake({'mbev.log':'[]'},k=>k==='mbev.beforeRestore'); R.thr1=dhRestoreApply(rd.file,t1); R.thr1Same=t1._m['mbev.log']==='[]';
    // throwing setItem on a data key -> says which, stops
    const t2=fake({'mbev.log':'[]'},k=>k==='mbev.theme'); R.thr2=dhRestoreApply(rd.file,t2);
    // the flow: newer -> two confirms; first cancel changes nothing
    let asked=[]; const realC=window.confirm; const realLS=localStorage;
    window.confirm=m=>{ asked.push(m); return false; };
    const saveLogRaw=localStorage.getItem('mbev.log'); localStorage.setItem('mbev.log',JSON.stringify(bets.concat([mk('3','2026-12-04')])));
    const fl=dhRestoreFlow(rd); R.flowCancel=fl.done; R.askedN=asked.length; R.askedText=asked[0]; R.msgCancel=DH.msg; R.logKept=JSON.parse(localStorage.getItem('mbev.log')).length===3;
    asked=[]; window.confirm=m=>{ asked.push(m); return asked.length===1; }; const fl2=dhRestoreFlow(rd); R.secondCancel=fl2.done; R.asked2=asked.length; R.logKept2=JSON.parse(localStorage.getItem('mbev.log')).length===3;
    // card shows the button
    R.card=dhCardHtml().indexOf('Restore from a backup file')>=0;
    window.confirm=realC; if(saveLogRaw===null) localStorage.removeItem('mbev.log'); else localStorage.setItem('mbev.log',saveLogRaw);
    return R; });
  check('round trip: the file reads back with 2 bets, newest 2026-12-01, saved date', R.rd.ok && R.rd.n===2 && R.rd.newest==='2026-12-01' && R.rd.saved==='2026-12-05T10:00:00Z', R.rd);
  check('empty device: not newer, restore writes the same bets, whole', !R.cmpEmpty.newer && R.ap.ok && R.sameBets && R.snapIntact && R.theme==='dark', [R.cmpEmpty,R.ap]);
  check('no passphrase or sync key written, no foreign key', R.noSecret);
  check('a safety copy mbev.beforeRestore is kept (a backup-format file)', R.before==='mbev-local-copy');
  check('a file that smuggles secret-named keys: they are not written', JSON.stringify(R.evil)===JSON.stringify(['mbev.log','mbev.x']), R.evil);
  check('bad file and wrong kind and no keys and unreadable log are refused with a plain reason', R.bad===false && R.wrong.ok===false && /not one of this app/.test(R.wrong.why) && R.nokeys===false && R.badLog===false, [R.bad,R.wrong,R.nokeys,R.badLog]);
  check('newer log: more bets counts, later newest bet counts, equal does not', R.newerMore && R.newerLater && !R.notNewer, [R.newerMore,R.newerLater,R.notNewer]);
  check('safety copy cannot be saved: nothing is changed, says so', R.thr1.ok===false && /safety copy/.test(R.thr1.why) && R.thr1Same, R.thr1);
  check('a write fails: stops, names the key, says how many were saved, never silent', R.thr2.ok===false && /mbev\.theme/.test(R.thr2.why) && /saved/.test(R.thr2.why), R.thr2);
  check('confirm shows both counts and the newer warning; cancel changes nothing and says so', R.flowCancel===false && R.askedN===1 && /holds 2 bets/.test(R.askedText) && /holds 3 bets/.test(R.askedText) && /NEWER log/.test(R.askedText) && /cancelled/.test(R.msgCancel) && R.logKept, [R.askedN,R.askedText,R.msgCancel]);
  check('newer log needs a second yes: cancelling it changes nothing', R.secondCancel===false && R.asked2===2 && R.logKept2, [R.secondCancel,R.asked2]);
  check('the Data health card has the Restore button', R.card);
}catch(e){ fail++; console.log('FAIL exception '+e.stack); } finally{ await b.close(); }
console.log(pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
