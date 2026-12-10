// node tests/v5169-brain-settings-test.js — v5.169 (owner 2026-12-10: "build the Brain tab settings next"; 12/09: "a tab where the brain lives. only 1 place").
// Checks: Your rules at a glance, Screens, Stake sizing, Sweet spot & outliers and the 🚀 Autopilot panel live on the 🧠 Brain tab and no longer on Settings;
// Settings says where they went and its button opens the Brain tab; typing the bankroll on the Brain tab still sizes bets (0.2% to 1%); the Brain tab loads the control page's
// Worker settings (?part=brain) and the Auto tab loads the dashboard (?part=auto); the control page in each part shows only its own cards; 4 widths, no sideways scroll, no page error.
const L=require('./v527-jarvis-lib.js'); const {chromium,open,ev}=L; const path=require('path');
const CTL='file://'+path.join(__dirname,'..','control.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); try{
  for(const W of [390,1000,1280,1960]){ const X=await open(b,W); const errs=[]; X.p.on('pageerror',e=>errs.push(String(e)));
    const a=await ev(X.p,`(()=>{ const B=document.getElementById('v-brain'), S=document.getElementById('v-settings'), ids=['rulesGlance','rgGrid','oMin','oMax','eMin','bank','kelly','shrink','sMin','sMax','mWeight','gameCapPct','dayMaxPct','apPanel','apAuto','brainCtl'];
      return {inBrain:ids.filter(i=>{ const e=document.getElementById(i); return !(e && B.contains(e)); }), inSettings:ids.filter(i=>{ const e=document.getElementById(i); return e && S.contains(e); }), moved:!!(document.getElementById('brainMoved') && S.contains(document.getElementById('brainMoved'))), storage:!!(document.getElementById('storageUse') && S.contains(document.getElementById('storageUse'))), one:document.querySelectorAll('#bank').length }; })()`);
    check(W+'px: every betting setting is on the Brain tab, none on Settings; Settings keeps a pointer and the storage line', !a.inBrain.length && !a.inSettings.length && a.moved && a.storage && a.one===1, a);
    await ev(X.p,`document.querySelector('.tab[data-view="v-settings"]').click()`); await X.p.waitForTimeout(200);
    await ev(X.p,`document.getElementById('brainGo').click()`); await X.p.waitForTimeout(400);
    const c=await ev(X.p,`(()=>{ const v=document.getElementById('v-brain'); return {on:v.classList.contains('on') && v.offsetHeight>0, src:document.getElementById('brainCtl').getAttribute('src'), flow:/How a bet goes from the Board to Novig/.test(v.textContent), wide:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth}; })()`);
    check(W+'px: Open 🧠 Brain on Settings opens the Brain tab, with the flow and the Worker settings frame (control.html?part=brain), no sideways scroll', c.on && c.src==='control.html?part=brain' && c.flow && c.wide<=c.cw+1, c);
    const d=await ev(X.p,`(()=>{ const e=document.getElementById('bank'); e.value='2000'; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true})); const c=cfgRead(); return {bank:c.bank, sMin:c.sMin, sMax:c.sMax, boxMin:document.getElementById('sMin').value, boxMax:document.getElementById('sMax').value}; })()`);
    check(W+'px: the bankroll typed on the Brain tab sizes bets as before ($2,000 → $4 to $20)', d.bank===2000 && d.sMin===4 && d.sMax===20, d);
    await ev(X.p,`document.querySelector('.tab[data-view="v-auto"]').click()`); await X.p.waitForTimeout(200);
    const e=await ev(X.p,`document.getElementById('autoFrame').getAttribute('src')`);
    check(W+'px: the Auto tab loads the dashboard part (control.html?part=auto)', e==='control.html?part=auto', e);
    check(W+'px: no page error', errs.length===0, errs);
    await X.p.context().close(); }
  for(const W of [390,1280]){ const ctx=await b.newContext({viewport:{width:W,height:900}}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e))); await p.route(/^https?:/,r=>r.abort());
    const vis=`(ids)=>ids.map(i=>{ const e=document.getElementById(i); return !!(e && e.offsetHeight>0); })`;
    await p.goto(CTL+'?part=brain'); await p.waitForTimeout(500);
    const g=await p.evaluate(`(${vis})(['apLACard','bkLimCard','apcwCard','brkCard','sysCard','masterCard','tabs','kpCard'])`);
    check(W+'px: control.html?part=brain shows only the four Worker settings cards', g.slice(0,4).every(Boolean) && !g.slice(4).some(Boolean), g);
    await p.goto(CTL+'?part=auto'); await p.waitForTimeout(500);
    const h=await p.evaluate(`(${vis})(['brainPtr','sysCard','tabs','apLACard','bkLimCard','apcwCard','apTabsCard'])`);
    check(W+'px: control.html?part=auto shows the dashboard and a pointer to the Brain tab, not the settings cards', h[0] && h[1] && h[2] && !h.slice(3).some(Boolean), h);
    await p.goto(CTL); await p.waitForTimeout(500);
    const k=await p.evaluate(`(${vis})(['apLACard','sysCard','brainPtr'])`);
    check(W+'px: control.html opened on its own is unchanged (settings cards there, no pointer)', k[0] && k[1] && !k[2], k);
    check(W+'px: control page, no page error', errs.length===0, errs);
    await ctx.close(); }
}catch(e){ fail++; console.log('FAIL crashed: '+(e&&e.stack||e)); } finally{ await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); } })();
