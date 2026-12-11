// node tests/v5166-today-profit-test.js — v5.166 (owner 2026-12-09: "i want 1 a DAY to always show. And if loss make it read, greeen if positive"; "why isnt DATA HEALTH a dropdown?"; "that i can add daily and only up to $50 max daily", Worker v3.193): Control page.
const path=require('path'); const { chromium } = require('playwright');
const CTL=path.join(__dirname,'..','control.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); try{
  const today=new Date().toLocaleDateString('en-CA',{timeZone:'America/Chicago'}); const t=new Date(today+'T12:00:00Z'); t.setUTCDate(t.getUTCDate()-1); const yday=t.toISOString().slice(0,10);
  const mk=(day,a,h)=>{ const s=(x)=>({done:x==null?0:1,w:x>0?1:0,l:x<0?1:0,p:0,profit:x||0,roi:x==null?null:x/5}); const bb=s(a==null&&h==null?null:(a||0)+(h||0)); bb.done=(a==null?0:1)+(h==null?0:1); return {day,a:s(a),h:s(h),b:bb}; };
  const rows=[{k:'autopilot',lab:'Autopilot',done:2,w:1,l:1,p:0,open:0,profit:1,roi:0.1},{k:'handsfree',lab:'Hands-free',done:1,w:0,l:1,p:0,open:0,profit:-1,roi:-0.2},{k:'both',lab:'Both together',done:3,w:1,l:2,p:0,open:0,profit:0,roi:0}];
  const run=async(W,days,fund)=>{ const p=await (await b.newContext({viewport:{width:W,height:900}})).newPage();
    await p.route(/api\.0xbeta\.dev\//,r=>{ const u=r.request().url(); r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:/novig-fund/.test(u)&&fund?JSON.stringify(fund):'{"ok":true}'}); });
    await p.addInitScript(s=>{ localStorage.setItem('mbev.autoHead',s); localStorage.setItem('mbev.pass','x'); localStorage.setItem('mbev.syncKey','test-key'); }, JSON.stringify({at:Date.now(),from:'2026-11-27',days,rows}));
    await p.goto('file://'+CTL); await p.waitForTimeout(1300);
    const r=await p.evaluate(()=>{ const e=document.getElementById('autoToday'), big=e&&e.querySelector('.autoTodBig b'), dh=document.getElementById('dhCard'), d=document.getElementById('autoHeadD');
      const dayCells=[...document.querySelectorAll('#autoHead table.autoDayT tbody tr')].map(tr=>tr.cells[4]);
      return {has:!!e, visible:!!e&&e.offsetHeight>0, outside:!!e&&!e.closest('details'), txt:e?e.textContent.replace(/\s+/g,' '):'', cls:big?big.className:'', col:big?getComputedStyle(big).color:'', ok:(()=>{ const x=document.createElement('span'); x.style.color='var(--ok)'; document.body.appendChild(x); const c=getComputedStyle(x).color; x.remove(); return c; })(), bad:(()=>{ const x=document.createElement('span'); x.style.color='var(--bad)'; document.body.appendChild(x); const c=getComputedStyle(x).color; x.remove(); return c; })(), dhTag:dh?dh.tagName:'', dhOpen:dh?dh.open:null, dhSum:dh&&dh.querySelector('summary')?dh.querySelector('summary').textContent:'', dhBox:!!document.querySelector('#dhCard #dhBox'), totClosed:d?!d.open:null, dayCls:dayCells.map(c=>c.className), fund:(document.getElementById('fundBox')||{}).textContent||'', wide:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth}; });
    await p.context().close(); return r; };
  for(const W of [390,1000,1280,1960]){
    const L=await run(W,[mk(today,-2.5,1),mk(yday,3,null)],{ok:true,mode:'LIVE',enabled:true,max:50,min:1,ceiling:50,daily:50,today:20,wallet:10,cash:40,room:30});
    check(W+'px: Today is always showing, above and outside the drop-downs', L.has&&L.visible&&L.outside&&/^Today:/.test(L.txt.trim()), L);
    check(W+'px: a losing day reads red (−$1.50, class pnlDn, the --bad colour)', L.cls==='pnlDn'&&/−\$1\.50/.test(L.txt)&&L.col===L.bad, L);
    check(W+'px: Today splits Autopilot (−$2.50, red) and an old Hands-free bet settled today (+$1.00, green; v5.168: labelled old)', /Autopilot −\$2\.50/.test(L.txt)&&/Hands-free \(retired\) \+\$1\.00/.test(L.txt) /* v5.172: the retired label */, L.txt);
    check(W+'px: the daily rows colour their Profit (today red, yesterday green); the Total stays a closed drop-down', L.dayCls.some(c=>/pnlDn/.test(c))&&L.dayCls.some(c=>/pnlUp/.test(c))&&L.totClosed===true, L);
    check(W+'px: Data health is a closed drop-down with the same box inside', L.dhTag==='DETAILS'&&L.dhOpen===false&&/Data health/.test(L.dhSum)&&L.dhBox, L);
    check(W+'px: the Fund card says added today $20.00 of $50.00 a day', /added today \$20\.00 of \$50\.00 a day/.test(L.fund)&&/at most \$50\.00 added a day/.test(L.fund), L.fund);
    check(W+'px: no sideways scroll', L.wide<=L.cw+1, [L.wide,L.cw]);
  }
  const G=await run(1280,[mk(today,4,null)]); check('a winning day reads green (+$4.00, class pnlUp, the --ok colour)', G.cls==='pnlUp'&&/\+\$4\.00/.test(G.txt)&&G.col===G.ok, G);
  const N=await run(1280,[mk(yday,1,null)]); check('no settled bets today: Today says so (still showing), Hands-free and Autopilot show —', N.visible&&/no settled automatic bets yet today/.test(N.txt)&&/Autopilot —/.test(N.txt), N.txt);
 }catch(e){ check('no error', false, String(e&&e.stack||e)); } finally{ await b.close(); }
 console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
