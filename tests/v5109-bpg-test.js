// node tests/v5109-bpg-test.js — v5.109: the control page BettingPros page-size look (one GET, only when pressed) and the PropLine props box (markets and books typed, blank keeps the old look).
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html')+'?full=1' /* v5.170: the old layout (no drawer), so the cards this test presses are on the page */;
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,400))); };
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[], calls=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.route(/api\.0xbeta\.dev\//,r=>{ const u=new URL(r.request().url()); calls.push(r.request().method()+' '+u.pathname+u.search); let out={ok:true};
    if(/bp\/pagetest/.test(u.pathname)) out={ok:true,sport:'NFL',asked:100,http:200,returned:100,pagination:{total_items:386},note:'BettingPros honoured a limit above 20: one call returned 100 props'};
    if(/propline\/look/.test(u.pathname)) out={ok:true,sport:'basketball_nba',games:3,perBook:{draftkings:{games:3}}};
    r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(out)}); });
  await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.ctl.tab','all'); localStorage.setItem('mbev.syncKey','abcdef'); });
  await p.goto(FILE); await p.waitForTimeout(1000);
  check('opening the page makes no BettingPros page-size call (only the button does)', !calls.some(c=>/bp\/pagetest/.test(c)), calls);
  await p.click('#bpgRun'); await p.waitForTimeout(500); let t=await p.textContent('#bpgOut');
  check('Run asks ONE GET /bp/pagetest?sport=NFL&limit=100 and shows the answer', calls.filter(c=>/bp\/pagetest/.test(c)).length===1 && calls.includes('GET /bp/pagetest?sport=NFL&limit=100') && /returned/.test(t) && !(await p.$eval('#bpgCopy',e=>e.hidden)), [calls,t]);
  await p.selectOption('#bpgSport','NBA'); await p.selectOption('#bpgLimit','200'); await p.click('#bpgRun'); await p.waitForTimeout(400); check('a changed sport and size are sent (NBA, 200)', calls.includes('GET /bp/pagetest?sport=NBA&limit=200'), calls);
  await p.selectOption('#plSport','basketball_nba'); await p.click('#plRead'); await p.waitForTimeout(400); check('PropLine Read odds with the boxes blank keeps the old look (sport only)', calls.includes('GET /propline/look?sport=basketball_nba'), calls);
  await p.fill('#plMarkets','Player_Points, player_rebounds'); await p.fill('#plBooks','DraftKings, fanduel'); await p.click('#plRead'); await p.waitForTimeout(400);
  check('typed markets and books are sent lowercase with the spaces removed', calls.includes('GET /propline/look?sport=basketball_nba&markets=player_points%2Cplayer_rebounds&books=draftkings%2Cfanduel'), calls);
  check('every call is a GET', calls.filter(c=>/pagetest|propline/.test(c)).every(c=>c.startsWith('GET ')), calls);
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
