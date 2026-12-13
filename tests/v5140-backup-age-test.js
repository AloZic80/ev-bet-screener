// node tests/v5140-backup-age-test.js — v5.140: the Data health box shows the Worker backup age (newestAt) and a calm line when stale is true; nothing extra and no error when the fields are absent.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
(async()=>{ const b=await chromium.launch(); try{
  const A=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const P=A.page;
  const R=await P.evaluate(async()=>{ const R={}, txt=()=>document.getElementById('rpDataHealth').innerHTML.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
    const wasOn=SY.on, real=syncCall; SY.on=true; SY.meta=SY.meta||{}; SY.meta.at=Date.now();
    const run=async j=>{ syncCall=async()=>({ok:true,status:200,j}); DH.bak=null; DH.at=0; await dhBackupCheck(); return txt(); };
    R.stale=await run({days:['2026-12-03'],newestAt:new Date(Date.now()-50*3600000).toISOString(),stale:true});
    R.fresh=await run({days:['2026-12-05'],newestAt:new Date(Date.now()-3*3600000).toISOString(),stale:false});
    R.old=await run({days:['2026-12-04']});   /* a Worker without v3.163: no fields */
    R.oldErr=!/error|could not/i.test(R.old);
    syncCall=async()=>({ok:false,status:0,err:'offline'}); DH.bak=null; DH.at=0; await dhBackupCheck(); R.fail=txt();
    SY.on=false; DH.bak=null; R.off=document.getElementById('rpDataHealth').innerHTML; dhPaint(); R.offTxt=txt();
    syncCall=real; SY.on=wasOn; DH.bak=null; return R; });
  check('stale true: calm line "The newest Worker backup is older than 36 hours" and the made time', /The newest Worker backup is older than 36 hours/.test(R.stale) && /Newest Worker backup made/.test(R.stale), R.stale);
  check('stale false: made time shown, no stale line', /Newest Worker backup made/.test(R.fresh) && !/older than 36 hours/.test(R.fresh), R.fresh);
  check('fields absent (Worker before v3.163): nothing extra, no error, still shows the newest day', !/older than 36 hours/.test(R.old) && !/Newest Worker backup made/.test(R.old) && /backed up by the Worker, newest day 2026-12-04/.test(R.old) && R.oldErr, R.old);
  check('Worker call fails: no stale line', !/older than 36 hours/.test(R.fail) && /could not ask the Worker/.test(R.fail), R.fail);
  check('sync off: no stale line', !/older than 36 hours/.test(R.offTxt));
}catch(e){ fail++; console.log('FAIL exception '+e.stack); } finally{ await b.close(); }
console.log(pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
