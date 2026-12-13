// node tests/v5176-tab-span-test.js [index.html] — v5.176 (owner: "BUILD ALL"): the chance tabs' numbers ("▲ +$8 · 14") can count All, this Month or this Week, by the day each bet
// was placed (Central time, rpPlacedDay, as Reports › Today; a week is Sunday to Saturday as the calendar's). A small switch next to "Tabs: chance to win", default All, remembered in
// mbev.tabSpan. The hover text says the span. A label only: the tab you are on and the bets do not change. Checked at 390, 1000, 1280 and 1960 px. Must FAIL on v5.175.
const path=require('path'); const INDEX=path.join(__dirname,'..','index.html');
const { chromium } = require('playwright'); const fs=require('fs');
const html=fs.readFileSync(process.argv[2]||INDEX,'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
const NOW=Date.parse('2026-12-10T18:00:00Z');   /* Thu Dec 10, noon Central: this week is Sun Dec 6 – Sat Dec 12 */
let i=0; const bet=(act,result,at)=>({id:'b'+(++i), kind:'prop', sport:'NBA', name:'Player '+i, market:'20.5 Points', side:'O', book:'Novig', stake:2, odds:'-150', result, start:at, date:at.slice(0,10), dateSet:true, snap:{act, at}});
const LOG=[
  bet(0.62,'win','2026-12-08T20:00:00Z'), bet(0.63,'loss','2026-12-07T02:00:00Z'),   /* this week (Dec 7 02:00Z is Dec 6, 8 PM Central: still this week) */
  bet(0.61,'win','2026-12-02T20:00:00Z'),                                              /* this month, last week */
  bet(0.62,'win','2026-11-20T20:00:00Z'), bet(0.64,'win','2026-11-21T20:00:00Z'),     /* last month */
  bet(0.62,'loss','2026-12-06T05:00:00Z') ];                                           /* Dec 6 05:00Z = Dec 5, 11 PM Central: last week, this month */
(async()=>{ const b=await chromium.launch(); const errs=[];
  for(const W of [390,1000,1280,1960]){
    const ctx=await b.newContext({timezoneId:'America/Chicago',viewport:{width:W,height:900}}); await ctx.clock.install({time:new Date(NOW)});
    await ctx.addInitScript(([L])=>{ try{ if(sessionStorage.getItem('s')) return; sessionStorage.setItem('s','1'); localStorage.clear(); localStorage.setItem('mbev.cfg',JSON.stringify({books:'Novig',bank:'500',cfgVer:3.03})); localStorage.setItem('mbev.mode',JSON.stringify({mode:'safe'})); localStorage.setItem('mbev.log',JSON.stringify(L)); }catch(e){} },[LOG]);
    const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(W+': '+e.message));
    await p.route('**/*',r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html}); if(/0xbeta/.test(u)) return r.fulfill({contentType:'application/json',body:'{}'}); if(/espn/.test(u)) return r.fulfill({contentType:'application/json',body:'{"events":[]}'}); return r.abort(); });
    await p.goto('http://app.test/'); await p.waitForTimeout(1500);
    const read=()=>p.evaluate(()=>{ try{ tabEdgePaint(); }catch(e){} const bt=document.querySelector('#modeBar button[data-mode="parejo"]'), e=bt&&bt.querySelector('.mode-edge'); return {txt:e?e.textContent.trim():'', tip:e?e.title:'', mode:betMode, sel:[...document.querySelectorAll('#tabSpan button')].filter(x=>x.getAttribute('aria-pressed')==='true').map(x=>x.dataset.span)}; });
    const press=sp=>p.evaluate(sp=>{ const x=document.querySelector('#tabSpan button[data-span="'+sp+'"]'); if(!x) return false; x.click(); return true; }, sp);
    let R=await read(); const mode0=R.mode;
    check(W+' px: default All counts every settled bet in 60–65% (6) and says "So far · 6"', /· 6$/.test(R.txt) && /^So far · 6 settled bets:/.test(R.tip) && R.sel.join()==='all', R);
    const vis=await p.evaluate(()=>{ const s=document.getElementById('tabSpan'); if(!s) return null; const r=s.getBoundingClientRect(), bar=document.getElementById('modeBar'); return {w:r.width, h:r.height, right:r.right, vw:innerWidth, over:bar.scrollWidth-bar.clientWidth, btns:[...s.querySelectorAll('button')].map(x=>{ const q=x.getBoundingClientRect(); return [x.textContent, Math.round(q.width), Math.round(q.height)]; })}; });
    check(W+' px: the switch All · Month · Week is on screen, inside the width, its buttons readable', vis && vis.w>60 && vis.h>10 && vis.right<=vis.vw && vis.btns.length===3 && vis.btns.every(x=>x[1]>=24 && x[2]>=14), vis);
    if(!(await press('week'))){ check(W+' px: Week can be pressed', false, null); await ctx.close(); continue; }
    R=await read(); check(W+' px: Week counts only the bets placed Sun–Sat this week, Central (2) and the hover says "So far this week · 2 settled bets"', /· 2$/.test(R.txt) && /^So far this week · 2 settled bets:/.test(R.tip) && R.sel.join()==='week', R);
    await press('month'); R=await read(); check(W+' px: Month counts the bets placed this month, Central (4: Dec 5 at 11 PM Central is in, Nov is out)', /· 4$/.test(R.txt) && /^So far this month · 4 settled bets:/.test(R.tip), R);
    check(W+' px: the choice is remembered (mbev.tabSpan) and pressing it never changes the tab you are on', (await p.evaluate(()=>localStorage.getItem('mbev.tabSpan')))==='month' && R.mode===mode0, [R.mode, mode0]);
    if(W===1280){ await p.reload(); await p.waitForTimeout(1500); R=await read(); check('after a reload the tabs still count this Month', /· 4$/.test(R.txt) && R.sel.join()==='month', R);
      const st=await p.evaluate(()=>{ const a=JSON.stringify(tabEdgeStats(logged)), c=JSON.stringify(tabEdgeStats(logged,'all')); return a===c; }); check('tabEdgeStats with no span is All (unchanged for other callers)', st, null); }
    await ctx.close(); }
  check('no page errors', !errs.length, errs);
  console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail?1:0); })();
