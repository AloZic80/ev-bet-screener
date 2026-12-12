// node tests/v5174-parlay-stake-test.js — v5.174 (owner 2026-12-12, agreed): no suggested stake for Novig parlays (Novig's parlay fee is not known yet). The stake box on Your entry and
// on every Novig card starts empty, or holds the owner's own last typed amount, never an auto-suggested one; it says "Novig sets the final price and fee · type the amount yourself".
// Other apps keep their suggested stake.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const now=Date.now(), H=3600e3, iso=ms=>new Date(ms).toISOString(), day=new Date(now).toLocaleDateString('en-CA',{timeZone:'America/Chicago'});
const gi=(h,a,b)=>({state:'pre',startISO:iso(now+h*H),timeCT:'',detail:'',teams:[{ha:'away',abbr:a},{ha:'home',abbr:b}]});
const prop=(name,a,b,h,p,q,book)=>({name,team:a,game:a+' @ '+b,matchup:a+' @ '+b,side:'O',sport:'NBA',market:'24.5 Points',kind:'prop',book:book||'Novig',offeredRaw:String(Math.round(-100*q/(1-q))),offeredProb:q,
  fairProb:p,fairRaw:'-150',mktProb:p,stars:3,evModel:'projection',projValue:27,gameInfo:gi(h,a,b),src:'api:NBA:props',apiKey:name});
const BOARD=[prop('Nv One','AAA','BBB',20,0.72,0.60),prop('Nv Two','CCC','DDD',21,0.71,0.60),prop('Nv Three','EEE','FFF',22,0.70,0.60),prop('Nv Four','GGG','HHH',23,0.69,0.60),
  prop('Pp One','III','JJJ',24,0.64,0.55,'PrizePicks'),prop('Pp Two','KKK','LLL',25,0.63,0.55,'PrizePicks')];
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
  const draw=()=>p.evaluate(()=>{ pkState.minPC=0.05; pkState.slipMinHit=0.005; pkState.goodOnly=false; const L=pkLegs(window._pkRows||[]); pkState.mine=L.filter(l=>/^Nv (One|Two|Three)$/.test(l.name)).map(l=>l.key); renderParlays();
    const s=document.querySelector('#pkMine .pk-strip'), i=s&&s.querySelector('.pk-stake'), e=window._pkCards.mine&&window._pkCards.mine.e;
    const cards=[...document.querySelectorAll('#pkCards .pk-card[data-id], #pkSlips .pk-card[data-id], #pkSent .pk-card[data-id]')].filter(c=>{ const k=window._pkCards[c.dataset.id]; return k && pkNovigOk(k.legs); }).map(c=>{ const x=c.querySelector('.pk-stake'); return {id:c.dataset.id, v:x?x.value:null, txt:c.innerText}; });
    return {v:i?i.value:null, ph:i?i.getAttribute('placeholder'):null, sug:e?e.stake:null, txt:s?s.innerText:'', pays:[...s.querySelectorAll('.pk-ret-pay')].map(c=>c.textContent), cards}; });
  let S=await draw();
  check('Your entry (Novig): the stake box starts empty, "your amount", though the math has a suggested stake', S.v==='' && S.ph==='your amount' && S.sug>0, S);
  check('… and says "Novig sets the final price and fee · type the amount yourself"', S.txt.includes('Novig sets the final price and fee · type the amount yourself'), S.txt);
  check('… the payout table is at $0 until he types an amount', S.pays.length && S.pays.every(x=>x==='$0.00'), S.pays);
  check('every Novig card on the tab: an empty stake box (no suggested amount) and the same words', S.cards.length>0 && S.cards.every(c=>c.v==='' && c.txt.includes('Novig sets the final price and fee · type the amount yourself')), S.cards);
  const n0=await p.evaluate(()=>logged.length);
  await p.click('#pkMine .pk-log'); await p.waitForTimeout(200);
  check('Log this entry with no amount logs nothing and asks for a stake', (await p.evaluate(()=>logged.length))===n0 && /Enter a stake above \$0/.test(await p.textContent('#pkMsg')), null);
  await p.fill('#pkMine .pk-stake','4'); await p.waitForTimeout(150);
  const typed=await p.evaluate(()=>({pays:[...document.querySelectorAll('#pkMine .pk-ret-pay')].map(c=>+c.dataset.m*4), shown:[...document.querySelectorAll('#pkMine .pk-ret-pay')].map(c=>c.textContent), keep:pkState.nvStake}));
  check('typing $4 updates what it pays, and his own amount is kept', typed.shown.every((t,i)=>t==='$'+typed.pays[i].toFixed(2)) && typed.keep===4, typed);
  S=await draw();
  check('drawn again: the box holds his own $4.00, not the suggested stake', S.v==='4.00' && Math.abs(S.sug-4)>0.001, {v:S.v, sug:S.sug});
  check('… on the Novig cards too', S.cards.every(c=>c.v==='4.00'), S.cards.map(c=>c.v));
  const dr=await p.evaluate(()=>pkDraftText('mine',4));
  check('Copy draft carries his amount', /Stake \$4\.00/.test(dr), dr);
  await p.evaluate(()=>{ pkState.app='PrizePicks'; pkState.minP=0.5; const L=pkLegs(window._pkRows||[]); pkState.mine=L.filter(l=>/^Pp /.test(l.name)).map(l=>l.key); renderParlays(); });
  const pp=await p.evaluate(()=>{ const i=document.querySelector('#pkMine .pk-stake'), e=window._pkCards.mine&&window._pkCards.mine.e; return {v:i?i.value:null, sug:e?e.stake:null, txt:document.getElementById('pkMine').innerText}; });
  check('another app (PrizePicks) keeps its suggested stake, without the Novig words', pp.v!=null && (pp.sug>0 ? pp.v===pp.sug.toFixed(2) : true) && !/type the amount yourself/.test(pp.txt), pp);
  check('no page errors', !errs.length, errs);
} catch(e){ check('ran without an exception', false, String(e&&e.stack||e)); }
  console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail?1:0); })();
