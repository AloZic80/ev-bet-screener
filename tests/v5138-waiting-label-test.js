// node tests/v5138-waiting-label-test.js — v5.138 (owner 2026-12-02/05): a bet whose game has not started says "Waiting for the game, starts 6:00 PM" (Central time, English clock); a started game keeps "in progress".
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); try{ const A=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const P=A.page;
  const out=await P.evaluate(()=>{ const clk=t=>new Date(t).toLocaleTimeString('en-US',{timeZone:'America/Chicago',hour:'numeric',minute:'2-digit'}), dayTxt=t=>new Date(t).toLocaleDateString('en-US',{timeZone:'America/Chicago',weekday:'short',month:'numeric',day:'numeric'});
    const mk=(startMs,o)=>Object.assign({id:'w'+startMs, name:'P', sport:'NBA', market:'Over 20.5 Points', side:'O', book:'Novig', price:0.5, stake:2, kind:'prop', date:ctDay(startMs), start:new Date(startMs).toISOString(), placedAt:new Date().toISOString()}, o||{});
    const now=Date.now(), soon=now+40*60e3, tom=now+30*3600e3, past=now-60*60e3;
    const txt=b=>{ const d=document.createElement('div'); d.innerHTML=playedHtml(b); return d.textContent; };
    return {soon:txt(mk(soon)), soonExp:'Waiting for the game, starts '+clk(soon), sameDay:ctDay(soon)===ctDay(now), tom:txt(mk(tom)), tomExp:'Waiting for the game, starts '+dayTxt(tom)+' · '+clk(tom), past:txt(mk(past)), won:txt(mk(past,{result:'win'})), futWin:txt(mk(soon,{result:'win'}))}; });
  if(out.sameDay) check('a game later today: "Waiting for the game, starts H:MM AM/PM"', out.soon===out.soonExp, [out.soon,out.soonExp]);
  else check('a game after midnight Central: day and time shown', /^Waiting for the game, starts /.test(out.soon), out.soon);
  check('a game on another day: "Waiting for the game, starts Day M/D · H:MM"', out.tom===out.tomExp, [out.tom,out.tomExp]);
  check('the word "in progress" is not used for a game that has not started', !/in progress/.test(out.soon+out.tom), out);
  check('a started game keeps "in progress · day · time"', /^in progress · /.test(out.past), out.past);
  check('a graded bet still says "played"', /^played /.test(out.won), out.won);
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
