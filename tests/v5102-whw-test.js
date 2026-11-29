// node tests/v5102-whw-test.js — v5.102 (queue N20-2): the Hands-free "Would have won" card grades the picks it logged but did not place against ESPN's final scores. Read only.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,400))); };
const day='2026-11-28', team=(d,n,w)=>({team:{displayName:d,shortDisplayName:n,name:n,location:d.replace(' '+n,'')},winner:w});
const EV=(a,h,aw,hw,done)=>({date:day+'T23:00Z',status:{type:{completed:done,state:done?'post':'in'}},competitions:[{competitors:[team(a[0],a[1],aw),team(h[0],h[1],hw)]}]});
const NFL=[EV(['Buffalo Bills','Bills'],['Miami Dolphins','Dolphins'],true,false,true), EV(['Dallas Cowboys','Cowboys'],['New York Giants','Giants'],false,true,true), EV(['Green Bay Packers','Packers'],['Chicago Bears','Bears'],false,false,false)];
const row=(t,g,r,price,sport)=>({t:Date.now(),day,sport:sport||'football',game:g,team:t,fair:0.6,price:price,net:0.05,mode:'shadow',result:r,marketId:'m'+t,outcomeId:'o'+t});
const LOG=[row('Buffalo Bills','Buffalo Bills @ Miami Dolphins','shadow',0.5), row('Dallas Cowboys','Dallas Cowboys @ New York Giants','refused',0.4), row('Green Bay Packers','Green Bay Packers @ Chicago Bears','held back',0.5), row('Nobody FC','Nobody FC @ Somewhere','shadow',0.5), Object.assign(row('Buffalo Bills','Buffalo Bills @ Miami Dolphins','placed',0.5),{marketId:'p'}), row('Buffalo Bills','Buffalo Bills @ Miami Dolphins','shadow',0.5)];
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[], espn=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.route(/api\.0xbeta\.dev\//,r=>{ const u=new URL(r.request().url()); let out={ok:true}; if(/handsfree\/scan/.test(u.pathname)) out={ok:true,mode:'shadow',sports:{},config:{eMin:0.03,eMax:0.12,pMin:0.12,pMax:0.88,leadMin:20,stake:1},games:[],log:LOG}; r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(out)}); });
  await p.route(/site\.api\.espn\.com/,r=>{ const u=r.request().url(); espn.push(u); const nfl=/football\/nfl\//.test(u)&&/dates=20261128/.test(u); r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({events:nfl?NFL:[]})}); });
  await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.ctl.tab','all'); localStorage.setItem('mbev.syncKey','abcdef'); });
  await p.goto(FILE); await p.waitForTimeout(2500);
  const t=await p.textContent('#whwBody');
  check('the card counts 4 distinct picks that were not placed: Bills won (+$1.00), Cowboys lost (−$1.00), the Packers game not final, the unknown team not found (the placed one and the repeat are left out)', /4 picks/.test(t) && /won 1/.test(t) && /lost 1/.test(t) && /not final 1/.test(t) && /not found 1/.test(t) && /\+\$0\.00/.test(t), t);
  check('by group: Shadow 2 picks (won 1, not found 1), Held back 1 (not final), Refused 1 (lost 1)', /Shadow \(watch only\): 2 · won 1 · lost 0 · not found 1/.test(t) && /Held back: 1 · won 0 · lost 0 · not final 1/.test(t) && /Refused: 1 · won 0 · lost 1/.test(t), t);
  check('it only reads ESPN scores: no call but GET scoreboards', espn.length>0 && espn.every(u=>/scoreboard\?dates=/.test(u)), espn.slice(0,3));
  check('no page errors', errs.length===0, errs);
  await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
