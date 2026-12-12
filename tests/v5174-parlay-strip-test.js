// node tests/v5174-parlay-strip-test.js — v5.174 (owner 2026-12-12: "we need to correct this Parlay thing and make it more friendly"; approved mockup):
// Your entry is a wide strip at the TOP of the Parlay tab, three rows: (1) Your N picks, pays, needs X% a pick, Stake, Copy draft, Log; (2) the legs side by side as chips
// (name, pick, line, chance), one per row under 700 px; (3) what it pays each way and the warnings. The picks list stays below.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const now=Date.now(), H=3600e3, iso=ms=>new Date(ms).toISOString(), day=new Date(now).toLocaleDateString('en-CA',{timeZone:'America/Chicago'});
const gi=(h,a,b)=>({state:'pre',startISO:iso(now+h*H),timeCT:'',detail:'',teams:[{ha:'away',abbr:a},{ha:'home',abbr:b}]});
const prop=(name,a,b,h,p,q,book)=>({name,team:a,game:a+' @ '+b,matchup:a+' @ '+b,side:'O',sport:'NBA',market:'24.5 Points',kind:'prop',book:book||'Novig',offeredRaw:String(Math.round(-100*q/(1-q))),offeredProb:q,
  fairProb:p,fairRaw:'-150',mktProb:p,stars:3,evModel:'projection',projValue:27,gameInfo:gi(h,a,b),src:'api:NBA:props',apiKey:name});
const BOARD=[prop('Nv One','AAA','BBB',20,0.70,0.60),prop('Nv Two','CCC','DDD',21,0.69,0.60),prop('Nv Three','EEE','FFF',22,0.68,0.60),prop('Nv Four','GGG','HHH',23,0.67,0.60)];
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
  const empty=await p.evaluate(()=>{ const m=document.getElementById('pkMine'), app=document.getElementById('pkApp'), pool=document.getElementById('pkPool');
    return {txt:m.textContent, mineFirst:!!(m.compareDocumentPosition(app)&Node.DOCUMENT_POSITION_FOLLOWING), poolAfter:!!(m.compareDocumentPosition(pool)&Node.DOCUMENT_POSITION_FOLLOWING)}; });
  check('Your entry sits at the top of the Parlay tab, above the app chips and the picks list', empty.mineFirst && empty.poolAfter, empty);
  check('with fewer than 2 picks it says to tick 2 to 6 picks below', /tick 2 to 6 picks below/i.test(empty.txt), empty.txt);
  await p.evaluate(()=>{ const L=pkLegs(window._pkRows||[]); pkState.mine=L.slice(0,3).map(l=>l.key); renderParlays(); }); await p.waitForTimeout(300);
  const S=await p.evaluate(()=>{ const s=document.querySelector('#pkMine .pk-card.pk-strip'); if(!s) return null; const kids=[...s.children].map(c=>c.className);
    const r1=s.querySelector('.pk-s1'), r2=s.querySelector('.pk-chips'), r3=s.querySelector('.pk-s3');
    return {kids, title:(r1&&r1.querySelector('.pk-h b')||{}).textContent, r1:r1?r1.innerText.replace(/\s+/g,' '):'', stake:!!(r1&&r1.querySelector('.pk-stake')), copy:!!(r1&&r1.querySelector('.pk-copy')), log:!!(r1&&r1.querySelector('.pk-log')),
      chips:r2?[...r2.children].map(li=>li.innerText.replace(/\s+/g,' ')):[], ret:!!(r3&&r3.querySelector('.pk-ret')), order:r1&&r2&&r3?[r1,r2,r3].every((x,i,a)=>!i||(a[i-1].compareDocumentPosition(x)&Node.DOCUMENT_POSITION_FOLLOWING)):false}; });
  check('3 picks: a strip whose first three rows are the head row, the leg chips and the payout row, in that order', S && S.order && /pk-s1/.test(S.kids[0]) && /pk-chips/.test(S.kids[1]) && /pk-s3/.test(S.kids[2]), S);
  check('row 1: "Your 3 picks", what it pays, what it needs a pick, Stake, Copy draft and Log', S && S.title==='Your 3 picks' && /pays [\d.]+x/.test(S.r1) && /needs [\d.]+% a pick/.test(S.r1) && S.stake && S.copy && S.log, S);
  check('row 2: one chip per leg with its name, pick, line and chance', S && S.chips.length===3 && S.chips.every((t,i)=>/Nv (One|Two|Three)/.test(t) && /Over 24\.5/.test(t) && /\d+\.\d%/.test(t)), S&&S.chips);
  check('row 3: what it pays each way (the payout table)', S && S.ret, S);
  const pos=async w=>{ await p.setViewportSize({width:w,height:1000}); await p.waitForTimeout(250);
    return p.evaluate(()=>({sw:document.documentElement.scrollWidth, r:[...document.querySelectorAll('#pkMine .pk-chips > li')].map(li=>{ const b=li.getBoundingClientRect(); return {x:Math.round(b.left), y:Math.round(b.top), w:Math.round(b.width)}; }),
      strip:document.querySelector('#pkMine .pk-strip').getBoundingClientRect().right})); };
  for(const w of [1960,1280,1000]){ const P=await pos(w); check(w+' px: the legs sit side by side on one line, nothing past the right edge', P.r.length===3 && P.r.every(c=>c.y===P.r[0].y) && P.r[0].x<P.r[1].x && P.r[1].x<P.r[2].x && P.sw<=w, P); }
  for(const w of [690,390]){ const P=await pos(w); check(w+' px (under 700): one leg per row, stacked, full width, no sideways scroll', P.r.length===3 && P.r.every(c=>c.x===P.r[0].x) && P.r[0].y<P.r[1].y && P.r[1].y<P.r[2].y && P.sw<=w, P); }
  check('no page errors', !errs.length, errs);
} catch(e){ check('ran without an exception', false, String(e&&e.stack||e)); }
  console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail?1:0); })();
