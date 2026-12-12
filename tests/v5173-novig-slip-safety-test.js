// node tests/v5173-novig-slip-safety-test.js [index.html] — v5.173 (money safety; scope settled with El Consultor 2026-12-11): the Parlays tab's "Open filled Novig slip" refuses what it cannot prove.
// (1) a leg with no saved card price is refused before Novig is asked; a leg whose market is not in the app's stat table is refused;
// (2) the one /live request has a 10 s limit: no answer, or any failure, stops the whole slip;
// (3) each leg must come back with fetchedAt and ageMs (Worker clock): missing, invalid, in the future or more than 15 s old stops the slip and names the leg;
// (4) the legs are classified: the two sides of the same bet are refused; same game, same player, nested markets and an unknown game are warnings with no combined chance;
//     only verified different games show "Estimated joint chance if the legs are independent", and only when every leg froze La Contadora's chance;
// (5) when all legs pass: "Product of fresh single prices: X% · indicative cost, not Novig's parlay quote" and the fee line; no fee estimate, no parlay EV, no BET / Worth it;
// (6) each leg froze on the card: its chance and time, the math version, its identity and the stat table version; the /live request carries unique, mkt, period and smv;
// (7) opening the slip writes nothing to the Bet log; (8) no page errors.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const now=Date.now(), H=3600e3, iso=ms=>new Date(ms).toISOString(), day=new Date(now).toLocaleDateString('en-CA',{timeZone:'America/Chicago'});
const gi=(h,a,b)=>({state:'pre',startISO:iso(now+h*H),timeCT:'',detail:'',teams:[{ha:'away',abbr:a},{ha:'home',abbr:b}]});
const prop=(name,a,b,h,p,q)=>({name,team:a,game:a+' @ '+b,matchup:a+' @ '+b,side:'O',sport:'NBA',market:'24.5 Points',kind:'prop',book:'Novig',offeredRaw:String(Math.round(-100*q/(1-q))),offeredProb:q,
  fairProb:p,fairRaw:'-150',mktProb:p,stars:3,evModel:'projection',projValue:27,gameInfo:gi(h,a,b),src:'api:NBA:props',apiKey:name,loadedAt:iso(now-60e3)});
const BOARD=[prop('Nv One','AAA','BBB',20,0.70,0.60),prop('Nv Two','CCC','DDD',21,0.69,0.60),prop('Nv Three','EEE','FFF',22,0.68,0.60),prop('Nv Four','GGG','HHH',23,0.67,0.60)];
(async()=>{ const b=await chromium.launch(); const errs=[]; try{
  const ctx=await b.newContext({timezoneId:'America/Chicago', viewport:{width:1400,height:1100}});
  await ctx.addInitScript(([rows,d])=>{ try{ if(sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded','1'); localStorage.clear();
    localStorage.setItem('mbev.board',JSON.stringify({v:1,savedAt:new Date().toISOString(),slate:d,rows})); }catch(e){} }, [BOARD,day]);
  const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(e.message));
  const live=[], orders=[]; let answer=()=>({}), mode='ok';
  await p.route('**/*',async r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html});
    if(/api\.0xbeta\.dev/.test(u)){ const U=new URL(u);
      if(/autobet|\/order|\/place|\/mine\/(novig|kalshi|poly)/i.test(U.pathname) && !/\/mine\/fills|\/mine\/orders$/.test(U.pathname)) orders.push(U.pathname);
      if(U.pathname==='/live'){ let bets=[]; try{ bets=JSON.parse(U.searchParams.get('bets')||'[]'); }catch(e){} if(bets.length>1) live.push(bets);
        if(bets.length>1 && mode==='hang') return; if(bets.length>1 && mode==='500') return r.fulfill({status:500,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{}'});
        const R={}, at=Date.now(); bets.forEach((d,i)=>{ R[d.id]=Object.assign({ok:true, src:'novig', price:0.60, ref:'m'+i, outcome:'out-'+String(d.name).replace(/\s/g,''), fetchedAt:new Date(at-2000).toISOString(), ageMs:2000}, answer(d,i,at)); });
        return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({at:new Date(at).toISOString(), results:R})}); }
      return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{}'}); }
    if(/espn\.com.*scoreboard/.test(u)) return r.fulfill({contentType:'application/json',body:'{"events":[]}'}); return r.abort(); });
  await p.goto('http://app.test/'); await p.waitForTimeout(1300);
  await p.evaluate(()=>{ window._opened=[]; window.open=function(u,n){ const w={location:{href:u}, closed:false, close(){ this.closed=true; }, focus(){}}; window._opened.push({w, name:n}); return w; }; });
  await p.click('.tab[data-view="v-parlay"]'); await p.waitForTimeout(500);
  await p.click('#pkApp button[data-v="Novig"]'); await p.waitForTimeout(300);
  await p.click('.pk-slipn[data-n="3"]'); await p.waitForTimeout(300);
  const logBefore=await p.evaluate(()=>localStorage.getItem('mbev.log'));

  /* (6) the freeze */
  const fz=await p.evaluate(()=>{ const c=window._pkCards[document.querySelector('#pkSlips .pk-card').dataset.id]; return {fz:c.legs.map(l=>l.fz), act:c.legs.map(l=>l.r.actProb), ver:SCREENER_VERSION, smv:(typeof STAT_MAP_V!=='undefined')?STAT_MAP_V:null, fee:(document.querySelector('#pkSlips .pk-card .pk-nv-fee')||{}).textContent||''}; });
  check('(6) each leg froze La Contadora\'s chance (actProb), its time, the card price, the math version, the stat table version and its identity', fz.fz.length===3 && fz.fz.every((z,i)=>z && z.p===fz.act[i] && z.pAt>0 && z.price===0.6 && z.at>0 && z.mv===fz.ver && z.smv===fz.smv && fz.smv!=null && z.id && z.id.mkt && z.id.who && z.id.away && z.id.home && z.id.line===24.5 && z.id.side==='O'), fz);
  check('(5) the card always shows the fee line', fz.fee==='Novig sets the final parlay price and fee · check the price, fee, stake and payout before placing', fz.fee);

  const press=async(prep)=>{ live.length=0; await p.evaluate(async(prep)=>{ window._opened=[]; const id=document.querySelector('#pkSlips .pk-card').dataset.id, c=window._pkCards[id]; window._keepLegs=c.legs;
      if(prep) c.legs=(new Function('legs', prep))(c.legs.map(l=>Object.assign({}, l, {r:Object.assign({}, l.r), fz:l.fz?JSON.parse(JSON.stringify(l.fz)):{id:{}}})));
      try{ await Promise.race([pkNovigSlip(id, document.querySelector('#pkSlips .pk-card .pk-nv-slip')), new Promise(z=>setTimeout(z,20000))]); } finally { c.legs=window._keepLegs; } }, prep||null);
    return p.evaluate(()=>({opened:window._opened.map(o=>o.w.closed?'closed':o.w.location.href), msg:(document.querySelector('#pkSlips .pk-card .pk-nv-msg')||{}).textContent||''})); };
  const none=r=>r.opened.every(x=>x==='closed');

  /* (1) no card price */
  let r=await press(`legs[1].fz.price=null; legs[1].r.offeredProb=undefined; return legs;`);
  check('(1) a leg with no saved card price: refused, named, and Novig is not asked', none(r) && /Leg 2/.test(r.msg) && /no saved price/.test(r.msg) && /Nothing was opened/.test(r.msg) && live.length===0, {r, live:live.length});
  r=await press(`legs[0].fz=null; legs[0].r.offeredProb=0; return legs;`);
  check('(1) a leg with an invalid card price (0) and no freeze: refused too', none(r) && /Leg 1/.test(r.msg) && /no saved price/.test(r.msg) && live.length===0, r);
  r=await press(`legs[2].fz.id.mkt=null; return legs;`);
  check('(1) a leg whose market is not in the app\'s table: refused, nothing asked', none(r) && /Leg 3/.test(r.msg) && /not in the app’s table/.test(r.msg) && live.length===0, r);

  /* (2) the time limit and failures */
  mode='500'; r=await press();
  check('(2) the /live request fails (HTTP 500): the whole slip stops', none(r) && /could not be asked/.test(r.msg) && /HTTP 500/.test(r.msg), r);
  mode='hang'; const t0=Date.now(); r=await press(); const took=Date.now()-t0; mode='ok';
  check('(2) the /live request never answers: it stops after about 10 s and says so', none(r) && /no answer in 10 s/.test(r.msg) && took>=9500 && took<16000, {r, took});

  /* (3) freshness */
  answer=(d,i,at)=>i===1?{fetchedAt:undefined, ageMs:undefined}:{};
  r=await press(); check('(3) a leg with no read time: stops, names the leg', none(r) && /Leg 2/.test(r.msg) && /did not say when/.test(r.msg), r);
  answer=(d,i,at)=>i===0?{fetchedAt:'not a time', ageMs:1000}:{};
  r=await press(); check('(3) an invalid read time: stops', none(r) && /Leg 1/.test(r.msg) && /read again/.test(r.msg), r);
  answer=(d,i,at)=>i===2?{fetchedAt:new Date(at+60000).toISOString(), ageMs:0}:{};
  r=await press(); check('(3) a read time in the future (Worker clock): stops', none(r) && /Leg 3/.test(r.msg) && /future/.test(r.msg), r);
  answer=(d,i,at)=>i===1?{fetchedAt:new Date(at-16000).toISOString(), ageMs:16000}:{};
  r=await press(); check('(3) a price 16 s old: stops with "Leg 2: Novig price is 16 s old, read again"', none(r) && /Leg 2 \([^)]*\): Novig price is 16 s old, read again\./.test(r.msg), r);
  answer=(d,i,at)=>i===0?{fetchedAt:new Date(at-20000).toISOString(), ageMs:1000}:{};
  r=await press(); check('(3) ageMs says 1 s but fetchedAt is 20 s before the reply: the older one counts, stops', none(r) && /Leg 1/.test(r.msg) && /20 s old/.test(r.msg), r);
  answer=()=>({});

  /* (4)+(5) verified different games */
  r=await press();
  check('(4) verified different games, every leg fresh: the slip opens', r.opened.length===1 && /^https:\/\/novig\.com\/events\//.test(r.opened[0]||''), r);
  check('(5) the product of fresh single prices: 21.6% (0.6 × 0.6 × 0.6), indicative', /Product of fresh single prices: 21\.6% · indicative cost, not Novig’s parlay quote/.test(r.msg), r.msg);
  const jc=await p.evaluate(()=>{ const c=window._pkCards[document.querySelector('#pkSlips .pk-card').dataset.id]; return (c.legs.reduce((x,l)=>x*(l.fz||{}).p,1)*100).toFixed(1); });
  check('(4) and the estimated joint chance from the frozen chances ('+jc+'%)', r.msg.includes('Estimated joint chance if the legs are independent: '+jc+'%') && !/No combined chance/.test(r.msg), r.msg);
  check('(5) the fee line, and no fee estimate, no parlay EV, no BET / Worth it', r.msg.includes('Novig sets the final parlay price and fee · check the price, fee, stake and payout before placing') && !/\bEV\b|expected return|\bBET\b|Worth it|approved|\d% fee|fee of|fee is/i.test(r.msg), r.msg);
  check('(6) the /live request carries unique, mkt, period and smv for every leg', live.length===1 && live[0].every(d=>d.unique===true && d.mkt && 'period' in d && d.smv!=null && d.forOrder!==true), live[0]);
  r=await press(`legs[1].fz.p=null; return legs;`);
  check('(4) a leg with no frozen La Contadora chance: no combined chance, the product still shown', r.opened.length===1 && /No combined chance: a leg has no saved La Contadora chance/.test(r.msg) && !/Estimated joint chance/.test(r.msg) && /Product of fresh single prices/.test(r.msg), r.msg);

  /* (4) same game, same player, nested, unknown, exact opposite */
  r=await press(`legs[1].fz.id=Object.assign({}, legs[0].fz.id, {who:'Other Player'}); return legs;`);
  check('(4) two legs in the same game (same teams, same start): a warning and no combined chance', r.opened.length===1 && /Legs 1 and 2: same game/.test(r.msg) && /No combined chance: legs 1 and 2 are in the same game/.test(r.msg) && !/Estimated joint chance/.test(r.msg), r.msg);
  r=await press(`const a=legs[0].fz.id; legs[1].fz.id=Object.assign({}, a, {away:a.home, home:a.away, startISO:new Date(Date.parse(a.startISO)+80*60e3).toISOString(), who:'Other'}); return legs;`);
  check('(4) same game with the teams the other way round and 80 minutes apart: still the same game', /Legs 1 and 2: same game/.test(r.msg) && !/Estimated joint chance/.test(r.msg), r.msg);
  r=await press(`const a=legs[0].fz.id; legs[1].fz.id=Object.assign({}, a, {startISO:new Date(Date.parse(a.startISO)+100*60e3).toISOString(), who:'Other'}); return legs;`);
  check('(4) the same teams 100 minutes apart: different games (a joint chance is shown)', !/same game/.test(r.msg) && /Estimated joint chance/.test(r.msg), r.msg);
  r=await press(`const a=legs[0].fz.id; legs[1].fz.id=Object.assign({}, a, {stat:'Rebounds', mkt:a.mkt+'_x', line:8.5, startISO:a.startISO}); return legs;`);
  check('(4) the same player in two markets: "same player" warning, no combined chance', /Legs 1 and 2: same player/.test(r.msg) && /No combined chance/.test(r.msg) && !/Estimated joint chance/.test(r.msg) && r.opened.length===1, r.msg);
  r=await p.evaluate(()=>{ const keep=window.statNested; window.statNested=(a,b)=>(a==='NA'&&b==='NB')||(a==='NB'&&b==='NA'); try{ const base={sport:'NBA', kind:'prop', who:'Same Guy', period:'game', line:20.5, side:'O', away:'AAA', home:'BBB', startISO:new Date().toISOString()};
      return pkNvClassify([Object.assign({}, base, {mkt:'NA'}), Object.assign({}, base, {mkt:'NB', line:30.5})]); } finally { window.statNested=keep; } });
  check('(4) nested markets (statNested), same player, same period: a nested warning and no combined chance', r && r.indep===false && r.warn.some(t=>/one market is part of the other/.test(t)) && r.why.some(t=>/nested/.test(t)) && !r.refuse, r);
  r=await press(`legs[2].fz.id=Object.assign({}, legs[2].fz.id, {away:null, home:null, eventId:null}); return legs;`);
  check('(4) a leg whose game cannot be established: an "unknown" warning, never a combined chance', r.opened.length===1 && /cannot tell whether they are the same game/.test(r.msg) && /No combined chance/.test(r.msg) && !/Estimated joint chance/.test(r.msg), r.msg);
  r=await press(`legs[1].fz.id=Object.assign({}, legs[0].fz.id, {side:'U'}); return legs;`);
  check('(4) the exact opposite (same game, same player, market, period and line, Under against Over): refused, nothing opens', none(r) && /Legs 1 and 2 are the two sides of the same bet/.test(r.msg) && /Nothing was opened/.test(r.msg), r);
  answer=(d,i)=>i<2?{ref:'mSAME', outcome:'o-side'+i}:{};
  r=await press(`legs[0].fz.id=Object.assign({}, legs[0].fz.id, {startISO:null, eventId:null}); legs[1].fz.id=Object.assign({}, legs[0].fz.id, {side:'U'}); return legs;`);
  check('(4) review: Points 24.5 Over and Under of the same player with no start time (game unknown), one Novig market: refused', none(r) && /Legs 1 and 2 are the two sides of the same bet/.test(r.msg), r);
  r=await press(`const g={sport:'NBA', kind:'moneyline', mkt:'moneyline', period:'full', line:null, away:'AAA', home:'BBB', startISO:null, eventId:null}; legs[0].fz.id=Object.assign({}, g, {who:'AAA', side:'AAA'}); legs[1].fz.id=Object.assign({}, g, {who:'BBB', side:'BBB'}); return legs;`);
  check('(4) review: the two moneylines of one game with no start time, one Novig market: refused', none(r) && /Legs 1 and 2 are the two sides of the same bet/.test(r.msg), r);
  answer=()=>({});
  r=await p.evaluate(()=>{ const g={sport:'NBA', period:'game', away:'AAA', home:'BBB', startISO:new Date().toISOString(), line:null};
    const ml=pkNvClassify([Object.assign({}, g, {kind:'moneyline', mkt:'moneyline', who:'AAA', side:'AAA'}), Object.assign({}, g, {kind:'moneyline', mkt:'moneyline', who:'BBB', side:'BBB'})]);
    const sp=pkNvClassify([Object.assign({}, g, {kind:'spread', mkt:'spread', who:'AAA', side:'AAA', line:-3.5}), Object.assign({}, g, {kind:'spread', mkt:'spread', who:'BBB', side:'BBB', line:3.5})]);
    const tt=pkNvClassify([Object.assign({}, g, {kind:'total', mkt:'total', who:'', side:'O', line:220.5}), Object.assign({}, g, {kind:'total', mkt:'total', who:'', side:'U', line:220.5})]);
    const ok=pkNvClassify([Object.assign({}, g, {kind:'total', mkt:'total', who:'', side:'O', line:220.5}), Object.assign({}, g, {kind:'total', mkt:'total', who:'', side:'O', line:220.5, period:'1h'})]);
    const ev=pkNvClassify([Object.assign({}, g, {kind:'prop', mkt:'x', who:'A', side:'O', line:1.5, away:null, home:null, nvEvent:'E1'}), Object.assign({}, g, {kind:'prop', mkt:'x', who:'B', side:'O', line:1.5, away:null, home:null, nvEvent:'E1'})]);
    return {ml:ml.refuse, sp:sp.refuse, tt:tt.refuse, ok:ok.refuse, okW:ok.warn, ev:ev.warn}; });
  check('(4) game lines: both moneylines, both spread sides, Over and Under of the same total are refused; a total in another period is not (same game warning only)', /two sides/.test(r.ml||'') && /two sides/.test(r.sp||'') && /two sides/.test(r.tt||'') && r.ok===null && r.okW.some(t=>/same game/.test(t)), r);
  check('(4) the same Novig event id makes two legs the same game even with no team codes', r.ev.some(t=>/same game/.test(t)), r.ev);

  /* (7) and (8) */
  const logAfter=await p.evaluate(()=>localStorage.getItem('mbev.log'));
  check('(7) opening the slip wrote nothing to the Bet log, and nothing was ordered', logAfter===logBefore && orders.length===0, {same:logAfter===logBefore, orders});
  check('(8) no page errors', errs.length===0, errs);
} catch(e){ fail++; console.log('FAIL crashed: '+(e.stack||e)); } finally { await b.close(); }
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
