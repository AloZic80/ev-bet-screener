// node tests/v5103-sports-test.js — v5.103 (owner: "make sure to have the option of not just Tennis since it can be another sport"): Add a bet can log Tennis, Soccer, UFC / MMA, Golf, Boxing and any typed sport, graded by you.
const path=require('path'); const INDEX=path.join(__dirname,'..','index.html'); const { chromium } = require('playwright'); const fs=require('fs'); const html=fs.readFileSync(process.argv[2]||INDEX,'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,300))); };
const route=r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html}); if(/espn\.com/.test(u)&&/scoreboard/.test(u)) return r.fulfill({contentType:'application/json',body:'{"events":[]}'}); return r.abort(); };
(async()=>{ const b=await chromium.launch(); const ctx=await b.newContext({timezoneId:'America/Chicago',viewport:{width:1280,height:900}}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); await p.route('**/*',route);
  await p.goto('http://app.test/'); await p.waitForTimeout(1000); await p.evaluate(()=>document.querySelector('.tab[data-view="v-add"]').click()); await p.waitForTimeout(400);
  const opts=await p.$$eval('#abSport option',o=>o.map(x=>x.value||x.textContent));
  check('the Sport list keeps the seven it had and adds Tennis, Soccer, UFC / MMA, Golf, Boxing and Other', JSON.stringify(opts)===JSON.stringify(['NFL','NCAAF','NBA','WNBA','NCAAB','MLB','NHL','TENNIS','SOCCER','MMA','GOLF','BOXING','OTHER']), opts);
  check('the typed-sport box is hidden until Other is chosen', await p.$eval('#abSportFree',e=>e.hidden), null);
  async function add(sport, free, game, team, odds, stake, result){ await p.selectOption('#abSport',sport); await p.waitForTimeout(500); if(free) await p.fill('#abSportFree',free);
    await p.selectOption('#abType','moneyline'); await p.fill('#abGameFree',game); await p.fill('#abDate','2026-11-29'); await p.waitForTimeout(250); await p.fill('#abTeamFree',team);
    await p.waitForSelector('#abHost .editor'); await p.selectOption('#abHost .eb-book','FanDuel'); await p.selectOption('#abHost .eb-mode','odds'); await p.fill('#abHost .eb-odds',odds); await p.fill('#abHost .eb-stake',stake); await p.selectOption('#abResult',result); await p.waitForTimeout(250);
    const n0=await p.evaluate(()=>logged.length); await p.click('#abHost .eb-save'); await p.waitForTimeout(700); const n=await p.evaluate(()=>logged.length); if(n===n0) return {notSaved: await p.$eval('#abHost .eb-msg',e=>e.textContent).catch(()=>'')};
    return p.evaluate(()=>{ const x=logged[logged.length-1]; return {sport:x.sport, name:x.name, result:x.result, gradedBy:x.gradedBy, stake:x.stake, profit:betProfit(x)}; }); }
  let r=await add('TENNIS','', 'Felitsata Dorofeeva-Rybas @ Martha Matoula','Martha Matoula','+118','1','win');
  check('a Tennis moneyline you typed saves as TENNIS, Won, graded by you, +$1.18 on $1', r.sport==='TENNIS' && r.result==='win' && r.gradedBy==='manual' && r.profit===1.18, r);
  check('the typed-sport box is still hidden for Tennis', await p.$eval('#abSportFree',e=>e.hidden), null);
  r=await add('OTHER','cricket','India @ Australia','India','-110','10','loss');
  check('Other takes the sport you typed (CRICKET), Lost, graded by you', r.sport==='CRICKET' && r.result==='loss' && r.gradedBy==='manual' && r.profit===-10, r);
  r=await add('MMA','', 'Fighter A @ Fighter B','Fighter A','+200','5','push');
  check('UFC / MMA saves as MMA, Push', r.sport==='MMA' && r.result==='push', r);
  check('no page errors', errs.length===0, errs);
  await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
