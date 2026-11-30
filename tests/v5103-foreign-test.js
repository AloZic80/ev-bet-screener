// node tests/v5103-foreign-test.js — v5.103 (owner: BetMGM and other books he does not have should not show on the Board; the Sentinel swap search keeps using them): rows whose only reason to skip is the book collapse into one line.
// (fixtures and setup from texas-swap-test.js) v4.05. Alonzo, in Texas: "I can't bet DraftKings or FanDuel regular bets: look for the closest allowed
// by La Contadora" (Bovada, Novig, Kalshi, Polymarket US, DK Predictions). A row at a book you do not bet takes the same bet at your best
// book (another board row, or a live exchange price) and is screened at that price; with no such price it stays skipped.
const path=require('path'); const INDEX=path.join(__dirname,'..','index.html');
const { chromium } = require('playwright'); const fs=require('fs');
const html=fs.readFileSync(process.argv[2]||INDEX,'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+'  → '+JSON.stringify(got)); };
const NOW=Date.parse('2026-11-07T18:00:00Z'), H=3600e3, iso=ms=>new Date(ms).toISOString(), DAY='2026-11-07';
const team=(ha,abbr)=>({ha,id:abbr,abbr,name:abbr,loc:abbr,nick:abbr,logo:'',rec:'',color:'333333',alt:'ffffff'});
const row=(name,book,odds,prob,fair,o)=>Object.assign({name,game:'LAL @ BOS',matchup:'LAL @ BOS',side:'O',sport:'NBA',market:'20.5 Points',kind:'prop',book,offeredRaw:odds,offeredProb:prob,fairProb:fair,fairRaw:'',mktProb:fair,stars:4,evModel:'projection',
  gameInfo:{state:'pre',startISO:iso(NOW+6*H),timeCT:'',detail:'',teams:[team('away','LAL'),team('home','BOS')]},src:'api:NBA:props',apiKey:name+book},o||{});
const ROWS=[
  row('Austin Reaves','DraftKings','-110',0.524,0.60),                                   // also on the board at Bovada
  row('Austin Reaves','Bovada','-120',0.545,0.60,{src:'api:sgo:NBA',apiKey:'sgo-1'}),
  row('Jaylen Brown','DraftKings','-110',0.524,0.60,{market:'6.5 Rebounds'}),             // Novig has it, inside the limit
  row('Jayson Tatum','FanDuel','-110',0.524,0.56,{market:'8.5 Rebounds'}),                // Novig has it, but too expensive
  row('Derrick White','FanDuel','-110',0.524,0.60,{market:'2.5 Threes'})];               // nowhere you can bet
const NOVIG={'Jaylen Brown':0.55,'Jayson Tatum':0.60};
(async()=>{
  const b=await chromium.launch(); const ctx=await b.newContext({timezoneId:'America/Chicago',viewport:{width:1400,height:1000}}); await ctx.clock.install({time:new Date(NOW)});
  await ctx.addInitScript(([rows,d])=>{ try{ if(sessionStorage.getItem('s')) return; sessionStorage.setItem('s','1'); localStorage.clear(); localStorage.setItem('mbev.board',JSON.stringify({v:1,savedAt:new Date().toISOString(),slate:d,rows})); }catch(e){} }, [ROWS,DAY]);
  const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); let bp=null;
  await p.route('**/*',r=>{ const u=r.request().url(), H={'access-control-allow-origin':'*'};
    if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html});
    if(/\/live\?bets=/.test(u)){ const ds=JSON.parse(decodeURIComponent(u.split('bets=')[1])), R={};
      ds.forEach(d=>{ const nm=Object.keys(NOVIG).find(n=>JSON.stringify(d).includes(n)); if(nm && /novig/i.test(d.id)) R[d.id]={ok:true,src:'novig',price:NOVIG[nm],outcome:'o',ref:'m',at:new Date().toISOString()}; });
      return r.fulfill({contentType:'application/json',headers:H,body:JSON.stringify({results:R})}); }
    if(/\/props\?/.test(u) && /cache_only=1/.test(u)) return r.fulfill({contentType:'application/json',headers:H,body:JSON.stringify({props:[],_meta:{cache_only_empty:true}})});   /* v5.68: the Board opening asks for saved loads only (cache_only): not a provider call */ 
    if(/\/props\?/.test(u)){ bp=u; return r.fulfill({contentType:'application/json',headers:H,body:JSON.stringify({props:[]})}); }
    if(/espn/.test(u)) return r.fulfill({contentType:'application/json',headers:H,body:'{"events":[]}'}); return r.abort(); });
  await p.goto('http://app.test/'); await p.waitForTimeout(1200);
  await p.evaluate(()=>setMode('parejo')); await p.waitForTimeout(300);   /* v5.16 (owner: more tabs): these 60–65% cards are listed under 60–65%, not the opening 65–70% (65–70%) */
  await p.evaluate(()=>{ const i=document.getElementById('books'); i.value='Bovada, Novig, DraftKings Predictions, Kalshi, Polymarket'; i.dispatchEvent(new Event('input',{bubbles:true})); }); await p.waitForTimeout(1500);
  await p.evaluate(()=>{ const c=document.getElementById('boardView'); c.value='skip'; c.dispatchEvent(new Event('change',{bubbles:true})); }); await p.waitForTimeout(900);   /* the Skip view lists every row that is skipped */
  const note=()=>p.evaluate(()=>{ const e=document.getElementById('foreignNote'); return {hid:e.hidden, t:e.textContent.replace(/\s+/g,' ').trim()}; });
  let N=await note();
  check('one collapsed line says how many rows are at books you do not bet, by book', !N.hid && /At books you do not bet \(\d+\)/.test(N.t) && /FanDuel \d/.test(N.t), N);
  const nrow=await p.evaluate(()=>lastRows.filter(r=>foreignOnly(r)).length), shownN=+(/\((\d+)\)/.exec(N.t)||[0,0])[1];
  check('the count in the line equals the rows that are only skipped for their book', nrow===shownN && nrow>=1, [nrow, shownN]);
  const tt=await p.evaluate(()=>{ const base={pass:false,flags:[['out','not a book you bet']]}; return [foreignOnly(base), foreignOnly(Object.assign({},base,{pass:true})), foreignOnly(Object.assign({},base,{swap:{orig:{}}})), foreignOnly(Object.assign({},base,{prior:{}})), foreignOnly(Object.assign({},base,{flags:[['out','not a book you bet'],['out','below your floor']]})), foreignOnly({pass:false,flags:[]}), foreignOnly(null)]; });
  check('only a row skipped for its book alone counts: not a passing row, not a swapped one, not one you already bet, not one with another reason, not an empty one', JSON.stringify(tt)==='[true,false,false,false,false,false,false]', tt);
  const swapped=await p.evaluate(()=>lastRows.filter(r=>r.swap).length); check('a row the Sentinels swapped to a book you have is not counted as a foreign row', swapped>=1 && !(await p.evaluate(()=>lastRows.filter(r=>r.swap).some(foreignOnly))), swapped);
  await p.evaluate(()=>document.getElementById('foreignShow').click()); await p.waitForTimeout(600); N=await note();
  check('"Show them in the list" turns the line into "Showing 1 row at books you do not bet" with a Hide them button', /Showing \d+ rows? at books you do not bet/.test(N.t) && /Hide them/.test(N.t), N);
  await p.evaluate(()=>document.getElementById('foreignHide').click()); await p.waitForTimeout(600); N=await note();
  check('"Hide them" brings the collapsed line back', /At books you do not bet \(\d+\)/.test(N.t), N);
  check('no page errors', errs.length===0, errs);
  await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
