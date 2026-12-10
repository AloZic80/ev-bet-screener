// node tests/v5170-control-compact-test.js — v5.170 (owner 2026-12-10: "compact pretty much everything on control.html, as i just want the Board/Screener with just betting info").
// Checks, at 390, 1000, 1280 and 1960 px: plain control.html and ?part=auto (the screener's Auto tab) show only the betting cards (Today, the Today strip, Not placed today,
// the Autobet wallet, Are they profitable?) above ONE closed drawer, #ctlMore, and every other card is inside it; every id stays once; no sideways scroll; no page error.
// ?full=1 keeps the old layout (no drawer, the tabs and Data health open on the page) and ?part=brain is as in v5.169 (only the four Worker settings cards).
// The drawer opens by itself when the device needs signing in, and for the #datacheck link (Auto loads card open). The cards inside still work (a tab press, a sport chip).
const path=require('path'); const { chromium } = require('playwright');
const CTL='file://'+path.join(__dirname,'..','control.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,700))); };
const TOP=['fundCard','autoHeadCard','masterCard','sysCard','ordersNoBox','ctlMore'];
const INSIDE=['bsCard','siCard','apSportsCard','apTabsCard','kpCard','psCard','pxCard','samsonBox','dhCard','askBox','caCard','tabs','pane-ap','pane-settings','pane-loads','pane-other','apLACard','bkLimCard','apcwCard','brkCard','alCard','ldCard','auCard','owlCard','siOut'];
const BET=['sysAutoBets','handBox','ordersNoBox'];
async function page(b,W,q,signed,hash){ const ctx=await b.newContext({viewport:{width:W,height:900}}); if(signed) await ctx.addInitScript(()=>{ try{ localStorage.setItem('mbev.pass','x'); localStorage.setItem('mbev.syncKey','y'); }catch(e){} });
  const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e))); await p.route(/^https?:/,r=>r.abort()); await p.goto(CTL+(q||'')+(hash||'')); await p.waitForTimeout(600); return {ctx,p,errs}; }
const LOOK=`(([TOP,INSIDE,BET])=>{ const m=document.getElementById('ctlMore'), vis=e=>!!(e && e.offsetHeight>0);
  const top=[...document.querySelectorAll('.wrap > .card, .wrap > details, .wrap > nav, .wrap > .tabpane, body > .card, body > details')].filter(vis).map(e=>e.id||e.className);
  const all=[...document.querySelectorAll('[id]')].map(e=>e.id), dup=all.filter((x,i)=>all.indexOf(x)!==i);
  return {top, open:m?m.open:null, last:m?m.parentNode.lastElementChild===m && m.parentNode.classList.contains('wrap'):null, inside:INSIDE.filter(i=>{ const e=document.getElementById(i); return !(e && m && m.contains(e)); }),
    bet:BET.filter(i=>{ const e=document.getElementById(i); return !(e && (!m || !m.contains(e))); }), sum:m?m.querySelector('summary').textContent:'', dup, wide:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth}; })`;
(async()=>{ const b=await chromium.launch(); try{
  for(const q of ['','?part=auto']) for(const W of [390,1000,1280,1960]){ const X=await page(b,W,q,true); const nm=(q||'control.html')+' '+W+'px: ';
    const o=await X.p.evaluate(`${LOOK}(${JSON.stringify([TOP,INSIDE,BET])})`);
    check(nm+'only the betting cards are open on the page, then one closed drawer at the bottom', JSON.stringify(o.top)===JSON.stringify(TOP) && o.open===false && o.last===true, o);
    check(nm+'every other card (sign-in, sports, loads, data checks, tools, the tabs) is inside the drawer; the bets made today stay outside', !o.inside.length && !o.bet.length && /Everything else/.test(o.sum) && /sign-in, loads, data checks, tools/.test(o.sum), o);
    check(nm+'every id is still on the page once; no sideways scroll', !o.dup.length && o.wide<=o.cw+1, o);
    if(W===1280){ await X.p.evaluate(()=>{ document.getElementById('ctlMore').open=true; }); await X.p.waitForTimeout(150);
      const c=await X.p.evaluate(()=>{ document.getElementById('tab-loads').click(); const a=!document.getElementById('pane-loads').hidden && document.getElementById('ldCard').offsetHeight>0; document.getElementById('tab-ap').click();
        const sp=document.getElementById('apSportsCard'); sp.open=true; const chip=document.querySelector('#apSportsRow button[data-sp="NFL"]'); chip.click(); const s=JSON.parse(localStorage.getItem('mbev.autoSports')||'{}');
        return {tabs:a, sport:s.NFL===false, bs:document.getElementById('ctlMore').querySelector('.card,details:not(#ctlMore)').id, bsVis:document.getElementById('bsCard').offsetHeight>0}; });
      check(nm+'inside the open drawer the cards still work (a tab press shows its pane, a sport chip is saved) and the Worker brain check is the first card', c.tabs && c.sport && c.bs==='bsCard' && c.bsVis, c); }
    check(nm+'no page error', X.errs.length===0, X.errs); await X.ctx.close(); }
  for(const W of [390,1000,1280,1960]){ const X=await page(b,W,'?full=1',true);
    const o=await X.p.evaluate(()=>{ const v=i=>{ const e=document.getElementById(i); return !!(e && e.offsetHeight>0); }; const pa=document.getElementById('pane-ap'); return {more:!!document.getElementById('ctlMore'), vis:['tabs','dhCard','pane-ap','kpCard','samsonBox','fundCard','sysCard'].map(v), noInPane:pa.contains(document.getElementById('ordersNoBox')), spInSys:document.getElementById('sysCard').contains(document.getElementById('apSportsCard')), caAfter:document.getElementById('caCard').parentNode===document.body, wide:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth}; });
    check('control.html?full=1 '+W+'px: the old layout, untouched (no drawer; tabs, Data health and the Autopilot tab open; Not placed today in its tab; sports in the Today strip)', !o.more && o.vis.every(Boolean) && o.noInPane && o.spInSys && o.caAfter && o.wide<=o.cw+1, o);
    check('control.html?full=1 '+W+'px: no page error', X.errs.length===0, X.errs); await X.ctx.close(); }
  for(const W of [390,1280]){ const X=await page(b,W,'?part=brain',true);
    const g=await X.p.evaluate(()=>({more:!!document.getElementById('ctlMore'), vis:['apLACard','bkLimCard','apcwCard','brkCard','sysCard','masterCard','tabs','kpCard','fundCard'].map(i=>{ const e=document.getElementById(i); return !!(e && e.offsetHeight>0); })}));
    check('control.html?part=brain '+W+'px: as in v5.169, only the four Worker settings cards, no drawer', !g.more && g.vis.slice(0,4).every(Boolean) && !g.vis.slice(4).some(Boolean), g);
    check('control.html?part=brain '+W+'px: no page error', X.errs.length===0, X.errs); await X.ctx.close(); }
  { const X=await page(b,390,'',false); const o=await X.p.evaluate(()=>({open:document.getElementById('ctlMore').open, si:document.getElementById('siCard').offsetHeight>0}));
    check('a device not signed in: the drawer opens by itself and shows Sign in on this device', o.open && o.si, o); await X.ctx.close(); }
  { const X=await page(b,1280,'',true,'#datacheck'); await X.p.waitForTimeout(200); const o=await X.p.evaluate(()=>({open:document.getElementById('ctlMore').open, au:document.getElementById('auBox').open, vis:document.getElementById('auCard').offsetHeight>0}));
    check('the #datacheck link (phone alert) opens the drawer, the Data and tools tab and the Auto loads card', o.open && o.au && o.vis, o); check('#datacheck: no page error', X.errs.length===0, X.errs); await X.ctx.close(); }
}catch(e){ fail++; console.log('FAIL crashed: '+(e&&e.stack||e)); } finally{ await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); } })();
