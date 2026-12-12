// node tests/v5174-parlay-samegame-test.js — v5.174 (owner 2026-12-12, agreed): a Novig entry whose legs are in the same game, the same player, nested markets or a game the app
// cannot check shows the warning and NO combined chance: no "All N hit X%", no expected return, no chance column in the payout table, no "Best for your bankroll", nothing in the
// copied draft either; on Your entry and on the older Novig cards (best entries, ready-made slips). Verified different-game legs keep what is shown now.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const now=Date.now(), H=3600e3, iso=ms=>new Date(ms).toISOString(), day=new Date(now).toLocaleDateString('en-CA',{timeZone:'America/Chicago'});
const gi=(h,a,b)=>({state:'pre',startISO:iso(now+h*H),timeCT:'',detail:'',teams:[{ha:'away',abbr:a},{ha:'home',abbr:b}]});
const prop=(name,a,b,h,p,q,mk)=>({name,team:a,game:a+' @ '+b,matchup:a+' @ '+b,side:'O',sport:'NBA',market:mk||'24.5 Points',kind:'prop',book:'Novig',offeredRaw:String(Math.round(-100*q/(1-q))),offeredProb:q,
  fairProb:p,fairRaw:'-150',mktProb:p,stars:3,evModel:'projection',projValue:27,gameInfo:gi(h,a,b),src:'api:NBA:props',apiKey:name+(mk||'')});
const BOARD=[prop('Nv One','AAA','BBB',20,0.72,0.60),prop('Nv Same','BBB','AAA',20,0.71,0.60),prop('Nv Two','CCC','DDD',21,0.70,0.60),prop('Nv Three','EEE','FFF',22,0.69,0.60),
  prop('Nv One','AAA','BBB',20,0.70,0.60,'8.5 Rebounds')];
(async()=>{ const b=await chromium.launch(); const errs=[]; try{
  const ctx=await b.newContext({timezoneId:'America/Chicago', viewport:{width:1280,height:1000}});
  await ctx.addInitScript(([rows,d])=>{ try{ if(sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded','1'); localStorage.clear();
    localStorage.setItem('mbev.board',JSON.stringify({v:1,savedAt:new Date().toISOString(),slate:d,rows})); }catch(e){} }, [BOARD,day]);
  const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(e.message));
  await p.route('**/*',r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html});
    if(/api\.0xbeta\.dev/.test(u)) return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{}'});
    if(/espn\.com.*scoreboard/.test(u)) return r.fulfill({contentType:'application/json',body:'{"events":[]}'}); return r.abort(); });
  await p.goto('http://app.test/'); await p.waitForTimeout(1300);
  await p.click('.tab[data-view="v-parlay"]'); await p.waitForTimeout(400);
  await p.click('#pkApp button[data-v="Novig"]'); await p.waitForTimeout(300);
  const strip=async(pick)=>p.evaluate(pick=>{ pkState.minPC=0.05; pkState.slipMinHit=0.005; pkState.goodOnly=false; pkState.oneGame=false; const L=pkLegs(window._pkRows||[]);
    pkState.mine=pick.map(([n,st])=>L.find(l=>l.name===n && l.stat===st).key); renderParlays(); const s=document.querySelector('#pkMine .pk-strip'); if(!s) return null;
    return {txt:s.innerText.replace(/\s+/g,' '), ev:!!s.querySelector('.pk-ev'), warn:(s.querySelector('.pk-dep-warn')||{}).textContent||'', best:!!s.querySelector('.pk-best'), cells:[...s.querySelectorAll('.pk-ret tr')].map(tr=>tr.children.length)}; }, pick);
  const noComb=S=>S && !S.ev && !/expected return/i.test(S.txt) && !/All \d+ hit [\d.]+% of the time/.test(S.txt) && S.cells.length && S.cells.every(n=>n===3) && !S.best && !/Best for your bankroll/.test(S.txt);
  let S=await strip([['Nv One','Points'],['Nv Same','Points'],['Nv Two','Points']]);
  check('same game (legs 1 and 2): the warning, and no combined chance, no "All 3 hit X%", no expected return, no chance column', S && /Legs 1 and 2 are in the same game/.test(S.warn) && /no combined chance or return is shown/.test(S.warn) && noComb(S), S);
  check('… what it pays still shows (all hit, less than that)', S && /All 3 hit/.test(S.txt) && /Less than that/.test(S.txt), S&&S.txt);
  S=await strip([['Nv One','Points'],['Nv One','Rebounds'],['Nv Two','Points']]);
  check('same player in two markets: the warning names it and no combined numbers', S && /same player/.test(S.warn) && noComb(S), S);
  const unk=await p.evaluate(()=>{ const r=window._pkRows.find(x=>x.name==='Nv Three'); const keep={g:r.gameInfo, game:r.game, m:r.matchup}; r.gameInfo=null; r.game=''; r.matchup=''; return true; });
  S=await strip([['Nv One','Points'],['Nv Three','Points']]);
  check('a leg whose game the app cannot check: the warning and no combined numbers', S && /cannot check/.test(S.warn) && noComb(S), S);
  await p.evaluate(()=>{ const r=window._pkRows.find(x=>x.name==='Nv Three'); r.gameInfo=window._pkRows.find(x=>x.name==='Nv Two').gameInfo && {state:'pre',startISO:new Date(Date.now()+22*3600e3).toISOString(),timeCT:'',detail:'',teams:[{ha:'away',abbr:'EEE'},{ha:'home',abbr:'FFF'}]}; r.game='EEE @ FFF'; r.matchup='EEE @ FFF'; });
  S=await strip([['Nv One','Points'],['Nv Two','Points'],['Nv Three','Points']]);
  check('verified different games: no warning, the expected return and "All 3 hit X% of the time" stay, with the chance column', S && !S.warn && S.ev && /expected return/.test(S.txt) && /All 3 hit [\d.]+% of the time/.test(S.txt) && S.cells.every(n=>n===4), S);
  /* the copied draft */
  await strip([['Nv One','Points'],['Nv Same','Points'],['Nv Two','Points']]);
  const dr=await p.evaluate(()=>pkDraftText('mine',5));
  check('the copied draft of a same-game entry: the warning, what it pays, no chance and no expected return', /⚠ Legs 1 and 2 are in the same game/.test(dr) && /All 3 hit: \$[\d.]+ \([\d.]+x\)$/m.test(dr) && !/of the time|Expected return/.test(dr), dr);
  /* the older Novig cards */
  const C=await p.evaluate(async()=>{ const out=[]; for(const n of [2,3]){ pkState.slipN=n; renderParlays(); document.querySelectorAll('#pkCards .pk-card[data-id], #pkSlips .pk-card[data-id], #pkSent .pk-card[data-id]').forEach(c=>{ const k=window._pkCards[c.dataset.id]; if(!k) return;
      out.push({id:c.dataset.id, dep:!!pkDepOf(k.legs), txt:c.innerText.replace(/\s+/g,' '), ev:!!c.querySelector('.pk-ev'), best:!!c.querySelector('.pk-best'), warn:!!c.querySelector('.pk-dep-warn'), cells:[...c.querySelectorAll('.pk-ret tr')].map(tr=>tr.children.length)}); }); } return out; });
  const D=C.filter(c=>c.dep), I=C.filter(c=>!c.dep);
  check('the older Novig cards: at least one same-game card is drawn here', D.length>0, C.map(c=>c.id+':'+c.dep));
  check('… every same-game card: warning, no expected return, no "All N hit X%", no chance column, never "Best for your bankroll"', D.length && D.every(c=>c.warn && !c.ev && !c.best && !/expected return|Best for your bankroll/.test(c.txt) && !/All \d+ hit [\d.]+% of the time/.test(c.txt) && c.cells.every(n=>n===3)), D);
  check('… every different-game card keeps its expected return and chances', I.length>0 && I.every(c=>!c.warn && c.ev && c.cells.every(n=>n===4)), I);
  check('no page errors', !errs.length, errs);
} catch(e){ check('ran without an exception', false, String(e&&e.stack||e)); }
  console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail?1:0); })();
