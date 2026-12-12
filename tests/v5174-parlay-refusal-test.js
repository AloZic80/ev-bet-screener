// node tests/v5174-parlay-refusal-test.js — v5.174 (owner 2026-12-12: "make it more friendly"): every refusal of the Novig slip and of a one-leg Novig link says what to do next
// in one short sentence (e.g. "Tulsa isn’t at Novig right now: use Next best, or add it at Novig by hand."), before "Nothing was opened.". The v5.173 checks stay exactly.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const now=Date.now(), H=3600e3, iso=ms=>new Date(ms).toISOString(), day=new Date(now).toLocaleDateString('en-CA',{timeZone:'America/Chicago'});
const gi=(h,a,b)=>({state:'pre',startISO:iso(now+h*H),timeCT:'',detail:'',teams:[{ha:'away',abbr:a},{ha:'home',abbr:b}]});
const prop=(name,a,b,h,p,q,book)=>({name,team:a,game:a+' @ '+b,matchup:a+' @ '+b,side:'O',sport:'NBA',market:'24.5 Points',kind:'prop',book:book||'Novig',offeredRaw:String(Math.round(-100*q/(1-q))),offeredProb:q,
  fairProb:p,fairRaw:'-150',mktProb:p,stars:3,evModel:'projection',projValue:27,gameInfo:gi(h,a,b),src:'api:NBA:props',apiKey:name});
const BOARD=[prop('Nv One','AAA','BBB',20,0.69,0.60),prop('Nv Two','CCC','DDD',21,0.68,0.60),prop('Nv Three','EEE','FFF',22,0.68,0.60),prop('Nv Four','GGG','HHH',23,0.67,0.60)];   /* v5.174 review: edges the Board approves alone (one leg links need it) */
const NEXT=/ (Use Next best below, or add it at Novig by hand|Add it at Novig by hand, or tick another pick below|Press it again for a fresh price(, or use Next best below)?|Load the board again, then press it again|Try again in a moment|Remove that leg, or check it at Novig by hand|Remove one of them|Tick 2 to 20 picks, then press it again|Tick it again below|Build this slip by hand at Novig|This leg alone is not a bet the Board approves: use it inside the parlay only|Add it at Novig by hand|remove one)\. Nothing was opened\./;
(async()=>{ const b=await chromium.launch(); const errs=[]; try{
  const ctx=await b.newContext({timezoneId:'America/Chicago', viewport:{width:1280,height:1000}});
  await ctx.addInitScript(([rows,d])=>{ try{ if(sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded','1'); localStorage.clear();
    localStorage.setItem('mbev.board',JSON.stringify({v:1,savedAt:new Date().toISOString(),slate:d,rows})); }catch(e){} }, [BOARD,day]);
  const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(e.message));
  let answer=()=>({}), mode='ok';
  await p.route('**/*',r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html});
    if(/api\.0xbeta\.dev/.test(u)){ const U=new URL(u);
      if(U.pathname==='/live'){ if(mode==='500') return r.fulfill({status:500,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{}'});
        let bets=[]; try{ bets=JSON.parse(U.searchParams.get('bets')||'[]'); }catch(e){} const R={}; bets.forEach((d,i)=>{ R[d.id]=Object.assign({fetchedAt:new Date().toISOString(), ageMs:0}, answer(d,i)); });
        return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({at:new Date(Date.now()+5).toISOString(), results:R})}); }
      return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{}'}); }
    if(/espn\.com.*scoreboard/.test(u)) return r.fulfill({contentType:'application/json',body:'{"events":[]}'}); return r.abort(); });
  await p.goto('http://app.test/'); await p.waitForTimeout(1300);
  await p.evaluate(()=>{ window.open=function(u){ return {location:{href:u}, closed:false, close(){ this.closed=true; }, focus(){}}; }; });
  await p.click('.tab[data-view="v-parlay"]'); await p.waitForTimeout(400);
  await p.click('#pkApp button[data-v="Novig"]'); await p.waitForTimeout(300);
  await p.evaluate(()=>{ pkState.minPC=0.05; pkState.goodOnly=false; const L=pkLegs(window._pkRows||[]); pkState.mine=L.filter(l=>/^Nv (One|Two|Three)$/.test(l.name)).map(l=>l.key); renderParlays(); });
  const ok=d=>({ok:true, src:'novig', price:0.60, ref:'m-'+d.name, outcome:'out-'+d.name.replace(/\s/g,'')});
  /* run the slip (or one leg) on a changed copy of the entry's legs; the entry itself is put back */
  const run=(prep, leg)=>p.evaluate(async([prep,leg])=>{ const c=window._pkCards.mine, keep=c.legs; let legs=keep.map(l=>Object.assign({}, l, {r:Object.assign({}, l.r), fz:l.fz?Object.assign({}, l.fz, {id:l.fz.id?Object.assign({}, l.fz.id):l.fz.id}):l.fz}));
    legs=(new Function('legs', prep||'return legs;'))(legs); c.legs=legs; try{ if(leg!=null) await pkNovigLeg('mine', leg, document.querySelectorAll('#pkMine .pk-nv-leg')[0]); else await pkNovigSlip('mine', document.querySelector('#pkMine .pk-nv-slip')); }finally{ c.legs=keep; }
    const m=document.querySelector('#pkMine .pk-nv-msg'); return m?m.textContent:''; }, [prep, leg]);
  const cases=[];
  answer=ok;
  cases.push(['slip: 1 leg (Novig takes 2 to 20)', await run('return legs.slice(0,1);')]);
  cases.push(['slip: a leg not at Novig', await run('legs[1].r.book="Kalshi"; return legs;')]);
  cases.push(['slip: a leg with no saved card price', await run('legs[1].fz.price=null; legs[1].r.offeredProb=undefined; return legs;')]);
  cases.push(['slip: a market not in the table', await run('legs[2].fz.id.mkt=null; return legs;')]);
  mode='500'; cases.push(['slip: Novig could not be asked (HTTP 500)', await run()]); mode='ok';
  answer=(d,i)=>i===1?{ok:false, note:'Novig: no market at your line'}:ok(d); const miss=await run(); cases.push(['slip: Novig did not find a leg', miss]);
  answer=(d,i)=>i===0?{ok:false, outcome:'o1', note:'no price'}:ok(d); cases.push(['slip: no price for a leg', await run()]);
  answer=(d,i)=>i===2?Object.assign(ok(d),{fetchedAt:new Date(Date.now()-20000).toISOString(), ageMs:20000}):ok(d); cases.push(['slip: an old price', await run()]);
  answer=(d,i)=>i===1?Object.assign(ok(d),{price:0.70}):ok(d); cases.push(['slip: a price 10 points from the card', await run()]);
  answer=(d,i)=>Object.assign(ok(d),{outcome:'same'}); cases.push(['slip: two legs on the same Novig outcome', await run()]);
  answer=(d,i)=>Object.assign(ok(d),{ref:'one-market', outcome:'o'+i}); cases.push(['slip: two legs in one Novig market', await run()]);
  answer=ok; cases.push(['slip: the exact opposite of another leg', await run('legs[1].fz.id=Object.assign({}, legs[0].fz.id, {side:"U"}); return legs;')]);
  const A=await p.evaluate(()=>window._pkCards.mine.legs.findIndex(l=>scApproved(l.r)));   /* v5.174 review: a leg alone opens only when the Board approves it, so the one-leg checks below use an approved leg */
  check('(review) at least one leg of the entry is approved on the Board', A>=0, A);
  cases.push(['one leg: no longer in the entry', await run(null, 9)]);
  cases.push(['one leg: not approved by the Board alone (review)', await run('legs['+A+'].r.pass=false; return legs;', A)]);
  cases.push(['one leg: not at Novig', await run('legs['+A+'].r.book="Kalshi"; return legs;', A)]);
  cases.push(['one leg: no saved card price', await run('legs['+A+'].fz.price=null; return legs;', A)]);
  mode='500'; cases.push(['one leg: Novig could not be asked', await run(null, A)]); mode='ok';
  answer=()=>({ok:false, note:'Novig: no market at your line'}); cases.push(['one leg: Novig did not find it', await run(null, A)]);
  answer=d=>Object.assign(ok(d),{fetchedAt:new Date(Date.now()-20000).toISOString(), ageMs:20000}); cases.push(['one leg: an old price', await run(null, A)]);
  answer=d=>Object.assign(ok(d),{price:0.70}); cases.push(['one leg: a price 10 points from the card', await run(null, A)]);
  for(const [n,m] of cases) check(n+': refused, and it says what to do next in one short sentence before "Nothing was opened."', NEXT.test(m) && (m.match(/Nothing was opened\./g)||[]).length===1, m);
  check('the owner’s example: "<leg> isn’t at Novig right now … use Next best, or add it at Novig by hand"', /Leg 2 \(Nv Two, [^)]*\) isn’t at Novig right now: .*Use Next best below, or add it at Novig by hand\./.test(miss), miss);
  check('no page errors', !errs.length, errs);
} catch(e){ check('ran without an exception', false, String(e&&e.stack||e)); }
  console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail?1:0); })();
