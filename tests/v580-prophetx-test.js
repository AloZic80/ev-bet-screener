// node tests/v580-prophetx-test.js — v5.80 (owner 2026-11-28: "make ProphetX open up prefilled on its link. Let me get you its logo icon"; "need the logo to just leave x"; "Yes, that one").
// ProphetX has its X mark and opens its site from a logged bet's logo (no prefilled slip yet: its share link carries ProphetX's own ids, which the app does not have; the card says so).
const path=require('path'); const { chromium, devices } = require('playwright'); const fs=require('fs');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+'  → '+JSON.stringify(got)); };
const NOW=Date.parse('2026-11-28T18:00:00Z'), iso=ms=>new Date(ms).toISOString();
const BET={id:'px1',key:'px1',sport:'NBA',kind:'prop',book:'ProphetX',odds:'+100',stake:5,date:'2026-11-28',game:'LAL @ BOS',matchup:'LAL @ BOS',name:'Jayson Tatum',side:'O',market:'Points',betnow:'O 26.5 +100',start:iso(NOW+5*3600e3),snap:{at:iso(NOW-3600e3)}};
(async()=>{
  const b=await chromium.launch(); const ctx=await b.newContext(Object.assign({timezoneId:'America/Chicago'},devices['iPhone 13'])); await ctx.clock.install({time:new Date(NOW)});
  await ctx.addInitScript(L=>{ try{ if(sessionStorage.getItem('s')) return; sessionStorage.setItem('s','1'); localStorage.clear(); localStorage.setItem('mbev.log',JSON.stringify(L)); }catch(e){} }, [BET]);
  const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await ctx.route('**/*',r=>{ const u=r.request().url(), H={'access-control-allow-origin':'*'}; if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html});
    if(/espn/.test(u)) return r.fulfill({contentType:'application/json',headers:H,body:'{"events":[]}'}); return r.abort(); });
  await p.goto('http://app.test/'); await p.waitForTimeout(1200); await p.evaluate(()=>document.querySelector('.tab[data-view="v-log"]').click()); await p.waitForTimeout(300);
  const logo=await p.evaluate(()=>{ const i=document.querySelector('#logBody tr img.blogo'); return i?{alt:i.alt,src:(i.src||'').slice(0,40),w:i.getBoundingClientRect().width,go:i.classList.contains('go')}:null; });
  check('a bet logged at ProphetX shows ProphetX’s X mark (a picture, not just the name) and it is clickable', logo && /ProphetX/i.test(logo.alt) && /^data:image\/svg\+xml/.test(logo.src) && logo.w>5 && logo.go, logo);
  await p.evaluate(()=>{ const i=document.querySelector('#logBody tr img.blogo'); i.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true})); }); await p.waitForTimeout(800);
  const st=await p.evaluate(()=>{ const el=document.getElementById('slipGo'), a=el&&el.querySelector('.slip-go-a'); return {shown:!!el && !el.hidden, href:a&&a.getAttribute('href'), text:el&&el.innerText.replace(/\s+/g,' ')}; });
  check('pressing it opens ProphetX’s site and says plainly there is no prefilled slip (find the bet in the app)', st.shown && st.href==='https://www.prophetx.co/' && /ProphetX: (no prefilled slip, find the bet in the app|this card has no game, side, line or stat the app can send)/.test(st.text), st);
  check('no page errors', errs.length===0, errs.slice(0,3));
  await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
