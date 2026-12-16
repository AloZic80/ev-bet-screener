// node tests/v5180-new-version-test.js — v5.180 (found 2026-12-16: the owner's Mac tab ran v5.178 for 5.5 hours after v5.179 was published).
// An open tab keeps the code it was opened with, and nothing told it a newer one was live. Checked here: the tab reads the start of its own page (a minute after it
// opens, every 10 minutes, and when it is shown again) and finds the version in the <title>; a NEWER one shows a bar with a Reload now button; the tab reloads itself
// only after 5 untouched minutes and with nothing open (a bet form, typed text, a load or the Autopilot at work), after reading the version once more; one self-reload
// per version (when the reload still brings the old page the bar says so and it does not try again); the same, an older or an unreadable version and a failed read do
// nothing; the bets on the Board are the same with the bar showing; the bar fits at 4 widths. The version numbers are read from the page, so a version bump does not
// touch this file.
const L=require('./v527-jarvis-lib.js'); const {chromium, ev, safe, open, html}=L; const path=require('path');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const CUR=(html.match(/const SCREENER_VERSION='(v\d+\.\d+)'/)||[])[1], NEXT=CUR?('v'+CUR.slice(1).split('.')[0]+'.'+(+CUR.split('.')[1]+1)):null, NEXT2=CUR?('v'+CUR.slice(1).split('.')[0]+'.'+(+CUR.split('.')[1]+2)):null;
const page=v=>html.split(CUR).join(v);   // the same page with another version number everywhere (title, SCREENER_VERSION, the tag)
const APPR=()=>(lastRows||[]).filter(r=>{ try{ return scApproved(r); }catch(e){ return false; } }).map(r=>[r.name, r.stake]).sort();
const BAR=()=>{ const e=document.getElementById('nvBar'); return (e && !e.hidden) ? {txt:(e.querySelector('.nv-t')||{}).textContent||'', btn:[...e.querySelectorAll('button')].map(b=>b.textContent)} : null; };
const IDLE=()=>{ const t=Date.now()-6*60e3; NV.born=t; NV.touch=t; window._bUserT=t; };   // nobody has touched the page for 6 minutes
// serve: what the server answers for the page itself. nav = a page load or reload; a fetch is the tab's own version read.
const serve=async (X, o)=>{ const S={nav:0, read:0, range:[], cache:[]}; await X.p.route('http://app.test/', r=>{ const q=r.request(); if(q.isNavigationRequest()){ S.nav++; return r.fulfill({contentType:'text/html', body:o.nav()}); }
    S.read++; S.range.push(q.headers()['range']||''); const a=o.read(); if(a==='abort') return r.abort(); if(a && a.status) return r.fulfill({status:a.status, contentType:'text/html', body:''}); return r.fulfill({contentType:'text/html', body:a}); }); return S; };
const loaded=(X, v)=>X.p.waitForFunction(v=>{ try{ return SCREENER_VERSION===v && !!document.getElementById('verTag') && typeof NV==='object' && NV.born>0; }catch(e){ return false; } }, v, {timeout:20000});
(async()=>{ const b=await chromium.launch(); try{
  check('the test can read the page’s own version', /^v\d+\.\d+$/.test(CUR||'') && !!NEXT, [CUR,NEXT]);

  await safe('reading a version', async()=>{
    const X=await open(b,1280);
    const a=await ev(X.p,()=>({p:[nvParse('v5.180'), nvParse('0xBeta Screener v5.180'), nvParse('5.180'), nvParse(''), nvParse(null)], f:[nvFmt('0xBeta Screener v5.07'), nvFmt('nope')],
      n:[nvNewer('v5.181','v5.180'), nvNewer('v5.180','v5.180'), nvNewer('v5.179','v5.180'), nvNewer('v5.99','v5.180'), nvNewer('v5.1000','v5.999'), nvNewer('v6.0','v5.999'), nvNewer('v4.999','v5.0'), nvNewer('junk','v5.180'), nvNewer('v5.181','junk'), nvNewer(null,undefined)],
      t:[nvTitleOf('<html><head><title>0xBeta Screener v5.180</title>'), nvTitleOf('no title here'), nvTitleOf('<TITLE>x</TITLE>')], cur:SCREENER_VERSION, title:document.title, auto:NV.auto, t0:[NV.every,NV.first,NV.idle,NV.tick]}));
    check('a version is read as two whole numbers, from the bare text or from the page title', JSON.stringify(a.p)==='[[5,180],[5,180],null,null,null]' && JSON.stringify(a.f)==='["v5.7",""]', [a.p,a.f]);
    check('newer means a higher number, compared as numbers (v5.99 is OLDER than v5.180), and anything unreadable is never newer', JSON.stringify(a.n)==='[true,false,false,false,true,true,false,false,false,false]', a.n);
    check('the title is found in the start of a page', JSON.stringify(a.t)==='["0xBeta Screener v5.180",null,"x"]', a.t);
    check('this page’s own title carries its own version (the three places of a version bump agree)', a.cur===CUR && nvFmtNode(a.title)===CUR, [a.cur,a.title]);
    check('the numbers: read every 10 minutes, first after 1 minute, self-reload after 5 untouched minutes, looked at every 30 seconds, self-reload on', JSON.stringify(a.t0)==='[600000,60000,300000,30000]' && a.auto===true, [a.t0,a.auto]);
    await X.ctx.close();
  });

  await safe('the same version on the server', async()=>{
    const X=await open(b,1280); const S=await serve(X,{nav:()=>html, read:()=>html});
    await ev(X.p,()=>{ window._mark=1; }); await X.p.clock.runFor(61000); await X.p.waitForTimeout(300);
    const a=await ev(X.p,()=>({ver:NV.ver, at:NV.at>0, bar:!!document.getElementById('nvBar'), mark:window._mark}));
    check('a minute after it opens the tab reads its own page once, asking for the first bytes only and never a cached copy', S.read===1 && /^bytes=0-\d+$/.test(S.range[0]) && S.nav===0, S);
    check('the same version: no bar, no reload', a.ver===null && a.bar===false && a.mark===1, a);
    await X.p.clock.runFor(10*60e3+35000); await X.p.waitForTimeout(300);   // the tab looks every 30 seconds, so the next read comes 10 to 10.5 minutes after the last one
    check('it reads again about every 10 minutes (one more read in the next 10 and a half minutes)', S.read===2, S);
    await ev(X.p,IDLE); await ev(X.p,()=>nvMaybeReload()); const c=await ev(X.p,()=>({mark:window._mark, bar:!!document.getElementById('nvBar')}));
    check('an untouched tab on the current version never reloads itself', c.mark===1 && c.bar===false && S.nav===0, [c,S]);
    check('no page error', X.errs.length===0, X.errs); await X.ctx.close();
  });

  await safe('a newer version on the server', async()=>{
    const X=await open(b,1280); let live=html; const S=await serve(X,{nav:()=>live, read:()=>live});
    const a0=await ev(X.p,APPR);
    live=page(NEXT); await ev(X.p,()=>{ window._mark=1; window._bUserT=Date.now(); return nvCheck(); });
    const a=await ev(X.p,()=>({ver:NV.ver, mark:window._mark, first:(document.querySelector('.wrap')||{}).firstElementChild.id, role:document.getElementById('nvBar').getAttribute('role')})), bar=await ev(X.p,BAR), a1=await ev(X.p,APPR);
    check('the bar shows at the top of the page: which version is live, which one this tab is on, and when it reloads by itself', !!bar && bar.txt==='A newer version ('+NEXT+') is live. This tab is still on '+CUR+'. It reloads by itself once nobody has touched it for 5 minutes and no bet form or load is open.' && a.first==='nvBar' && a.role==='status', [bar,a]);
    check('with a Reload now button', !!bar && JSON.stringify(bar.btn)==='["Reload now"]', bar);
    check('the bets on the Board are the same with the bar showing (it decides nothing)', a0.length>=2 && JSON.stringify(a1)===JSON.stringify(a0), [a0,a1]);
    await ev(X.p,()=>nvMaybeReload()); const b1=await ev(X.p,()=>window._mark);
    check('he touched the page a moment ago: no reload', b1===1 && S.nav===0, [b1,S]);
    await ev(X.p,()=>{ const t=Date.now()-4*60e3; NV.born=t-60e3; NV.touch=t; window._bUserT=t; return nvMaybeReload(); }); const b2=await ev(X.p,()=>window._mark);
    check('4 untouched minutes are not enough', b2===1 && S.nav===0, [b2,S]);
    await ev(X.p,IDLE); await ev(X.p,()=>{ window.dispatchEvent(new Event('mousemove')); return nvMaybeReload(); }); const b3=await ev(X.p,()=>window._mark);
    check('a mouse move counts as a touch (the 5 minutes start again)', b3===1 && S.nav===0, [b3,S]);
    const blocks=[['a bet form open on the Board', ()=>{ const d=document.createElement('div'); d.className='editor'; d.id='tBlock'; document.getElementById('placeCards').appendChild(d); }],
      ['a bet form open in the Bet log', ()=>{ const r=document.createElement('tr'); r.className='editor'; r.id='tBlock'; document.getElementById('logBody').appendChild(r); }],
      ['a load running', ()=>{ _alBusy=true; }],
      ['the Autopilot at work', ()=>{ window._apBusy=true; }],
      ['a sync at work', ()=>{ SY.busy=true; }],
      ['the AI helper thinking', ()=>{ window._cpBusy=true; }],
      ['a scout running', ()=>{ window._scBusy=true; }],
      ['a picture being read', ()=>{ window._lcShotBusy=true; }],
      ['a settings change on its way to the Worker', ()=>{ window._acInFlight=Date.now(); }],
      ['text typed in a box and not sent', ()=>{ const t=document.createElement('textarea'); t.id='tBlock'; t.value='half a note'; (document.querySelector('.wrap')||document.body).appendChild(t); }],
      ['an open dialog', ()=>{ const d=document.createElement('dialog'); d.id='tBlock'; d.setAttribute('open',''); document.body.appendChild(d); }]];
    const undo=()=>{ const e=document.getElementById('tBlock'); if(e) e.remove(); _alBusy=false; window._apBusy=false; SY.busy=false; window._cpBusy=false; window._scBusy=false; window._lcShotBusy=false; window._acInFlight=0; };
    for(const [name,fn] of blocks){ await ev(X.p,IDLE); await ev(X.p,fn); const q=await ev(X.p,()=>({quiet:nvQuiet()})); await ev(X.p,()=>nvMaybeReload()); const m=await ev(X.p,()=>window._mark); await ev(X.p,undo);
      check('6 untouched minutes but '+name+': no reload', q.quiet===false && m===1 && S.nav===0, [q,m,S]); }
    const q2=await ev(X.p,()=>nvQuiet()); check('with all of that closed the tab is quiet again', q2===true, q2);
    await ev(X.p,()=>{ NV.auto=false; NV.sig=''; nvPaint(); }); await ev(X.p,IDLE); await ev(X.p,()=>nvMaybeReload()); const off=await ev(X.p,()=>({mark:window._mark})), barOff=await ev(X.p,BAR);
    check('with the self-reload switched off (NV.auto=false) the bar and the button stay and the tab never reloads itself', off.mark===1 && S.nav===0 && !!barOff && /Press Reload now to get it\.$/.test(barOff.txt), [off,barOff,S]);
    await ev(X.p,()=>{ NV.auto=true; NV.sig=''; nvPaint(); });
    const r0=S.read; await ev(X.p,IDLE); await X.p.evaluate(()=>{ setTimeout(()=>{ nvMaybeReload(); },0); }); await loaded(X, NEXT); await X.p.waitForTimeout(400);
    const c=await ev(X.p,()=>({ver:SCREENER_VERSION, mark:window._mark, nv:NV.ver, rec:localStorage.getItem('mbev.nvReload'), tag:document.getElementById('verTag').textContent})), bar2=await ev(X.p,BAR), a2=await ev(X.p,APPR);
    check('6 untouched minutes and nothing open: the tab reads the version once more and reloads itself, and comes back on the new version', S.nav===1 && S.read===r0+1 && c.ver===NEXT && c.tag===NEXT && c.mark===undefined, [S,c]);
    check('a short line says it did, with the time and the version it was on, and an OK button', !!bar2 && new RegExp('^This tab reloaded itself to '+NEXT.replace('.','\\.')+' at \\d{1,2}:\\d\\d [AP]M \\(it was on '+CUR.replace('.','\\.')+'\\)\\.$').test(bar2.txt) && JSON.stringify(bar2.btn)==='["OK"]', bar2);
    check('the record of the reload is cleared, and the Board came back with the same bets', c.rec===null && JSON.stringify(a2)===JSON.stringify(a0), [c.rec,a2,a0]);
    await ev(X.p,()=>{ document.getElementById('nvOk').click(); }); const gone=await ev(X.p,BAR);
    check('OK takes the line away', gone===null, gone);
    await ev(X.p,IDLE); await ev(X.p,()=>{ window._mark=2; return nvCheck().then(()=>nvMaybeReload()); }); const d=await ev(X.p,()=>window._mark);
    check('now on the newest version: no bar and no second reload', d===2 && S.nav===1 && (await ev(X.p,BAR))===null, [d,S]);
    check('no page error', X.errs.length===0, X.errs); await X.ctx.close();
  });

  await safe('a reload that still brings the old page', async()=>{
    const X=await open(b,1280); const S=await serve(X,{nav:()=>html, read:()=>page(NEXT)});   // the tab's read sees the new version; a reload still gets the old page (a stale cache)
    await ev(X.p,()=>nvCheck()); await ev(X.p,IDLE); await X.p.evaluate(()=>{ window._mark=1; setTimeout(()=>{ nvMaybeReload(); },0); });
    await X.p.waitForFunction(()=>{ try{ return window._mark===undefined && typeof NV==='object' && NV.born>0 && !!document.getElementById('verTag'); }catch(e){ return false; } }, null, {timeout:20000}); await X.p.waitForTimeout(300);
    const a=await ev(X.p,()=>({ver:SCREENER_VERSION, tried:NV.tried, rec:JSON.parse(localStorage.getItem('mbev.nvReload')||'null')}));
    check('the tab reloaded itself once and is still on the old version; it remembers which version it tried for', S.nav===1 && a.ver===CUR && a.tried===NEXT && a.rec && a.rec.to===NEXT && a.rec.from===CUR && a.rec.why==='idle', [S,a]);
    await ev(X.p,()=>nvCheck()); const bar=await ev(X.p,BAR);
    check('the bar says so in plain words: it reloaded itself at a time and still got the old version, press Reload now, or close and reopen', !!bar && new RegExp('^A newer version \\('+NEXT.replace('.','\\.')+'\\) is live\\. This tab is still on '+CUR.replace('.','\\.')+'\\. It reloaded itself at \\d{1,2}:\\d\\d [AP]M and still got '+CUR.replace('.','\\.')+'\\. Press Reload now; if that does not help, close this tab and open it again\\.$').test(bar.txt) && JSON.stringify(bar.btn)==='["Reload now"]', bar);
    await ev(X.p,IDLE); await ev(X.p,()=>{ window._mark=1; return nvMaybeReload(); }); await ev(X.p,IDLE); await ev(X.p,()=>nvMaybeReload()); const m=await ev(X.p,()=>window._mark);
    check('it does NOT reload itself a second time for that version, however long it sits untouched (no reload loop)', m===1 && S.nav===1, [m,S]);
    await X.p.evaluate(()=>{ document.getElementById('nvGo').click(); });
    await X.p.waitForFunction(()=>{ try{ return window._mark===undefined && typeof NV==='object' && NV.born>0; }catch(e){ return false; } }, null, {timeout:20000}); await X.p.waitForTimeout(300);
    const c=await ev(X.p,()=>({rec:JSON.parse(localStorage.getItem('mbev.nvReload')||'null')}));
    check('his own press of Reload now always reloads', S.nav===2 && c.rec && c.rec.why==='button', [S,c]);
    check('no page error', X.errs.length===0, X.errs); await X.ctx.close();
    const Y=await open(b,1280); const S2=await serve(Y,{nav:()=>html, read:()=>page(NEXT2)});
    await ev(Y.p,(v)=>{ localStorage.setItem('mbev.nvReload', JSON.stringify({to:v, from:SCREENER_VERSION, at:Date.now()-3600e3, why:'idle'})); }, NEXT);
    await Y.p.reload(); await loaded(Y, CUR); await ev(Y.p,()=>nvCheck()); await ev(Y.p,IDLE); await Y.p.evaluate(()=>{ window._mark=1; setTimeout(()=>{ nvMaybeReload(); },0); });
    await Y.p.waitForFunction(()=>{ try{ return window._mark===undefined && typeof NV==='object' && NV.born>0; }catch(e){ return false; } }, null, {timeout:20000});
    check('a LATER version than the one it tried for gets its own one self-reload', S2.nav===2, S2);
    await Y.ctx.close();
  });

  await safe('versions that are not newer, and reads that fail', async()=>{
    const X=await open(b,1280); let ans=()=>html; const S=await serve(X,{nav:()=>html, read:()=>ans()});
    const tryIt=async f=>{ ans=f; await ev(X.p,()=>{ NV.ver=null; NV.sig=''; nvPaint(); return nvCheck(); }); await ev(X.p,IDLE); await ev(X.p,()=>{ window._mark=1; return nvMaybeReload(); }); return ev(X.p,()=>({ver:NV.ver, bar:(()=>{ const e=document.getElementById('nvBar'); return !!(e && !e.hidden); })(), mark:window._mark})); };
    const old=await tryIt(()=>page('v1.2')), junk=await tryIt(()=>'<html><head><title>Something else</title></head></html>'), none=await tryIt(()=>'{"ok":true}'), gone=await tryIt(()=>({status:404})), dead=await tryIt(()=>'abort'), err=await tryIt(()=>({status:500}));
    const ok=x=>x.ver===null && x.bar===false && x.mark===1;
    check('an OLDER version on the server: no bar, no reload', ok(old), old);
    check('a page with another title, a page with no title, a 404, a 500 and a read that fails: no bar, no reload', ok(junk) && ok(none) && ok(gone) && ok(dead) && ok(err), [junk,none,gone,dead,err]);
    ans=()=>page(NEXT); await ev(X.p,()=>nvCheck()); const shown=await ev(X.p,BAR); ans=()=>'abort'; await ev(X.p,()=>nvCheck()); const still=await ev(X.p,BAR);
    check('once a newer version was seen, a later read that fails leaves the bar as it is', !!shown && !!still && still.txt===shown.txt, [shown,still]);
    await ev(X.p,IDLE); await ev(X.p,()=>{ window._mark=1; return nvMaybeReload(); }); const m=await ev(X.p,()=>window._mark);
    check('and with the read failing right before, the tab does not reload itself (it must see the newer version again first)', m===1 && S.nav===0, [m,S]);
    check('no page error', X.errs.length===0, X.errs); await X.ctx.close();
  });

  await safe('a page opened from a file', async()=>{
    const ctx=await b.newContext(); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); await p.route(/^https?:/, r=>r.abort());
    await p.goto('file://'+path.join(__dirname,'..','index.html')); await p.waitForFunction(()=>{ try{ return typeof NV==='object' && NV.born>0; }catch(e){ return false; } }, null, {timeout:20000});
    const a=await p.evaluate(async()=>({read:await nvRead(), bar:!!document.getElementById('nvBar'), proto:location.protocol}));
    check('on a file: page the check does nothing (no read, no bar)', a.proto==='file:' && a.read===null && a.bar===false, a);
    await ctx.close();
  });

  for(const W of [390,1000,1280,1960]){ await safe(W+'px', async()=>{
    const Z=await open(b,W); await serve(Z,{nav:()=>html, read:()=>page(NEXT)}); await ev(Z.p,()=>nvCheck());
    const a=await ev(Z.p,()=>{ const e=document.getElementById('nvBar'), q=e.getBoundingClientRect(), g=document.getElementById('nvGo').getBoundingClientRect(), h=document.querySelector('.head').getBoundingClientRect(); return {l:Math.round(q.left), r:Math.round(q.right), h:Math.round(q.height), gl:Math.round(g.left), gr:Math.round(g.right), gh:Math.round(g.height), gw:Math.round(g.width), top:Math.round(q.bottom)<=Math.round(h.top)+1, vw:window.innerWidth, wide:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth}; });
    check(W+'px: the bar and its button are inside the screen, above the header', a.h>0 && a.l>=0 && a.r<=a.vw+1 && a.gl>=a.l && a.gr<=a.r+1 && a.gh>=24 && a.gw>=60 && a.top, a);
    check(W+'px: no sideways scroll with the bar showing', a.wide<=a.cw+1, [a.wide,a.cw]);
    check(W+'px: no page error', Z.errs.length===0, Z.errs);
    await Z.ctx.close(); }); }
 }catch(e){ check('no error', false, String(e&&e.stack||e)); } finally{ await b.close(); }
 console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
function nvFmtNode(t){ const m=/v(\d+)\.(\d+)/.exec(String(t||'')); return m?('v'+(+m[1])+'.'+(+m[2])):''; }
