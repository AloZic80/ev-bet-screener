// node tests/v5135-schedule-test.js — v5.135 item 26 (MONEY on Worker v3.158): each system card has a Schedule (armed from/to, quiet times, Central, 30-minute steps) saved through POST /autobet/system {system, sched}; a paused system reads "Paused by your schedule until HH:MM"; with nothing saved it reads as before.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,400))); };
const day=new Date().toLocaleDateString('en-CA',{timeZone:'America/Chicago'});
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[], posts=[]; p.on('pageerror',e=>errs.push(String(e))); p.on('dialog',d=>d.accept());
  let AP={killed:false,armed:true,sched:null,paused:false,pausedUntil:null,armedNextFrom:4}, HF={killed:false,armed:true,sched:null,paused:false};
  await p.route(/api\.0xbeta\.dev\//,r=>{ const u=new URL(r.request().url()), req=r.request(); let out={ok:true};
    const status=()=>({ok:true,mode:'LIVE',killed:false,requireArm:true,armed:true,budget:55,reserved:0,left:50,day,apDaily:40,orders:[],systems:{autopilot:AP,handsfree:HF},books:{autopilot:{novig:true},handsfree:{novig:true}},reservedBy:{autopilot:0,handsfree:0}});
    if(/autobet\/system/.test(u.pathname)&&req.method()==='POST'){ const body=JSON.parse(req.postData()); posts.push(body); const t=body.system==='autopilot'?AP:HF; if('sched' in body){ t.sched=body.sched; t.paused=!!body.sched&&body.sched.quiet.length>0; t.pausedUntil=t.paused?Date.now()+3600e3:null; } out=status(); }
    else if(/autobet\/status/.test(u.pathname)) out=status();
    r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(out)}); });
  await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.ctl.tab','all'); localStorage.setItem('mbev.syncKey','abcdef'); });
  await p.goto(FILE); await p.waitForTimeout(1500);
  const q=id=>p.evaluate(i=>(document.getElementById(i)||{}).textContent||'',id);
  check('nothing saved: the Autopilot card shows a Schedule line "all day (none saved)" and reads Armed until 11:59 PM', /all day \(none saved\)/.test(await q('sch-sum-autopilot')) && /Armed until 11:59 PM/.test(await q('sysAutoState')), [await q('sch-sum-autopilot'), await q('sysAutoState')]);
  await p.evaluate(()=>{ document.querySelector('#schedAuto details').open=true; });
  await p.selectOption('#sch-f-autopilot','4'); await p.selectOption('#sch-t-autopilot','22'); await p.click('#sch-add-autopilot'); await p.waitForTimeout(100);
  await p.selectOption('#sch-q-autopilot .sch-qf','12'); await p.selectOption('#sch-q-autopilot .sch-qt','13.5'); await p.click('#sch-save-autopilot'); await p.waitForTimeout(600);
  check('Save posts the Autopilot window 4 to 22 with one quiet time 12 to 13.5, to the Autopilot only', posts.length===1 && posts[0].system==='autopilot' && posts[0].sched.from===4 && posts[0].sched.to===22 && posts[0].sched.quiet.length===1 && posts[0].sched.quiet[0].from===12 && posts[0].sched.quiet[0].to===13.5, posts);
  check('the summary reads 4:00 AM to 10:00 PM with 1 quiet time, and the card says Paused by your schedule until a time', /4:00 AM to 10:00 PM/.test(await q('sch-sum-autopilot')) && /1 quiet time/.test(await q('sch-sum-autopilot')) && /Paused by your schedule until \d/.test(await q('sysAutoState')), [await q('sch-sum-autopilot'), await q('sysAutoState')]);
  check('v5.168: no Hands-free card or schedule, even when an old Worker still sends its system', await p.evaluate(()=>!document.getElementById('sysHf') && !document.getElementById('sch-sum-handsfree') && !document.getElementById('schedHf')), 0);
  await p.selectOption('#sch-f-autopilot','20'); await p.selectOption('#sch-t-autopilot','4'); await p.click('#sch-save-autopilot'); await p.waitForTimeout(300);
  check('a start after the end is refused on the page, nothing posted', posts.length===1 && /start must be before the end/.test(await q('sch-msg-autopilot')), posts);
  await p.click('#sch-all-autopilot'); await p.waitForTimeout(500);
  check('"All day (no schedule)" posts sched null and the card reads Armed again', posts.length===2 && posts[1].sched===null && /Armed until 11:59 PM/.test(await q('sysAutoState')), [posts, await q('sysAutoState')]);
  HF.sched=null; AP.armed=false; AP.armedTodayFrom=4; delete AP.paused; await p.evaluate(()=>{}); 
  check('no page error', errs.length===0, errs);
  await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
