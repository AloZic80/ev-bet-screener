// node tests/v5172-novig-parlay-slip-test.js — v5.172 (owner 2026-12-10: "Work an a Slip Filled for Novig. So it can Pre-fill and i will bet on it. Remember that those are the Most Likely to win,
// which are bets that alone i wouldnt bet, but yes in a parlay. No autobet, just prefilled.").
// A Parlays-tab slip built for Novig (every leg a Novig row) gets "Open filled Novig slip". On press: ONE /live request for every leg (each described by liveDesc(rowAsBet(row)) plus unique:true);
// a leg with no outcome id, or a live price more than SLIP_GUARD from the card's, opens nothing and names the leg. All good: Novig's parlay link (novig.com/events/<id>,<id>/novig) opens,
// ids in leg order, no amount (Novig prices a parlay itself). Nothing is ordered: no request to /autobet or any order route. The button is not on a slip for another app.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const now=Date.now(), H=3600e3, iso=ms=>new Date(ms).toISOString(), day=new Date(now).toLocaleDateString('en-CA',{timeZone:'America/Chicago'});
const gi=(h,a,b)=>({state:'pre',startISO:iso(now+h*H),timeCT:'',detail:'',teams:[{ha:'away',abbr:a},{ha:'home',abbr:b}]});
const prop=(name,a,b,h,p,q,book)=>({name,team:a,game:a+' @ '+b,matchup:a+' @ '+b,side:'O',sport:'NBA',market:'24.5 Points',kind:'prop',book:book||'Novig',offeredRaw:String(Math.round(-100*q/(1-q))),offeredProb:q,
  fairProb:p,fairRaw:'-150',mktProb:p,stars:3,evModel:'projection',projValue:27,gameInfo:gi(h,a,b),src:'api:NBA:props',apiKey:name});
const BOARD=[prop('Nv One','AAA','BBB',20,0.70,0.60),prop('Nv Two','CCC','DDD',21,0.69,0.60),prop('Nv Three','EEE','FFF',22,0.68,0.60),prop('Nv Four','GGG','HHH',23,0.67,0.60),
  prop('Ks One','III','JJJ',24,0.70,0.60,'Kalshi'),prop('Ks Two','KKK','LLL',25,0.69,0.60,'Kalshi'),prop('Ks Three','MMM','NNN',26,0.68,0.60,'Kalshi')];
(async()=>{ const b=await chromium.launch(); const errs=[]; try{
  /* the parlay link itself, in the page */
  const ctx0=await b.newContext(); const p0=await ctx0.newPage(); await p0.route('**/*',r=>r.request().url().startsWith('http://app.test/')?r.fulfill({contentType:'text/html',body:html}):r.abort());
  await p0.goto('http://app.test/'); await p0.waitForTimeout(800);
  const L=await p0.evaluate(()=>{ const ids=n=>Array.from({length:n},(_,i)=>'o'+(i+1)); const f=typeof novigParlayUrl==='function'?novigParlayUrl:()=>'missing';
    return {two:f(ids(2),false), three:f(ids(3),false), twenty:f(ids(20),false), one:f(ids(1),false), twentyOne:f(ids(21),false), phone2:f(ids(2),true), enc:f(['a/b','c d?'],false), bad:f(null,false), empty:f(['a',''],false)}; });
  check('link, 2 legs (computer): https://novig.com/events/o1,o2/novig', L.two==='https://novig.com/events/o1,o2/novig', L.two);
  check('link, 3 legs: ids joined by raw commas, no amount', L.three==='https://novig.com/events/o1,o2,o3/novig', L.three);
  check('link, 20 legs: allowed', L.twenty==='https://novig.com/events/'+Array.from({length:20},(_,i)=>'o'+(i+1)).join(',')+'/novig', L.twenty);
  check('link: 1 leg and 21 legs give null (Novig takes 2 to 20)', L.one===null && L.twentyOne===null, {one:L.one, t:L.twentyOne});
  check('link, phone: novigapp://events/o1,o2/novig', L.phone2==='novigapp://events/o1,o2/novig', L.phone2);
  check('link: each id is encoded (a/b → a%2Fb, "c d?" → c%20d%3F), the commas between them stay raw', L.enc==='https://novig.com/events/a%2Fb,c%20d%3F/novig', L.enc);
  check('link: no list or an empty id gives null', L.bad===null && L.empty===null, {bad:L.bad, empty:L.empty});
  await ctx0.close();

  /* the button on the Parlays tab */
  const ctx=await b.newContext({timezoneId:'America/Chicago', viewport:{width:1400,height:1100}});
  await ctx.addInitScript(([rows,d])=>{ try{ if(sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded','1'); localStorage.clear();
    localStorage.setItem('mbev.board',JSON.stringify({v:1,savedAt:new Date().toISOString(),slate:d,rows})); }catch(e){} }, [BOARD,day]);
  const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(e.message));
  const live=[], orders=[]; let answer=()=>({});
  await p.route('**/*',r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html});
    if(/api\.0xbeta\.dev/.test(u)){ const U=new URL(u);
      if(/autobet|\/order|\/place|\/mine\/(novig|kalshi|poly)/i.test(U.pathname) && !/\/mine\/fills|\/mine\/orders$/.test(U.pathname)) orders.push(U.pathname);
      if(U.pathname==='/live'){ let bets=[]; try{ bets=JSON.parse(U.searchParams.get('bets')||'[]'); }catch(e){} live.push(bets); const R={}; bets.forEach((d,i)=>{ R[d.id]=Object.assign({fetchedAt:new Date().toISOString(), ageMs:0}, answer(d,i)); });   /* v5.173: the Worker now says when it read each leg (a slip with no read time is refused) */
        return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({at:new Date(Date.now()+5).toISOString(), results:R})}); }
      return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{}'}); }
    if(/espn\.com.*scoreboard/.test(u)) return r.fulfill({contentType:'application/json',body:'{"events":[]}'}); return r.abort(); });
  await p.goto('http://app.test/'); await p.waitForTimeout(1300);
  await p.evaluate(()=>{ window._opened=[]; window.open=function(u,n){ const w={location:{href:u}, closed:false, close(){ this.closed=true; }, focus(){}}; window._opened.push({w, name:n}); return w; }; });
  await p.click('.tab[data-view="v-parlay"]'); await p.waitForTimeout(500);
  await p.click('#pkApp button[data-v="Novig"]'); await p.waitForTimeout(300);
  await p.click('.pk-slipn[data-n="3"]'); await p.waitForTimeout(300);
  const card=await p.evaluate(()=>{ const c=document.querySelector('#pkSlips .pk-card'); if(!c) return null; const bt=c.querySelector('.pk-nv-slip'); return {id:c.dataset.id, legs:(window._pkCards[c.dataset.id]||{legs:[]}).legs.map(l=>l.name), btn:bt?bt.textContent.trim():null, inAct:!!(bt&&bt.closest('.pk-act')), calm:(c.querySelector('.pk-nv-calm')||{}).textContent||''}; });
  check('a Novig slip card has "Open filled Novig slip" in its button row', card && card.btn==='Open filled Novig slip' && card.inAct && card.legs.length===3, card);
  check('the calm words under it', card && card.calm==='Novig prices a parlay itself. Check the price on the slip before you place. Nothing is placed for you.', card&&card.calm);
  const press=async()=>{ live.length=0; await p.evaluate(()=>{ window._opened=[]; }); await p.click('#pkSlips .pk-card .pk-nv-slip'); await p.waitForTimeout(700);
    return p.evaluate(()=>({opened:window._opened.map(o=>o.w.closed?'closed':o.w.location.href), msg:(document.querySelector('#pkSlips .pk-card .pk-nv-msg')||{}).textContent||'', legs:window._pkCards[document.querySelector('#pkSlips .pk-card').dataset.id].legs.map(l=>({name:l.name, q:l.r.offeredProb}))})); };
  /* a leg with no outcome id */
  answer=(d,i)=>i===1?{ok:false, note:'Novig: no market at your line'}:{ok:true, src:'novig', price:0.60, ref:'m'+i, outcome:'out-'+d.name.replace(/\s/g,'')};
  let r=await press();
  check('a leg with no outcome id: nothing opens (the side window is closed again)', r.opened.every(x=>x==='closed'), r);
  check('… and the card names that leg and why, in plain words', new RegExp('Leg 2').test(r.msg) && r.msg.includes(r.legs[1].name) && /no market at your line|did not find/i.test(r.msg) && /Nothing was opened/.test(r.msg), r.msg);
  check('ONE /live request for every leg, each with unique:true and the leg\'s own description', live.length===1 && live[0].length===3 && live[0].every(d=>d.unique===true && d.book==='novig' && d.kind==='prop' && d.stat==='Points' && d.line===24.5) && live[0].map(d=>d.name).join()===r.legs.map(l=>l.name).join(), live);
  /* a leg 9 points away */
  answer=(d,i)=>({ok:true, src:'novig', price:i===2?0.69:0.60, ref:'m'+i, outcome:'out-'+d.name.replace(/\s/g,'')});
  r=await press();
  check('a leg whose price is 9 points from the card: nothing opens, the leg is named with both prices', r.opened.every(x=>x==='closed') && /Leg 3/.test(r.msg) && r.msg.includes(r.legs[2].name) && /69\.0%/.test(r.msg) && /60\.0%/.test(r.msg), r);
  answer=(d,i)=>({ok:true, src:'novig', price:i===0?0.51:0.60, ref:'m'+i, outcome:'out-'+d.name.replace(/\s/g,'')});
  r=await press();
  check('the check is two-sided: 9 points lower also opens nothing', r.opened.every(x=>x==='closed') && /Leg 1/.test(r.msg), r);
  /* all good */
  answer=(d,i)=>({ok:true, src:'novig', price:0.60+(i?0.03:-0.03), ref:'m'+i, outcome:'out-'+d.name.replace(/\s/g,'')});
  r=await press();
  const want='https://novig.com/events/'+r.legs.map(l=>'out-'+l.name.replace(/\s/g,'')).join(',')+'/novig';
  check('all legs good: the Novig parlay link opens in the side window, ids in leg order, no amount', r.opened.length===1 && r.opened[0]===want, {r, want});
  check('… and the card says it is open, with nothing placed', /Novig slip is open/.test(r.msg) && /Nothing is placed/.test(r.msg), r.msg);
  check('no request to /autobet or any order route', orders.length===0, orders);
  /* the stake and the ranking are unchanged by the button */
  const same=await p.evaluate(()=>{ const c=document.querySelector('#pkSlips .pk-card'), i=c.querySelector('.pk-stake'); return {box:!!i, stake:i?i.value:null, ev:c.querySelector('.pk-ev').textContent}; });
  /* v5.174 (owner, agreed): a Novig parlay has no suggested stake (Novig's parlay fee is not known): the box stays empty for his own amount */
  check('the card keeps its stake box (empty: his own amount, v5.174) and expected return (the link carries no amount)', same.box && same.stake==='' && /expected return/.test(same.ev) && !/\/\d+(\.\d+)?$/.test(r.opened[0]||''), same);
  /* fewer than 2 legs */
  const two=await p.evaluate(async()=>{ const id=document.querySelector('#pkSlips .pk-card').dataset.id, c=window._pkCards[id], keep=c.legs; c.legs=keep.slice(0,1); window._opened=[];
    await pkNovigSlip(id, document.querySelector('#pkSlips .pk-card .pk-nv-slip')); c.legs=keep; return {opened:window._opened.map(o=>o.w.closed?'closed':o.w.location.href), msg:document.querySelector('#pkSlips .pk-card .pk-nv-msg').textContent}; });
  check('fewer than 2 legs: nothing opens and it says so', two.opened.every(x=>x==='closed') && /2 to 20 legs|at least 2/.test(two.msg), two);
  /* phone: the link waits in the bottom bar as a real link (iOS hands it to the Novig app) */
  const ph=await p.evaluate(async()=>{ const ua=Object.getOwnPropertyDescriptor(Navigator.prototype,'userAgent'); Object.defineProperty(navigator,'userAgent',{get:()=>'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', configurable:true});
    try{ window._opened=[]; const id=document.querySelector('#pkSlips .pk-card').dataset.id; await pkNovigSlip(id, document.querySelector('#pkSlips .pk-card .pk-nv-slip')); const a=document.querySelector('#slipGo .slip-go-a'), w=document.querySelector('#slipGo .slip-go-w');
      return {opened:window._opened.length, app:a?a.getAttribute('href'):null, web:w?w.getAttribute('href'):null}; } finally { delete navigator.userAgent; } });
  check('phone: no window; the bottom bar holds novigapp://events/<ids>/novig and the website link', ph.opened===0 && /^novigapp:\/\/events\/out-[^/]+,out-[^/]+,out-[^/]+\/novig$/.test(ph.app||'') && /^https:\/\/novig\.com\/events\//.test(ph.web||''), ph);
  /* another app: no button */
  await p.click('#pkApp button[data-v="Kalshi"]'); await p.waitForTimeout(300); await p.click('.pk-slipn[data-n="3"]'); await p.waitForTimeout(300);
  const ks=await p.evaluate(()=>({cards:document.querySelectorAll('#pkSlips .pk-card').length, btn:document.querySelectorAll('.pk-nv-slip').length}));
  check('a slip for another app (Kalshi) has no Novig button', ks.cards>=1 && ks.btn===0, ks);
  check('no page errors', errs.length===0, errs);
} catch(e){ fail++; console.log('FAIL crashed: '+(e.stack||e)); } finally { await b.close(); }
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
