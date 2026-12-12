// node tests/v5174-today-placed-test.js — v5.174 (owner: "ahhhh, so, specify" then "Yes"): the Today strip counts bets by their GAME day, so it says so:
// "TODAY’S GAMES $8.43 · 4 bets · 0–1 · $1.78 in play · 7 placed today". The game-day numbers are unchanged; "· N placed today" counts every logged bet saved today
// (Central day, any route: by hand, Autopilot, book fill), whatever day its game is, and a tap lists them (it never opens the Bet log). On another day (‹ ›)
// the label names that day ("WED 11/4 GAMES", "placed that day"). The folded header line (#tbFoldBtn) reads the same. 390, 1000, 1280, 1960 px, light and dark.
const path=require('path'); const INDEX=path.join(__dirname,'..','index.html');
const { chromium } = require('playwright'); const fs=require('fs');
const html=fs.readFileSync(process.argv[2]||INDEX,'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,700))); };
const NOW=Date.parse('2026-11-05T18:00:00Z'), H=3600e3, iso=ms=>new Date(ms).toISOString(), DAY='2026-11-05';
const bet=(id,o)=>Object.assign({id,key:id,sport:'NBA',kind:'prop',book:'Novig',odds:'+100',stake:2,date:DAY,dateSet:true,manual:true,game:'LAL @ BOS',name:'Player '+id,side:'O',market:'10.5 Points',betnow:'O 10.5 +100',snap:{at:iso(NOW-5*H)}},o);
const LOG=[
  bet('lost',{stake:1.5,result:'loss',gradedBy:'manual',start:iso(NOW-4*H)}),                                 // today's game, saved today
  bet('playing',{stake:2,start:iso(NOW-H)}),                                                                 // today's game, saved today
  bet('old',{stake:3,start:iso(NOW+5*H),snap:{at:iso(NOW-30*H)}}),                                          // today's game, saved YESTERDAY: not placed today
  bet('tmrw',{date:'2026-11-06',stake:3,start:iso(NOW+30*H),name:'Tomorrow guy'}),                          // tomorrow's game, saved today: placed today, not in today's games
  bet('auto',{date:'2026-11-07',stake:1,start:iso(NOW+50*H),sys:'autopilot',name:'Auto guy'}),              // the Autopilot, a later game, saved today
  bet('fill',{date:'2026-11-06',stake:2,start:iso(NOW+28*H),placedAt:iso(NOW-2*H),snap:{at:iso(NOW-H)},name:'Fill guy'}),   // a book fill, placed today
  bet('yday',{date:'2026-11-04',stake:4,start:iso(NOW-28*H),result:'win',gradedBy:'manual',snap:{at:iso(NOW-32*H)}})];      // yesterday's game, saved yesterday
(async()=>{
  const b=await chromium.launch(); const errs=[];
  try{
  for(const theme of ['light','dark']) for(const W of [1280,390,1000,1960]){
    const ctx=await b.newContext({timezoneId:'America/Chicago', viewport:{width:W,height:1000}}); await ctx.clock.install({time:new Date(NOW)});
    await ctx.addInitScript(([L,t])=>{ try{ if(sessionStorage.getItem('s')) return; sessionStorage.setItem('s','1'); localStorage.clear(); localStorage.setItem('mbev.log',JSON.stringify(L)); localStorage.setItem('mbev.theme',t); }catch(e){} }, [LOG,theme]);
    const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(e.message));
    await p.route('**/*',r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html}); if(/espn/.test(u)) return r.fulfill({contentType:'application/json',body:'{"events":[]}'}); return r.abort(); });
    await p.goto('http://app.test/'); await p.waitForTimeout(1200);
    const open=()=>p.evaluate(()=>{ const t=document.getElementById('tbFoldBtn'); if(t && t.getAttribute('aria-expanded')!=='true') t.click(); });
    await open(); await p.waitForTimeout(150);
    const S=()=>p.evaluate(()=>{ const el=document.getElementById('todayBar'), k=el.querySelector('.tb-k > span'), pc=el.querySelector('.tb-placed'), f=document.getElementById('tbFoldBtn');
      return {k:k?k.innerText.replace(/\s+/g,' ').trim():'', t:el.innerText.replace(/\s+/g,' '), placed:pc?pc.textContent.trim():null, fold:f?f.textContent.replace(/\s+/g,' ').trim():'', list:!!el.querySelector('.tb-plist'),
        listN:el.querySelectorAll('.tb-plist tbody tr').length, listTxt:(el.querySelector('.tb-plist')||{}).innerText||'', log:document.getElementById('v-log').classList.contains('on'),
        over:document.documentElement.scrollWidth>innerWidth+1, out:[...el.querySelectorAll('.tb-k > *, .tb-plist')].filter(e=>{ const r=e.getBoundingClientRect(), R=el.getBoundingClientRect(); return r.width && (r.right>R.right+1 || r.left<R.left-1); }).map(e=>e.className)}; });
    let s=await S();
    if(W===1280 && theme==='light'){
      check('the label names the game day: TODAY’S GAMES', /^TODAY’S GAMES/.test(s.k), s.k);
      check('the game-day numbers are unchanged: $6.50 · 3 bets (the game-day bets: lost, playing, old)', /\$6\.50/.test(s.t) && /3 bets/.test(s.t), s.t);
      check('· 5 placed today: every bet saved today, any route (hand, tomorrow’s game, Autopilot, book fill); not the one saved yesterday', s.placed==='· 5 placed today', s.placed);
      check('the folded header line reads TODAY’S GAMES $6.50 · 3 bets · 0–1 · $2.00 in play · 5 placed today', /^TODAY’S GAMES\s*\$6\.50 · 3 bets · 0–1 · \$2\.00 in play · 5 placed today/.test(s.fold), s.fold);
      await p.click('#todayBar .tb-placed'); await p.waitForTimeout(150); s=await S();
      check('a tap lists them in the strip (5 rows, the Autopilot one and the fill among them) and stays on the Board', s.list && s.listN===5 && /Auto guy/.test(s.listTxt) && /Fill guy/.test(s.listTxt) && /Tomorrow guy/.test(s.listTxt) && !s.log, {list:s.list, n:s.listN, log:s.log});
      await p.click('#todayBar .tb-placed'); await p.waitForTimeout(150); s=await S();
      check('a second tap closes the list', !s.list && !s.log, s.list);
      await p.click('#todayBar .tb-day[data-d="-1"]'); await p.waitForTimeout(150); await open(); s=await S();
      check('‹ another day: WED 11/4 GAMES, and "placed that day" (the two saved on 11/4)', /^WED 11\/4 GAMES/.test(s.k) && s.placed==='· 2 placed that day', {k:s.k, placed:s.placed});
      check('the folded line on another day: WED 11/4 GAMES … · 2 placed that day', /^WED 11\/4 GAMES/.test(s.fold) && /2 placed that day/.test(s.fold), s.fold);
      await p.click('#todayBar .tb-day[data-d="-1"]'); await p.waitForTimeout(150); await open(); s=await S();
      check('a day with no bets still shows the placed count (0 placed that day)', /No bets on Tue, 11\/3\./.test(s.t) && s.placed==='· 0 placed that day', {t:s.t, placed:s.placed});
      await p.click('#todayBar .tb-back'); await p.waitForTimeout(150); await open(); s=await S();
      check('Today brings it back: TODAY’S GAMES', /^TODAY’S GAMES/.test(s.k), s.k);
    }
    await p.click('#todayBar .tb-placed'); await p.waitForTimeout(150); s=await S();
    check(`(L) ${theme} ${W}px: the strip and its open list stay inside the card and the page`, s.list && !s.over && s.out.length===0, {over:s.over, out:s.out});
    await ctx.close(); }
  check('no page errors', errs.length===0, errs);
  } catch(e){ check('ran without an error', false, String(e && e.stack || e)); } finally { await b.close(); }
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
