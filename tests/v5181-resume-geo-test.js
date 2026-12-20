// node tests/v5181-resume-geo-test.js — v5.181 (owner 2026-12-16 5:56 PM: "Build the Resume button and geolocation warning"): after Novig's 3-day location pass ran out the Worker stopped itself, and the control page said "STOPPED (the master Stop above)" with no master Stop and no Resume anywhere on it.
// Now: the Autopilot card says WHY it is stopped, shows RESUME for any stop (a stop of the whole Worker is lifted by the same route RESUME ALL used, /autobet/kill {on:false}, with the same question first; the card's own Stop by its own route), and a line says when Novig's location pass ends (Worker v3.208 sends status.geo).
// The Board's Autopilot fold (index.html) says the same. Words and one existing route only: nothing here changes a limit, a Proceed or an order.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html'), IDX='file://'+path.join(__dirname,'..','index.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
const day=new Date().toLocaleDateString('en-CA',{timeZone:'America/Chicago'}); const H=3600000;
async function run(o,w){ const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:w||1280,height:900}}); const p=await ctx.newPage(); const errs=[], posts=[], dialogs=[]; p.on('pageerror',e=>errs.push(String(e))); p.on('dialog',async d=>{ dialogs.push(d.message()); await d.accept(); });
  await p.route(/api\.0xbeta\.dev\//,r=>{ const u=new URL(r.request().url()); let out={ok:true}; if(r.request().method()==='POST') posts.push({path:u.pathname, body:r.request().postData()});
    if(/autopilot\/limits/.test(u.pathname)) out={ok:true,now:{daily:15,order:5,apDaily:40,apOrder:10},pending:[],ceiling:{daily:25,order:5},floor:{daily:1,order:1},usingDefaults:false,log:[]};
    else if(/autobet\/status/.test(u.pathname)) out=Object.assign({ok:true,mode:'LIVE',requireArm:true,armed:true,budget:40,reserved:12.7,left:27.3,day,apDaily:40,orders:[],killed:!!(o.kill&&o.kill.on)||!!(o.own),kill:o.kill||{on:false},systems:{autopilot:{killed:!!(o.kill&&o.kill.on)||!!o.own,killedOwn:!!o.own,armed:true}},books:{autopilot:{novig:true}}},o.geo!==undefined?{geo:o.geo}:{});
    else if(/autobet\/kill|autobet\/system/.test(u.pathname)) out={ok:true};
    r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(out)}); });
  await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.ctl.tab','all'); localStorage.setItem('mbev.syncKey','abcdef'); });
  await p.goto(FILE+'?full=1'); await p.waitForTimeout(1500);
  const read=()=>p.evaluate(()=>{ const q=id=>(document.getElementById(id)||{}).textContent||''; const vis=sel=>{ const e=document.querySelector(sel); return !!(e&&!e.hidden&&e.offsetHeight>0); };
    return {state:q('sysAutoState'), geo:q('geoLine'), geoHidden:document.getElementById('geoLine').hidden, geoColor:document.getElementById('geoLine').style.color, resume:vis('#sysCard [data-act="resume"]'), stop:vis('#sysCard [data-act="stop"]'), sw:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth}; });
  const R={ t:await read(), errs, posts, dialogs, p, b, read }; return R; }
const T=Date.now();
(async()=>{
  // (a) the Worker stopped itself after Novig's 451 GEOLOCATION_EXPIRED
  const A=await run({kill:{on:true,why:'blocked 451 GEOLOCATION_EXPIRED',by:'auto',at:T-3*60000},geo:{state:'expired',expiresAt:T-2*H,checkedAt:T-60000}});
  check('(a) a stop by the Worker after a 451 location error: the card says why and what to do, not "the master Stop above"', /STOPPED at .*Novig’s location pass ran out\. Open the Novig app on your phone, then press RESUME/.test(A.t.state) && !/master Stop above/.test(A.t.state), A.t.state);
  check('(a) RESUME is on the card and STOP is not (there is nothing left to stop)', A.t.resume && !A.t.stop, A.t);
  check('(a) the pass line says it is over and in red', /Novig location pass: OVER \(it ended .*\)\. Novig refuses every order until you open the Novig app on your phone\./.test(A.t.geo) && /f88|255, 136, 136/.test(A.t.geoColor), [A.t.geo, A.t.geoColor]);
  await A.p.click('#sysCard [data-act="resume"]'); await A.p.waitForTimeout(700);
  check('(a) pressing RESUME asks first (with the location reminder) and sends POST /autobet/kill {on:false}, nothing else', A.dialogs.length===1 && /Turn the kill switch off\?/.test(A.dialogs[0]) && /open the Novig app on your phone first/.test(A.dialogs[0]) && A.posts.length===1 && A.posts[0].path==='/autobet/kill' && JSON.parse(A.posts[0].body).on===false && Object.keys(JSON.parse(A.posts[0].body)).join()==='on', [A.dialogs, A.posts]);
  check('(a) no page error', A.errs.length===0, A.errs); await A.b.close();
  // (b) the card's own Stop: RESUME uses the card's own route
  const B=await run({own:true,kill:{on:false},geo:{state:'ok',expiresAt:T+40*H,checkedAt:T-60000}});
  check('(b) the card\'s own Stop is still called its own Stop, RESUME shows', /STOPPED \(its own Stop\)/.test(B.t.state) && B.t.resume && !B.t.stop, B.t);
  await B.p.click('#sysCard [data-act="resume"]'); await B.p.waitForTimeout(600);
  check('(b) RESUME for the card\'s own Stop sends /autobet/system {system:autopilot, kill:false} with no question, as before', B.dialogs.length===0 && B.posts.length===1 && B.posts[0].path==='/autobet/system' && JSON.parse(B.posts[0].body).kill===false && JSON.parse(B.posts[0].body).system==='autopilot', [B.dialogs, B.posts]);
  await B.b.close();
  // (c) you pressed Stop on the whole Worker
  const C=await run({kill:{on:true,why:'owner',by:'iPhone',at:T-60000},geo:{state:'ok',expiresAt:T+40*H}});
  check('(c) a stop you pressed says so (and on which device)', /STOPPED at .*Stop was pressed \(iPhone\)\. Press RESUME to turn it back on/.test(C.t.state) && C.t.resume && !C.t.stop, C.t); await C.b.close();
  // (d) not stopped: STOP shows, RESUME does not; the pass line says good until; near the end it is red
  const D=await run({kill:{on:false},geo:{state:'ok',expiresAt:T+40*H,checkedAt:T-60000}});
  check('(d) not stopped: STOP shows, RESUME does not, and the pass line reads good until ... (about 40 h) in the normal colour', D.t.stop && !D.t.resume && /Novig location pass: good until .* \(about (39|40) h\)\. Opening the Novig app on your phone renews it\./.test(D.t.geo) && !D.t.geoColor, D.t); await D.b.close();
  const E=await run({kill:{on:false},geo:{state:'near',expiresAt:T+3*H}});
  check('(e) 3 hours left: the line says when, in about 3 h, to open the Novig app, in red', /Novig location pass ends .* \(in about 3 h\)\. Open the Novig app on your phone to renew it for 3 days\./.test(E.t.geo) && /f88|255, 136, 136/.test(E.t.geoColor), E.t); await E.b.close();
  // (f) an older Worker with no geo: no line, and nothing else changes
  const F=await run({kill:{on:false}});
  check('(f) a Worker that sends no geo: the pass line stays hidden, STOP shows', F.t.geoHidden && F.t.stop && !F.t.resume, F.t); await F.b.close();
  const G=await run({kill:{on:false},geo:{state:'unknown'}});
  check('(g) the Worker could not read it: one plain line, no alarm colour', /could not be read just now/.test(G.t.geo) && !G.t.geoColor, G.t); await G.b.close();
  const K=await run({kill:{on:false},geo:{state:'expired',code:'ACCOUNT_LOCKED'}});
  check('(k) a Novig code that is not a location code is said plainly, in red, with the code', /Novig would refuse an order right now \(code ACCOUNT_LOCKED\)\. Open the Novig app on your phone and check your account\./.test(K.t.geo) && !/location pass: OVER/.test(K.t.geo) && /255, 136, 136/.test(K.t.geoColor), K.t); await K.b.close();
  check('(a) the master-resume question says it also lifts the Autopilot card\'s own Stop', /also lifts the Autopilot card’s own Stop/.test(A.dialogs[0]), A.dialogs[0]);
  // (h) widths
  for(const w of [390,1000,1280,1960]){ const X=await run({kill:{on:true,why:'blocked 451 GEOLOCATION_EXPIRED',by:'auto',at:T-60000},geo:{state:'expired',expiresAt:T-2*H}},w); check('(h) '+w+' px: no sideways scroll, no page error', X.t.sw<=X.t.cw+1 && X.errs.length===0, [X.t.sw,X.t.cw,X.errs]); await X.b.close(); }
  // (i) the Board's Autopilot fold (index.html): same words
  { const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e))); await p.route(/^https?:/,r=>r.abort()); await p.goto(IDX); await p.waitForTimeout(1200);
    const o=await p.evaluate((T)=>({
      stopGeo:apStopWhy({kill:{on:true,why:'blocked 451 GEOLOCATION_EXPIRED',by:'auto',at:T}}), stopOwner:apStopWhy({kill:{on:true,why:'owner',by:'app',at:T}}), stopOff:apStopWhy({kill:{on:false}}), stopAuto:apStopWhy({kill:{on:true,why:'unknown 0 <b>x</b>',by:'auto',at:T}}),
      expired:apGeoLine({geo:{state:'expired',expiresAt:T-7200000}}), soon:apGeoLine({geo:{state:'soon',expiresAt:T+9*3600000}}), ok:apGeoLine({geo:{state:'ok',expiresAt:T+40*3600000}}), none:apGeoLine({}), unk:apGeoLine({geo:{state:'unknown'}}), ver:document.getElementById('verTag').textContent, title:document.title}), T);
    check('(i) the Board fold: a 451 stop says the pass ran out and to press Resume; a pressed Stop says so; a stop that is off says nothing', /since at? ?.*Novig’s location pass ran out/.test(o.stopGeo) && /Stop was pressed/.test(o.stopOwner) && o.stopOff==='', o);
    check('(i) the Board fold: an odd reason is escaped (no tag gets through)', /&lt;b&gt;x&lt;\/b&gt;/.test(o.stopAuto) && !/<b>x/.test(o.stopAuto), o.stopAuto);
    check('(i) the Board fold: the pass line for over, soon, ok, none and unknown', /OVER/.test(o.expired) && /in about 9 h/.test(o.soon) && /good until/.test(o.ok) && o.none==='' && /could not be read/.test(o.unk), o);
    check('(i) the Board fold: a non-location code is said with the code, escaped', /code ACCOUNT_LOCKED/.test(await p.evaluate(()=>apGeoLine({geo:{state:'expired',code:'ACCOUNT_LOCKED'}}))) && /&lt;i&gt;/.test(await p.evaluate(()=>apGeoLine({geo:{state:'expired',code:'<i>'}}))));
    check('(i) the version tag and the title agree', /^v5\.\d+$/.test(o.ver) && o.title===('0xBeta Screener '+o.ver), [o.ver,o.title]);
    check('(i) no page error', errs.length===0, errs); await b.close(); }
  console.log(pass+' passed, '+fail+' failed'); if(fail) process.exit(1);
})();
