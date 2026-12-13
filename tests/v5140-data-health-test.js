// node tests/v5140-data-health-test.js — v5.140 (owner 2026-12-05: "yes build the data health box"): the Data health card on Reports and its small copy on control.html. Display only plus one download that never carries a passphrase, sync key or token.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
const ctlHtml=fs.readFileSync(path.join(__dirname,'..','control.html'),'utf8');
const CTL='file://'+path.join(__dirname,'..','control.html');
const SHOT='/tmp/claude-0/s/580766444162/scratchpad/';
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
const blk=s=>{ const a=s.indexOf('/* DH-BEGIN'), b=s.indexOf('/* DH-END */'); return a<0||b<0?'':s.slice(a,b); };
(async()=>{ const b=await chromium.launch(); try{
  check('the pure block is the same text in index.html and control.html', blk(html).length>500 && blk(html)===blk(ctlHtml), [blk(html).length, blk(ctlHtml).length]);
  const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page;
  const out=await P.evaluate(async()=>{ const R={}; const save=logged.slice(), saveJ=JSON.stringify(logged);
    const mk=(id,date)=>({id, name:'Player '+id, sport:'NBA', market:'Over 20.5 Points', side:'O', book:'Novig', odds:'+100', price:0.5, stake:2, kind:'prop', date});
    const today=ctDay(Date.now());
    logged.length=0; logged.push(mk('1','2026-11-30'), mk('2','2026-11-30'), mk('3','2026-12-01'));
    const st=dhStats(logged,'2026-12-05'); R.stats=st;
    const before=JSON.stringify(logged);
    /* sync off wording */
    const wasOn=SY.on; SY.on=false; DH.bak=null; localStorage.removeItem('mbev.lastBackupDl');
    R.off=dhCardHtml().replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
    /* last download: 10 days ago nudges; 2 days ago does not */
    localStorage.setItem('mbev.lastBackupDl', String(Date.now()-10*86400000)); const o10=dhSummary(); R.n10=dhHtml(o10,Date.now(),true).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
    localStorage.setItem('mbev.lastBackupDl', String(Date.now()-2*86400000)); R.n2=dhHtml(dhSummary(),Date.now(),true).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
    /* sync on: the Worker's backup list (stubbed call), then a failing one */
    SY.on=true; SY.meta=SY.meta||{}; SY.meta.at=Date.now()-3600000; const realCall=syncCall;
    syncCall=async(m,p)=>{ R.path=m+' '+p; return {ok:true,status:200,j:{days:['2026-12-04','2026-12-03']}}; }; DH.bak=null; DH.at=0; await dhBackupCheck(); R.ok=document.getElementById('rpDataHealth').innerHTML.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
    syncCall=async()=>({ok:false,status:0,err:'can\'t reach the Worker (offline?)'}); DH.bak=null; DH.at=0; await dhBackupCheck(); R.fail=document.getElementById('rpDataHealth').innerHTML.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
    syncCall=async()=>({ok:true,status:200,j:{days:[]}}); DH.bak=null; DH.at=0; await dhBackupCheck(); R.none=document.getElementById('rpDataHealth').innerHTML.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
    syncCall=realCall; SY.on=wasOn; DH.bak=null;
    /* a fake storage that holds keys named like secrets */
    const fake=(m)=>({ get length(){ return Object.keys(m).length; }, key:i=>Object.keys(m)[i], getItem:k=>m[k] });
    const secrets={'mbev.pass':'PASS-VALUE-777','mbev.syncKey':'SYNC-VALUE-888','mbev.apiToken':'TOKEN-VALUE-999','mbev.authSecret':'AUTH-VALUE-555','mbev.log':JSON.stringify(logged),'mbev.theme':'dark','other.key':'NOT-MINE'};
    const f=dhBackup(fake(secrets),'2026-12-05T00:00:00Z','v5.140'), s=JSON.stringify(f);
    R.fakeKeys=Object.keys(f.keys); R.leak=['PASS-VALUE-777','SYNC-VALUE-888','TOKEN-VALUE-999','AUTH-VALUE-555','mbev.pass','mbev.syncKey','mbev.apiToken','NOT-MINE'].filter(x=>s.indexOf(x)>=0); R.left=f.leftOut;
    /* a throwing storage */
    const bad={ get length(){ throw new Error('blocked'); }, key(){ throw new Error('blocked'); }, getItem(){ throw new Error('blocked'); } };
    R.badBytes=dhBytes(bad); R.badBackup=dhBackup(bad,'x','v'); R.badHtml=dhHtml({ok:false},Date.now(),true).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
    R.pageNoThrow=true; const realLS=Object.getOwnPropertyDescriptor(window,'localStorage'); try{ Object.defineProperty(window,'localStorage',{configurable:true,get(){ throw new Error('blocked'); }}); const t=dhCardHtml(); R.badCard=t.replace(/<[^>]+>/g,' ').replace(/\s+/g,' '); }catch(e){ R.pageNoThrow=false; R.err=String(e); } finally{ if(realLS) Object.defineProperty(window,'localStorage',realLS); }
    R.unchanged=JSON.stringify(logged)===before; logged.length=0; save.forEach(x=>logged.push(x)); R.restored=JSON.stringify(logged)===saveJ; return R; });
  check('fixture: 3 bets, oldest 2026-11-30, newest 2026-12-01, 2 days with a bet', out.stats.n===3 && out.stats.oldest==='2026-11-30' && out.stats.newest==='2026-12-01' && out.stats.days===2, out.stats);
  check('card says: 3 bets saved, the date range, 2 of 365 days, and that a full year needs all 365', /Bets saved in the log\s*3\b/.test(out.off) && /2026-11-30 to 2026-12-01/.test(out.off) && /Days with a bet, last 365\s*\d+ of 365/.test(out.off) && /needs a bet on all 365 days/.test(out.off), out.off);
  check('sync off: plain wording, cloud backup not checked, no invented day', /Sync\s*off/.test(out.off) && /live only on this device/.test(out.off) && /not checked, sync is off/.test(out.off) && !/backed up by the Worker, newest day/.test(out.off), out.off);
  check('storage line says estimate and an assumed 5 MB limit', /Browser storage used\s*[\d.]+ (bytes|KB|MB) · about \d+% of an assumed 5 MB limit \(an estimate/.test(out.off), out.off);
  check('never downloaded: says so and nudges calmly', /never downloaded on this device/.test(out.off) && /once a week/.test(out.off), out.off);
  check('downloaded 10 days ago: says it and nudges', /last downloaded 10 days ago/.test(out.n10) && /once a week/.test(out.n10), out.n10);
  check('downloaded 2 days ago: says it and no nudge', /last downloaded 2 days ago/.test(out.n2) && !/once a week/.test(out.n2), out.n2);
  check('sync on: asks GET /sync/backups once and shows the newest day, and the last save time', out.path==='GET /sync/backups' && /backed up by the Worker, newest day 2026-12-04/.test(out.ok) && /Sync\s*on · last saved/.test(out.ok), [out.path,out.ok]);
  check('the Worker call fails: says so plainly, no invented day', /could not ask the Worker \(can.t reach the Worker/.test(out.fail) && !/backed up by the Worker, newest day/.test(out.fail), out.fail);
  check('the Worker has no backups: says so', /the Worker has no daily backup yet/.test(out.none), out.none);
  check('download file from a fake storage: only mbev.* keys, none that hold a passphrase, sync key, API key or token', JSON.stringify(out.fakeKeys)===JSON.stringify(['mbev.log','mbev.theme']) && out.left===4 && out.leak.length===0, [out.fakeKeys,out.left,out.leak]);
  check('a throwing storage: bytes not ok, no file, card says could not read, nothing thrown', !out.badBytes.ok && out.badBackup===null && /Could not read the saved data/.test(out.badHtml) && out.pageNoThrow && /Could not read/.test(out.badCard||''), [out.badBytes,out.badBackup,out.badHtml,out.pageNoThrow,out.badCard,out.err]);
  check('no bet changed', out.unchanged && out.restored);
  // the real download button, with secrets in the real localStorage
  const B1=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const Q=B1.page;
  await Q.evaluate(()=>{ localStorage.setItem('mbev.pass','REAL-PASS-123456'); localStorage.setItem('mbev.syncKey','REAL-SYNC-654321'); localStorage.setItem('mbev.somethingToken','REAL-TOKEN-111222'); document.querySelector('.tab[data-view="v-reports"]').click(); });
  await Q.waitForTimeout(600);
  await Q.evaluate(()=>{ const d=document.getElementById('dhDet'); if(d) d.open=true; }); const [dl]=await Promise.all([Q.waitForEvent('download'), Q.click('#dhDl')]); const fp=await dl.path(); const txt=fs.readFileSync(fp,'utf8'); let j=null; try{ j=JSON.parse(txt); }catch(e){}
  check('the real download: valid JSON, named 0xbeta-my-data-DATE.json, has mbev.* keys', !!j && j.kind==='mbev-local-copy' && /^0xbeta-my-data-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename()) && Object.keys(j.keys).length>0 && Object.keys(j.keys).every(k=>k.indexOf('mbev.')===0), [dl.suggestedFilename(), j&&Object.keys(j.keys).slice(0,5)]);
  check('the real download holds no passphrase, sync key or token (names or values)', !/REAL-PASS-123456|REAL-SYNC-654321|REAL-TOKEN-111222|mbev\.pass"|mbev\.syncKey|mbev\.somethingToken/.test(txt), txt.length);
  const after=await Q.evaluate(()=>({ld:+localStorage.getItem('mbev.lastBackupDl'), now:Date.now(), txt:document.getElementById('rpDataHealth').innerHTML.replace(/<[^>]+>/g,' ').replace(/\s+/g,' '), sum:localStorage.getItem('mbev.dataHealth')}));
  check('after the download: mbev.lastBackupDl is now, the card says downloaded today', Math.abs(after.ld-after.now)<60000 && /last downloaded today/.test(after.txt), after.txt);
  check('the summary kept for the control page holds counts only (no key, no passphrase)', !!after.sum && !/REAL-|pass|syncKey|token/i.test(after.sum), after.sum);
  // control page
  const run=async(w,saved,shot)=>{ const p=await (await b.newContext({viewport:{width:w,height:900}})).newPage(); await p.route(/api\.0xbeta\.dev\//,r=>r.fulfill({status:200,contentType:'application/json',body:'{}'})); await p.addInitScript(s=>{ if(s) localStorage.setItem('mbev.dataHealth',s); }, saved); await p.goto(CTL); await p.waitForTimeout(900);
    if(shot){ try{ await p.locator('#dhCard').screenshot({path:SHOT+'v5140-health-control-'+w+'.png'}); }catch(e){} }
    return p.evaluate(()=>({txt:((document.getElementById('dhBox')||{}).innerHTML||'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' '), wide:document.documentElement.scrollWidth, w:document.documentElement.clientWidth, btn:!!document.getElementById('dhDl')})); };
  const sum=JSON.stringify({at:Date.now(), n:3, oldest:'2026-11-30', newest:'2026-12-01', days:2, bytes:123456, syncOn:true, syncAt:Date.now()-60000, lastDl:Date.now()-9*86400000, bak:{state:'ok', day:'2026-12-04'}});
  const C=await run(1280,sum); check('control page: same counts, backup day, storage and download age as Reports', /Bets saved in the log\s*3/.test(C.txt) && /2026-11-30 to 2026-12-01/.test(C.txt) && /2 of 365/.test(C.txt) && /backed up by the Worker, newest day 2026-12-04/.test(C.txt) && /last downloaded 9 days ago/.test(C.txt) && /of an assumed 5 MB/.test(C.txt) && !C.btn, C.txt);
  const N=await run(1280,null); check('control page with nothing saved yet: says to open the screener', /Open the screener/.test(N.txt), N.txt);
  for(const w of [390,1000,1280,1960]){ const R=await run(w,sum,true); check('control page '+w+' px: no sideways scroll', R.wide<=R.w+1, [R.wide,R.w]); }
  // Reports at the four widths, with a screenshot of the card
  for(const w of [390,1000,1280,1960]){ const B2=await openPractice(b,{html,width:w,height:900,settleMs:1500}); const T=B2.page;
    await T.evaluate(()=>{ document.querySelector('.tab[data-view="v-reports"]').click(); }); await T.waitForTimeout(700);
    const m=await T.evaluate(()=>{ const el=document.getElementById('rpDataHealth'); const W=document.documentElement.clientWidth; el.scrollIntoView(); const r=el.getBoundingClientRect(); return {shown:/Data health/.test(el.textContent)&&r.height>40, sw:document.documentElement.scrollWidth<=W+1, over:[...el.querySelectorAll('*')].filter(x=>x.getBoundingClientRect().right>W+1).length}; });
    await T.waitForTimeout(300); try{ await T.locator('#rpDataHealth').screenshot({path:SHOT+'v5140-health-'+w+'.png'}); }catch(e){}
    check('Reports '+w+' px: the Data health card shows, fits, no sideways scroll', m.shown && m.sw && m.over===0, m); }
} finally { await b.close(); }
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
