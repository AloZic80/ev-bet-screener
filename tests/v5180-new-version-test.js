// node tests/v5180-new-version-test.js — v5.180 (found 2026-12-16: the owner's Mac tab ran v5.178 for 5.5 hours after v5.179 was published).
// An open tab keeps the code it was opened with, and nothing told it a newer one was live. Checked here: the tab reads the start of its own page (a minute after it
// opens, every 10 minutes, and when it is shown again) and finds the version in the <title>, taking only a title of this app; a NEWER one shows a bar with a Reload now
// button (never while he is tapping); the tab reloads itself only after 5 untouched minutes and with nothing open or on its way (a bet form, typed text, a load, the
// Autopilot, a sync, a job on the bet log, an order being sent, the Board date on a later day), after reading the version once more; a reload that still brings the old
// page is said on the bar and tried again 30 minutes later, three times at most; a tab that cannot keep the note of its reload does not reload itself; the same, an
// older or an unreadable version and a failed read do nothing; the bets on the Board are the same with the bar showing; the bar fits at 4 widths. The version numbers
// are read from the page, so a version bump does not touch this file.
const L=require('./v527-jarvis-lib.js'); const {chromium, ev, safe, open, html}=L; const path=require('path');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const CUR=(html.match(/const SCREENER_VERSION='(v\d+\.\d+)'/)||[])[1], NEXT=CUR?('v'+CUR.slice(1).split('.')[0]+'.'+(+CUR.split('.')[1]+1)):null, NEXT2=CUR?('v'+CUR.slice(1).split('.')[0]+'.'+(+CUR.split('.')[1]+2)):null;
const T0=(html.match(/<title>([^<]*)<\/title>/)||[])[1]||'';
const page=v=>html.split(CUR).join(v);   // the same page with another version number everywhere (title, SCREENER_VERSION, the tag)
const rx=v=>String(v).replace('.','\\.');
const APPR=()=>(lastRows||[]).filter(r=>{ try{ return scApproved(r); }catch(e){ return false; } }).map(r=>[r.name, r.stake]).sort();
const BAR=()=>{ const e=document.getElementById('vupBar'); return (e && !e.hidden) ? {txt:(e.querySelector('.vup-t')||{}).textContent||'', btn:[...e.querySelectorAll('button')].map(b=>b.textContent)} : null; };
const IDLE=()=>{ const t=Date.now()-6*60e3; VUP.born=t; VUP.touch=t; window._bUserT=t; };   // nobody has touched the page for 6 minutes
const REC=()=>{ try{ return JSON.parse(sessionStorage.getItem('mbev.vupReload')||'null'); }catch(e){ return 'bad'; } };
// serve: what the server answers for the page itself. nav = a page load or reload; a fetch is the tab's own version read.
const serve=async (X, o)=>{ const S={nav:0, read:0, range:[], cache:[]}; await X.p.route('http://app.test/', r=>{ const q=r.request(); if(q.isNavigationRequest()){ S.nav++; return r.fulfill({contentType:'text/html', body:o.nav()}); }
    S.read++; S.range.push(q.headers()['range']||''); const a=o.read(); if(a==='abort') return r.abort(); if(a && a.status) return r.fulfill({status:a.status, contentType:'text/html', body:''}); return r.fulfill({contentType:'text/html', body:a}); }); return S; };
const loaded=(X, v)=>X.p.waitForFunction(v=>{ try{ return SCREENER_VERSION===v && !!document.getElementById('verTag') && typeof VUP==='object' && VUP.born>0; }catch(e){ return false; } }, v, {timeout:20000});
const back=X=>X.p.waitForFunction(()=>{ try{ return window._mark===undefined && typeof VUP==='object' && VUP.born>0 && !!document.getElementById('verTag'); }catch(e){ return false; } }, null, {timeout:20000});   // the page was loaded again (the mark set before is gone)
const selfReload=async X=>{ await ev(X.p,IDLE); await X.p.evaluate(()=>{ window._mark=1; setTimeout(()=>{ vupMaybeReload(); },0); }); await back(X); await X.p.waitForTimeout(300); };
(async()=>{ const b=await chromium.launch(); try{
  check('the test can read the page’s own version', /^v\d+\.\d+$/.test(CUR||'') && !!NEXT, [CUR,NEXT]);

  await safe('reading a version', async()=>{
    const X=await open(b,1280);
    const a=await ev(X.p,(T0)=>({p:[vupParse('v5.180'), vupParse('0xBeta Screener v5.180'), vupParse('5.180'), vupParse(''), vupParse(null)], f:[vupFmt('0xBeta Screener v5.07'), vupFmt('nope')],
      n:[vupNewer('v5.181','v5.180'), vupNewer('v5.180','v5.180'), vupNewer('v5.179','v5.180'), vupNewer('v5.99','v5.180'), vupNewer('v5.1000','v5.999'), vupNewer('v6.0','v5.999'), vupNewer('v4.999','v5.0'), vupNewer('junk','v5.180'), vupNewer('v5.181','junk'), vupNewer(null,undefined)],
      t:[vupTitleOf('<html><head><title>0xBeta Screener v5.180</title>'), vupTitleOf('no title here'), vupTitleOf('<TITLE>x</TITLE>')],
      o:[vupOurs('0xBeta Screener v5.180'), vupOurs(' 0xBeta Screener v5.07 '), vupOurs('Maintenance v9.9'), vupOurs('Sign in v6.0'), vupOurs('0xBeta Screener v5.181 beta'), vupOurs('Old 0xBeta Screener v5.181'), vupOurs(''), vupOurs(null)],
      own:vupOurs(T0), cur:SCREENER_VERSION, auto:VUP.auto, t0:[VUP.every,VUP.first,VUP.idle,VUP.tick,VUP.keep,VUP.again,VUP.tries]}), T0);
    check('a version is read as two whole numbers', JSON.stringify(a.p)==='[[5,180],[5,180],null,null,null]' && JSON.stringify(a.f)==='["v5.7",""]', [a.p,a.f]);
    check('newer means a higher number, compared as numbers (v5.99 is OLDER than v5.180), and anything unreadable is never newer', JSON.stringify(a.n)==='[true,false,false,false,true,true,false,false,false,false]', a.n);
    check('the title is found in the start of a page', JSON.stringify(a.t)==='["0xBeta Screener v5.180",null,"x"]', a.t);
    check('only a title of this app gives a version: "Maintenance v9.9", "Sign in v6.0" and a title with more words give none', JSON.stringify(a.o)==='["v5.180","v5.7",null,null,null,null,null,null]', a.o);
    check('this page’s own title is one the check accepts and carries its own version (if the title’s wording ever changes, old tabs stop seeing new versions)', a.cur===CUR && a.own===CUR, [a.cur,a.own,T0]);
    check('the numbers: read every 10 minutes, first after 1 minute, self-reload after 5 untouched minutes, looked at every 30 seconds, typed text holds it 2 hours, a failed reload is tried again 30 minutes later, 3 tries, self-reload on', JSON.stringify(a.t0)==='[600000,60000,300000,30000,7200000,1800000,3]' && a.auto===true, [a.t0,a.auto]);
    await X.ctx.close();
  });

  await safe('the same version on the server', async()=>{
    const X=await open(b,1280); const S=await serve(X,{nav:()=>html, read:()=>html});
    await ev(X.p,()=>{ window._mark=1; }); await X.p.clock.runFor(61000); await X.p.waitForTimeout(300);
    const a=await ev(X.p,()=>({ver:VUP.ver, at:VUP.at>0, bar:!!document.getElementById('vupBar'), mark:window._mark}));
    check('a minute after it opens the tab reads its own page once, asking for the first bytes only', S.read===1 && /^bytes=0-\d+$/.test(S.range[0]) && S.nav===0, S);
    check('the same version: no bar, no reload', a.ver===null && a.bar===false && a.mark===1, a);
    await X.p.clock.runFor(10*60e3+35000); await X.p.waitForTimeout(300);   // the tab looks every 30 seconds, so the next read comes 10 to 10.5 minutes after the last one
    check('it reads again about every 10 minutes (one more read in the next 10 and a half minutes)', S.read===2, S);
    await ev(X.p,IDLE); await ev(X.p,()=>vupMaybeReload()); const c=await ev(X.p,()=>({mark:window._mark, bar:!!document.getElementById('vupBar')}));
    check('an untouched tab on the current version never reloads itself', c.mark===1 && c.bar===false && S.nav===0, [c,S]);
    check('no page error', X.errs.length===0, X.errs); await X.ctx.close();
  });

  await safe('a newer version on the server', async()=>{
    const X=await open(b,1280); let live=html; const S=await serve(X,{nav:()=>live, read:()=>live});
    const a0=await ev(X.p,APPR);
    live=page(NEXT); await ev(X.p,()=>{ window._mark=1; window._bUserT=Date.now(); VUP.touch=Date.now(); return vupCheck(); });
    const w0=await ev(X.p,()=>({ver:VUP.ver, bar:!!document.getElementById('vupBar')}));
    check('he is tapping right now: the newer version is known but the bar does not push the page down under his finger', w0.ver===NEXT && w0.bar===false, w0);
    await X.p.clock.runFor(6000); await X.p.waitForTimeout(200);
    const a=await ev(X.p,()=>({ver:VUP.ver, mark:window._mark, first:(document.querySelector('.wrap')||{}).firstElementChild.id, role:(document.getElementById('vupBar')||{getAttribute:()=>null}).getAttribute('role')})), bar=await ev(X.p,BAR), a1=await ev(X.p,APPR);
    const TXT='A newer version ('+NEXT+') is live; this tab runs '+CUR+'. It reloads by itself after 5 untouched minutes, unless a bet form, typed text or a load is in the way.';
    check('after 4 quiet seconds the bar shows at the top of the page: which version is live, which one this tab runs, and when it reloads by itself', !!bar && bar.txt===TXT && a.first==='vupBar' && a.role==='status', [bar,a]);
    check('with a Reload now button', !!bar && JSON.stringify(bar.btn)==='["Reload now"]', bar);
    check('the bets on the Board are the same with the bar showing (it decides nothing)', a0.length>=2 && JSON.stringify(a1)===JSON.stringify(a0), [a0,a1]);
    await ev(X.p,()=>{ window._bUserT=Date.now(); return vupMaybeReload(); }); const b1=await ev(X.p,()=>window._mark);
    check('he touched the page a moment ago: no reload', b1===1 && S.nav===0, [b1,S]);
    await ev(X.p,()=>{ const t=Date.now()-4*60e3; VUP.born=t-60e3; VUP.touch=t; window._bUserT=t; return vupMaybeReload(); }); const b2=await ev(X.p,()=>window._mark);
    check('4 untouched minutes are not enough', b2===1 && S.nav===0, [b2,S]);
    await ev(X.p,IDLE); await ev(X.p,()=>{ window.dispatchEvent(new Event('mousemove')); return vupMaybeReload(); }); const b3=await ev(X.p,()=>window._mark);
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
      ['a job working on the bet log (grading, the Live tab)', ()=>{ logBusy++; window._tLB=1; }],
      ['his fills being read', ()=>{ window._tFB=fillBusy; fillBusy=true; }],
      ['an order he pressed being sent', ()=>{ SC_SENDING.add('tBlock'); }],
      ['the Board date on a later day', ()=>{ const e=document.getElementById('slate'); window._tSl=e.value; e.value=ctDay(Date.now()+2*86400e3); }],
      ['text typed in a box and not sent', ()=>{ const t=document.createElement('textarea'); t.id='tBlock'; t.value='half a note'; (document.querySelector('.wrap')||document.body).appendChild(t); }],
      ['an open dialog', ()=>{ const d=document.createElement('dialog'); d.id='tBlock'; d.setAttribute('open',''); document.body.appendChild(d); }]];
    const undo=()=>{ const e=document.getElementById('tBlock'); if(e) e.remove(); _alBusy=false; window._apBusy=false; SY.busy=false; window._cpBusy=false; window._scBusy=false; window._lcShotBusy=false; window._acInFlight=0;
      if(window._tLB){ logBusy--; window._tLB=0; } if(window._tFB!==undefined){ fillBusy=window._tFB; window._tFB=undefined; } SC_SENDING.delete('tBlock'); if(window._tSl!==undefined){ document.getElementById('slate').value=window._tSl; window._tSl=undefined; } };
    const base=await ev(X.p,()=>{ const t=Date.now()-6*60e3; VUP.born=t; VUP.touch=t; window._bUserT=t; return {quiet:vupQuiet(), ldc:ldcBusy(), typed:vupTyped(), later:vupLaterDay(), lb:logBusy, ag:agBusy, lv:liveBusy, fb:fillBusy, sc:SC_SENDING.size, sy:[SY.busy,SY.applying]}; });
    check('before anything is opened the untouched tab is quiet (the cases below each change one thing)', base.quiet===true, base);
    for(const [name,fn] of blocks){ await ev(X.p,IDLE); await ev(X.p,fn); const q=await ev(X.p,()=>({quiet:vupQuiet()})); await ev(X.p,()=>vupMaybeReload()); const m=await ev(X.p,()=>window._mark); await ev(X.p,undo);
      check('6 untouched minutes but '+name+': no reload', q.quiet===false && m===1 && S.nav===0, [q,m,S]); }
    const q2=await ev(X.p,()=>{ const t=Date.now()-6*60e3; VUP.born=t; VUP.touch=t; window._bUserT=t; return vupQuiet(); }); check('with all of that closed the tab is quiet again', q2===true, q2);
    // the Board date on a later day: the bar says the tab will not reload by itself
    await ev(X.p,blocks[12][1]); await ev(X.p,()=>vupPaint(true)); const barL=await ev(X.p,BAR); await ev(X.p,undo); await ev(X.p,()=>vupPaint(true)); const barL2=await ev(X.p,BAR);
    check('with the Board date on a later day the bar says the tab does not reload by itself, and why; back on today it says the usual line again', !!barL && barL.txt==='A newer version ('+NEXT+') is live; this tab runs '+CUR+'. It does not reload by itself while the Board date is on a later day (a reload puts the date back on today). Press Reload now when you are ready.' && !!barL2 && barL2.txt===TXT, [barL,barL2]);
    // a stake typed in + Add a bet and left there, with another tab of the app showing (found by the review: the form was not seen)
    await ev(X.p,()=>{ document.querySelector('.tab[data-view="v-add"]').click(); const d=document.getElementById('addBetPanel'); if(!d.open){ d.open=true; d.dispatchEvent(new Event('toggle')); } });
    await X.p.waitForFunction(()=>!!document.querySelector('#abHost .eb-stake'), null, {timeout:15000});
    const t0=await ev(X.p,()=>{ const t=Date.now()-6*60e3; VUP.born=t; VUP.touch=t; window._bUserT=t; return {quiet:vupQuiet(), typed:vupTyped()}; });
    await X.p.focus('#abHost .eb-stake'); await X.p.keyboard.type('25');
    const t1=await ev(X.p,()=>({val:document.querySelector('#abHost .eb-stake').value, n:VUP.typed?VUP.typed.size:0}));
    await ev(X.p,()=>{ if(document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.querySelector('.tab[data-view="v-board"]').click(); });
    await ev(X.p,IDLE); const t2=await ev(X.p,()=>({quiet:vupQuiet(), typed:vupTyped(), ldc:ldcBusy(), view:document.body.dataset.view||''})); await ev(X.p,()=>vupMaybeReload()); const tm=await ev(X.p,()=>window._mark);
    check('+ Add a bet open and empty does not hold the reload; a stake typed in it and left there does, also with another tab of the app showing', t0.quiet===true && t0.typed===false && t1.val==='25' && t1.n>=1 && t2.typed===true && t2.quiet===false && t2.ldc===false && tm===1 && S.nav===0, [t0,t1,t2,tm,S]);
    const t3=await ev(X.p,()=>{ const t=Date.now()-(2*3600e3+60e3); VUP.born=t; VUP.touch=t; window._bUserT=t; return {quiet:vupQuiet(), typed:vupTyped()}; });
    check('typed text holds the reload for 2 hours after his last touch, not for ever (a tab left like that for the night still gets the new version)', t3.typed===true && t3.quiet===true, t3);
    const t4=await ev(X.p,()=>{ const t=Date.now()-6*60e3; VUP.born=t; VUP.touch=t; window._bUserT=t; document.querySelector('#abHost .eb-stake').value=''; return {quiet:vupQuiet(), typed:vupTyped()}; });
    check('with the box emptied the tab is quiet again', t4.quiet===true && t4.typed===false, t4);
    await ev(X.p,()=>{ VUP.auto=false; vupPaint(true); }); await ev(X.p,IDLE); await ev(X.p,()=>vupMaybeReload()); const off=await ev(X.p,()=>({mark:window._mark})), barOff=await ev(X.p,BAR);
    check('with the self-reload switched off (VUP.auto=false) the bar and the button stay and the tab never reloads itself', off.mark===1 && S.nav===0 && !!barOff && /Press Reload now to get it\.$/.test(barOff.txt), [off,barOff,S]);
    await ev(X.p,()=>{ VUP.auto=true; vupPaint(true); });
    const r0=S.read; await ev(X.p,IDLE); await X.p.evaluate(()=>{ setTimeout(()=>{ vupMaybeReload(); },0); }); await loaded(X, NEXT); await X.p.waitForTimeout(400);
    const c=await ev(X.p,()=>({ver:SCREENER_VERSION, mark:window._mark, nv:VUP.ver, rec:sessionStorage.getItem('mbev.vupReload'), tag:document.getElementById('verTag').textContent})), bar2=await ev(X.p,BAR), a2=await ev(X.p,APPR);
    check('6 untouched minutes and nothing open: the tab reads the version once more and reloads itself, and comes back on the new version', S.nav===1 && S.read===r0+1 && c.ver===NEXT && c.tag===NEXT && c.mark===undefined, [S,c]);
    check('a short line says it did, with the time and the version it was on, and an OK button', !!bar2 && new RegExp('^This tab reloaded itself to '+rx(NEXT)+' at \\d{1,2}:\\d\\d [AP]M \\(it was on '+rx(CUR)+'\\)\\.$').test(bar2.txt) && JSON.stringify(bar2.btn)==='["OK"]', bar2);
    check('the note of the reload is cleared, and the Board came back with the same bets', c.rec===null && JSON.stringify(a2)===JSON.stringify(a0), [c.rec,a2,a0]);
    await ev(X.p,()=>{ document.getElementById('vupOk').click(); }); const gone=await ev(X.p,BAR);
    check('OK takes the line away', gone===null, gone);
    await ev(X.p,IDLE); await ev(X.p,()=>{ window._mark=2; return vupCheck().then(()=>vupMaybeReload()); }); const d=await ev(X.p,()=>window._mark);
    check('now on the newest version: no bar and no second reload', d===2 && S.nav===1 && (await ev(X.p,BAR))===null, [d,S]);
    check('no page error', X.errs.length===0, X.errs); await X.ctx.close();
  });

  await safe('a reload that still brings the old page', async()=>{
    const X=await open(b,1280); const S=await serve(X,{nav:()=>html, read:()=>page(NEXT)});   // the tab's read sees the new version; a reload still gets the old page (a stale cache)
    await ev(X.p,()=>vupCheck()); await selfReload(X);
    const a=await ev(X.p,()=>({ver:SCREENER_VERSION, tried:VUP.tried, n:VUP.triedN})), ra=await ev(X.p,REC);
    check('the tab reloaded itself once and is still on the old version; it remembers which version it tried for', S.nav===1 && a.ver===CUR && a.tried===NEXT && a.n===1 && ra && ra.to===NEXT && ra.from===CUR && ra.why==='idle' && ra.n===1, [S,a,ra]);
    await ev(X.p,IDLE); await ev(X.p,()=>vupCheck()); const bar=await ev(X.p,BAR);
    check('the bar says so in plain words: the reload at a time still brought the old version, when it tries again, or press Reload now', !!bar && new RegExp('^A newer version \\('+rx(NEXT)+'\\) is live, but the reload at \\d{1,2}:\\d\\d [AP]M still brought '+rx(CUR)+'\\. This tab tries again 30 minutes after that \\(try 1 of 3\\), or press Reload now\\.$').test(bar.txt) && JSON.stringify(bar.btn)==='["Reload now"]', bar);
    await ev(X.p,IDLE); await ev(X.p,()=>{ window._mark=1; return vupMaybeReload(); }); await ev(X.p,IDLE); await ev(X.p,()=>vupMaybeReload()); const m=await ev(X.p,()=>window._mark);
    check('it does NOT reload itself again right away, however long it sits untouched (no reload loop)', m===1 && S.nav===1, [m,S]);
    await ev(X.p,()=>{ VUP.triedAt=Date.now()-29*60e3; }); await ev(X.p,IDLE); await ev(X.p,()=>vupMaybeReload()); const m29=await ev(X.p,()=>window._mark);
    check('29 minutes after the failed reload: still no second try', m29===1 && S.nav===1, [m29,S]);
    await ev(X.p,()=>{ VUP.triedAt=Date.now()-31*60e3; }); await selfReload(X); const a2=await ev(X.p,()=>({n:VUP.triedN, tried:VUP.tried})), r2=await ev(X.p,REC);
    check('31 minutes after it: the second try (a stale copy on the way usually clears by then)', S.nav===2 && a2.n===2 && a2.tried===NEXT && r2 && r2.n===2, [S,a2,r2]);
    await ev(X.p,()=>vupCheck()); await ev(X.p,()=>{ VUP.triedAt=Date.now()-31*60e3; }); await selfReload(X); const a3=await ev(X.p,()=>({n:VUP.triedN}));
    await ev(X.p,IDLE); await ev(X.p,()=>vupCheck()); const bar3=await ev(X.p,BAR);
    check('the third try is the last one, and the bar says the tab stopped trying', S.nav===3 && a3.n===3 && !!bar3 && new RegExp('^A newer version \\('+rx(NEXT)+'\\) is live, but 3 reloads still brought '+rx(CUR)+' \\(the last at \\d{1,2}:\\d\\d [AP]M\\)\\. Press Reload now; if that does not help, close this tab and open it again\\.$').test(bar3.txt), [S,a3,bar3]);
    await ev(X.p,()=>{ VUP.triedAt=Date.now()-5*3600e3; }); await ev(X.p,IDLE); await ev(X.p,()=>{ window._mark=1; return vupMaybeReload(); }); const m4=await ev(X.p,()=>window._mark);
    check('after three tries it never reloads itself again for that version, even hours later', m4===1 && S.nav===3, [m4,S]);
    await X.p.evaluate(()=>{ document.getElementById('vupGo').click(); }); await back(X); await X.p.waitForTimeout(300);
    const c=await ev(X.p,REC);
    check('his own press of Reload now always reloads', S.nav===4 && c && c.why==='button', [S,c]);
    check('no page error', X.errs.length===0, X.errs); await X.ctx.close();
    const Y=await open(b,1280); const S2=await serve(Y,{nav:()=>html, read:()=>page(NEXT2)});
    await ev(Y.p,(v)=>{ sessionStorage.setItem('mbev.vupReload', JSON.stringify({to:v, from:SCREENER_VERSION, at:Date.now()-60e3, why:'idle', n:3})); }, NEXT);
    await Y.p.reload(); await loaded(Y, CUR); const y0=await ev(Y.p,()=>({tried:VUP.tried, n:VUP.triedN})); await ev(Y.p,()=>vupCheck()); await selfReload(Y);
    check('a LATER version than the one it tried for gets its own tries', y0.tried===NEXT && y0.n===3 && S2.nav===2, [y0,S2]);
    await Y.ctx.close();
  });

  await safe('a tab that cannot keep the note of its reload', async()=>{
    const X=await open(b,1280); const S=await serve(X,{nav:()=>html, read:()=>page(NEXT)});
    await ev(X.p,()=>{ const o=Storage.prototype.setItem; Storage.prototype.setItem=function(k,v){ if(k==='mbev.vupReload') throw new Error('full'); return o.call(this,k,v); }; });
    await ev(X.p,IDLE); await ev(X.p,()=>vupCheck()); await ev(X.p,IDLE); await ev(X.p,()=>{ window._mark=1; return vupMaybeReload(); }); await X.p.waitForTimeout(500);
    const a=await ev(X.p,()=>({mark:window._mark, auto:VUP.auto})), bar=await ev(X.p,BAR);
    check('with the session store refusing the note the tab does NOT reload itself (without the note it could reload again and again); the bar and the button stay', a.mark===1 && S.nav===0 && a.auto===false && !!bar && /Press Reload now to get it\.$/.test(bar.txt) && JSON.stringify(bar.btn)==='["Reload now"]', [a,bar,S]);
    await ev(X.p,IDLE); await ev(X.p,()=>vupMaybeReload()); await ev(X.p,IDLE); await ev(X.p,()=>vupMaybeReload()); const m=await ev(X.p,()=>window._mark);
    check('and it stays that way however long it sits', m===1 && S.nav===0, [m,S]);
    await X.p.evaluate(()=>{ document.getElementById('vupGo').click(); }); await back(X);
    check('his own press of Reload now still reloads', S.nav===1, S);
    await X.ctx.close();
  });

  await safe('versions that are not newer, and reads that fail', async()=>{
    const X=await open(b,1280); let ans=()=>html; const S=await serve(X,{nav:()=>html, read:()=>ans()});
    const tryIt=async f=>{ ans=f; await ev(X.p,()=>{ VUP.ver=null; vupPaint(true); return vupCheck(); }); await ev(X.p,IDLE); await ev(X.p,()=>{ window._mark=1; return vupMaybeReload(); }); return ev(X.p,()=>({ver:VUP.ver, bar:(()=>{ const e=document.getElementById('vupBar'); return !!(e && !e.hidden); })(), mark:window._mark})); };
    const old=await tryIt(()=>page('v1.2')), junk=await tryIt(()=>'<html><head><title>Something else</title></head></html>'), none=await tryIt(()=>'{"ok":true}'), gone=await tryIt(()=>({status:404})), dead=await tryIt(()=>'abort'), err=await tryIt(()=>({status:500}));
    const maint=await tryIt(()=>'<html><head><title>Maintenance v9.9</title></head><body>back soon</body></html>'), sign=await tryIt(()=>'<html><head><title>Sign in v6.0</title></head></html>');
    const ok=x=>x.ver===null && x.bar===false && x.mark===1;
    check('an OLDER version on the server: no bar, no reload', ok(old), old);
    check('a page with another title, a page with no title, a 404, a 500 and a read that fails: no bar, no reload', ok(junk) && ok(none) && ok(gone) && ok(dead) && ok(err), [junk,none,gone,dead,err]);
    check('another page at the address with a higher number in its title ("Maintenance v9.9", "Sign in v6.0") is not taken for a version: no bar, no reload', ok(maint) && ok(sign) && S.nav===0, [maint,sign,S]);
    ans=()=>page(NEXT); await ev(X.p,IDLE); await ev(X.p,()=>vupCheck()); const shown=await ev(X.p,BAR); ans=()=>'abort'; await ev(X.p,()=>vupCheck()); const still=await ev(X.p,BAR);
    check('once a newer version was seen, a later read that fails leaves the bar as it is', !!shown && !!still && still.txt===shown.txt, [shown,still]);
    await ev(X.p,IDLE); await ev(X.p,()=>{ window._mark=1; return vupMaybeReload(); }); const m=await ev(X.p,()=>window._mark);
    check('and with the read failing right before, the tab does not reload itself (it must see the newer version again first)', m===1 && S.nav===0, [m,S]);
    check('no page error', X.errs.length===0, X.errs); await X.ctx.close();
  });

  await safe('a page opened from a file', async()=>{
    const ctx=await b.newContext(); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); await p.route(/^https?:/, r=>r.abort());
    await p.goto('file://'+path.join(__dirname,'..','index.html')); await p.waitForFunction(()=>{ try{ return typeof VUP==='object' && VUP.born>0; }catch(e){ return false; } }, null, {timeout:20000});
    const a=await p.evaluate(async()=>({read:await vupRead(), bar:!!document.getElementById('vupBar'), proto:location.protocol}));
    check('on a file: page the check does nothing (no read, no bar)', a.proto==='file:' && a.read===null && a.bar===false, a);
    await ctx.close();
  });

  for(const W of [390,1000,1280,1960]){ await safe(W+'px', async()=>{
    const Z=await open(b,W); await serve(Z,{nav:()=>html, read:()=>page(NEXT)}); await ev(Z.p,IDLE); await ev(Z.p,()=>vupCheck());
    const a=await ev(Z.p,()=>{ const e=document.getElementById('vupBar'), q=e.getBoundingClientRect(), g=document.getElementById('vupGo').getBoundingClientRect(), h=document.querySelector('.head').getBoundingClientRect(); return {l:Math.round(q.left), r:Math.round(q.right), h:Math.round(q.height), gl:Math.round(g.left), gr:Math.round(g.right), gh:Math.round(g.height), gw:Math.round(g.width), top:Math.round(q.bottom)<=Math.round(h.top)+1, vw:window.innerWidth, wide:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth}; });
    check(W+'px: the bar and its button are inside the screen, above the header', a.h>0 && a.l>=0 && a.r<=a.vw+1 && a.gl>=a.l && a.gr<=a.r+1 && a.gh>=32 && a.gw>=60 && a.top, a);
    check(W+'px: no sideways scroll with the bar showing', a.wide<=a.cw+1, [a.wide,a.cw]);
    check(W+'px: no page error', Z.errs.length===0, Z.errs);
    await Z.ctx.close(); }); }
 }catch(e){ check('no error', false, String(e&&e.stack||e)); } finally{ await b.close(); }
 console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
