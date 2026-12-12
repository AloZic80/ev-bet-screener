// node tests/v5174-parlay-nextbest-test.js — v5.174 (owner 2026-12-12, agreed): when the Novig slip refuses a leg because it is not at Novig, has no price or its price is old,
// it shows "Leg N (<pick>) isn’t at Novig. Next best: <pick>, <chance>. [Use it]". Next best = the highest frozen La Contadora chance in the current picks list that is not already in
// the entry, is not the opposite of a leg, and is at Novig now, preferring a different game from the other legs. It never swaps by itself: one press swaps it into Your entry,
// re-checks every leg the same way and then opens the slip.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const now=Date.now(), H=3600e3, iso=ms=>new Date(ms).toISOString(), day=new Date(now).toLocaleDateString('en-CA',{timeZone:'America/Chicago'});
const gi=(h,a,b)=>({state:'pre',startISO:iso(now+h*H),timeCT:'',detail:'',teams:[{ha:'away',abbr:a},{ha:'home',abbr:b}]});
const prop=(name,a,b,h,p,q,book,side)=>({name,team:a,game:a+' @ '+b,matchup:a+' @ '+b,side:side||'O',sport:'NBA',market:'24.5 Points',kind:'prop',book:book||'Novig',offeredRaw:String(Math.round(-100*q/(1-q))),offeredProb:q,
  fairProb:p,fairRaw:'-150',mktProb:p,stars:3,evModel:'projection',projValue:27,gameInfo:gi(h,a,b),src:'api:NBA:props',apiKey:name+(side||'O')});
const BOARD=[prop('Nv One','AAA','BBB',20,0.70,0.60), prop('Nv Two','CCC','DDD',21,0.69,0.60), prop('Nv Three','EEE','FFF',22,0.79,0.60),   /* the entry: legs 1, 2, 3 */
  prop('Same Game','AAA','BBB',20,0.75,0.60),            /* higher, but in leg 1's game */
  prop('Nv Two','CCC','DDD',21,0.77,0.60,'Novig','U'),   /* the exact opposite of leg 2 */
  prop('Ks Far','III','JJJ',24,0.80,0.60,'Kalshi'),      /* not at Novig */
  prop('Nv Five','GGG','HHH',23,0.66,0.60)];             /* the expected next best: another game */
(async()=>{ const b=await chromium.launch(); const errs=[]; try{
  const ctx=await b.newContext({timezoneId:'America/Chicago', viewport:{width:1280,height:1000}});
  await ctx.addInitScript(([rows,d])=>{ try{ if(sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded','1'); localStorage.clear();
    localStorage.setItem('mbev.board',JSON.stringify({v:1,savedAt:new Date().toISOString(),slate:d,rows})); }catch(e){} }, [BOARD,day]);
  const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(e.message));
  const live=[], orders=[]; let answer=()=>({});
  await p.route('**/*',r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html});
    if(/api\.0xbeta\.dev/.test(u)){ const U=new URL(u);
      if(/autobet|\/order|\/place|\/mine\/(novig|kalshi|poly)/i.test(U.pathname) && !/\/mine\/fills|\/mine\/orders$/.test(U.pathname)) orders.push(U.pathname);
      if(U.pathname==='/live'){ let bets=[]; try{ bets=JSON.parse(U.searchParams.get('bets')||'[]'); }catch(e){} live.push(bets); const R={}; bets.forEach((d,i)=>{ R[d.id]=Object.assign({fetchedAt:new Date().toISOString(), ageMs:0}, answer(d,i)); });
        return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({at:new Date(Date.now()+5).toISOString(), results:R})}); }
      return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{}'}); }
    if(/espn\.com.*scoreboard/.test(u)) return r.fulfill({contentType:'application/json',body:'{"events":[]}'}); return r.abort(); });
  await p.goto('http://app.test/'); await p.waitForTimeout(1300);
  await p.evaluate(()=>{ window._opened=[]; window.open=function(u,n){ const w={location:{href:u}, closed:false, close(){ this.closed=true; }, focus(){}}; window._opened.push({w, name:n}); return w; }; });
  await p.click('.tab[data-view="v-parlay"]'); await p.waitForTimeout(400);
  await p.click('#pkApp button[data-v="Novig"]'); await p.waitForTimeout(300);
  const ent=await p.evaluate(()=>{ pkState.minPC=0.05; pkState.goodOnly=false; const L=pkLegs(window._pkRows||[]), want=['nv one','nv two','nv three'];
    pkState.mine=want.map(n=>L.find(l=>l.name.toLowerCase()===n && l.side==='O').key); renderParlays(); return pkState.mine.slice(); });
  const ok=d=>({ok:true, src:'novig', price:0.60, ref:'m-'+d.name+d.side, outcome:'out-'+d.name.replace(/\s/g,'')+d.side});
  const press=async(sel)=>{ live.length=0; await p.evaluate(()=>{ window._opened=[]; }); await p.click(sel); await p.waitForTimeout(800);
    return p.evaluate(()=>({opened:window._opened.map(o=>o.w.closed?'closed':o.w.location.href), msg:(document.querySelector('#pkMine .pk-nv-msg')||{}).textContent||'', use:!!document.querySelector('#pkMine .pk-nv-use'), mine:pkState.mine.slice()})); };
  /* leg 2 is not found at Novig */
  answer=(d,i)=>i===1?{ok:false, note:'Novig: no market at your line'}:ok(d);
  let r=await press('#pkMine .pk-nv-row .pk-nv-slip');
  check('leg 2 not at Novig: nothing opens, and it offers "Leg 2 (…) isn’t at Novig. Next best: …, <chance>. [Use it]"', r.opened.every(x=>x==='closed') && /Leg 2 \(Nv Two, [^)]*\) isn’t at Novig\. Next best: /.test(r.msg) && /\d+\.\d%\./.test(r.msg) && r.use, r);
  check('next best = Nv Five: a different game, preferred over a higher pick in leg 1’s game, the opposite of leg 2, a pick already in the entry and a Kalshi-only pick', /Next best: Nv Five /.test(r.msg) && !/Same Game|Ks Far|Nv Three/.test(r.msg.split('Next best:')[1]||''), r.msg);
  const chance=await p.evaluate(()=>{ const l=pkLegs(window._pkRows).find(x=>x.name==='Nv Five'); return pct(l.fz.p); });
  check('… with its frozen La Contadora chance ('+chance+')', r.msg.includes('Nv Five') && r.msg.includes(chance+'.'), {msg:r.msg, chance});
  check('it never swaps by itself: Your entry is unchanged until the press', JSON.stringify(r.mine)===JSON.stringify(ent), {before:ent, after:r.mine});
  /* with no different-game pick left, the best other one (same game as leg 1, not the opposite) */
  const fb=await p.evaluate(()=>{ const r5=window._pkRows.find(r=>r.name==='Nv Five'); r5.removed=true; const nb=pkNextBest(window._pkCards.mine.legs, 1); delete r5.removed; return nb?nb.name+'|'+nb.side:null; });
  check('no pick in another game: it falls back to the highest other one, never the opposite of leg 2', fb==='Same Game|O', fb);
  const op=await p.evaluate(()=>{ const ks=window._pkRows.filter(r=>r.name!=='Nv Two'); const keep=window._pkRows; window._pkRows=keep.filter(r=>r.name==='Nv Two'); const nb=pkNextBest(window._pkCards.mine.legs, 0); window._pkRows=keep; return nb?nb.name+'|'+nb.side:null; });
  check('the opposite of another leg (Nv Two Under against leg 2 Nv Two Over) is never offered', op===null, op);
  /* v5.174 review: with no game known (gameInfo null, no teams), the other side of a leg is still never offered */
  const unk=await p.evaluate(()=>{ const two=window._pkRows.filter(r=>r.name==='Nv Two'), keep=two.map(r=>({g:r.gameInfo, game:r.game, m:r.matchup}));
    two.forEach(r=>{ r.gameInfo=null; r.game=''; r.matchup=''; }); const rows=window._pkRows; window._pkRows=rows.filter(r=>r.name==='Nv Two' || r.name==='Nv One' || r.name==='Nv Three');
    const L=pkLegs(window._pkRows), legs=['nv one|24.5 points|o','nv two|24.5 points|o','nv three|24.5 points|o'].map(k=>L.find(l=>l.key===k));
    const rel=pkNvRel(legs[1].fz.id, L.find(l=>l.key==='nv two|24.5 points|u').fz.id), nb=pkNextBest(legs, 0);
    window._pkRows=rows; two.forEach((r,i)=>{ r.gameInfo=keep[i].g; r.game=keep[i].game; r.matchup=keep[i].m; }); return {rel, nb:nb?nb.key:null}; });
  check('review: game unknown (gameInfo null): the Under of leg 2 is still never offered as Next best', unk.rel==='unknown' && unk.nb===null, unk);
  /* a stale price and no price offer it too */
  answer=(d,i)=>i===2?Object.assign(ok(d),{fetchedAt:new Date(Date.now()-30000).toISOString(), ageMs:30000}):ok(d);
  r=await press('#pkMine .pk-nv-row .pk-nv-slip');
  check('an old price on leg 3: refused, with a Next best line', r.opened.every(x=>x==='closed') && /Leg 3 .* has an old Novig price\. Next best: /.test(r.msg) && r.use, r.msg);
  answer=(d,i)=>i===0?{ok:false, outcome:'o1', note:'no price'}:ok(d);
  r=await press('#pkMine .pk-nv-row .pk-nv-slip');
  check('no price on leg 1: refused, with a Next best line', r.opened.every(x=>x==='closed') && /Leg 1 .* has no Novig price right now\. Next best: /.test(r.msg) && r.use, r.msg);
  /* the press */
  answer=(d,i)=>i===1?{ok:false, note:'Novig: no market at your line'}:ok(d);
  r=await press('#pkMine .pk-nv-row .pk-nv-slip');
  answer=ok;
  r=await press('#pkMine .pk-nv-use');
  const five=await p.evaluate(()=>pkLegs(window._pkRows).find(x=>x.name==='Nv Five').key);
  check('Use it: Nv Five takes leg 2’s place in Your entry (legs 1 and 3 stay)', r.mine.length===3 && r.mine[0]===ent[0] && r.mine[1]===five && r.mine[2]===ent[2], {mine:r.mine, five});
  check('… every leg is checked again the same way (one /live read of 3 legs, unique and the canonical market on each)', live.length===1 && live[0].length===3 && live[0].map(d=>d.name).join()==='Nv One,Nv Five,Nv Three' && live[0].every(d=>d.unique===true && d.mkt), live);
  check('… then the slip opens with the new leg', r.opened.length===1 && r.opened[0]==='https://novig.com/events/out-NvOneO,out-NvFiveO,out-NvThreeO/novig', r);
  /* v5.174 review: Use it on a ready-made slip changes THAT card and opens its slip; Your entry is untouched */
  const sl=await p.evaluate(()=>{ pkState.slipN=3; renderParlays(); const c=document.querySelector('#pkSlips .pk-card[data-id] .pk-nv-slip'); const card=c&&c.closest('.pk-card'); if(!card) return null; const id=card.dataset.id, L=window._pkCards[id].legs, nb=pkNextBest(L,0);
    return {id, legs:L.map(l=>l.key), nb:nb?nb.key:null, mine:pkState.mine.slice()}; });
  check('(review) a ready-made Novig slip with a Next best for its leg 1 is on the tab', sl && sl.nb, sl);
  if(sl && sl.nb){ const sel='#pkSlips .pk-card[data-id="'+sl.id+'"]';
    answer=(d,i)=>i===0?{ok:false, note:'Novig: no market at your line'}:ok(d); await press(sel+' .pk-nv-slip');
    const msg=await p.evaluate(s=>(document.querySelector(s+' .pk-nv-msg')||{}).textContent||'', sel);
    answer=ok; live.length=0; await p.evaluate(()=>{ window._opened=[]; }); await p.click(sel+' .pk-nv-use'); await p.waitForTimeout(800);
    const after=await p.evaluate(([id,s])=>({legs:window._pkCards[id].legs.map(l=>l.key), mine:pkState.mine.slice(), opened:window._opened.map(o=>o.w.closed?'closed':o.w.location.href), shown:[...document.querySelectorAll(s+' .pk-legs li')].map(li=>li.innerText.split('\n')[0])}), [sl.id, sel]);
    const want=[sl.nb].concat(sl.legs.slice(1));
    check('(review) Use it on that slip: leg 1 becomes the Next best in THAT card (drawn again), the other legs stay', /Next best:/.test(msg) && JSON.stringify(after.legs)===JSON.stringify(want), {msg, after, want});
    check('(review) … Your entry is untouched', JSON.stringify(after.mine)===JSON.stringify(sl.mine), {before:sl.mine, after:after.mine});
    check('(review) … and that card’s slip is checked again and opens with the new leg', live.length===1 && live[0].length===sl.legs.length && after.opened.length===1 && /^https:\/\/novig\.com\/events\//.test(after.opened[0]), {live:live.length, opened:after.opened}); }
  check('nothing was ordered', orders.length===0, orders);
  check('no page errors', !errs.length, errs);
} catch(e){ check('ran without an exception', false, String(e&&e.stack||e)); }
  console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail?1:0); })();
