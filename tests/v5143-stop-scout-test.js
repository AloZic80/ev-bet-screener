// node tests/v5143-stop-scout-test.js [index.html] — v5.143: Stop all (the load cycle's Stop) also halts the timed scout and the auto scout. A hand press (scRunRow) is not touched.
const L=require('./v527-jarvis-lib.js'); const {chromium,check,open,ev,safe}=L;
(async()=>{ const b=await chromium.launch(); const X=await open(b,1280);
  await safe('stop halts scouts', async()=>{
    const o=await ev(X.p,()=>{ const out={}; let ran=0, shop=0; const c=scNowCT(), hh=String(Math.floor(c.min/60)).padStart(2,'0')+':'+String(c.min%60).padStart(2,'0');
      const realGet=scGet, realRun=scRunRow, realShop=shopExchanges; window.scGet=()=>({rows:[{id:'t1',t:hh,days:'all',src:'x'}],auto:{on:true,min:1}}); window.scRunRow=()=>{ ran++; return 'ok'; }; window.shopExchanges=()=>{ shop++; return Promise.resolve(); };
      const cyc=(stop)=>{ localStorage.setItem('mbev.loadCycle', JSON.stringify({stop})); };
      const reset=()=>{ localStorage.removeItem('mbev.schedRun'); window._scBusy=false; ran=0; shop=0; };
      cyc(true); reset(); scSchedTick(); out.schedStopped=ran;
      reset(); const R=scRunGet(); R.autoLast=Date.now()-5*60e3; scRunSet(R); scAutoTick(); out.autoStopped=shop;
      cyc(false); reset(); scSchedTick(); out.schedFree=ran;
      window.scGet=realGet; window.scRunRow=realRun; window.shopExchanges=realShop; return out; });
    check('Stop all on: the timed scout does not run', o.schedStopped===0, o);
    check('Stop all on: the auto scout does not load', o.autoStopped===0, o);
    check('Stop all off: the timed scout still runs', o.schedFree===1, o); });
  check('no page errors', (X.errs||[]).length===0, (X.errs||[]).slice(0,3)); await b.close(); const r=L.res(); console.log('\n'+r.pass+' passed, '+r.fail+' failed'); process.exit(r.fail?1:0); })();
