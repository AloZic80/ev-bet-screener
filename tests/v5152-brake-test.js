// node tests/v5152-brake-test.js [index.html] — v5.152 (owner 2026-12-07, Worker v3.171 /autobet/brake): the brake. Per system (Autopilot, Hands-free) and 5-point band of the price paid (80% and up counts as 75),
// 8 losses in the last 10 SETTLED bets pauses that band; only a win or a loss counts (never open, pushed, void or cashed out); 7 of 10 does not; fewer than 10 settled never does.
// Part 1: the pure brk-pure block of index.html on fixture rows. Part 2: the screener reads its own Bet log (who placed it, the saved price, the time placed) and saves mbev.brake. Part 3: the control page's Brake card shows the counts and sends the list ONLY when Apply the brake is pressed; a Worker without the route reads "Not available yet".
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8'); const CTL='file://'+path.join(__dirname,'..','control.html')+'?full=1' /* v5.170: the old layout (no drawer), so the cards this test presses are on the page */;
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const m=html.match(/\/\* brk-pure:start[^\n]*\*\/\n([\s\S]*?)\/\* brk-pure:end \*\//); check('the brk-pure block is in index.html', !!m);
const { brakeCompute, brakeBandOf }=new Function(m[1]+'\nreturn {brakeCompute, brakeBandOf};')();
const T0=Date.parse('2026-12-01T18:00:00Z'), rows=(system,price,results)=>results.map((r,i)=>({system, price, result:r, t:T0+i*3600e3}));   /* the last item is the newest */
const W='win', L='loss';
// ---- Part 1: the rule
check('the band is the price paid: 0.43 → 40, 0.55 → 55, 0.5495 (-122 saved) → 50, 0.80 → 75, 0.92 → 75, 0.03 → 0; no price → none', brakeBandOf(0.43)===40 && brakeBandOf(0.55)===55 && brakeBandOf(0.5495)===50 && brakeBandOf(0.80)===75 && brakeBandOf(0.92)===75 && brakeBandOf(0.03)===0 && brakeBandOf(null)===null && brakeBandOf(1)===null, null);
let r=brakeCompute(rows('autopilot',0.57,[W,L,L,L,L,L,L,L,L,W]));
check('8 of the last 10 lost: the Autopilot 55-60% band is paused', JSON.stringify(r.paused)==='[{"system":"autopilot","band":55}]' && r.bands[0].losses===8 && r.bands[0].wins===2 && r.bands[0].last===10, r);
r=brakeCompute(rows('handsfree',0.62,[W,L,L,L,W,L,L,L,W,L]));
check('7 of the last 10 lost: not paused (the counts still shown: 3 won, 7 lost)', r.paused.length===0 && r.bands[0].losses===7 && r.bands[0].wins===3 && r.bands[0].paused===false, r);
r=brakeCompute(rows('handsfree',0.62,[L,L,L,L,L,L,L,L,L]));
check('9 settled, all lost: fewer than 10 settled never pauses', r.paused.length===0 && r.bands[0].settled===9 && r.bands[0].losses===9, r);
r=brakeCompute(rows('autopilot',0.57,[L,L,L,L,L,L,L,L,L,L, W,W,W,W,W,W,W,W,L,L]));
check('only the LAST 10 count: 10 old losses, then 8 wins and 2 losses: not paused (2 lost of the last 10, 20 settled in all)', r.paused.length===0 && r.bands[0].losses===2 && r.bands[0].settled===20, r);
r=brakeCompute(rows('autopilot',0.57,[W,W,W,W,W,W,W,W,W,W, L,L,L,L,L,L,L,L,W,W]));
check('and the other way round: 10 old wins, then 8 losses of the last 10: paused', r.paused.length===1, r);
const mixed=rows('autopilot',0.57,[L,L,L,L,L,L,L]).concat([{system:'autopilot',price:0.57,result:'push',t:T0+50e6},{system:'autopilot',price:0.57,result:undefined,t:T0+51e6},{system:'autopilot',price:0.57,result:'void',t:T0+52e6},{system:'autopilot',price:0.57,result:'?',t:T0+53e6}]).concat(rows('autopilot',0.57,[W,L]).map(x=>Object.assign(x,{t:x.t-9e6})));
r=brakeCompute(mixed);
check('a push, an open bet, a void and an unreadable result never count: 8 lost of 9 settled, not paused', r.paused.length===0 && r.bands[0].settled===9 && r.bands[0].losses===8, r);
r=brakeCompute(rows('hand',0.57,[L,L,L,L,L,L,L,L,L,L]).concat(rows('',0.57,[L,L,L,L,L,L,L,L,L,L]),rows('autopilot',null,[L,L,L,L,L,L,L,L,L,L])));
check('bets you placed yourself, untagged bets and bets with no readable price never count', r.paused.length===0 && r.bands.length===0, r);
r=brakeCompute(rows('autopilot',0.57,[L,L,L,L,L,L,L,L,W,W]).concat(rows('handsfree',0.57,[W,W,W,W,W,W,W,W,W,W]),rows('handsfree',0.85,[L,L,L,L,L,L,L,L,L,L])));
check('each system and band on its own: Autopilot 55 paused, Hands-free 55 not, Hands-free 85% counts in the 75 band and is paused', JSON.stringify(r.paused)==='[{"system":"autopilot","band":55},{"system":"handsfree","band":75}]', r.paused);
check('nothing given: nothing paused, no error', JSON.stringify(brakeCompute(null))==='{"rule":{"losses":8,"of":10},"bands":[],"paused":[]}', null);
(async()=>{ const b=await chromium.launch(); try{
  // ---- Part 2: the screener's own Bet log
  const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page; const errs=A.errors||[];
  const out=await P.evaluate(()=>{ const save=logged.slice(); logged.length=0; const mk=(id,sys,odds,res,h,o)=>Object.assign({id, name:'Player '+id, sport:'NHL', market:'Over 1.5 Shots', side:'O', book:'Novig', odds, stake:2, kind:'prop', date:'2026-12-01', placedAt:new Date(Date.parse('2026-12-01T12:00:00Z')+h*3600e3).toISOString(), result:res, snap:{act:null, cap:{system:sys}}}, o||{});
    for(let i=0;i<10;i++) logged.push(mk('a'+i,'autopilot','-133',i<8?'loss':'win',i));            /* 57 cents: 55-60%, 8 of 10 lost */
    logged.push(mk('s1','autopilot','-133','loss',20,{sold:true}), mk('v1','autopilot','-133','loss',21,{voided:true}), mk('p1','autopilot','-133','loss',22,{kind:'parlay'}));   /* never counted */
    for(let i=0;i<10;i++) logged.push(mk('h'+i,'handsfree','+100',i<7?'loss':'win',i));            /* 50 cents: 50-55%, 7 of 10 lost */
    for(let i=0;i<10;i++) logged.push(mk('m'+i,'hand','+100','loss',i));                            /* yours: never counted */
    const before=JSON.stringify(logged); brakeWrite(); const st=JSON.parse(localStorage.getItem('mbev.brake')||'null'); const after=JSON.stringify(logged); logged.length=0; save.forEach(x=>logged.push(x)); return {st, same:before===after}; });
  const ap=(out.st&&out.st.bands||[]).find(x=>x.system==='autopilot')||{}, hf=(out.st&&out.st.bands||[]).find(x=>x.system==='handsfree')||{};
  check('the screener saves mbev.brake from its Bet log: Autopilot 55-60% paused (8 lost of 10; the cashed-out, void and parlay bets left out), Hands-free 50-55% not (7 of 10), your own bets never', out.st && JSON.stringify(out.st.paused)==='[{"system":"autopilot","band":55}]' && ap.band===55 && ap.settled===10 && ap.losses===8 && hf.band===50 && hf.losses===7 && hf.paused===false && out.st.bands.length===2 && out.st.at>0, out.st);
  check('working it out changes no saved bet', out.same===true, null);
  check('no page errors in the screener', errs.length===0, errs.slice(0,3)); await A.ctx.close().catch(()=>{});
  // ---- Part 3: the control page card
  const page=async(mode,w,store)=>{ const p=await (await b.newContext({viewport:{width:w||390,height:900}})).newPage(); const perr=[]; p.on('pageerror',e=>perr.push(String(e))); const D={answer:true, said:[]}; p.on('dialog',d=>{ D.said.push(d.message()); D.answer?d.accept():d.dismiss(); });
    const Wk={paused:[], posts:[], gets:0};
    await p.route(/api\.0xbeta\.dev\//,r=>{ const q=r.request(), u=new URL(q.url()), body=q.postData()?JSON.parse(q.postData()):null; let st=200, o={ok:true};
      if(u.pathname==='/autobet/brake'){ if(mode==='404'){ st=404; o={ok:false}; } else { if(body){ Wk.posts.push(body); Wk.paused=body.paused; } else Wk.gets++; o={ok:true, readable:true, paused:Wk.paused, rule:{losses:8,of:10}, bands:[0,5,10,15,20,25,30,35,40,45,50,55,60,65,70,75], at:Date.now(), by:'Control page'}; } }
      r.fulfill({status:st,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(o)}); });
    await p.addInitScript(s=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.syncKey','abcdef'); localStorage.setItem('mbev.ctl.tab','settings'); if(s) localStorage.setItem('mbev.brake',s); }, store?JSON.stringify(store):null); await p.goto(CTL); await p.waitForTimeout(900); return {p,Wk,D,perr}; };
  let {p,Wk,D,perr}=await page('ok',390,out.st);
  const look=()=>p.evaluate(()=>({sum:document.getElementById('brkSum').textContent, rows:[...document.querySelectorAll('#brkBody tbody tr')].map(tr=>[...tr.children].map(td=>td.textContent).join('|')), now:document.getElementById('brkNow').textContent, msg:document.getElementById('brkMsg').textContent, bad:document.getElementById('brkMsg').className.includes('err'), dis:document.getElementById('brkApply').disabled}));
  check('the Brake card is on the control page (Settings tab), and nothing is asked or sent before it is opened', await p.evaluate(()=>!!document.querySelector('#pane-settings #brkCard')) && Wk.gets===0 && Wk.posts.length===0, Wk);
  check('its hint: only ever skips bets in a losing band, never adds or enlarges one, 10 is a small sample', await p.evaluate(()=>{ const t=document.querySelector('#brkCard > .hint').textContent; return /only ever skips bets in a price band that is losing/.test(t) && /never adds a bet or makes one bigger/.test(t) && /10 bets is a small sample/.test(t); }), null);
  await p.click('#brkSum'); await p.waitForTimeout(500); let s=await look();
  check('opened: the Autopilot counts per band (v5.168: an old Hands-free row is not shown), the band to pause named, and what the Worker holds now (one GET)', Wk.gets===1 && s.rows.join(';')==='Autopilot|55-60%|2 won, 8 lost|10|pause' && /1 band to pause: Autopilot 55-60%/.test(s.sum) && /On the Worker now: nothing paused/.test(s.now) && Wk.posts.length===0, [Wk,s]);
  await p.locator('#brkCard').screenshot({path:'/tmp/claude-0/s/580766444162/scratchpad/shots52/brake-390.png'}).catch(()=>{});
  const fit=await p.evaluate(()=>{ const t=document.querySelector('#brkBody table'), c=document.getElementById('brkCard'); return {tw:t.getBoundingClientRect().right, cw:c.getBoundingClientRect().right, doc:document.documentElement.scrollWidth, vw:innerWidth}; }); check('390 px: the table fits inside the card and the page does not scroll sideways', fit.tw<=fit.cw && fit.doc<=fit.vw, fit);
  D.answer=false; await p.click('#brkApply'); await p.waitForTimeout(300);
  check('Apply the brake asks first and names the band; a No sends nothing', D.said.length===1 && /skip new bets in: Autopilot 55-60%/.test(D.said[0]) && /never adds a bet or makes one bigger/.test(D.said[0]) && Wk.posts.length===0, D.said);
  D.answer=true; await p.click('#brkApply'); await p.waitForTimeout(500); s=await look();
  check('a Yes sends the whole list, exactly {paused:[{system:"autopilot", band:55}]}, and the card shows it applied', Wk.posts.length===1 && JSON.stringify(Wk.posts[0])==='{"paused":[{"system":"autopilot","band":55}]}' && /On the Worker now: paused Autopilot 55-60%/.test(s.now) && /Applied: Autopilot 55-60% paused/.test(s.msg), [Wk.posts,s]);
  await p.evaluate(()=>{ const o=JSON.parse(localStorage.getItem('mbev.brake')); o.paused=[]; o.bands.forEach(x=>x.paused=false); localStorage.setItem('mbev.brake',JSON.stringify(o)); }); await p.click('#brkSum'); await p.click('#brkSum'); await p.waitForTimeout(400);
  await p.click('#brkApply'); await p.waitForTimeout(500); s=await look();
  check('with no band to pause, Apply asks to lift every pause and sends {paused:[]}', /lifts every pause/.test(D.said[D.said.length-1]) && Wk.posts.length===2 && JSON.stringify(Wk.posts[1])==='{"paused":[]}' && /nothing paused/.test(s.now), [D.said, Wk.posts]);
  check('no page errors on the control page', perr.length===0, perr); await p.context().close();
  ({p,Wk,D,perr}=await page('ok',1280,null)); await p.click('#brkSum').catch(()=>{}); await p.evaluate(()=>{ document.getElementById('brkBox').open=true; }); await p.waitForTimeout(400); s=await look();
  check('nothing worked out on this device yet: says to open the screener once, and Apply is greyed', /not worked out yet/.test(s.sum) && s.dis===true, s); await p.context().close();
  ({p,Wk,D,perr}=await page('404',1280,out.st)); await p.click('#brkSum'); await p.waitForTimeout(400); await p.click('#brkApply'); await p.waitForTimeout(400); s=await look();
  check('a Worker without the route (404): "Not available yet" for what it holds and for Apply, calmly', /^Not available yet/.test(s.now) && /^Not available yet/.test(s.msg) && !s.bad, s);
  await p.locator('#brkCard').screenshot({path:'/tmp/claude-0/s/580766444162/scratchpad/shots52/brake-1280-404.png'}).catch(()=>{});
  check('no page errors', perr.length===0, perr); await p.context().close();
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
