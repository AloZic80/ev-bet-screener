// node tests/v5138-allowance-test.js — v5.138 (owner 2026-12-05: "ONE number per source for today"). allowanceOf: a daily source = its day's number minus what was used today plus the calls a break window kept the cycle from using
// (never more than the day's number), no carry-over (the count restarts at 00:00 UTC); a monthly source = (left this month minus the reserve) shared over the whole days left until the 1st 00:00 UTC, so a day not used rolls into the next ones
// (the owner's example: 11 of 20 used makes tomorrow 29). The number reads "N a day". The manual BettingPros Load button greys out (with a plain reason) only while the cycle's master is ON and today's number is 0.
// The page (index.html) and the Control page (control.html) carry the same code; this test checks the two texts match and that the Control page shows the numbers.
const fs=require('fs'), path=require('path');
const idx=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'), ctl=fs.readFileSync(path.join(__dirname,'..','control.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
const rx=/\/\* ldc-pure:start[\s\S]*?\/\* ldc-pure:end \*\//, a=idx.match(rx), b=ctl.match(rx);
if(!a || !b){ check('both pages carry the ldc-pure code', false, [!!a,!!b]); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(1); }
check('the screener and the Control page carry exactly the same pure code (one set of numbers)', a[0]===b[0]);
const P=new Function(a[0]+'; return {allowanceOf, ldcManualGrey, ldcClamp, ldcDaysLeft, ldcDeadMinutes};')();
var g; const DAY=86400e3, at=s=>Date.parse(s);
const noon=at('2026-12-05T18:00:00Z');   // 12:00 PM Central
const day0=at('2026-12-05T00:00:00Z'), BP={bettingpros:2};
let r=P.allowanceOf('bettingpros',{now:day0, cost:2});
check('BettingPros starts the day at 90 a day (2 calls a press), said as "90 a day"', r.n===90 && r.text==='90 a day' && r.kind==='daily', r);
r=P.allowanceOf('bettingpros',{now:day0, cost:2, cfg:{on:true,dry:false}, state:{day:'2026-12-05', n:{bettingpros:30}, last:{}, pos:0}});
check('30 used today: 60 a day left', r.n===60 && r.used===30, r);
r=P.allowanceOf('bettingpros',{now:noon, cost:2});
check('(review 6) the number is what the cycle can really spend: at noon Central only 360 minutes are left, 18 presses of 2 calls at 20 minutes apart = 36, not 90', r.n===36, r);
r=P.allowanceOf('sbapi',{now:day0, state:{day:'2026-12-05', n:{sbapi:140}}});
check('Sportsbook API all 140 used: 0 a day', r.n===0 && r.text==='0 a day', r);
r=P.allowanceOf('propline',{now:day0, cost:15});
check('PropLine Books is counted in requests: 100 a day at most; Pinnapi 100 a day', r.n===100 && P.allowanceOf('propline',{now:day0, cost:15, left:300}).n===100 && P.allowanceOf('pinnapi',{now:noon}).n===100 && P.allowanceOf('pinnapi',{now:noon}).text==='100 a day', r);
check('(review 3) PropLine Books stops at the Worker\'s requests left minus the reserve of 40: 90 left is 50', P.allowanceOf('propline',{now:day0, cost:15, left:90}).n===50 && P.allowanceOf('propline',{now:day0, cost:15, left:30}).n===0);
r=P.allowanceOf('bettingpros',{now:at('2026-12-06T00:00:00Z'), cost:2, state:{day:'2026-12-05', n:{bettingpros:5}}});
check('no carry-over for a daily source: at 00:00 UTC the next day starts at the full 90 (yesterday used 5, 85 unused, none added)', r.n===90, r);
r=P.allowanceOf('bettingpros',{now:at('2026-12-05T23:59:00Z'), state:{day:'2026-12-05', n:{bettingpros:90}}});
check('and one minute before 00:00 UTC all used is 0', r.n===0, r);
// break windows add nothing to the cycle's number; the calls they keep free are "hand" (your own presses)
const cfg={on:true,dry:false,dead:[{from:0,to:6}]};   // 0 to 6 AM Central = 06:00 to 12:00 UTC
let nowA=at('2026-12-05T13:00:00Z');
r=P.allowanceOf('bettingpros',{now:nowA, cfg, state:{day:'2026-12-05', n:{bettingpros:10}}});
const r0=P.allowanceOf('bettingpros',{now:nowA, cfg:{on:true,dry:false}, state:{day:'2026-12-05', n:{bettingpros:10}}});
check('(review 6) a break window adds NOTHING to the cycle\'s number; its 6 hours at 20 minutes apart (18 calls) show apart as "hand"', r.n===r0.n && r.hand===18 && r0.hand===0, [r,r0]);
r=P.allowanceOf('bettingpros',{now:at('2026-12-05T23:00:00Z'), cfg:{on:true,dead:[{from:0,to:24}],src:{bettingpros:{perDay:90,gap:10}}}, state:{day:'2026-12-05', n:{bettingpros:0}}});
check('the hand number is never more than the day\'s number (90)', r.hand===90, r);
check('with no break window there is no hand number', P.allowanceOf('bettingpros',{now:nowA,cfg:{on:true}}).hand===0);
check('the break minutes are counted for the UTC day so far and only inside the window', P.ldcDeadMinutes([{from:0,to:6}], nowA)===360 && P.ldcDeadMinutes([], nowA)===0 && P.ldcDeadMinutes([{from:12,to:13}], at('2026-12-05T10:00:00Z'))===0, P.ldcDeadMinutes([{from:0,to:6}], nowA));
// monthly: oddspapi 250 a month reserve 10, oddsapi 500 reserve 20, SportsGameOdds 2,500 reserve 10
const dec29=at('2026-12-30T12:00:00Z');   // two whole days left: the 30th and the 31st
check('whole days left until the 1st at 00:00 UTC: on the 30th at noon it is 2, on the 31st at noon 1, on 1 December at 00:00 UTC 31', P.ldcDaysLeft(dec29)===2 && P.ldcDaysLeft(at('2026-12-31T12:00:00Z'))===1 && P.ldcDaysLeft(at('2026-12-01T00:00:00Z'))===31, [P.ldcDaysLeft(dec29)]);
// the owner's example: 20 a day, 11 used today, tomorrow is 29 (two days left, 60 to share beyond the reserve)
const L0=50;   // 50 left - 10 reserve = 40 over 2 days = 20 a day
r=P.allowanceOf('oddspapi',{now:dec29, left:L0});
check('OddsPapi: 50 left, reserve 10, 2 days left: 20 a day, said "20 a day"', r.n===20 && r.text==='20 a day' && r.kind==='monthly', r);
r=P.allowanceOf('oddspapi',{now:at('2026-12-31T12:00:00Z'), left:L0-11});
check('11 of 20 used today: tomorrow (1 day left, 39 left, 10 kept) is 29, so the 9 not used roll into the next day', r.n===29, r);
r=P.allowanceOf('oddsapi',{now:at('2026-12-15T12:00:00Z'), left:500});
check('The Odds API: 500 credits, reserve 20, 17 whole days left (15 Dec noon to 1 Jan): 28 a day', r.n===Math.floor(480/17) && r.days===17, r);
check('a monthly source whose left is not known says "not tracked yet" (SportsGameOdds, or no answer from the Worker)', P.allowanceOf('sportsgameodds',{now:noon}).text==='not tracked yet' && P.allowanceOf('sportsgameodds',{now:noon}).n===null && P.allowanceOf('oddspapi',{now:noon,left:null}).text==='not tracked yet');
check('with 2,500 games left the SportsGameOdds number would hold the 10 reserve', P.allowanceOf('sportsgameodds',{now:at('2026-12-01T00:00:00Z'), left:2500}).n===Math.floor(2490/31));
check('a month with less left than the reserve says 0 a day, never a negative', P.allowanceOf('oddsapi',{now:noon, left:5}).n===0);
// the manual button
const full={day:'2026-12-05', n:{bettingpros:90}};
check('(review 2) the manual Load button: cycle OFF is never greyed, even with the Worker saying 0', P.ldcManualGrey({on:false}, full, noon, 0).grey===false);
check('(review 2) the cycle\'s own count of 90 of 90 does NOT grey it (the owner\'s 10 are kept for his hand); a plain warning line says so instead', (g=>g.grey===false && /used its 90 BettingPros calls/.test(g.warn||''))(P.ldcManualGrey({on:true}, full, noon, 10)));
check('(review 2) cycle on and the Worker says 0 calls left: greyed, with a plain reason that says when it comes back', (g=>g.grey===true && /00:00 UTC/.test(g.why) && /Worker says 0/.test(g.why))(P.ldcManualGrey({on:true}, {day:'2026-12-05',n:{}}, noon, 0)));
check('an unknown calls-left never greys it, and a corrupt saved state warns but does not grey', P.ldcManualGrey({on:true}, {}, noon, null).grey===false && P.ldcManualGrey({on:true}, 'unreadable', noon, 12).grey===false);

// ---- the Control page: the Loads tab
const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html')+'?full=1' /* v5.170: the old layout (no drawer), so the cards this test presses are on the page */;
(async()=>{ const br=await chromium.launch(); let errs=[];
  for(const W of [390,1000,1280,1960]){ const p=await (await br.newContext({viewport:{width:W,height:900}})).newPage(); p.on('pageerror',e=>errs.push(String(e)));
    await p.route(/api\.0xbeta\.dev\//,r=>{ const u=new URL(r.request().url()); let out={ok:true};
      if(/autoload\/status/.test(u.pathname)) out={ok:true,on:true,sources:[{id:'oddsapi',name:'The Odds API',left:300,key:true},{id:'oddspapi',name:'OddsPapi',left:120,key:true},{id:'bettingpros',name:'BettingPros',left:55,key:true}]};
      else if(/loads\/log/.test(u.pathname)) out={ok:true,days:7,count:5,records:[{at:Date.parse('2026-12-04T16:00:00Z'),source:'bettingpros',rows:80,approved:6,by:'page'},{at:Date.parse('2026-12-04T17:00:00Z'),source:'sbapi',rows:40,approved:3,by:'page'},{at:Date.parse('2026-12-03T16:30:00Z'),source:'bettingpros',rows:70,approved:2,by:'worker'},{at:Date.parse('2026-12-03T22:30:00Z'),source:'propline',rows:10,approved:1,by:'page'},{at:Date.parse('2026-12-02T01:30:00Z'),source:'sentinels',rows:0,approved:0,by:'page'}]};
      r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(out)}); });
    await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.syncKey','abcdef'); localStorage.setItem('mbev.ctl.tab','loads'); });
    await p.goto(FILE); await p.waitForTimeout(1300);
    const t=await p.evaluate(()=>{ const q=id=>(document.getElementById(id)||{}).innerText||''; const svgs=[...document.querySelectorAll('#ldGraph svg')]; return {tabSel:document.getElementById('tab-loads').getAttribute('aria-selected'), paneHidden:document.getElementById('pane-loads').hidden, on:document.getElementById('ldOn').checked, dry:document.getElementById('ldDry').checked, srcRows:document.querySelectorAll('#ldSrc .ld-src').length, nums:q('ldNums').replace(/\s+/g,' '), last:q('ldLast').replace(/\s+/g,' '), svgs:svgs.length, bars:document.querySelectorAll('#ldGraph rect').length, sw:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth, paneSw:document.getElementById('pane-loads').scrollWidth, ver:q('ctlVer')}; });
    check(W+' px: the Loads tab opens, the cycle starts OFF and in dry-run, four source rows', t.tabSel==='true' && t.paneHidden===false && t.on===false && t.dry===true && t.srcRows===4, t);
    check(W+' px: no sideways scroll (page '+t.sw+' of '+t.cw+')', t.sw<=t.cw+1 && t.paneSw<=t.cw+1, [t.sw,t.cw,t.paneSw]);
    if(W===390){
      check('today\'s numbers: BettingPros 90 a day, Sportsbook API 140, PropLine 100, Pinnapi 100, SportsGameOdds not tracked yet, OddsPapi and The Odds API as "N a day" from the Worker', /BettingPros \d+ a day/.test(t.nums) && /Sportsbook API \d+ a day/.test(t.nums) && /PropLine Books \d+ a day/.test(t.nums) && /Pinnapi 100 a day/.test(t.nums) && /SportsGameOdds not tracked yet/.test(t.nums) && /OddsPapi \d+ a day/.test(t.nums) && /The Odds API \d+ a day/.test(t.nums), t.nums);
      check('last ran lists the four sources and says it only happens while the screener tab is open', /BettingPros not yet today/.test(t.last) && /the Sentinels not yet today/.test(t.last) && /only happen while the screener tab is open/.test(t.last), t.last);
      check('the graph draws two charts of 24 bars (loads, approved rows) from /loads/log', t.svgs===2 && t.bars===48, [t.svgs,t.bars]);
      check('the version on the Control page is v5.174', t.ver==='v5.174', t.ver);
      // save a setting and a break window
      await p.evaluate(()=>{ document.getElementById('ldOn').checked=true; document.getElementById('ldDry').checked=false; document.querySelector('#ldSrc .ld-src[data-k="bettingpros"] .ldPer').value='999'; document.querySelector('#ldSrc .ld-src[data-k="bettingpros"] .ldGap').value='1'; document.getElementById('ldAddDead').click(); document.getElementById('ldSave').click(); });
      const s=await p.evaluate(()=>JSON.parse(localStorage.getItem('mbev.loadCycle')));
      check('Save keeps the settings clamped (999 a day held to 100, a 1-minute gap held to 10), the master on, and the break window', s.on===true && s.dry===false && s.src.bettingpros.perDay===100 && s.src.bettingpros.gap===10 && s.dead.length===1, s);
      await p.evaluate(()=>document.getElementById('ldStop').click()); const st=await p.evaluate(()=>JSON.parse(localStorage.getItem('mbev.loadCycle')).stop);
      check('Stop all is saved at once', st===true, st);
    }
    await p.context().close(); }
  check('no page errors', errs.length===0, errs.slice(0,3));
  await br.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
