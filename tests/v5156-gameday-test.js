// node tests/v5155-placedat-day-test.js — v5.156 (owner 2026-12-07: "I ONLY HAVE 1 BET TODAY" while the strip said 3): a bet for a game from an earlier day is never counted as made today (the screener saved it.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const IDX=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'), CTL=fs.readFileSync(path.join(__dirname,'..','control.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,400))); };
check('the Control page list counts and shows a bet by placedAt first', /chi\(r\.placedAt\|\|r\.snap\.at\)===day/.test(CTL) && /clock\(r\.placedAt\|\|r\.snap\.at\)/.test(CTL));
(async()=>{ const b=await chromium.launch(); const P=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); await P.route('**/*',r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:IDX}); r.fulfill({contentType:'application/json',body:'{}'}); });
  await P.goto('http://app.test/'); await P.waitForTimeout(1500);
  const W=await P.evaluate(()=>{ const save=logged.slice(); const td=ctDay(Date.now()), now=new Date().toISOString(), yday=new Date(Date.now()-26*3600e3).toISOString();
    const mk=(id,o)=>Object.assign({id, name:id, market:'Over 1.5 Shots', book:'Novig', odds:'+100', stake:1, kind:'prop', date:td, start:new Date(Date.now()+2*60e3).toISOString(), snap:{at:now, cap:{system:'handsfree'}}}, o||{});
    logged.length=0; logged.push(mk('old-game-no-placedAt',{date:ctDay(Date.now()-30*3600e3), start:new Date(Date.now()-30*3600e3).toISOString()}), mk('today-game',{placedAt:now}), mk('today-no-placedAt'));
    const o=daySysWrite(); logged.length=0; save.forEach(x=>logged.push(x)); return o; });
  check('a bet for yesterday\'s game is not counted today; the other two are', W.handsfree.n===2, W);
  await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
