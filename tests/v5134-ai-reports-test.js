// node tests/v5134-ai-reports-test.js — v5.134 J1 + J6: "What happened" (the day's / week's report) and the deep weekly review. Text only: the app builds the rows and totals, sends them to the daily / review job, keeps the answer in mbev.aiDaily / mbev.aiWeekly, runs the report once after 10 PM Central and the review once on Sundays, and never touches the log.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
(async()=>{ const b=await chromium.launch(); try{ const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page;
  const out=await P.evaluate(async()=>{ const save=logged.slice(), today=ctDay(Date.now()), mid=Date.parse(today+'T18:00:00Z');
    const mk=(id,sys,o)=>Object.assign({id, name:'Team '+id, sport:'NBA', market:'Moneyline', side:'', kind:'moneyline', book:'Novig', odds:'+100', stake:10, date:today, start:new Date(mid).toISOString(), snap:{cap:{system:sys}, act:0.5}, closing:''}, o||{});
    logged.length=0; logged.push(mk('a','autopilot',{result:'win'}), mk('b','hand',{result:'loss'}), mk('c','handsfree',{}), mk('d','hand',{result:'win', date:'2020-01-01', start:'2020-01-01T18:00:00Z'}));
    const D=aiRepData([today]); const logBefore=JSON.stringify(logged);
    // the report call: what goes to the Worker, and what is kept
    localStorage.setItem('mbev.ai.on','1'); localStorage.setItem('mbev.ai.status', JSON.stringify({setUp:true}));
    const calls=[]; const keep=window.aiCall; window.aiCall=async(job,input)=>{ calls.push({job,input}); return job==='daily'?{ok:true,out:{headline:'Three bets today.',lines:['One won.'],watch:[]},usd:0.01}:{ok:true,out:{headline:'A quiet week.',changed:['a'],luck:['b'],next:['c'],rule:'The rule.'},usd:0.1}; };
    await aiReport('day'); const S=JSON.parse(localStorage.getItem('mbev.aiDaily')||'null'); await aiReview(); const W=JSON.parse(localStorage.getItem('mbev.aiWeekly')||'null');
    const painted=document.getElementById('aiDayOut'); const html1=painted?painted.textContent:'';
    window.aiCall=keep;
    // timing: 9:59 PM and 10:00 PM Central; a Sunday
    const ct=(day,h)=>Date.parse(day+'T00:00:00Z')+(h+6)*3600e3, SUN='2026-11-29', MON='2026-11-30';   // winter: Central = UTC-6
    const t={}; localStorage.removeItem('mbev.aiDaily'); t.at2159=aiDailyDue(ct('2026-12-02',21)+59*60e3); t.at22=aiDailyDue(ct('2026-12-02',22)); localStorage.setItem('mbev.aiDaily', JSON.stringify({period:'day',label:'2026-12-02'})); t.again=aiDailyDue(ct('2026-12-02',23)); t.nextDay=aiDailyDue(ct('2026-12-03',22));
    localStorage.removeItem('mbev.aiWeekly'); t.sun=aiReviewDue(ct(SUN,9)); t.mon=aiReviewDue(ct(MON,9)); localStorage.setItem('mbev.aiWeekly', JSON.stringify({sunday:SUN})); t.sunAgain=aiReviewDue(ct(SUN,15));
    const rev=aiRevData(); const logAfter=JSON.stringify(logged);
    logged.length=0; save.forEach(x=>logged.push(x)); return {D, calls, S, W, html1, t, rev, same:logBefore===logAfter, errs:[aiErrText('job_cap',{spentJob:4.9,capJob:5,resets:'2026-12-01T06:00:00.000Z'}), aiErrText('totals_mismatch')], words:[aiJobWord('daily'),aiJobWord('pickcheck'),aiJobWord('suggest'),aiJobWord('review')]}; });
  const T=out.D.totals;
  check('only today\'s three bets are in the day (the 2020 bet is not): 3 bets, 2 settled, 1 open', T.bets===3 && T.settled===2 && T.open===1 && out.D.rows.length===3, T);
  check('totals: staked $30.00, profit 10 - 10 = 0, 1 win, 1 loss', T.staked===30 && T.profit===0 && T.wins===1 && T.losses===1, T);
  check('rows carry who placed it (Hands-free, Autopilot, by hand) and no name, id or note', out.D.rows.map(r=>r.by).sort().join()==='Autopilot,Hands-free,by hand' && out.D.rows.every(r=>!('name' in r) && !('id' in r) && !('note' in r)), out.D.rows[0]);
  check('an open bet has no profit (null), not 0', out.D.rows.find(r=>r.result==='open').profit===null, out.D.rows);
  check('the daily job gets period day, today as the label, the totals and the rows', out.calls[0].job==='daily' && out.calls[0].input.period==='day' && out.calls[0].input.totals.bets===3 && out.calls[0].input.rows.length===3, out.calls[0]);
  check('the report is kept in mbev.aiDaily and painted under What happened', out.S && out.S.out.headline==='Three bets today.' && /Three bets today/.test(out.html1), [out.S, out.html1]);
  check('the review job gets the week, who placed it (ongoing), the scorecard and the close block; the answer is kept in mbev.aiWeekly', out.calls[1].job==='review' && out.calls[1].input.bySystemOngoing.handsfree && out.calls[1].input.bySystemOngoing.autopilot.wins===1 && 'closeReadings' in out.calls[1].input.bySystemOngoing.hand && out.calls[1].input.scorecard && out.W && out.W.out.headline==='A quiet week.', out.calls[1]);
  check('9:59 PM Central: not yet; 10:00 PM: due; once marked for the day it is not due again; the next day it is', out.t.at2159===false && out.t.at22===true && out.t.again===false && out.t.nextDay===true, out.t);
  check('the review is due on a Sunday only, once', out.t.sun===true && out.t.mon===false && out.t.sunAgain===false, out.t);
  check('making a report or a review changes nothing in the bet log', out.same, null);
  check('new answers in plain words: job_cap shows its own spend and reset; totals_mismatch says the report was thrown away', /\$4\.90 of \$5\.00/.test(out.errs[0]) && /thrown away/.test(out.errs[1]), out.errs);
  check('the four new jobs have plain names', out.words.join('|')==='Report: what happened|Pick check|Suggest the match|Deep weekly review', out.words);
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
