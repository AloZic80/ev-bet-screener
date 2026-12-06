// node tests/v581-prophetx-slip-test.js — v5.81 (owner 2026-11-28: "make ProphetX open up prefilled on its link ... yes build it"): pressing the ProphetX logo on a bet asks the Worker for ProphetX's id for that exact bet
// (GET /mine/prophetx/slip) and opens ProphetX with it in the slip. Phone: ProphetX's OneLink; computer: its website link. No exact find: ProphetX's home page, and the reason is shown. Against a FAKE Worker.
const path=require('path'); const { chromium, devices } = require('playwright'); const fs=require('fs');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+'  → '+JSON.stringify(got)); };
const NOW=Date.parse('2026-11-28T18:00:00Z'), iso=ms=>new Date(ms).toISOString();
const BET={id:'px1',key:'px1',sport:'NBA',kind:'spread',book:'ProphetX',odds:'-110',stake:5,date:'2026-11-28',game:'LAL @ BOS',matchup:'LAL @ BOS',name:'BOS',team:'BOS',side:'',market:'-5.5',betnow:'BOS -5.5 -110',start:iso(NOW+5*3600e3),
  gameInfo:{state:'pre',startISO:iso(NOW+5*3600e3),teams:[{ha:'away',abbr:'LAL',name:'Los Angeles Lakers',loc:'Los Angeles',nick:'Lakers'},{ha:'home',abbr:'BOS',name:'Boston Celtics',loc:'Boston',nick:'Celtics'}]},snap:{at:iso(NOW-3600e3)}};
async function run(ctxOpt, answer){
  const b=await chromium.launch(); const ctx=await b.newContext(Object.assign({timezoneId:'America/Chicago'},ctxOpt)); await ctx.clock.install({time:new Date(NOW)});
  await ctx.addInitScript(L=>{ try{ if(sessionStorage.getItem('s')) return; sessionStorage.setItem('s','1'); localStorage.clear(); localStorage.setItem('mbev.log',JSON.stringify(L)); localStorage.setItem('mbev.pass','pass1234'); }catch(e){} }, [BET]);
  const p=await ctx.newPage(); const errs=[], asks=[], seen=[]; ctx.on('request',q=>{ if(/prophetx/.test(q.url())) seen.push(q.url()); }); p.on('pageerror',e=>errs.push(e.message));
  await ctx.route('**/*',r=>{ const u=r.request().url(), H={'access-control-allow-origin':'*','access-control-allow-headers':'*'}; if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html});
    if(/\/mine\/prophetx\/slip/.test(u)){ asks.push(new URL(u).searchParams); return r.fulfill({contentType:'application/json',headers:H,body:JSON.stringify(answer)}); }
    if(/espn/.test(u)) return r.fulfill({contentType:'application/json',headers:H,body:'{"events":[]}'}); return r.abort(); });
  await p.goto('http://app.test/'); await p.waitForTimeout(1200); await p.evaluate(()=>document.querySelector('.tab[data-view="v-log"]').click()); await p.waitForTimeout(300);
  const pages0=ctx.pages().length;
  await p.evaluate(()=>{ const i=document.querySelector('#logBody tr img.blogo'); i.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true})); }); await p.waitForTimeout(900);
  const st=await p.evaluate(()=>{ const el=document.getElementById('slipGo'), a=el&&el.querySelector('.slip-go-a'); return {shown:!!el&&!el.hidden, href:a&&a.getAttribute('href'), text:el&&el.innerText.replace(/\s+/g,' ')}; });
  const popup=seen.slice();
  await b.close(); return {st, asks:asks.map(a=>Object.fromEntries(a)), popup, errs}; }
(async()=>{
  const OK={ok:true,strikeId:'cccc3333cccc3333cccc3333cccc3333',odds:-110,event:'Los Angeles Lakers vs. Boston Celtics',market:'spread',selection:'Boston Celtics'};
  const ph=await run(devices['iPhone 13'], OK);
  check('the app asks the Worker for exactly this bet: the two teams, the start, the kind, the team and the line', ph.asks.length===1 && ph.asks[0].home==='Boston Celtics' && ph.asks[0].away==='Los Angeles Lakers' && ph.asks[0].kind==='spread' && ph.asks[0].team==='Boston Celtics' && ph.asks[0].line==='-5.5' && /^2026-11-28T23:00/.test(ph.asks[0].start), ph.asks);
  check('iPhone: the slip bar says "ProphetX slip is ready" and links ProphetX’s OneLink with the partner id, the id and the odds', ph.st.shown && /ProphetX slip is ready/.test(ph.st.text) && ph.st.href==='https://prophetx.onelink.me/E5Yi/autofill?deep_link_value=addtobetslip&deep_link_sub1=ProphetX&deep_link_sub2=cccc3333cccc3333cccc3333cccc3333&deep_link_sub3=-110' /* v5.146: + the partner id (deep_link_sub1), which ProphetX needs */, ph.st);
  const no=await run(devices['iPhone 13'], {ok:false, why:'ProphetX has no game with exactly these two teams at that time'});
  check('no exact find: ProphetX’s home page, with the reason shown (never a guessed slip)', no.st.shown && no.st.href==='https://www.prophetx.co/' && /no game with exactly these two teams/.test(no.st.text), no.st);
  const dk=await run({viewport:{width:1280,height:900}}, OK);
  check('computer: the new tab opens ProphetX’s website link with the id, the same id as line_ids, the partner id and the odds', dk.popup.some(u=>u==='https://www.prophetx.co/?action=addtobetslip&line_id=cccc3333cccc3333cccc3333cccc3333&line_ids=cccc3333cccc3333cccc3333cccc3333&partner_id=ProphetX&odds=-110') /* v5.146: + partner_id: without it ProphetX ignores the link */, dk.popup);
  check('no page errors', ph.errs.length+no.errs.length+dk.errs.length===0, [ph.errs,no.errs,dk.errs].flat().slice(0,3));
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
