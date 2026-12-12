// node tests/v5174-book-chips-test.js — v5.174 (bug, owner's Board: the book chips read "All 0 · Novig 0 · Novig 0"). Two causes, both fixed:
// (a) a chosen book already listed with 0 bets on the tab was added a second time; (b) Novig rows named two ways ("Novig", "novig") made two chips.
// Now one Novig chip that counts both, and choosing it shows the rows of both names.
const path=require('path'); const INDEX=path.join(__dirname,'..','index.html');
const { chromium } = require('playwright'); const fs=require('fs');
const html=fs.readFileSync(process.argv[2]||INDEX,'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got))); };
const NOW=Date.parse('2026-11-07T18:00:00Z'), H=3600e3, iso=ms=>new Date(ms).toISOString(), DAY='2026-11-07';
const team=(ha,abbr)=>({ha,id:abbr,abbr,name:abbr,loc:abbr,nick:abbr,logo:'',rec:'',color:'333333',alt:'ffffff'});
const row=(t,o,book,k,fair,st)=>({name:t,team:t,game:o+' @ '+t,matchup:t+' vs '+o,side:'',sport:'NCAAF',market:'Moneyline',kind:'moneyline',book,offeredRaw:'-105',offeredProb:0.512,fairProb:fair||0.55,fairRaw:'',mktProb:fair||0.55,stars:null,evModel:'market',
  gameInfo:{state:st||'pre',startISO:iso(st==='in'?NOW-H:NOW+5*H),timeCT:'',detail:'',teams:[team('away',o),team('home',t)]},src:'api:oddsapi:NCAAF',apiKey:k});
async function open(b, rows, chosen){
  const ctx=await b.newContext({timezoneId:'America/Chicago',viewport:{width:1280,height:900}}); await ctx.clock.install({time:new Date(NOW)});
  await ctx.addInitScript(([rows,d,ch])=>{ try{ if(sessionStorage.getItem('s')) return; sessionStorage.setItem('s','1'); localStorage.clear(); localStorage.setItem('mbev.board',JSON.stringify({v:1,savedAt:new Date().toISOString(),slate:d,rows})); if(ch) localStorage.setItem('mbev.boardBooks',JSON.stringify(ch)); }catch(e){} }, [rows,DAY,chosen||null]);
  const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.route('**/*',r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html}); if(/espn/.test(u)) return r.fulfill({contentType:'application/json',body:'{"events":[]}'}); return r.abort(); });
  await p.goto('http://app.test/'); await p.waitForTimeout(800);
  await p.evaluate(()=>{ const i=document.getElementById('books'); i.value='Kalshi, Novig, Bovada'; i.dispatchEvent(new Event('input',{bubbles:true})); }); await p.waitForTimeout(1200);
  await p.evaluate(()=>setMode('volado')); await p.waitForTimeout(400);
  return {ctx,p,errs}; }
const chips=p=>p.evaluate(()=>[...document.querySelectorAll('#bookChips .bchip')].map(c=>c.textContent.replace(/\s+/g,' ').trim()+(c.classList.contains('on')?' *':'')));
(async()=>{ const b=await chromium.launch(); const errs=[];
  try{
    /* (a) Novig chosen while the tab has no Novig bet to place (its row is on the board, its game started) */
    { const {ctx,p,errs:e}=await open(b,[row('AKR','KENT','Kalshi','k1'), row('BALL','NIU','Novig','k3',0.55,'in')],['Novig']);
      const c=await chips(p); const nv=c.filter(x=>/^Novig\b/.test(x));
      check('(a) a chosen Novig with 0 to place is ONE chip (was "Novig 0 · Novig 0")', nv.length===1 && nv[0]==='Novig 0 *', c);
      errs.push(...e); await ctx.close(); }
    /* (b) two names for Novig on the board */
    { const {ctx,p,errs:e}=await open(b,[row('AKR','KENT','Kalshi','k1'), row('BALL','NIU','Novig','k3'), row('EMU','CMU','novig','k4')]);
      let c=await chips(p); const nv=c.filter(x=>/^novig\b/i.test(x));
      check('(b) "Novig" and "novig" rows make ONE Novig chip that counts both', nv.length===1 && nv[0]==='Novig 2', c);
      await p.evaluate(()=>{ [...document.querySelectorAll('#bookChips .bchip')].find(x=>x.dataset.book==='Novig').click(); }); await p.waitForTimeout(500);
      const cards=await p.evaluate(()=>[...document.querySelectorAll('#placeCards .pcard')].map(c=>((c.querySelector('.pc-nm')||{}).textContent||'').trim().slice(0,4)));
      c=await chips(p);
      check('(b) choosing it shows the rows of both names (BALL and EMU), and it stays one chip', cards.length===2 && cards.some(x=>/^BALL/.test(x)) && cards.some(x=>/^EMU/.test(x)) && c.filter(x=>/^novig\b/i.test(x)).length===1, {cards,c});
      check('(b) the choice is saved once', await p.evaluate(()=>localStorage.getItem('mbev.boardBooks'))==='["Novig"]', await p.evaluate(()=>localStorage.getItem('mbev.boardBooks')));
      errs.push(...e); await ctx.close(); }
    /* a choice saved before as "novig" */
    { const {ctx,p,errs:e}=await open(b,[row('AKR','KENT','Kalshi','k1'), row('BALL','NIU','Novig','k3')],['novig']);
      const c=await chips(p); check('(b) a choice saved as "novig" turns on the one Novig chip', c.filter(x=>/^novig\b/i.test(x)).length===1 && c.includes('Novig 1 *'), c);
      errs.push(...e); await ctx.close(); }
    check('no page errors', errs.length===0, errs);
  } catch(e){ check('ran without an error', false, String(e && e.stack || e)); } finally { await b.close(); }
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
