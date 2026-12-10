// node tests/v5135-autopilot-chance-window-test.js — v5.135 (owner 2026-12-04, MONEY on Worker v3.158): the control page's Autopilot tab has the same Chance window and Bet mix card as Hands-free, talking to its OWN route (/autobet/chance), never /handsfree/limits.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html')+'?full=1' /* v5.170: the old layout (no drawer), so the cards this test presses are on the page */;
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,500))); };
const day=new Date().toLocaleDateString('en-CA',{timeZone:'America/Chicago'});
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[], posts=[]; p.on('pageerror',e=>errs.push(String(e))); p.on('dialog',d=>d.accept());
  let L={win:null,mix:{}}, bands={55:1};
  await p.route(/api\.0xbeta\.dev\//,r=>{ const u=new URL(r.request().url()), req=r.request(); let out={ok:true};
    if(/autobet\/chance/.test(u.pathname)){ if(req.method()==='POST'){ const body=JSON.parse(req.postData()); posts.push({path:u.pathname,body}); if('win' in body) L.win=body.win; if(body.mix) L.mix=body.mix; } out={ok:true,limits:L,bandsToday:bands}; }
    else if(/handsfree\/limits/.test(u.pathname)){ if(req.method()==='POST') posts.push({path:u.pathname,body:JSON.parse(req.postData())}); out={ok:true,limits:{win:{min:40,max:75},mix:{},perSport:{on:true,max:3},perGame:{on:true,max:1},perHour:{on:true,max:3},refusals:{on:true,n:4},bank:{on:false,bank:0,pct:5},pin:{budget:100}},bandsToday:{}}; }
    else if(/autobet\/status/.test(u.pathname)) out={ok:true,mode:'LIVE',killed:false,armed:true,budget:55,reserved:0,left:50,day,apDaily:40,orders:[],systems:{autopilot:{killed:false,armed:true},handsfree:{killed:false,armed:true}},books:{autopilot:{novig:true},handsfree:{novig:true}},reservedBy:{autopilot:0,handsfree:0}};
    r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(out)}); });
  await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.ctl.tab','all'); localStorage.setItem('mbev.syncKey','abcdef'); });
  await p.goto(FILE); await p.waitForTimeout(1500);
  await p.click('#tab-ap'); await p.evaluate(()=>{ document.getElementById('apcwMixD').open=true; });
  const q=async id=>p.evaluate(i=>(document.getElementById(i)||{}).textContent||'',id);
  check('the Autopilot card exists inside the Autopilot tab', await p.evaluate(()=>!!document.querySelector('#pane-ap #apcwCard')), 0);
  check('nothing saved: it says no window (any price) and lists the bands 35 to 80', /no window/.test(await q('apcwNow')) && (await p.evaluate(()=>document.querySelectorAll('#apcwBody tr').length))===9, await q('apcwNow'));
  await p.fill('#apcwMin','45'); await p.fill('#apcwMax','70'); await p.click('#apcwSave'); await p.waitForTimeout(500);
  check('Save posts the window to /autobet/chance (not the Hands-free route)', posts.length===1 && posts[0].path==='/autobet/chance' && posts[0].body.win.min===45 && posts[0].body.win.max===70, posts);
  check('now reads 45% to 70% and the bands are 45-50 ... 65-70', /45% to 70%/.test(await q('apcwNow')) && (await p.evaluate(()=>document.querySelectorAll('#apcwBody tr').length))===5, await q('apcwNow'));
  await p.fill('#apcwMax','45'); await p.click('#apcwSave'); await p.waitForTimeout(300);
  check('a lowest at or above the highest is refused on the page, nothing posted', posts.length===1 && /lowest must be under/.test(await q('apcwMsg')), posts);
  await p.fill('#apcwBody input[data-lo="55"]','3').catch(()=>{}); await p.click('#apcwMixSave'); await p.waitForTimeout(500);
  check('Save mix posts the caps to /autobet/chance', posts.length===2 && posts[1].path==='/autobet/chance' && posts[1].body.mix['55']===3, posts);
  check('the count today shows against the cap (1/3 in 55-60)', await p.evaluate(()=>[...document.querySelectorAll('#apcwBody tr')].some(r=>/55-60/.test(r.textContent)&&/1\/3/.test(r.textContent))), 0);
  await p.click('#apcwClear'); await p.waitForTimeout(400);
  check('No window posts win null and reads no window again', posts[2] && posts[2].body.win===null && /no window/.test(await q('apcwNow')), posts);
  check('the Hands-free limits route was never written to by the Autopilot card', !posts.some(x=>x.path==='/handsfree/limits'), posts);
  check('no page error', errs.length===0, errs);
  await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
