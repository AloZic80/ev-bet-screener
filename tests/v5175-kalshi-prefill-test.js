// node tests/v5175-kalshi-prefill-test.js [index.html] — v5.175 (owner 2026-12-12: a BettingPros link opened "Over 212.5 points" with YES picked on his screen):
// a Kalshi tap opens the exact market and side when the live quote carries its market ticker and passed the slip checks (8 points of the card both ways, not above OK up to);
// the toast says exactly what to type (market · side · Shares (the strip’s own) · Limit) and that Kalshi does not fill the amount. No ticker: the v5.20 copy-title fallback.
// Nothing is ordered: no POST, no order route. It must FAIL on v5.174 (no kalshiPrefillUrl, links open the game page) and PASS on this one.
const path=require('path'); const INDEX=path.join(__dirname,'..','index.html');
const { chromium } = require('playwright'); const fs=require('fs');
const html=fs.readFileSync(process.argv[2]||INDEX,'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+'  → '+JSON.stringify(got===undefined?null:got).slice(0,900)); };
const NOW=Date.parse('2026-11-07T18:00:00Z'), H=3600e3, iso=ms=>new Date(ms).toISOString(), DAY='2026-11-07';
const team=(ha,abbr)=>({ha,id:abbr,abbr,name:abbr,loc:abbr,nick:abbr,logo:'',rec:'',color:'333333',alt:'ffffff'});
const gi=(a,h)=>({state:'pre',startISO:iso(NOW+5*H),timeCT:'',detail:'',teams:[team('away',a),team('home',h)]});
const row=(o)=>Object.assign({name:'Miami (OH) RedHawks',team:'M-OH',game:'OHIO @ M-OH',matchup:'M-OH vs OHIO',side:'',sport:'NCAAF',market:'Moneyline',kind:'moneyline',book:'Kalshi',offeredRaw:'-108',offeredProb:0.519,fairProb:0.551,fairRaw:'',mktProb:0.551,stars:null,evModel:'market',
  gameInfo:gi('OHIO','M-OH'),src:'api:oddsapi:NCAAF',apiKey:'k1',loadedAt:iso(NOW-60e3)},o||{});
const ROWS=[row(),
  row({name:'Jaylen Brown',team:'BOS',game:'LAL @ BOS',matchup:'LAL @ BOS',sport:'NBA',kind:'prop',market:'24.5 Points',side:'U',offeredRaw:'-108',offeredProb:0.519,fairProb:0.62,mktProb:0.58,gameInfo:gi('LAL','BOS'),apiKey:'k2'}),
  row({name:'Bam Adebayo',team:'MIA',game:'MIA @ BOS',matchup:'MIA @ BOS',sport:'NBA',kind:'prop',market:'7.5 Rebounds',side:'O',book:'Novig',offeredRaw:'-233',offeredProb:0.70,fairProb:0.75,mktProb:0.72,gameInfo:gi('MIA','BOS'),apiKey:'k3'}),
  row({name:'Tyrese Maxey',team:'PHI',game:'ORL @ PHI',matchup:'ORL @ PHI',sport:'NBA',kind:'prop',market:'25.5 Points',side:'O',offeredRaw:'-108',offeredProb:0.519,fairProb:0.62,mktProb:0.58,gameInfo:gi('ORL','PHI'),apiKey:'k4'}),
  row({name:'Paolo Banchero',team:'ORL',game:'ORL @ PHI',matchup:'ORL @ PHI',sport:'NBA',kind:'prop',market:'22.5 Points',side:'O',offeredRaw:'-108',offeredProb:0.519,fairProb:0.62,mktProb:0.58,gameInfo:gi('ORL','PHI'),apiKey:'k5'}),
  row({name:'Joel Embiid',team:'PHI',game:'ORL @ PHI',matchup:'ORL @ PHI',sport:'NBA',kind:'prop',market:'27.5 Points',side:'O',offeredRaw:'-108',offeredProb:0.519,fairProb:0.62,mktProb:0.58,gameInfo:gi('ORL','PHI'),apiKey:'k6'})];
// the Worker /live answer per pick: Miami YES with a ticker; Brown NO with a ticker whose event comes from the Worker url; Bam (Novig card) Kalshi chip with a ticker;
// Maxey: Kalshi now 70¢ (> 8 points from the card's 51.9¢); Banchero: 58.5¢ (inside 8 points, above OK up to); Embiid: no ticker (fallback)
const Q={ 'M-OH':{price:0.519, title:'Miami (OH) wins', ref:'KXNCAAFGAME-26NOV07OHIOMOH-MOH', url:'https://kalshi.com/markets/kxncaafgame/x/kxncaafgame-26nov07ohiomoh'},
  'Brown':{price:0.519, title:'NO · Jaylen Brown: 25+ points', ref:'KXNBAPTS-26NOV07LALBOS-BOSJBROWN7-25', url:'https://kalshi.com/markets/kxnbapts/x/kxnbapts-26nov07lalbos'},
  'Adebayo':{price:0.70, title:'Bam Adebayo: 8+ rebounds', ref:'KXNBAREB-26NOV07MIABOS-MIABADEBAYO13-8', url:'https://kalshi.com/markets/kxnbareb/x/kxnbareb-26nov07miabos'},
  'Maxey':{price:0.70, title:'Tyrese Maxey: 26+ points', ref:'KXNBAPTS-26NOV07ORLPHI-PHITMAXEY0-26', url:'https://kalshi.com/markets/kxnbapts/x/kxnbapts-26nov07orlphi'},
  'Banchero':{price:0.585, title:'Paolo Banchero: 23+ points', ref:'KXNBAPTS-26NOV07ORLPHI-ORLPBANCHERO5-23', url:'https://kalshi.com/markets/kxnbapts/x/kxnbapts-26nov07orlphi'},
  'Embiid':{price:0.519, title:'Joel Embiid: 28+ points', url:'https://kalshi.com/markets/kxnbapts/x/kxnbapts-26nov07orlphi'} };
(async()=>{
  const b=await chromium.launch(); const ctx=await b.newContext({timezoneId:'America/Chicago',viewport:{width:1400,height:1000}}); await ctx.clock.install({time:new Date(NOW)});
  await ctx.addInitScript(([rows,d])=>{ try{ if(!sessionStorage.getItem('s')){ sessionStorage.setItem('s','1'); localStorage.clear(); localStorage.setItem('mbev.cfg',JSON.stringify({books:'Novig, Kalshi, Polymarket US',bank:'500',cfgVer:3.03})); localStorage.setItem('mbev.board',JSON.stringify({v:1,savedAt:new Date().toISOString(),slate:d,rows})); } }catch(e){}
    window._clip=[]; window._opens=[]; window._hrefs=[];
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:t=>{ window._clip.push(String(t)); return Promise.resolve(); }}});
    window.open=function(){ window._opens.push(String(arguments[0]||'')); return {closed:false, focus(){}, close(){}, location:{set href(v){ window._hrefs.push(String(v)); }}, document:{write(){}, close(){}}}; }; }, [ROWS,DAY]);
  const p=await ctx.newPage(); const errs=[], sent=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.route('**/*',r=>{ const u=r.request().url(); if(r.request().method()!=='GET' || /trade-api|\/portfolio\/orders|\/place\b/i.test(u)) sent.push(r.request().method()+' '+u);   /* reading his own orders (GET /mine/orders) is not ordering */
    if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html});
    if(/\/live\?/.test(u)){ const bets=JSON.parse(decodeURIComponent(u.split('bets=')[1])); const R={}, at=new Date(Date.now()).toISOString();
      bets.forEach(dd=>{ const id=String(dd.id), nm=id.split(':').slice(-1)[0], js=JSON.stringify(dd), key=Object.keys(Q).find(k=>js.includes(k));
        if(/kalshi/i.test(nm) && key){ const q=Q[key]; R[id]=Object.assign({ok:true, src:'kalshi', bid:q.price-0.01, ask:q.price, at, size:50}, q); } });
      return r.fulfill({contentType:'application/json',body:JSON.stringify({at:new Date(Date.now()).toISOString(),results:R})}); }
    if(/0xbeta/.test(u)) return r.fulfill({contentType:'application/json',body:'{}'}); if(/espn/.test(u)) return r.fulfill({contentType:'application/json',body:'{"events":[]}'}); return r.abort(); });
  await p.goto('http://app.test/'); await p.waitForTimeout(1500);

  // A. the link itself (pure)
  const OWNER='https://kalshi.com/markets/kxnbatotal/nba-total/kxnbatotal-26dec12orlphi?op_market_ticker=KXNBATOTAL-26DEC12ORLPHI-213&op_order_side=yes';
  const U=await p.evaluate(()=>{ if(typeof kalshiPrefillUrl!=='function') return null; const t='KXNBATOTAL-26DEC12ORLPHI-213', w='https://kalshi.com/markets/kxnbatotal/x/kxnbatotal-26dec12orlphi';
    return { owner:kalshiPrefillUrl({ref:t, title:'Over 212.5 points', seriesTitle:'NBA Total'}, 'yes'), worker:kalshiPrefillUrl({ref:t, title:'Over 212.5 points', url:w}), bare:kalshiPrefillUrl({ref:t, title:'Over 212.5 points'}),
      no:kalshiPrefillUrl({ref:t, title:'NO · Over 212.5 points', url:w}), noTk:kalshiPrefillUrl({title:'Over 212.5 points', url:w}), badTk:kalshiPrefillUrl({ref:'KXNBATOTAL', url:w}),
      otherEv:kalshiPrefillUrl({ref:'KXNBAPTS-26NOV07LALBOS-BOSJBROWN7-25', url:'https://kalshi.com/markets/kxnbapts/x/kxnbapts-26nov07lalbos'}),
      noAmt:!/amount|stake|shares|count/i.test(kalshiPrefillUrl({ref:t, url:w})) }; });
  check('the owner’s example, exact (market KXNBATOTAL-26DEC12ORLPHI-213, YES, series title NBA Total)', U && U.owner===OWNER, U&&U.owner);
  check('from the Worker’s own page url (slug x, as the Worker gives it today)', U && U.worker==='https://kalshi.com/markets/kxnbatotal/x/kxnbatotal-26dec12orlphi?op_market_ticker=KXNBATOTAL-26DEC12ORLPHI-213&op_order_side=yes' && U.bare===U.worker, U);
  check('a NO quote (“NO · ” title) gives op_order_side=no', U && /&op_order_side=no$/.test(U.no) && U.no.indexOf('op_market_ticker=KXNBATOTAL-26DEC12ORLPHI-213')>0, U&&U.no);
  check('no market ticker (or not a market ticker) = no prefilled link', U && U.noTk==='' && U.badTk==='', U);
  check('a prop ticker with more parts takes its event from the Worker url (kxnbapts-26nov07lalbos)', U && U.otherEv==='https://kalshi.com/markets/kxnbapts/x/kxnbapts-26nov07lalbos?op_market_ticker=KXNBAPTS-26NOV07LALBOS-BOSJBROWN7-25&op_order_side=yes', U&&U.otherEv);
  check('the link carries no amount', U && U.noAmt, U);
  const G=await p.evaluate(()=>{ if(typeof kalshiPrefillFor!=='function') return null; const r={book:'Kalshi', kind:'moneyline', name:'A', team:'A', side:'', market:'Moneyline', offeredProb:0.50, fairProb:0.56, mktProb:0.55, stake:5};
    const q=p=>({ok:true, src:'kalshi', price:p, title:'A wins', ref:'KXA-26NOV07AB-A', url:'https://kalshi.com/markets/kxa/x/kxa-26nov07ab'}), lim=jvMax(r);
    return { lim, ok:!!kalshiPrefillFor(r, q(0.50)), far:kalshiPrefillFor(r, q(0.585))===''&&kalshiPrefillFor(r, q(0.415))==='', near:!!kalshiPrefillFor(r, q(0.43)), over:kalshiPrefillFor(r, q(lim+0.005))==='', notOk:kalshiPrefillFor(r, Object.assign(q(0.5),{ok:false}))==='',
      sideMismatch:kalshiPrefillFor(r, Object.assign(q(0.5),{title:'NO · A wins'}))==='', draw:kalshiPrefillFor(Object.assign({},r,{name:'Draw'}), q(0.5))==='' }; });
  check('the checks: price within 8 points and under OK up to = prefilled; >8 points either way, above OK up to, no answer, the other side, a Draw = not prefilled', G && G.ok && G.far && G.near && G.over && G.notOk && G.sideMismatch && G.draw, G);
  const M=await p.evaluate(()=>typeof kalshiPrefillMsg==='function'?kalshiPrefillMsg({name:'Over 212.5 points', side:'YES', shares:9, lim:51}):null);
  check('the toast words: market · YES · Shares N · Limit X¢, and Kalshi does not fill the amount', M==='Kalshi: Over 212.5 points · YES · Shares 9 · Limit 51¢. Kalshi does not fill the amount: type the shares.', M);

  // B. on the board
  const findCard=async(nm)=>{ await p.evaluate(()=>{ const d=document.getElementById('naDrawer'); if(d) d.open=true; }) /* v5.168: the Board lists only APPROVED cards; the rest wait in the closed Not approved drawer, and a click needs it open */; for(const m of ['safe','volado','boring','tranqui','parejo','dado','lucky','hail','machin']){ const has=await p.evaluate(n=>!![...document.querySelectorAll('#placeCards .sc-card')].find(x=>x.textContent.includes(n)),nm); if(has) return true; await p.evaluate(mm=>{ try{ setMode(mm); }catch(e){} }, m); await p.waitForTimeout(250); } return p.evaluate(n=>!![...document.querySelectorAll('#placeCards .sc-card')].find(x=>x.textContent.includes(n)),nm); };
  const reset=()=>p.evaluate(()=>{ window._clip.length=0; window._opens.length=0; window._hrefs.length=0; const t=document.getElementById('kalToast'); if(t) t.hidden=true; });
  const tag=(nm,sel,k)=>p.evaluate(([n,s,kk])=>{ const c=[...document.querySelectorAll('#placeCards .sc-card')].find(x=>x.textContent.includes(n)); const e=c&&c.querySelector(s); if(e) e.setAttribute('data-t5175',kk); return e?{text:e.textContent.trim().slice(0,60), title:e.getAttribute('title')||''}:null; },[nm,sel,k]);
  const state=()=>p.evaluate(()=>{ const t=document.getElementById('kalToast'); return {clip:window._clip.slice(), hrefs:window._hrefs.slice(), toast:t&&!t.hidden?t.textContent:''}; });
  const strip=nm=>p.evaluate(n=>{ const r=lastRows.find(x=>x.name===n), mx=maxPriceFor(okProbR(r),r.book,cfgRead().eMin), k=kalshiHow(r,+r.stake,r.offeredProb,mx); return k?{btn:k.btn,lim:k.lim,shares:k.shares,stake:+r.stake}:null; },nm);
  const tap=async(nm,sel,k)=>{ await reset(); const t=await tag(nm,sel,k); if(t) await p.click('[data-t5175="'+k+'"]'); await p.waitForTimeout(800); return {t, S:await state()}; };
  const sh=n=>Math.abs(n-Math.round(n))<1e-9?String(Math.round(n)):n.toFixed(2);

  check('Miami card found', await findCard('M-OH'));
  const sM=await strip('M-OH'); check('Miami: the strip (YES, shares, limit)', !!sM && sM.btn==='YES' && sM.lim>0 && sM.shares>0, sM);
  let T=await tap('M-OH','.pp-open','m1');
  check('tap open slip: the exact market opens with YES picked', T.S.hrefs.length===1 && T.S.hrefs[0]==='https://kalshi.com/markets/kxncaafgame/x/kxncaafgame-26nov07ohiomoh?op_market_ticker=KXNCAAFGAME-26NOV07OHIOMOH-MOH&op_order_side=yes', T.S.hrefs);
  check('nothing copied; the toast says what to type with the strip’s Shares and Limit', T.S.clip.length===0 && sM && T.S.toast==='Kalshi: Miami (OH) wins · YES · Shares '+sh(sM.shares)+' · Limit '+sM.lim+'¢. Kalshi does not fill the amount: type the shares.', T.S);
  const hv=await p.evaluate(()=>{ const r=lastRows.find(x=>x.name==='M-OH'); const before=kalshiOpenTitle(r); r._openQ={ok:true, src:'kalshi', price:0.519, title:'Miami (OH) wins', ref:'KXNCAAFGAME-26NOV07OHIOMOH-MOH', url:'https://kalshi.com/markets/kxncaafgame/x/kxncaafgame-26nov07ohiomoh', at:new Date().toISOString()}; const after=kalshiOpenTitle(r); delete r._openQ; return {before, after}; });
  check('the hover: with a live quote known it says the market opens with YES picked and the shares to type; without one, the game page as before', /^Opens this market on Kalshi with YES picked · type Shares [\d.]+ · limit \d+¢$/.test(hv.after) && /^Opens the game on Kalshi/.test(hv.before), hv);
  T=await tap('M-OH','.sc-price','m2');
  check('the price box: same market link and toast', T.S.hrefs[0]===('https://kalshi.com/markets/kxncaafgame/x/kxncaafgame-26nov07ohiomoh?op_market_ticker=KXNCAAFGAME-26NOV07OHIOMOH-MOH&op_order_side=yes') && /· YES · Shares /.test(T.S.toast), T.S);

  check('Brown (Under) card found', await findCard('Jaylen Brown'));
  const sB=await strip('Jaylen Brown'); T=await tap('Jaylen Brown','.pp-open','b1');
  check('NO side: the market opens with NO picked (event from the Worker url)', T.S.hrefs[0]==='https://kalshi.com/markets/kxnbapts/x/kxnbapts-26nov07lalbos?op_market_ticker=KXNBAPTS-26NOV07LALBOS-BOSJBROWN7-25&op_order_side=no', T.S.hrefs);
  check('NO side: the toast says NO (no “NO · ” in the name), Shares and Limit as the strip', sB && sB.btn==='NO' && T.S.toast==='Kalshi: Jaylen Brown: 25+ points · NO · Shares '+sh(sB.shares)+' · Limit '+sB.lim+'¢. Kalshi does not fill the amount: type the shares.' && T.S.clip.length===0, {t:T.S.toast, sB});

  check('Maxey card found', await findCard('Tyrese Maxey'));
  T=await tap('Tyrese Maxey','.pp-open','x1');
  check('Kalshi price more than 8 points from the card: no prefill (the home page, as today)', T.S.hrefs.length===1 && !/op_market_ticker/.test(T.S.hrefs[0]), T.S);
  check('Banchero card found', await findCard('Paolo Banchero'));
  T=await tap('Paolo Banchero','.pp-open','x2');
  check('Kalshi price above OK up to: no prefill (as today)', T.S.hrefs.length===1 && !/op_market_ticker/.test(T.S.hrefs[0]), T.S);
  check('Embiid card found', await findCard('Joel Embiid'));
  T=await tap('Joel Embiid','.pp-open','x3');
  check('no market ticker: the game page and the copied title (v5.20 fallback)', T.S.hrefs[0]==='https://kalshi.com/markets/kxnbapts/x/kxnbapts-26nov07orlphi' && T.S.clip[0]==='Joel Embiid: 28+ points' && /^Copied “Joel Embiid: 28\+ points”/.test(T.S.toast), T.S);

  check('Bam Adebayo (Novig) card found', await findCard('Bam Adebayo'));
  await p.evaluate(()=>{ const c=[...document.querySelectorAll('#placeCards .sc-card')].find(x=>x.textContent.includes('Bam Adebayo')); const btn=c&&c.querySelector('.sc-alt-chk'); if(btn) btn.click(); }); await p.waitForTimeout(900);
  const chip=await p.evaluate(()=>{ const c=[...document.querySelectorAll('#placeCards .sc-card')].find(x=>x.textContent.includes('Bam Adebayo')); if(!c) return null;
    const k=[...c.querySelectorAll('.sc-alts a.sc-alt')].find(x=>/kalshi\.com/.test(x.getAttribute('href')||'')); if(!k) return {none:true}; k.setAttribute('data-t5175','c1'); const d=k.closest('details.sc-why'); if(d) d.open=true; return {href:k.getAttribute('href'), title:k.getAttribute('title')}; });
  check('the Kalshi also-at chip links the market with YES picked', !!chip && chip.href==='https://kalshi.com/markets/kxnbareb/x/kxnbareb-26nov07miabos?op_market_ticker=KXNBAREB-26NOV07MIABOS-MIABADEBAYO13-8&op_order_side=yes' && /Opens this Kalshi market with YES picked/.test(chip.title), chip);
  if(chip && chip.href){ await reset(); await p.click('[data-t5175="c1"]'); await p.waitForTimeout(700); const S=await state();
    check('tap the chip: nothing copied, the toast says Bam Adebayo: 8+ rebounds · YES · Shares … · Limit …', S.clip.length===0 && /^Kalshi: Bam Adebayo: 8\+ rebounds · YES · Shares [\d.]+ · Limit \d+¢\. Kalshi does not fill the amount: type the shares\.$/.test(S.toast), S); }
  else check('chip tapped', false, chip);

  // C. a phone: the price box is a real link (slipLinkFor) and the bottom bar link (slipReady) is the prefilled market; tapping it shows the toast and copies nothing
  const PH=await p.evaluate(()=>{ Object.defineProperty(navigator,'userAgent',{configurable:true,get:()=>'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'});
    const r=lastRows.find(x=>x.name==='M-OH'), q={ok:true, src:'kalshi', price:0.519, title:'Miami (OH) wins', ref:'KXNCAAFGAME-26NOV07OHIOMOH-MOH', url:'https://kalshi.com/markets/kxncaafgame/x/kxncaafgame-26nov07ohiomoh', at:new Date().toISOString()};
    r._openQ=q; const hl=slipLinkFor(r, +r.stake), far=slipLinkFor(Object.assign({}, r, {_openQ:Object.assign({}, q, {price:0.62})}), +r.stake);
    const ki=kalshiCopyInfo(r, q, r.offeredProb, null, r); ki.pre=kalshiIsPrefill(hl); slipReady(hl, 'kalshi', null, ki);
    const a=document.querySelector('#slipGo a.slip-go-a'); window._clip.length=0; const t=document.getElementById('kalToast'); if(t) t.hidden=true;
    if(a){ a.addEventListener('click', e=>e.preventDefault(), {once:true}); a.click(); }
    const t2=document.getElementById('kalToast'); delete r._openQ;
    return {hl, far, barHref:a&&a.getAttribute('href'), barTitle:a&&a.getAttribute('title'), clip:window._clip.slice(), toast:t2&&!t2.hidden?t2.textContent:''}; });
  check('phone: the price box link is the market with YES picked; a price over 8 points away gives no ready link (the tap checks first, as today)', PH.hl==='https://kalshi.com/markets/kxncaafgame/x/kxncaafgame-26nov07ohiomoh?op_market_ticker=KXNCAAFGAME-26NOV07OHIOMOH-MOH&op_order_side=yes' && PH.far===null, PH);
  check('phone bar: the same link, its hover says type the shares; the tap copies nothing and the toast says Shares and Limit', PH.barHref===PH.hl && /type the shares/.test(PH.barTitle||'') && PH.clip.length===0 && /^Kalshi: Miami \(OH\) wins · YES · Shares [\d.]+ · Limit \d+¢\./.test(PH.toast), PH);

  check('nothing ordered: no POST and no order route was called', sent.length===0, sent);
  check('no page errors', !errs.length, errs);
  console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail?1:0);
})();
