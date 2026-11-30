// node tests/v5106-owls-test.js — v5.106: the control page's Owls Insight look: League keys and Read one league call the Worker's read-only /owls/look, show what comes back, never post, and need a league key typed first.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,400))); };
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[], calls=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.route(/api\.0xbeta\.dev\//,r=>{ const u=new URL(r.request().url()); calls.push(r.request().method()+' '+u.pathname+u.search); const out=/owls\/look/.test(u.pathname)?(u.searchParams.get('league')?{ok:true,sport:'nfl',league:'nfl',sample:[{marketId:'1001',shape:{participants:[{alignment:'home'}]}}]}:{ok:true,sport:'nfl',request:'leagues',sample:{leagues:[{key:'nfl'}]}}):{ok:true}; r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(out)}); });
  await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.ctl.tab','all'); localStorage.setItem('mbev.syncKey','abcdef'); });
  await p.goto(FILE); await p.waitForTimeout(900);
  await p.click('#owlLeagues'); await p.waitForTimeout(500); let t=await p.textContent('#owlOut');
  check('League keys asks GET /owls/look?sport=nfl and shows the answer', calls.some(c=>c==='GET /owls/look?sport=nfl') && /leagues/.test(t) && !(await p.$eval('#owlCopy',e=>e.hidden)), [calls,t]);
  await p.click('#owlRead'); await p.waitForTimeout(300); t=await p.textContent('#owlOut'); check('Read one league with no league typed asks nothing and says to type one', /Type a league key first/.test(t) && !calls.some(c=>/league=/.test(c)), [t,calls]);
  await p.selectOption('#owlSport','ncaaf'); await p.fill('#owlLeague','ncaaf'); await p.click('#owlRead'); await p.waitForTimeout(500); t=await p.textContent('#owlOut');
  check('Read one league asks GET /owls/look?sport=ncaaf&league=ncaaf and shows the field names', calls.some(c=>c==='GET /owls/look?sport=ncaaf&league=ncaaf') && /participants/.test(t), [calls,t]);
  check('it only reads: every call is a GET', calls.filter(c=>/owls/.test(c)).every(c=>c.startsWith('GET ')), calls);
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
