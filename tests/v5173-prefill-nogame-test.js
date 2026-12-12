// node tests/v5173-prefill-nogame-test.js [index.html] — v5.173 (owner 12/11: "fix the Prefill Novig. Im ok if it doesnt bet Auto', for now. but, at least if i press a button."; the case: Parlays slip
// "Leg 2 (Tulsa, TULSA Moneyline -223): the app cannot describe this bet to Novig (its game is not known)", NCAAF Kennesaw State @ Tulsa, 4 days out, no ESPN game attached).
// (1) a slip leg whose row has no ESPN game but a matchup and a start is described from the row (sport, kind, team, the two names, its start, unique) and the slip opens (mock /live);
// (2) a card's Novig logo look-up (quoteFor with prefill) describes it the same way; without prefill (every order look-up) it is still not described;
// (3) the same row is NOT marked for the Autopilot (no identity: orderIdentOf null) and Place it for me (apSend) refuses and sends nothing;
// (4) a row with neither both teams nor a start: the slip refuses with "Novig: this game is not in the schedule yet, so the app cannot find it. Add it at Novig by hand."; (5) no page errors.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,800))); };
const now=Date.now(), H=3600e3, iso=ms=>new Date(ms).toISOString(), day=new Date(now).toLocaleDateString('en-CA',{timeZone:'America/Chicago'});
const gi=(h,a,b)=>({state:'pre',startISO:iso(now+h*H),timeCT:'',detail:'',teams:[{ha:'away',abbr:a},{ha:'home',abbr:b}]});
const prop=(name,a,b,h,p,q)=>({name,team:a,game:a+' @ '+b,matchup:a+' @ '+b,side:'O',sport:'NBA',market:'24.5 Points',kind:'prop',book:'Novig',offeredRaw:String(Math.round(-100*q/(1-q))),offeredProb:q,
  fairProb:p,fairRaw:'-150',mktProb:p,stars:3,evModel:'projection',projValue:27,gameInfo:gi(h,a,b),src:'api:NBA:props',apiKey:name,loadedAt:iso(now-60e3)});
const TUL={name:'Tulsa', team:'TULSA', game:'Kennesaw State @ Tulsa', matchup:'Kennesaw State @ Tulsa', side:'', sport:'NCAAF', market:'Moneyline', kind:'moneyline', book:'Novig', offeredRaw:'-223', offeredProb:0.69,
  fairProb:0.74, fairRaw:'-280', mktProb:0.72, stars:3, evModel:'market', gameInfo:null, start:iso(now+96*H), src:'api:NCAAF:moneyline', apiKey:'tul-ml', loadedAt:iso(now-60e3)};
const BOARD=[prop('Nv One','AAA','BBB',20,0.70,0.60),prop('Nv Two','CCC','DDD',21,0.69,0.60),prop('Nv Three','EEE','FFF',22,0.68,0.60),TUL];
(async()=>{ const b=await chromium.launch(); const errs=[]; try{
  const ctx=await b.newContext({timezoneId:'America/Chicago', viewport:{width:1400,height:1100}});
  await ctx.addInitScript(([rows,d])=>{ try{ if(sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded','1'); localStorage.clear();
    localStorage.setItem('mbev.board',JSON.stringify({v:1,savedAt:new Date().toISOString(),slate:d,rows})); }catch(e){} }, [BOARD,day]);
  const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(e.message));
  const live=[], orders=[];
  await p.route('**/*',async r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html});
    if(/api\.0xbeta\.dev/.test(u)){ const U=new URL(u); if(/\/autobet/.test(U.pathname)) orders.push(U.pathname);
      if(U.pathname==='/live'){ let bets=[]; try{ bets=JSON.parse(U.searchParams.get('bets')||'[]'); }catch(e){} bets.forEach(d=>live.push(d)); const R={}, at=Date.now(); bets.forEach((d,i)=>{ R[d.id]={ok:true, src:'novig', price:d.kind==='moneyline'?0.69:0.60, ref:'m-'+d.id, outcome:'o-'+String(d.name).replace(/\s/g,''), at:new Date(at).toISOString(), fetchedAt:new Date(at-1000).toISOString(), ageMs:1000}; });
        return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({at:new Date(at).toISOString(), results:R})}); }
      return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{}'}); }
    if(/espn\.com.*scoreboard/.test(u)) return r.fulfill({contentType:'application/json',body:'{"events":[]}'}); return r.abort(); });
  await p.goto('http://app.test/'); await p.waitForTimeout(1300);
  await p.evaluate(()=>{ window._opened=[]; window.open=function(u,n){ const w={location:{href:u}, closed:false, close(){ this.closed=true; }, focus(){}}; window._opened.push({w, name:n}); return w; }; });
  await p.click('.tab[data-view="v-parlay"]'); await p.waitForTimeout(500); await p.click('#pkApp button[data-v="Novig"]'); await p.waitForTimeout(300); await p.click('.pk-slipn[data-n="2"]'); await p.waitForTimeout(300);
  const press=async(mod)=>{ live.length=0; await p.evaluate(async(mod)=>{ window._opened=[]; const id=document.querySelector('#pkSlips .pk-card').dataset.id, c=window._pkCards[id], keep=c.legs; const t=lastRows.find(x=>x.name==='Tulsa');
      const r=mod?Object.assign({}, t, JSON.parse(mod)):t; const nv=lastRows.find(x=>x.name==='Nv One'); c.legs=[Object.assign({}, keep[0], {r:nv, name:nv.name, fz:pkLegFreeze(nv)}), Object.assign({}, keep[1], {r, name:r.name, fz:pkLegFreeze(r)})]; try{ await pkNovigSlip(id, document.querySelector('#pkSlips .pk-card .pk-nv-slip')); } finally { c.legs=keep; } }, mod?JSON.stringify(mod):null);
    return p.evaluate(()=>({opened:window._opened.map(o=>o.w.closed?'closed':o.w.location.href), msg:(document.querySelector('#pkSlips .pk-card .pk-nv-msg')||{}).textContent||''})); };
  const T0=await p.evaluate(()=>{ const t=lastRows.find(x=>x.name==='Tulsa'); return t?{gi:t.gameInfo||null, start:t.start||null}:null; });
  check('setup: the Tulsa row is on the Board with no ESPN game and its own start', T0 && !T0.gi && !!T0.start, T0);
  let r=await press(); const d=live.find(x=>x.name==='Tulsa');
  check('(1) the leg with no ESPN game is described from the row: NCAAF moneyline TULSA, Kennesaw State @ Tulsa, its start, unique', d && d.sport==='NCAAF' && d.kind==='moneyline' && d.team==='TULSA' && d.awayName==='Kennesaw State' && d.homeName==='Tulsa' && d.away==='' && d.home==='TULSA' /* a one-word name is sent as a code too, the other side by name only */ && Date.parse(d.start)===Date.parse(T0.start) && d.unique===true && d.mkt==='moneyline', d);
  check('(1) …and the slip opens with both legs', r.opened.length===1 && /^https:\/\/novig\.com\/events\/[^,]+,o-Tulsa\/novig$/.test(r.opened[0]||'') && /Novig slip is open with 2 legs/.test(r.msg), r);
  const Q=await p.evaluate(async()=>{ const t=lastRows.find(x=>x.name==='Tulsa'), ob=Object.assign(rowAsBet(t), {start:t.start}); const a=await quoteFor(ob, 'Novig', true, {prefill:true}); const b=await quoteFor(ob, 'Novig', true); const c=await quoteFor(ob, 'Novig', true, {prefill:true, forOrder:true, unique:true}); return {a:!!(a&&a.ok), b, c}; });
  check('(2) the Novig logo look-up (prefill) describes it too; a look-up without prefill, or one for an order, does not', Q.a===true && Q.b===null && Q.c===null, Q);
  const n0=orders.length;
  const O=await p.evaluate(async()=>{ const t=lastRows.find(x=>x.name==='Tulsa'), keep=window.scApproved; localStorage.setItem('mbev.autoSend','1'); window.scApproved=r=>r===t; let pk=null; try{ t._apQ={ref:'M', outcome:'O'}; t._apQAt=Date.now(); const B=caPicksBody(); pk=(B.picks||[]).find(x=>x.key===pxKey(t))||null; window._dbgKeys=(B.picks||[]).map(x=>x.key); } finally { window.scApproved=keep; }
    const o=await apSend(t); return {ident:orderIdentOf(t), why:identWhyNot(orderIdentOf(t)), ap:pk?pk.ap:'not listed', hasIdent:!!(pk&&pk.ident), send:o, keys:window._dbgKeys, k:pxKey(t), appr:scApproved(t)}; });
  check('(3) no identity for an order (orderIdentOf null), so it is not marked for the Autopilot', O.ident===null && O.ap===false && !O.hasIdent, O);
  check('(3) Place it for me (apSend) refuses and sends nothing; the words say the game is not in the schedule yet', O.send && O.send.ok===false && O.send.notInTable===true && orders.length===n0 && /cannot find this game in the schedule yet/.test(O.why), {O, sent:orders.length-n0});
  r=await press({game:'', matchup:'', start:null});
  check('(4) a row with neither both teams nor a start: the slip refuses with the new words and opens nothing', r.opened.every(x=>x==='closed') && /Leg 2 \(Tulsa[^)]*\): Novig: this game is not in the schedule yet, so the app cannot find it\. Add it at Novig by hand\./.test(r.msg), r);
  check('(5) no page errors', errs.length===0, errs);
}catch(e){ fail++; console.log('FAIL crashed: '+(e&&e.stack||e)); } finally{ await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); } })();
