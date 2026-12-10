// node tests/v5167-fund-guard-test.js — v5.167 (owner 2026-12-09: "it should be there, the button i mean"; the Edge haircut read 500 and the Model weight 2.5; no Autopilot bets because the Board had not loaded).
// Checks: the Fund button is always on the card (greyed with the reason when it cannot be used); the Board list line under TODAY | Autopilot; the 0 to 1 guard on Edge haircut and Model weight. At 390, 1000, 1280 and 1960 px.
const path=require('path'); const { chromium } = require('playwright');
const CTL=path.join(__dirname,'..','control.html'), IDX=path.join(__dirname,'..','index.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); try{
  const ctl=async(W,fund,picks)=>{ const p=await (await b.newContext({viewport:{width:W,height:900}})).newPage();
    await p.route(/api\.0xbeta\.dev\//,r=>{ const u=r.request().url(); let body={ok:true};
      if(/novig-fund/.test(u)) body=fund; else if(/\/ca\/picks/.test(u)) body=picks; else if(/\/ca\/settings/.test(u)) body={ok:true,saved:true,settings:{bank:500,kelly:0.25,sMin:2.5,sMax:10},at:Date.now()};
      r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(body)}); });
    await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','x'); localStorage.setItem('mbev.syncKey','test-key'); });
    await p.goto('file://'+CTL); await p.waitForTimeout(1500);
    const r=await p.evaluate(()=>{ const g=document.getElementById('fundGo'), f=document.getElementById('fundForm'), w=document.getElementById('fundWhy'), box=document.getElementById('fundBox'), fe=document.getElementById('sysFeed');
      return {shown:!!g&&g.offsetHeight>0&&!!f&&getComputedStyle(f).display!=='none', dis:!!g&&g.disabled, amtDis:document.getElementById('fundAmt').disabled, why:w?w.textContent:'', box:box?box.textContent:'', feed:fe?fe.textContent:'', feedErr:!!fe&&/err/.test(fe.className), feedVis:!!fe&&fe.offsetHeight>0, wide:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth}; });
    await p.context().close(); return r; };
  const base={ok:true,mode:'LIVE',max:50,min:1,ceiling:50,daily:50,today:0,pending:0};
  const fresh={ok:true,count:2,ageSec:40,picks:[{stake:2.5,name:'A',book:'Novig',chance:0.56},{stake:3,name:'B',book:'Novig',chance:0.61}]};
  for(const W of [390,1000,1280,1960]){
    const off=await ctl(W,{...base,enabled:false,wallet:61.08,cash:0,room:0},fresh);
    check(W+'px: switched off at the Worker, the button is still on the card, greyed, with the reason and that betting is not affected', off.shown&&off.dis&&off.amtDis&&/Fund button: off at your Worker/.test(off.why)&&/Betting is not affected/.test(off.why), off);
    check(W+'px: the wallet line says the Autopilot bets from this wallet, and no longer ends "not switched on"', /Autobet wallet \$61\.08 \(the Autopilot bets from this wallet\)/.test(off.box)&&!/not switched on at your Worker yet/.test(off.box), off.box);
    check(W+'px: the Board list line shows under TODAY | Autopilot (2 approved, sent 40 s ago)', off.feedVis&&!off.feedErr&&/Board list: 2 approved picks · sent 40 s ago/.test(off.feed), off.feed);
    check(W+'px: no sideways scroll', off.wide<=off.cw+1, [off.wide,off.cw]);
  }
  const ceil=await ctl(1280,{...base,enabled:true,wallet:61.08,cash:20,room:0},fresh);
  check('on, but the wallet is over the $50 ceiling: greyed, and says so', ceil.shown&&ceil.dis&&/at or over the \$50\.00 ceiling/.test(ceil.why), ceil);
  const day=await ctl(1280,{...base,enabled:true,wallet:10,cash:40,room:0,today:50},fresh);
  check('on, $50 already added today: greyed, and says it opens tomorrow', day.dis&&/already added today/.test(day.why), day.why);
  const cash=await ctl(1280,{...base,enabled:true,wallet:10,cash:0,room:0},fresh);
  check('on, no Novig cash: greyed, and says the cash is $0.00', cash.dis&&/your Novig cash is \$0\.00/.test(cash.why), cash.why);
  const go=await ctl(1280,{...base,enabled:true,wallet:10,cash:40,room:30},fresh);
  check('on, with room: the button and the box can be used and no reason is shown', go.shown&&!go.dis&&!go.amtDis&&go.why==='', go);
  const err=await ctl(1280,{ok:false},fresh);
  const old=await ctl(1280,{...base,enabled:true,wallet:10,cash:40,room:30},{ok:true,count:0,ageSec:3*3600,picks:[]});
  check('an old list (3 h) is said in red: keep the screener tab open and in front', old.feedErr&&/last sent 3\.0 h ago/.test(old.feed)&&/keep the screener tab open and in front/.test(old.feed), old.feed);
  const none=await ctl(1280,{...base,enabled:true,wallet:10,cash:40,room:30},{ok:true,count:0,ageSec:null,picks:[]});
  check('no list yet is said in red: the Autopilot has nothing to bet', none.feedErr&&/has not sent one yet/.test(none.feed), none.feed);
  const zero=await ctl(1280,{...base,enabled:true,wallet:10,cash:40,room:30},{ok:true,count:0,ageSec:30,picks:[]});
  check('a fresh empty list says 0 approved picks (nothing passes La Contadora right now)', !zero.feedErr&&/0 approved picks \(nothing passes La Contadora right now\)/.test(zero.feed), zero.feed);
  check('a Worker that cannot answer still shows the button, greyed', err.shown&&err.dis, err);

  // the 0 to 1 guard on the screener
  const idx=async(stored)=>{ const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); await p.route(/^https?:\/\//,r=>r.abort());
    if(stored) await p.addInitScript(s=>{ try{ const k=Object.keys(localStorage); }catch(e){} localStorage.setItem('mbev.z1test',s); }, stored);
    await p.goto('file://'+IDX); await p.waitForTimeout(2200); return p; };
  const p=await idx();
  const r=await p.evaluate(async()=>{ const sh=document.getElementById('shrink'), mw=document.getElementById('mWeight'); const out={};
    sh.value='0.5'; sh.dispatchEvent(new Event('input',{bubbles:true})); sh.dispatchEvent(new Event('change',{bubbles:true}));
    sh.value='500'; sh.dispatchEvent(new Event('input',{bubbles:true})); out.note=(document.getElementById('shrinkZ1')||{}).textContent||''; out.inv=sh.getAttribute('aria-invalid');
    sh.dispatchEvent(new Event('change',{bubbles:true})); out.back=sh.value;
    mw.value='2.5'; mw.dispatchEvent(new Event('input',{bubbles:true})); out.mnote=(document.getElementById('mWeightZ1')||{}).textContent||''; mw.dispatchEvent(new Event('change',{bubbles:true})); out.mback=mw.value;
    sh.value='0.4'; sh.dispatchEvent(new Event('input',{bubbles:true})); out.ok=sh.value; out.okNote=(document.getElementById('shrinkZ1')||{}).textContent||'';
    out.lab=document.querySelector('label[for="shrink"]').textContent; out.min=sh.min; out.max=sh.max; return out; });
  check('typing 500 in Edge haircut is refused on the spot: the box says 0 to 1 and that 0.5 is kept', /Must be between 0 and 1/.test(r.note)&&/keeps 0\.5/.test(r.note)&&r.inv==='true', r);
  check('leaving the box with 500 puts 0.5 back', r.back==='0.5', r);
  check('typing 2.5 in Model weight is refused, and leaving the box puts 0.35 back', /Must be between 0 and 1/.test(r.mnote)&&r.mback==='0.35', r);
  check('a good value (0.4) is taken and the warning goes away', r.ok==='0.4'&&r.okNote==='', r);
  check('the Edge haircut label says (0–1) and the box has min 0 and max 1', /Edge haircut \(0–1\)/.test(r.lab)&&r.min==='0'&&r.max==='1', r);
  await p.context().close();
 }catch(e){ check('no error', false, String(e&&e.stack||e)); } finally{ await b.close(); }
 console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
