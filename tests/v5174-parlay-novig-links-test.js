// node tests/v5174-parlay-novig-links-test.js — v5.174 (owner 2026-12-12, approved mockup): on Your entry for Novig, an "At Novig:" line with each leg in Novig's own words,
// the existing "Open filled Novig slip" button (all legs), and a small Novig logo link on EACH leg chip that opens that one market prefilled (no amount), after the same checks
// as the slip: one /live read with unique and the canonical market, a read at most 15 s old, within 8 points (SLIP_GUARD) of the card price. Nothing is ordered or logged.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const now=Date.now(), H=3600e3, iso=ms=>new Date(ms).toISOString(), day=new Date(now).toLocaleDateString('en-CA',{timeZone:'America/Chicago'});
const gi=(h,a,b)=>({state:'pre',startISO:iso(now+h*H),timeCT:'',detail:'',teams:[{ha:'away',abbr:a},{ha:'home',abbr:b}]});
const prop=(name,a,b,h,p,q,book)=>({name,team:a,game:a+' @ '+b,matchup:a+' @ '+b,side:'O',sport:'NBA',market:'24.5 Points',kind:'prop',book:book||'Novig',offeredRaw:String(Math.round(-100*q/(1-q))),offeredProb:q,
  fairProb:p,fairRaw:'-150',mktProb:p,stars:3,evModel:'projection',projValue:27,gameInfo:gi(h,a,b),src:'api:NBA:props',apiKey:name});
const BOARD=[prop('Nv One','AAA','BBB',20,0.70,0.60),prop('Nv Two','CCC','DDD',21,0.69,0.60),prop('Nv Three','EEE','FFF',22,0.68,0.60),prop('Pp One','III','JJJ',24,0.62,0.55,'PrizePicks'),prop('Pp Two','KKK','LLL',25,0.61,0.55,'PrizePicks')];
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
  await p.evaluate(()=>{ pkState.minPC=0.05; pkState.goodOnly=false; const L=pkLegs(window._pkRows||[]); pkState.mine=L.filter(l=>/^Nv /.test(l.name)).map(l=>l.key); renderParlays(); }); await p.waitForTimeout(300);
  const S=await p.evaluate(()=>{ const s=document.querySelector('#pkMine .pk-strip'); if(!s) return null; const row=s.querySelector('.pk-nv-row');
    return {legs:(window._pkCards.mine||{legs:[]}).legs.map(l=>l.name), words:row?(row.querySelector('.pk-nv-words')||{}).innerText||'':'', codes:row?[...row.querySelectorAll('code')].map(c=>c.textContent):[],
      chipLinks:[...s.querySelectorAll('.pk-chips > li')].map(li=>{ const a=li.querySelector('.pk-nv-leg'); return a?{i:a.dataset.i, img:!!a.querySelector('img'), label:a.getAttribute('aria-label')}:null; }),
      slipBtn:!!(row&&row.querySelector('.pk-nv-slip')), slipBtns:s.querySelectorAll('.pk-nv-slip').length, how:s.innerText.split('Each leg link opens that one bet; the slip button opens them all together.').length-1}; });
  check('"At Novig:" then each leg in Novig’s own words (name · market · Over/Under line)', S && /^At Novig:/.test(S.words) && S.codes.length===3 && S.codes.every((c,i)=>c===S.legs[i]+' · Points · Over 24.5'), S);
  check('a Novig logo link on EACH leg chip, in leg order', S && S.chipLinks.length===3 && S.chipLinks.every((c,i)=>c && c.i===String(i) && c.img && /at Novig/.test(c.label)), S&&S.chipLinks);
  check('the "Open filled Novig slip" button (all legs) is on the Novig line, once', S && S.slipBtn && S.slipBtns===1, S);
  check('it says once, quietly: "Each leg link opens that one bet; the slip button opens them all together."', S && S.how===1, S);
  const press=async(sel)=>{ live.length=0; await p.evaluate(()=>{ window._opened=[]; }); await p.click(sel); await p.waitForTimeout(700);
    return p.evaluate(()=>({opened:window._opened.map(o=>o.w.closed?'closed':o.w.location.href), msg:(document.querySelector('#pkMine .pk-nv-msg')||{}).textContent||''})); };
  const n0=await p.evaluate(()=>logged.length);
  answer=(d,i)=>({ok:true, src:'novig', price:0.62, ref:'m-'+d.name, outcome:'out-'+d.name.replace(/\s/g,'')});
  let r=await press('#pkMine .pk-chips > li:nth-child(2) .pk-nv-leg');
  check('leg 2 logo: ONE /live read for that one leg, with unique, the canonical market, period and table version', live.length===1 && live[0].length===1 && live[0][0].name===S.legs[1] && live[0][0].unique===true && live[0][0].mkt && 'period' in live[0][0] && live[0][0].smv!=null, live);
  check('… opens that one market at Novig, prefilled, with NO amount', r.opened.length===1 && r.opened[0]==='https://novig.com/events/out-'+S.legs[1].replace(/\s/g,'')+'/novig', r);
  check('… and says it is open, type the amount yourself, nothing placed', /Novig slip is open for Leg 2/.test(r.msg) && /Type the amount yourself/.test(r.msg) && /Nothing is placed/.test(r.msg), r.msg);
  answer=(d,i)=>({ok:true, src:'novig', price:0.69, ref:'m', outcome:'out-x'});
  r=await press('#pkMine .pk-chips > li:nth-child(2) .pk-nv-leg');
  check('a leg 9 points from the card price: nothing opens, it names the leg and both prices (the slip guard)', r.opened.every(x=>x==='closed') && /Leg 2/.test(r.msg) && /69\.0%/.test(r.msg) && /60\.0%/.test(r.msg) && /Nothing was opened/.test(r.msg), r);
  /* v5.174 review (money): a leg alone opens only when the Board itself would open that single */
  const lim=await p.evaluate(()=>jvMax(window._pkCards.mine.legs[1].r));
  answer=(d,i)=>({ok:true, src:'novig', price:Math.min(0.679, lim+0.005), ref:'m', outcome:'out-x'});
  r=await press('#pkMine .pk-chips > li:nth-child(2) .pk-nv-leg');
  check('review: a live price above the leg’s OK up to (jvMax '+(lim*100).toFixed(1)+'%): nothing opens, "use it inside the parlay only"', lim>0 && lim+0.005<0.68 && r.opened.every(x=>x==='closed') && /above OK up to/.test(r.msg) && /This leg alone is not a bet the Board approves: use it inside the parlay only\./.test(r.msg), {r, lim});
  answer=(d,i)=>({ok:true, src:'novig', price:0.60, ref:'m', outcome:'out-x'}); live.length=0;
  r=await p.evaluate(async()=>{ const l=window._pkCards.mine.legs[1]; const keep=l.r.pass; l.r.pass=false; window._opened=[]; await pkNovigLeg('mine',1,document.querySelectorAll('#pkMine .pk-nv-leg')[1]); l.r.pass=keep; return {opened:window._opened.map(o=>o.w.closed?'closed':o.w.location.href), msg:document.querySelector('#pkMine .pk-nv-msg').textContent}; });
  check('review: a below-screens leg (not approved by the Board): nothing opens, Novig is not asked, "use it inside the parlay only"', r.opened.length===0 && live.length===0 && /This leg alone is not a bet the Board approves: use it inside the parlay only\./.test(r.msg), r);
  const pr=await p.evaluate(async()=>{ const r0=window._pkRows.find(x=>x.name==='Nv Two'); r0.prior={stake:5, book:'Novig'}; renderParlays(); const li=document.querySelectorAll('#pkMine .pk-chips > li')[1];
    const out={btn:!!li.querySelector('.pk-nv-leg'), txt:li.innerText}; window._opened=[]; const l=window._pkCards.mine.legs[1]; await pkNovigLeg('mine',1,document.querySelector('#pkMine .pk-nv-leg'));
    out.opened=window._opened.length; out.msg=document.querySelector('#pkMine .pk-nv-msg').textContent; delete r0.prior; renderParlays(); return out; });
  check('review: a leg he already bet (r.prior = $5 at Novig): no leg link on its chip, it says "already bet", and pkNovigLeg refuses it', !pr.btn && /already bet/.test(pr.txt) && pr.opened===0 && /already bet/.test(pr.msg), pr);
  answer=(d,i)=>({ok:true, src:'novig', price:0.60, ref:'m', outcome:'out-x', fetchedAt:new Date(Date.now()-20000).toISOString(), ageMs:20000});
  r=await press('#pkMine .pk-chips > li:nth-child(3) .pk-nv-leg');
  check('a leg price 20 s old: nothing opens (15 s freshness)', r.opened.every(x=>x==='closed') && /Leg 3/.test(r.msg) && /s old/.test(r.msg), r);
  answer=(d,i)=>({ok:true, src:'novig', price:0.60, ref:'m'+i, outcome:'out-'+d.name.replace(/\s/g,'')});
  r=await press('#pkMine .pk-nv-row .pk-nv-slip');
  check('the slip button still opens all legs together (Novig parlay link, ids in leg order)', r.opened.length===1 && r.opened[0]==='https://novig.com/events/'+S.legs.map(n=>'out-'+n.replace(/\s/g,'')).join(',')+'/novig', r);
  check('nothing was ordered and nothing went to the Bet log', orders.length===0 && (await p.evaluate(()=>logged.length))===n0, {orders});
  await p.click('#pkApp button[data-v="PrizePicks"]').catch(()=>{}); await p.evaluate(()=>{ pkState.app='PrizePicks'; pkState.minP=0.5; const L=pkLegs(window._pkRows||[]); pkState.mine=L.slice(0,2).map(l=>l.key); renderParlays(); }); await p.waitForTimeout(300);
  const pp=await p.evaluate(()=>({strip:!!document.querySelector('#pkMine .pk-strip'), links:document.querySelectorAll('#pkMine .pk-nv-leg').length, row:!!document.querySelector('#pkMine .pk-nv-row')}));
  check('another app (PrizePicks): the strip has no Novig line and no Novig leg links', pp.strip && pp.links===0 && !pp.row, pp);
  check('no page errors', !errs.length, errs);
} catch(e){ check('ran without an exception', false, String(e&&e.stack||e)); }
  console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail?1:0); })();
