// node tests/v586-already-bet-test.js [index.html] — v5.86 (audit part 3, the Isaiah Joe card): (1) the bet box is open while a Polymarket fill is read and logged: the open box now says ALREADY BET and Save becomes "Save bet anyway", and pressing Save once does not add a second bet;
// (2) "3 Point Field Goals" and its kin read as threes, not field goals. Adapted from the audit finder's reproduction (editor.js).
const { chromium } = require('playwright'); const fs=require('fs');
const html=fs.readFileSync(process.argv[2]||require('path').join(__dirname,'..','index.html'),'utf8');
const NOW=Date.parse('2026-11-27T22:50:00Z'), iso=ms=>new Date(ms).toISOString(), START=Date.parse('2026-11-28T00:30:00Z');
const FILL={"book":"poly","id":"o:E006XV5035PB","order":"E006XV5035PB","ts":1795820050838,"action":"buy","price":0.5599,"qty":4,"cost":2.2395,"fee":0.11,"ref":"astatc-nba-mil-det-2026-11-27-3pm-isajoe-gte4","side":"no","title":"Isaiah Joe","taker":true,"bet":{"sport":"NBA","away":"MIL","home":"DET","start":"2026-11-28T00:30:00Z","title":"Isaiah Joe","kind":"prop","player":"Isaiah Joe","statText":"threes","line":3.5,"side":"U"},"ids":["E006XV5GF5Q0","E006XV5GD5Q1"],"pieces":2};
const T=(ha,abbr,loc,nick)=>({ha,id:abbr,abbr,name:loc+' '+nick,loc,nick,logo:'',rec:'',color:'333333',alt:'ffffff'});
const GI={state:'pre',startISO:iso(START),timeCT:'6:30 PM',detail:'',teams:[T('away','MIL','Milwaukee','Bucks'),T('home','DET','Detroit','Pistons')]};
const row=o=>Object.assign({name:'Isaiah Joe', game:'DET @ MIL', matchup:'DET @ MIL', side:'U', sport:'NBA', market:'3.5 Three Pointers Made', kind:'prop', book:'Polymarket US', offeredRaw:'-127', fairRaw:'-140', offeredProb:0.5599, fairProb:0.60, mktProb:0.585, screenerEV:5, stars:4, evModel:'market', team:'DET', apiKey:'e1-m-p-under', src:'api:NBA', loadedAt:iso(NOW-60e3), gameInfo:GI},o||{});
const V=JSON.parse(process.env.V||'[{"name":"plain"},{"name":"log in the book words","desc":true},{"name":"cost typed without the fee","stake":2.24}]');
(async()=>{ const b=await chromium.launch(); const out=[];
 for(const v of V){
  const ctx=await b.newContext({timezoneId:'America/Chicago',viewport:{width:1280,height:900}}); await ctx.clock.install({time:new Date(NOW)});
  await ctx.addInitScript(([R,L])=>{ try{ if(sessionStorage.getItem('s')) return; sessionStorage.setItem('s','1'); localStorage.clear(); localStorage.setItem('mbev.fillV','95');
    localStorage.setItem('mbev.cfg',JSON.stringify({books:['Polymarket US','DraftKings']})); localStorage.setItem('mbev.board',JSON.stringify({v:1,savedAt:new Date().toISOString(),slate:'2026-11-27',rows:R})); if(L) localStorage.setItem('mbev.log',JSON.stringify(L)); }catch(e){} }, [[row(v.row)], v.log||null]);
  const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  let fills=[];
  await p.route('**/*',r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html});
    if(/\/mine\/fills/.test(u)) return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({fills, settlements:[], errors:{}})});
    if(/\/mine\/receipts/.test(u)) return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({fills:[], settlements:[]})});
    if(/api\.0xbeta\.dev/.test(u)) return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{}'});
    if(/espn/.test(u)) return r.fulfill({contentType:'application/json',body:'{"events":[]}'}); return r.abort(); });
  await p.goto('http://app.test/'); await p.waitForTimeout(1500);
  const modeOf=await p.evaluate(async()=>{ for(const m of Object.keys(MODES)){ setMode(m); await new Promise(r=>setTimeout(r,120)); if([...document.querySelectorAll('#placeCards .pcard')].some(x=>/Isaiah Joe/.test(x.textContent))) return m; } return null; });
  const card=()=>p.evaluate(()=>{ const c=[...document.querySelectorAll('#placeCards .pcard')].find(x=>/Isaiah Joe/.test(x.textContent)); return c?{txt:c.innerText.replace(/\s+/g,' ').slice(0,200), already:/ALREADY BET/.test(c.innerText), editor:!!c.querySelector('.editor')}:null; });
  const before=await card();
  await p.evaluate(()=>{ const c=[...document.querySelectorAll('#placeCards .pcard')].find(x=>/Isaiah Joe/.test(x.textContent)); c.querySelector('button.bet-btn').click(); }); await p.waitForTimeout(300);
  const opened=await card();
  // he places at Polymarket now; the app reads the fill (the minute timer)
  if(!v.desc) fills=[FILL]; await ctx.clock.fastForward(5*60e3);
  if(v.desc) await p.evaluate(F=>{ autoAddFromDesc(F); fillSeen[F.book+':'+F.id]={s:'added',q:F.qty}; myFillsSet(myFillsKeep([F])); refresh(); }, FILL); else await p.evaluate(async()=>{ fillBusy=false; await syncFills(true); }); await p.waitForTimeout(500);
  const mid={card:await card(), log:await p.evaluate(()=>logged.map(x=>x.name+' | '+x.market+' | '+x.book+' | $'+x.stake)), prior:await p.evaluate(()=>lastRows.filter(r=>/Joe/.test(r.name)).map(r=>!!r.prior)), held:await p.evaluate(()=>!!_boardPending), boxMsg:await p.evaluate(()=>{ const c=[...document.querySelectorAll('#placeCards .pcard')].find(x=>/Isaiah Joe/.test(x.textContent)); const e=c&&c.querySelector('.editor .eb-msg'); return e?e.textContent:''; }), boxBtn:await p.evaluate(()=>{ const c=[...document.querySelectorAll('#placeCards .pcard')].find(x=>/Isaiah Joe/.test(x.textContent)); const e=c&&c.querySelector('.editor .eb-save'); return e?e.textContent:''; })};
  // he types what he paid and presses Save on the card
  const saved=await p.evaluate(async(v)=>{ const c=[...document.querySelectorAll('#placeCards .pcard')].find(x=>/Isaiah Joe/.test(x.textContent)); const ed=c&&c.querySelector('.editor'); if(!ed) return 'no editor';
    if(v.book){ const s=ed.querySelector('.eb-book'); s.value=v.book; s.dispatchEvent(new Event('change',{bubbles:true})); }
    const setv=(c,x)=>{ const e=ed.querySelector(c); if(e){ e.value=String(x); e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true})); } }; const S=v.stake||2.35; setv('.eb-stake',S); setv('.eb-cost',S); setv('.eb-pct',56); setv('.eb-win',4.00);
    const sv=ed.querySelector('.eb-save'); sv.click(); await new Promise(r=>setTimeout(r,400)); const m=(ed.querySelector('.eb-msg')||{}).textContent||''; return {msg:m.slice(0,200), btn:sv.textContent}; }, v);
  await p.waitForTimeout(600);
  const after={log:await p.evaluate(()=>logged.map(x=>x.name+' | '+x.market+' | '+x.book+' | $'+x.stake)), card:await card()};
  out.push({v:v.name, modeOf, before, opened, mid, saved, after, errs}); await ctx.close(); }
 let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,400))); };
 for(const o of out){ const nm='['+o.v+'] ';
  check(nm+'the card was shown and its box opened', !!(o.before&&o.opened&&o.opened.editor), o.opened);
  check(nm+'the fill was logged while the box was open (one Isaiah Joe bet) and the redraw was held', o.mid.log.filter(x=>/Isaiah Joe/.test(x)).length===1 && o.mid.held===true, o.mid);
  check(nm+'the OPEN box says ALREADY BET and its Save button reads "Save bet anyway" before Save is pressed', /ALREADY BET/.test(o.mid.boxMsg||'') && /Save bet anyway/.test(o.mid.boxBtn||''), [o.mid.boxMsg, o.mid.boxBtn]);
  check(nm+'pressing Save once does not add a second bet', o.after.log.filter(x=>/Isaiah Joe/.test(x)).length===1, o.after.log);
  check(nm+'no page errors', !o.errs.length, o.errs); }
 await b.close();
 const t=require('fs').readFileSync(process.argv[2]||require('path').join(__dirname,'..','index.html'),'utf8'); const m=/const STAT_FAM=\[[\s\S]*?\n\];/.exec(t);
 let fam=null; try{ fam=new Function('us_', m[0]+'; return STAT_FAM;')(x=>String(x||'').toLowerCase()); }catch(e){}
 const famOf=s=>{ const hit=fam&&fam.find(x=>x[0].test(s.toLowerCase())); return hit?hit[1]:null; };
 for(const [s,w] of [['3 Point Field Goals','threes'],['Three Point Field Goals Made','threes'],['3PT FG Made','threes'],['Three Pointers Made','threes'],['Threes','threes'],['Field Goals Made','fg'],['Longest Field Goal','long']]) check('the stat list reads "'+s+'" as '+w, famOf(s)===w, famOf(s));
 console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();