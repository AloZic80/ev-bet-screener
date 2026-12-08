// node tests/v5142-source-chips-test.js [index.html] — v5.142 (owner 2026-12-05: "only leaving the amounts that should be left per day for me to use and only Monthly will Carry Over, but not Daily's"):
// the source chips in the bottom bar show what a source gives for TODAY. A monthly pool (SportsGameOdds, OddsPapi, The Odds API) shows (left - reserve) / days left a month as N/Day, the same number as the Loads tab;
// a daily pool shows what is left today and nothing carries. No raw monthly total ("447 cr", "224/Mo", "2500/Mo") stays on a chip.
const L=require('./v527-jarvis-lib.js'); const {chromium,check,open,ev,safe}=L;
(async()=>{ const b=await chromium.launch(); const X=await open(b,1280);
  await safe('chips', async()=>{
    const o=await ev(X.p,()=>{ const ct=todayCT(), y=+ct.slice(0,4), m=+ct.slice(5,7), d=+ct.slice(8,10), dim=new Date(y,m,0).getDate(), days=Math.max(1,dim-d+1);
      srcInfo=[{id:'bettingpros',name:'BettingPros',key:true},{id:'sgo',name:'SportsGameOdds',key:true},{id:'oddsapi',name:'The Odds API',key:true}]; window._bpLeft=55;
      localStorage.setItem('mbev.sgoq',JSON.stringify({month:ct.slice(0,7),games:0})); localStorage.setItem('mbev.oaq',JSON.stringify({left:447})); window._opUsage={limit:250,used:26,left:224};
      paintSources(); const txt=[...document.querySelectorAll('#srcBar .src-chip')].map(c=>c.textContent.replace(/\s+/g,' ').trim());
      const per=(left,res)=>Math.max(0,Math.floor((left-res)/days));
      return {txt, days, sgo:per(2500,10)+'/Day', oa:per(447,20)+'/Day', op:per(224,10)+'/Day'}; });
    const t=o.txt.join(' | ');
    check('SportsGameOdds chip: '+o.sgo+' (2,500 left, 10 kept, over '+o.days+' days), never "2500/Mo"', t.includes('SportsGameOdds '+o.sgo) && !/\/Mo/.test(t), t);
    check('The Odds API chip: '+o.oa+' (447 credits left, 20 kept), never "447 cr"', t.includes('The Odds API '+o.oa) && !/\bcr\b/.test(t), t);
    check('OddsPapi chip: '+o.op+' (224 left, 10 kept), never "224/Mo"', t.includes('OddsPapi '+o.op), t);
    check('BettingPros shows only the 10 that are yours (v5.154): 10/Day, whatever is left today', t.includes('BettingPros 10/Day'), t); });
  check('no page errors', (X.errs||[]).length===0, (X.errs||[]).slice(0,3)); await b.close(); const r=L.res(); console.log('\n'+r.pass+' passed, '+r.fail+' failed'); process.exit(r.fail?1:0); })();
