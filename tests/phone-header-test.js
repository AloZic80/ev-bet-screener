// node tests/phone-header-test.js — v4.63 (+ v4.65: the count box) (Alonzo, phone: "And these, make them cleaner as well. I don't need to have them open all the time. Because the
// my bets will be all the way to the bottom"): on a phone the BettingPros panel and the Sources panel are one line each, closed every time the app opens;
// the line says what is loaded (and "saved board, not live") or what the sources have left; a tap opens it. At 1000, 1280 and 1960 px nothing changes.
const path=require('path'); const INDEX=path.join(__dirname,'..','index.html');
const { chromium } = require('playwright'); const fs=require('fs');
const html=fs.readFileSync(process.argv[2]||INDEX,'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+'  → '+JSON.stringify(got===undefined?null:got).slice(0,600)); };
const NOW=Date.parse('2026-11-11T18:00:00Z'), iso=ms=>new Date(ms).toISOString(), KO=Date.parse('2026-11-12T01:15:00Z');
const T=(ha,abbr)=>({ha,id:abbr,abbr,name:abbr+' Team',loc:abbr,nick:'Team',logo:'',rec:'',color:'333333',alt:'ffffff'});
const row=(id,name,g)=>({name,team:'A'+g,game:'A'+g+' @ H'+g,matchup:'A'+g+' @ H'+g,side:'O',sport:'NBA',market:'20.5 Points',kind:'prop',book:'Novig',offeredRaw:'-108',offeredProb:0.52,fairProb:0.58,fairRaw:'-138',mktProb:0.56,stars:4,evModel:'projection',projValue:22,gameInfo:{state:'pre',startISO:iso(KO+g*60e3),eventId:'90900'+g,timeCT:'',detail:'',teams:[T('away','A'+g),T('home','H'+g)]},src:'api:NBA:props',apiKey:id,loadedAt:iso(NOW-60e3)});
const SRC={sources:[{id:'bettingpros',name:'BettingPros',key:true,loads:true,free:'50 a day'},{id:'sgo',name:'SportsGameOdds',key:true,loads:true,free:'2,500 games'}]};
async function open(b,W){ const ctx=await b.newContext({timezoneId:'America/Chicago',viewport:{width:W,height:900}}); await ctx.clock.install({time:new Date(NOW)});
  await ctx.addInitScript(([R])=>{ if(sessionStorage.getItem('s')) return; sessionStorage.setItem('s','1'); localStorage.clear(); localStorage.setItem('mbev.cfg',JSON.stringify({books:'Novig, Bovada',bank:'500',cfgVer:3.03})); localStorage.setItem('mbev.board',JSON.stringify({v:1,savedAt:new Date(Date.now()-3600e3).toISOString(),slate:'2026-11-11',rows:R})); },[[row('a','One Guy',1)]]);
  const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.route('**/*',r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html});
    if(/\/src\/status/.test(u)) return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(SRC)});
    if(/espn/.test(u)) return r.fulfill({contentType:'application/json',body:'{"events":[]}'}); if(/0xbeta/.test(u)) return r.fulfill({contentType:'application/json',body:'{}'}); return r.abort(); });
  await p.goto('http://app.test/'); await p.waitForTimeout(1500); return {ctx,p,errs}; }
const IN=['bpLoadbar','apiSport','loadApi','apiStatus','srcLine'];
const seen=(p,ids)=>p.evaluate(ids=>Object.fromEntries(ids.map(id=>{ const e=document.getElementById(id); if(!e) return [id,null]; const r=e.getBoundingClientRect(); return [id, r.width>0 && r.height>0 && getComputedStyle(e).display!=='none']; })), ids);
const txt=(p,id)=>p.evaluate(id=>document.getElementById(id).textContent.replace(/\s+/g,' ').trim(), id);
(async()=>{ const b=await chromium.launch();
  let {ctx,p,errs}=await open(b,390);
  await p.evaluate(()=>{ document.getElementById('apiStatus').textContent='Loaded 60 NBA props'; window._bpLeft=37; paintSources(); });
  let v=await seen(p,['bpChip','loadApi','srcLine','bpLoadbar','apiSport','apiStatus']);
  check('v4.92 phone, as the app opens: the API dock under the tabs shows the BettingPros chip, Load and the source chips; the panel itself (sport, bet type, status line) is folded away', v.bpChip && v.loadApi && v.srcLine && v.bpLoadbar===false && v.apiSport===false && v.apiStatus===false, v);
  const bpT=await txt(p,'bpChip');
  check('the BettingPros chip says the sport and that the board on screen is a saved one', /^BettingPros\s*\S.*not live$/.test(bpT), bpT);
  const dk=await p.evaluate(()=>{ const d=document.getElementById('apiDock').getBoundingClientRect(); return {bottom:Math.round(d.bottom), vh:innerHeight, parentIsBody:document.getElementById('apiDock').parentNode===document.body, tabsIn:!!document.querySelector('#apiDock .tabs')}; });
  check('the dock is pinned to the bottom, directly in the body, with the five tabs inside', Math.abs(dk.bottom-dk.vh)<=1 && dk.parentIsBody && dk.tabsIn, dk);
  // v4.65: the board count box is one line too
  const sbV=await seen(p,['sbFoldBtn','count','cuts']), sbT=await txt(p,'sbFoldBtn');
  check('phone (v4.65): the box with the count is one line, "Board 1 of 1 pass ▾" (v4.77, Alonzo: "i want only live bets i can get": "Board 1 of 1 to bet now ▾"); the big number and the skipped list are folded away', sbV.sbFoldBtn && sbV.count===false && /^Board\s*1 of 1 to bet now\s*▾$/.test(sbT), {sbV, sbT});
  await p.evaluate(()=>{ const a=document.getElementById('alerts'); a.innerHTML='<span class="alert dupe">2 already bet</span>'; a.style.display='flex'; document.getElementById('countNote').textContent='pass · of 2223'; document.getElementById('count').textContent='51'; });
  await p.waitForTimeout(100);
  const sbT2=await txt(p,'sbFoldBtn'), red=await p.evaluate(()=>{ const e=document.querySelector('#sbFoldBtn .hf-bad'); return e?getComputedStyle(e).color===getComputedStyle(document.querySelector('#alerts .alert.dupe')).color:false; });
  check('with 51 of 2,223 passing and 2 already bet: "Board 51 of 2,223 pass · 2 already bet ▾", already bet in the same red as the alert', /^Board\s*51 of 2,223 pass · 2 already bet\s*▾$/.test(sbT2) && red, {sbT2, red});
  await p.click('#sbFoldBtn'); await p.waitForTimeout(150);
  const sbO=await seen(p,['count','alerts']);
  check('a tap opens the box (the number, skipped, already bet)', sbO.count && sbO.alerts, sbO);
  await p.click('#sbFoldBtn'); await p.waitForTimeout(100);
  await p.click('#bpChip'); await p.waitForTimeout(150);
  v=await seen(p,['bpLoadbar','apiSport','apiStatus','apiSheet']);
  check('a tap on the BettingPros chip opens its panel above the bar (sport, bet type, status line)', v.bpLoadbar && v.apiSport && v.apiStatus && v.apiSheet, v);
  await p.selectOption('#apiSport','NFL'); await p.waitForTimeout(150);
  check('changing the sport changes the chip', /NFL/.test(await txt(p,'bpChip')), await txt(p,'bpChip'));
  await p.click('#apiSheetX'); await p.waitForTimeout(150);
  check('✕ closes it', (await seen(p,['apiSheet'])).apiSheet===false, null);
  await p.evaluate(()=>{ const d=document.querySelector('#srcBar details.src-more'); if(d) d.open=true; });   // v5.172: a source not used in 7 days sits in the closed "More sources" fold; open it first, as he would
  await p.click('#srcBar .src-chip[data-src="sgo"]'); await p.waitForTimeout(200);
  const pn=await p.evaluate(()=>{ const e=document.getElementById('srcPanel'); return e.getBoundingClientRect().height>0 && !document.getElementById('apiSheet').hidden; });
  check('a source chip opens its own panel in the sheet above the bar', pn, pn);
  await p.click('.tabs .tab[data-view="v-log"]'); await p.waitForTimeout(200);
  v=await seen(p,['apiSheet','bpChip','srcLine']);
  check('tapping a tab closes the sheet; the API row shows on every tab (Bet log too)', v.apiSheet===false && v.bpChip && v.srcLine, v);
  await p.click('.tabs .tab[data-view="v-board"]'); await p.waitForTimeout(150);
  // v4.67: the ESPN scores box is one line too, on every tab (the box shows on every tab)
  v=await seen(p,['ssFoldBtn','scoreStrip']); const ssT=await txt(p,'ssFoldBtn');
  check('phone (v4.67): the ESPN scores box is one line, "Scores NFL · … ▾", the box folded away', v.ssFoldBtn && v.scoreStrip===false && /^Scores\s*\S/.test(ssT) && /▾$/.test(ssT), {v, ssT});
  await p.click('#ssFoldBtn'); await p.waitForTimeout(150);
  check('a tap opens the scores box', (await seen(p,['scoreStrip'])).scoreStrip===true, null);
  await p.click('#ssFoldBtn'); await p.waitForTimeout(100);
  await p.evaluate(()=>{ document.querySelector('.tab[data-view="v-log"]').click(); }); await p.waitForTimeout(200);
  v=await seen(p,['ssFoldBtn']);
  check('on the Bet log tab the Scores line shows (the box shows on every tab)', v.ssFoldBtn===true, v);
  await p.evaluate(()=>{ document.querySelector('.tab[data-view="v-board"]').click(); }); await p.waitForTimeout(200);
  const over=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  check('phone: no sideways scroll', over<=0, over);
  check('no page errors (phone)', !errs.length, errs); await ctx.close();
  for(const W of [1000,1280,1960]){ ({ctx,p,errs}=await open(b,W));
    v=await seen(p,['bpFoldBtn','srcFoldBtn','sbFoldBtn','ssFoldBtn','bpChip','loadApi','srcLine','count','scoreStrip']);
    check(W+' px: no fold lines; the API dock (BettingPros chip, Load, source chips), the count box and the scores box show', v.bpFoldBtn===false && v.srcFoldBtn===false && v.sbFoldBtn===false && v.ssFoldBtn===false && v.bpChip && v.loadApi && v.srcLine && v.count && v.scoreStrip, v);
    const sw=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth); check(W+' px: no sideways scroll', sw<=0, sw);
    check('no page errors ('+W+')', !errs.length, errs); await ctx.close(); }
  await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
