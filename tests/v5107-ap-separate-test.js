// node tests/v5107-ap-separate-test.js — v5.107: the Autopilot card lists only the Autopilot's own orders (Hands-free orders, keys starting hf:, are counted on a line), shows the Autopilot's own dollars beside the shared day, and says refusals in plain words.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','index.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,400))); };
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.goto(FILE); await p.waitForTimeout(800);
  const t=await p.evaluate(()=>{ apPaint({mode:'LIVE',armed:true,requireArm:true,killed:false,reserved:3,budget:50,left:47,reservedBy:{handsfree:2,autopilot:1},orders:[
    {t:Date.now(),key:'hf:m1:o1',name:'Washington Wizards to win (Worker pick)',result:'placed',price:0.42,qty:238},
    {t:Date.now()-1000,key:'hf:m2:o2',name:'Ben Jones to win (Worker pick)',result:'refused',reason:'same_game_axis'},
    {t:Date.now()-2000,key:'board:abc',name:'Celtics -3.5',result:'refused',reason:'same_game_axis'},
    {t:Date.now()-3000,key:'board:def',name:'Over 220.5',result:'placed',price:0.5,qty:400}]}); return document.getElementById('apBody').textContent; });
  check('the Autopilot list shows its own two orders and none of the Hands-free ones', /Celtics -3\.5/.test(t) && /Over 220\.5/.test(t) && !/Washington Wizards/.test(t) && !/Ben Jones/.test(t), t);
  check('the two old Hands-free orders are counted on a line (v5.168: the feature is removed, so no tab to point to)', /2 old Hands-free orders today are not listed here/.test(t) && !/Hands-free tab/.test(t), t);
  check('it shows the Autopilot own $1.00 beside the shared day ($3.00 of $50.00, $47.00 left)', /Autopilot today: \$1\.00/.test(t) && /\$3\.00 used of \$50\.00 shared/.test(t) && /\$47\.00 left/.test(t), t);
  check('a refusal reads in plain words (already bet on this game), not same_game_axis', /already bet on this game/.test(t) && !/same_game_axis/.test(t), t);
  check('with no Autopilot orders it says so', await p.evaluate(()=>{ apPaint({mode:'LIVE',armed:true,requireArm:true,reserved:1,budget:50,left:49,reservedBy:{handsfree:1,autopilot:0},orders:[{t:Date.now(),key:'hf:x',name:'A',result:'placed'}]}); return /No Autopilot orders yet today/.test(document.getElementById('apBody').textContent); }), 0);
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
