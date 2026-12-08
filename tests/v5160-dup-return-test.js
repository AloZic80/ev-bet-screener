// node tests/v5160-dup-return-test.js — v5.160 (owner 2026-12-08: the Bet log keeps showing the SAME old duplicate pairs after Keep A / Keep B / Keep the book's row): a bet you removed that came from a book fill was logged AGAIN by the next fill read (a grown order, a device whose seen marks were empty) or by a device joining the sync. Only fillLost looked at the removed list.
const path=require('path'); const INDEX=path.join(__dirname,'..','index.html');
const { chromium } = require('playwright'); const fs=require('fs');
const html=fs.readFileSync(process.argv[2]||INDEX,'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,700))); };
const NOW=Date.now(), H=3600e3, iso=t=>new Date(t).toISOString(), CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
const dayCT=t=>new Date(t).toLocaleDateString('en-CA',{timeZone:'America/Chicago'});
const TEN_START=NOW-6*H, NFL_START=NOW-5*H;
// what Worker v3.92 sends (its own words): a tennis moneyline has no team code; it now carries the other side, the league, the sport and the event
const fill=(order, ref, oi, price, qty, cost, bet, ago)=>({book:'novig', id:'o:'+order, order, ids:['f-'+order], pieces:1, ref, outcome:ref+'-o'+oi, price, qty, cost, fee:0, ts:NOW-(ago||7*H), action:'buy', side:null, taker:true, title:bet?bet.desc:null, bet});
const TEN_NEW={sport:null, start:iso(TEN_START), title:'V. Lepchenko · V. Lepchenko', desc:'V. Lepchenko', eventId:'ev-ten', league:'WTA', sportName:'TENNIS', eventDesc:'L. Samson vs V. Lepchenko', opp:'L. Samson', kind:'moneyline', teamName:'V. Lepchenko', team:null};
const TEN_OLD={sport:null, start:iso(TEN_START), title:'V. Lepchenko · V. Lepchenko', desc:'V. Lepchenko', eventId:'ev-ten', kind:'moneyline', teamName:'V. Lepchenko', team:null};   // what Worker v3.91 sent
const NFL_CODE={sport:null, start:iso(NFL_START-60*60e3), title:'CHI @ PHI MONEYLINE · PHI', desc:'CHI @ PHI MONEYLINE', eventId:'ev-nfl', away:'CHI', home:'PHI', league:'NFL', sportName:'FOOTBALL', opp:'CHI', kind:'moneyline', teamName:'PHI', team:'PHI'};
const NFL_NAME={sport:null, start:iso(NOW+30*H), title:'Raiders @ Chiefs · Chiefs', desc:'Raiders @ Chiefs', eventId:'ev-kc', league:'NFL', sportName:'FOOTBALL', eventDesc:'Las Vegas Raiders at Kansas City Chiefs', opp:'Raiders', kind:'moneyline', teamName:'Chiefs', team:null};
const F_TEN=fill('ord-lep','mkt-ten',0,0.22,4.44,0.9768,TEN_NEW), F_NFL=fill('ord-phi','mkt-nfl',1,0.4505,2.22,1,NFL_CODE,6*H), F_KC=fill('ord-kc','mkt-kc',0,0.6667,1.5,1,NFL_NAME,5*H);
const nfl=(id, t, away, home, as, hs)=>{ const post=NOW>t+3.5*H; return {id, date:iso(t), name:away+' at '+home, shortName:away+' @ '+home, status:{type:{state:post?'post':'pre', completed:post, shortDetail:post?'Final':'Scheduled', name:post?'STATUS_FINAL':'STATUS_SCHEDULED'}},
  competitions:[{competitors:[{homeAway:'away', score:String(as), winner:post?as>hs:undefined, team:{abbreviation:away, displayName:away+' Team', shortDisplayName:away}},{homeAway:'home', score:String(hs), winner:post?hs>as:undefined, team:{abbreviation:home, displayName:home+' Team', shortDisplayName:home}}]}]}; };
const NFL=[nfl('e1', NFL_START, 'PIT', 'DEN', 17, 24), nfl('e2', NFL_START-60*60e3, 'CHI', 'PHI', 10, 23)];
async function boot(seed){ const b=await chromium.launch(); const ctx=await b.newContext({timezoneId:'America/Chicago', viewport:{width:1400,height:1000}});
  await ctx.addInitScript(S=>{ try{ if(sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded','1'); localStorage.clear(); localStorage.setItem('mbev.pass','x'); localStorage.setItem('mbev.fillV','95'); Object.entries(S||{}).forEach(([k,v])=>localStorage.setItem(k, typeof v==='string'?v:JSON.stringify(v))); }catch(e){} }, seed||{});
  const p=await ctx.newPage(); const W={fills:[], settlements:[], errs:[], urls:[]}; p.on('pageerror',e=>W.errs.push(e.message)); p.on('dialog',d=>d.accept());
  await p.route('**/*',r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html});
    if(/espn\.com/.test(u)) return r.fulfill({contentType:'application/json',headers:CORS,body:JSON.stringify(/football\/nfl\/scoreboard/.test(u)?{week:{number:12},events:NFL}:{events:[]})});
    if(/\/mine\//.test(u)) W.urls.push(u);
    if(/\/mine\/receipts/.test(u)) return r.fulfill({contentType:'application/json',headers:CORS,body:'{"fills":[],"settlements":[]}'});
    if(/\/mine\/fills/.test(u)) return r.fulfill({contentType:'application/json',headers:CORS,body:JSON.stringify({fills:W.fills, settlements:W.settlements, errors:{}, notes:{}})});
    if(/\/mine\/orders/.test(u)) return r.fulfill({contentType:'application/json',headers:CORS,body:'{"orders":[],"errors":{}}'});
    if(r.request().method()==='OPTIONS') return r.fulfill({status:204,headers:CORS}); return r.abort(); });
  await p.goto('http://app.test/'); await p.waitForTimeout(1500);
  const read=async()=>{ await p.evaluate(()=>syncFills(true)); await p.waitForTimeout(700); };
  const bets=()=>p.evaluate(()=>logged.map(L=>({id:L.id, name:L.name, market:L.market, kind:L.kind, sport:L.sport, game:L.game, team:L.team, date:(typeof gameDayOf==='function'?gameDayOf(L):L.date), start:L.start, stake:L.stake, odds:L.odds, book:L.book, autoFrom:L.autoFrom, fills:L.fills, result:L.result, resultSrc:L.resultSrc, gradedBy:L.gradedBy, bookPaid:L.bookPaid, manual:L.manual, fixedFrom:L.fixedFrom, fitOk:L.fitOk, edits:L.edits, snap:L.snap, win:(typeof betProfit==='function'?betProfit(Object.assign({},L,{result:'win'})):null)})));
  return {b, p, W, read, bets}; }
(async()=>{
  const F=(o)=>Object.assign(fill('ord-lep','mkt-ten',0,0.22,4.44,0.9768,TEN_NEW),o||{});
  const cnt=S=>S.p.evaluate(()=>logged.filter(x=>(x.fills||[]).includes('o:ord-lep')).length);
  const rm=S=>S.p.evaluate(()=>{ const b=logged.find(x=>(x.fills||[]).includes('o:ord-lep')); removeBet(b,0); });
  { const S=await boot(); S.W.fills=[F()]; await S.read();
    check('the fill is logged once', await cnt(S)===1, await cnt(S));
    await rm(S); check('Keep A, remove B takes it out', await cnt(S)===0, await cnt(S));
    await S.read(); await S.read(); check('same read again: not logged again', await cnt(S)===0, await cnt(S));
    S.W.fills=[F({qty:6,cost:1.32})]; await S.read(); check('the order grows (a partial fill): the removed bet is NOT logged again', await cnt(S)===0, await cnt(S));
    await S.b.close(); }
  { const S=await boot(); S.W.fills=[F()]; await S.read(); await rm(S);
    await S.p.evaluate(()=>{ fillSeen={}; saveFills(); }); await S.read();
    check('a device whose seen marks are empty: the removed bet is NOT logged again', await cnt(S)===0, await cnt(S));
    await S.p.evaluate(()=>{ const f=fillPending.slice(); return f.length; });
    check('and nothing waits in From your books for it', await S.p.evaluate(()=>fillPending.length)===0, await S.p.evaluate(()=>fillPending.length));
    check('no page errors', !S.W.errs.length, S.W.errs); await S.b.close(); }
  { const S=await boot();   // a device joining the sync that re-logged the fill of a bet removed elsewhere
    const r=await S.p.evaluate(()=>{ const mk=(id,fl)=>({id, name:'V. Lepchenko', sport:'WTA', market:'Moneyline', side:'', book:'Novig', odds:'+355', stake:0.98, kind:'moneyline', date:'2026-12-01', fills:fl});
      const gone=Object.assign(mk('old-1',['o:ord-lep']),{removedAt:'2026-12-02T01:00:00.000Z', lost:0});
      logged=[mk('new-1',['o:ord-lep']), mk('keep-1',['o:other'])]; removedBets=[]; SY={on:true, ready:true, key:'x', dev:'t', meta:syncNewMeta(), busy:false, applying:false, err:''};
      const doc={v:1, coll:{log:{}, removed:{['old-1@'+gone.removedAt]:{v:gone, m:5}}}, del:{}, set:{}};
      SY.applying=true; try{ syncMergeAll(doc, true); } finally{ SY.applying=false; }
      return logged.map(x=>x.id).join(); });
    check('joining the sync: a copy of a removed bet (same fill, new id) is left out, a different bet stays', r==='keep-1', r);
    await S.b.close(); }
  { const S=await boot();   // review: a hand-saved bet (no fills) survives a join when the cloud removed list is not empty; a pending fill of a removed bet is dropped
    const r=await S.p.evaluate(()=>{ const mk=(id,fl)=>({id, name:'Hand Bet', sport:'WTA', market:'Moneyline', side:'', book:'Novig', odds:'+155', stake:1, kind:'moneyline', date:'2026-12-01', fills:fl});
      const gone=Object.assign(mk('old-2',['o:ord-lep']),{removedAt:'2026-12-02T01:00:00.000Z', lost:0});
      logged=[mk('hand-1',[]), mk('hand-2',undefined)]; removedBets=[]; SY={on:true, ready:true, key:'x', dev:'t', meta:syncNewMeta(), busy:false, applying:false, err:''};
      const doc={v:1, coll:{log:{}, removed:{['old-2@'+gone.removedAt]:{v:gone, m:5}}}, del:{}, set:{}};
      SY.applying=true; try{ syncMergeAll(doc, true); } finally{ SY.applying=false; }
      return logged.map(x=>x.id).sort().join(); });
    check('joining the sync: hand-saved bets with no fills are never dropped', r==='hand-1,hand-2', r);
    const q=await S.p.evaluate(()=>{ logged=[]; removedBets=[{id:'r1', name:'x', fills:['o:ord-lep'], removedAt:'2026-12-02T01:00:00.000Z', lost:0}]; fillSeen={};
      fillPending=[{book:'novig', id:'o:ord-lep', ids:['f-ord-lep'], qty:4, price:0.22, cost:1, action:'buy', ts:Date.now()-7*3600e3, desc:'V. Lepchenko', title:'V. Lepchenko', start:new Date(Date.now()-6*3600e3).toISOString()}];
      try{ pendingAutoAdd(); }catch(e){ return {err:String(e)}; } return {pending:fillPending.length, logged:logged.length}; });
    check('a pending fill of a removed bet is dropped, not logged', q && q.pending===0 && q.logged===0, q);
    await S.b.close(); }
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})();
