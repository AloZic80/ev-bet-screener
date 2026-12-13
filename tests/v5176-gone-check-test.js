// node tests/v5176-gone-check-test.js [index.html] — v5.176 (owner 2026-12-12: "4 bets were in your log earlier and are gone": Hayton, Keller, Nylander, Sanderson were still in the log,
// saved again as "1.5 Shots On Goal" where the journal had "1.5 Shots on Goal"; Restore added duplicates). Checks: (1) a case change either way never reads as gone; (2) Restore never adds
// a bet the log already holds by id, book fill or the same bet in other words; (3) the cause: a second open copy whose log job was busy (logBusy) no longer saves its older list over a newer bet;
// (4) a fill whose bet went missing brings back the journal copy (same id and words), not a new row in the book's words. Must FAIL on v5.175 and PASS on v5.176.
const path=require('path'); const INDEX=path.join(__dirname,'..','index.html');
const { chromium } = require('playwright'); const fs=require('fs');
const html=fs.readFileSync(process.argv[2]||INDEX,'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,600))); };
(async()=>{ const b=await chromium.launch(); const ctx=await b.newContext({timezoneId:'America/Chicago', viewport:{width:1400,height:1000}});
  await ctx.addInitScript(()=>{ try{ if(localStorage.getItem('seeded')) return; localStorage.clear(); localStorage.setItem('seeded','1'); localStorage.setItem('mbev.pass','x'); }catch(e){} });
  const FILLS={fills:[], settlements:[], errors:{}};
  await ctx.route('**/*',r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html});
    if(/espn\.com/.test(u)) return r.fulfill({contentType:'application/json',body:'{"events":[]}'});
    if(/\/mine\/fills/.test(u)) return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(FILLS)});
    if(/\/mine\/receipts/.test(u)) return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:'{"fills":[],"settlements":[]}'});
    return r.abort(); });
  const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto('http://app.test/'); await p.waitForTimeout(1500);
  const bet=(id,name,mkt,stake,fills)=>({id, name, market:mkt, side:'O', kind:'prop', sport:'NHL', book:'Novig', odds:'-150', stake, date:'2026-12-12', start:'2026-12-13T00:00:00.000Z', fills:fills||[]});
  // (1) both directions of the case change; the journal row and the log row carry different ids and no shared fill (the words decide)
  for(const [jm,lm] of [['1.5 Shots on Goal','1.5 Shots On Goal'],['1.5 Shots On Goal','1.5  shots on goal']]){
    const r=await p.evaluate(([jm,lm,B])=>{ const mk=new Function('return '+B)(); logged=[]; window._jr={}; removedBets=[];
      logged.push(mk('old1','Barrett Hayton',jm,4.90)); jrNote(); logged=[mk('new1','Barrett Hayton',lm,4.90)]; saveLog(); jrNote(); jrRender();
      const el=document.getElementById('logLost'); return {n:jrMissing().length, hid:el.hidden, txt:el.textContent}; }, [jm,lm,bet.toString()]);
    check('a bet saved as "'+jm+'" and now in the log as "'+lm+'" is not called gone', r.n===0 && r.hid, r);
  }
  // a really gone bet is still shown (the change does not hide real losses)
  { const r=await p.evaluate(B=>{ const mk=new Function('return '+B)(); logged=[]; window._jr={}; removedBets=[];
      logged.push(mk('g1','Clayton Keller','1.5 Shots on Goal',1.92)); jrNote(); logged=[mk('g2','William Nylander','1.5 Shots On Goal',1.86)]; saveLog(); jrNote(); jrRender();
      const el=document.getElementById('logLost'); return {n:jrMissing().length, hid:el.hidden, txt:el.textContent}; }, bet.toString());
    check('a bet that is really gone (another player) is still shown', r.n===1 && !r.hid && /Clayton Keller/.test(r.txt), r); }
  // (2) Restore re-checks at the press: the twin in the book's words came back in between, so nothing is added
  { const r=await p.evaluate(B=>{ const mk=new Function('return '+B)(); logged=[]; window._jr={}; removedBets=[];
      logged.push(mk('s1','Jake Sanderson','1.5 Shots on Goal',1.99,['F9'])); jrNote(); logged=[]; saveLog(); jrRender();
      const shown=!document.getElementById('logLost').hidden;
      logged.push(mk('s2','Jake Sanderson','1.5 Shots On Goal',1.99,['F9']));
      const bt=[...document.querySelectorAll('#logLost button')].find(x=>/Restore/.test(x.textContent)); bt.click();
      return {shown, n:logged.length, ids:logged.map(x=>x.id)}; }, bet.toString());
    check('Restore never adds a bet the log already holds (same fill, words in another case)', r.shown && r.n===1 && r.ids[0]==='s2', r); }
  // (3) the cause: two open copies; the second one's log job is running (logBusy) while the first logs a bet, then the second saves its older list
  { await p.evaluate(()=>{ logged=[]; window._jr={}; removedBets=[]; saveLog(); });
    const q=await ctx.newPage(); q.on('pageerror',e=>errs.push(e.message)); await q.goto('http://app.test/'); await q.waitForTimeout(1500);
    await q.evaluate(()=>{ logBusy++; });   // e.g. the grader waiting on ESPN box scores: this copy does not re-read the log meanwhile
    await p.evaluate(B=>{ const mk=new Function('return '+B)(); logged.push(mk('tabA','Barrett Hayton','1.5 Shots on Goal',4.90)); saveLog(); }, bet.toString());
    await q.waitForTimeout(300);
    await q.evaluate(()=>{ saveLog(); logBusy--; });   // the job ends and saves what it holds
    const r=await q.evaluate(()=>{ const S=JSON.parse(lsPlain('mbev.log')||'[]'); return {stored:S.map(x=>x.id), mem:logged.map(x=>x.id)}; });
    check('a copy whose log job was busy does not save its older list over a bet another copy just logged', r.stored.includes('tabA') && r.mem.includes('tabA'), r);
    // a bet this copy had and took out stays out (the guard only keeps bets it never saw)
    const r2=await q.evaluate(()=>{ const i=logged.findIndex(x=>x.id==='tabA'); logged.splice(i,1); saveLog(); return JSON.parse(lsPlain('mbev.log')||'[]').map(x=>x.id); });
    check('a bet this copy itself took out is not put back by the guard', !r2.includes('tabA'), r2);
    await q.close(); }
  // (4) a Novig fill whose bet went missing: the journal copy comes back (its id and words), no new "Shots On Goal" row
  { FILLS.fills=[{book:'novig',id:'F77',ts:Date.now()-3600e3,action:'buy',price:0.6,qty:8.17,cost:4.90,fee:0,ref:'m77',outcome:'o77',bet:{kind:'prop',player:'William Nylander',statText:'SHOTS_ON_GOAL',line:1.5,side:'O',sport:'NHL',start:new Date(Date.now()+3*3600e3).toISOString()}}];
    const r=await p.evaluate(async B=>{ const mk=new Function('return '+B)(); logged=[]; window._jr={}; removedBets=[];
      const o=mk('orig77','William Nylander','1.5 Shots on Goal',4.90,['F77']); o.autoFrom='novig'; o.fillQty=8.17; o.fillCost=4.90; o.start=new Date(Date.now()+3*3600e3).toISOString(); o.date=ctDay(Date.now());
      logged.push(o); jrNote(); fillSeen['novig:F77']={s:'added',q:8.17}; logged=[]; saveLog();
      await syncFills(true); return logged.map(x=>({id:x.id, m:x.market, f:x.fills})); }, bet.toString());
    check('a fill whose bet went missing brings back the saved bet (same id, same words), not a new row in the book’s words', r.length===1 && r[0].id==='orig77' && r[0].m==='1.5 Shots on Goal', r); }
  check('no page errors', !errs.length, errs);
  console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail?1:0); })();
