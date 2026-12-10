// node tests/v5136-autopilot-results-test.js — v5.136 (queue A, with Worker v3.159): the Autopilot Chance window card shows results per 5-point band (Today / All), like the Hands-free card: Autopilot moneylines the Worker listed with a team are graded at ESPN; settled only count as W/L, an unfinished game is pending, an order without a team is "not graded". And the app sends a moneyline's kind and team with an Autopilot order (nothing for other kinds).
const fs=require('fs'), path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html')+'?full=1' /* v5.170: the old layout (no drawer), so the cards this test presses are on the page */;
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,500))); };
const day=new Date().toLocaleDateString('en-CA',{timeZone:'America/Chicago'}), old='2026-11-20';
// 1. the app side: apGradeBody (index.html)
{ const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'), m=src.match(/function apGradeBody\(r\)\{[^\n]*?\n/); let f=null; try{ f=m&&new Function(m[0].replace(/\/\/[^\n]*$/,'')+'; return apGradeBody;')(); }catch(e){}
  check('index.html (fails without the fix): apGradeBody exists', typeof f==='function', !!m);
  if(f){ const a=f({kind:'moneyline', name:'Boston Bruins'}), b=f({kind:'spread', name:'Boston Bruins'}), c=f({kind:'prop', name:'Jayson Tatum'});
    check('a moneyline sends kind and team; a spread or prop sends nothing', a.kind==='moneyline' && a.team==='Boston Bruins' && !Object.keys(b).length && !Object.keys(c).length, [a,b,c]); }
  check('apSend and the published pick list both carry it', /name:jvPickTxt\(r\), game:[^\n]*\.\.\.apGradeBody\(r\)\};/.test(src) && /src:String\(r\.src\|\|''\), \.\.\.apGradeBody\(r\)/.test(src), 0); }
// 2. the control page card
const ev=(home,away,winner,final)=>({status:{type:{completed:final,state:final?'post':'in'}},competitions:[{competitors:[{team:{displayName:home},winner:final?winner===home:undefined},{team:{displayName:away},winner:final?winner===away:undefined}]}]});
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e))); p.on('dialog',d=>d.accept());
  const graded={rows:[{day,team:'Boston Bruins',sport:'hockey',price:0.56},{day,team:'Dallas Stars',sport:'hockey',price:0.57},{day,team:'Utah Mammoth',sport:'hockey',price:0.62},{day:old,team:'Boston Bruins',sport:'hockey',price:0.58}],ungraded:3};
  await p.route(/site\.api\.espn\.com\//,r=>{ const u=new URL(r.request().url()), d=u.searchParams.get('dates'); let events=[];
    if(/hockey\/nhl/.test(u.pathname)){ if(d===day.replace(/-/g,'')) events=[ev('Boston Bruins','Toronto Maple Leafs','Boston Bruins',true),ev('Dallas Stars','Chicago Blackhawks','Chicago Blackhawks',true),ev('Utah Mammoth','Seattle Kraken',null,false)]; if(d===old.replace(/-/g,'')) events=[ev('Boston Bruins','Ottawa Senators','Boston Bruins',true)]; }
    r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({events})}); });
  await p.route(/api\.0xbeta\.dev\//,r=>{ const u=new URL(r.request().url()); let out={ok:true};
    if(/autobet\/chance/.test(u.pathname)) out={ok:true,limits:{win:{min:50,max:65},mix:{}},bandsToday:{55:2},graded};
    else if(/handsfree\/limits/.test(u.pathname)) out={ok:true,limits:{win:{min:40,max:75},mix:{}},bandsToday:{}};
    else if(/autobet\/status/.test(u.pathname)) out={ok:true,mode:'LIVE',killed:false,armed:true,budget:55,reserved:0,left:50,day,apDaily:40,orders:[],systems:{autopilot:{killed:false,armed:true},handsfree:{killed:false,armed:true}},books:{autopilot:{novig:true},handsfree:{novig:true}},reservedBy:{autopilot:0,handsfree:0}};
    r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(out)}); });
  await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.ctl.tab','all'); localStorage.setItem('mbev.syncKey','abcdef'); });
  await p.goto(FILE); await p.waitForTimeout(2500);
  await p.click('#tab-ap'); await p.evaluate(()=>{ document.getElementById('apcwMixD').open=true; });
  const rowTxt=async lo=>p.evaluate(l=>{ const r=[...document.querySelectorAll('#apcwBody tr')].find(t=>t.firstChild&&t.firstChild.textContent===l+'-'+(l+5)+'%'); return r?r.lastChild.textContent:null; },lo);
  check('the Autopilot table has a Results column with Today / All', await p.evaluate(()=>/Results/.test(document.querySelector('#apcwTbl thead').textContent)&&document.querySelectorAll('#apcwTbl .apcwb').length===2), 0);
  const t55=await rowTxt(55), t60=await rowTxt(60);
  check('Today, 55-60%: Boston won at 56% and Dallas lost at 57%: 1W-1L, +$0.79 - $1.00', /1W-1L/.test(t55||'') && /−\$0\.21/.test(t55||''), t55);
  check('Today, 60-65%: Utah not final = 1 pending, no W/L', /1 pending/.test(t60||'') && !/W-/.test(t60||''), t60);
  check('the note says 3 older or non-moneyline orders are not graded', /3 older or non-moneyline orders not graded/.test(await p.evaluate(()=>document.getElementById('apcwResNote').textContent)), await p.evaluate(()=>document.getElementById('apcwResNote').textContent));
  await p.click('#apcwTbl .apcwb[data-m="a"]'); const a55=await rowTxt(55);
  check('All: the older Boston win (58%) joins 55-60: 2W-1L', /2W-1L/.test(a55||''), a55);
  check('v5.168: the Hands-free Chance window card is gone (no #cwTbl)', await p.evaluate(()=>!document.getElementById('cwTbl')), 0);
  check('no page error', errs.length===0, errs);
  await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
