// node tests/v5170-brain-check-test.js — v5.170 (Rebuild Step 2, the Worker brain check, practice only: it places nothing): the control page card "Worker brain check" reads
// GET /brain/shadow?days=1 with the page's usual two locks (x-screener-pass, x-sync-key; never shown) and says the last check time (Central), "the same list in N of M checks today",
// the no-comparison count with the latest reason, and up to 10 differences of the latest comparison in plain words, each tagged data or decision.
// A fake Worker answers: a good answer, a 404 (route missing), a network error, a 401. Each failure says "The Worker brain check is not running yet" and breaks nothing else.
const path=require('path'); const { chromium } = require('playwright');
const CTL='file://'+path.join(__dirname,'..','control.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const T0=Date.parse('2026-12-10T21:05:00Z');   /* 3:05 PM Central */
const it=(i,cls,why,o)=>Object.assign({key:'NBA|player '+i+'|points|O|2026-12-10', name:'Player '+i, book:'Novig', class:cls, why}, o||{});
const GOOD={ok:true, practiceOnly:true, brain:'v5.170', days:1, checks:12, same:9, none:4, decisions:2, last:{t:T0, kind:'none', why:'the tab’s list is 7 minutes old (more than 3), so no comparison was made'},
  rows:[{t:T0, kind:'none', why:'the tab’s list is 7 minutes old (more than 3), so no comparison was made'},
    {t:T0-300e3, kind:'diff', same:false, onlyWorker:[it(1,'decision','the tab said: not past the floor'), it(2,'data','the tab did not list it')], onlyTab:[it(3,'data','the Worker’s saved loads have no row for it'), it(4,'decision','the Worker refused it: the price is old')],
      stakeDiff:[it(5,'decision','the same row, another stake',{tab:2.5, worker:3}), ...[6,7,8,9,10,11,12].map(i=>it(i,'data','not the same row: price 0.5 vs 0.52',{tab:2, worker:1.5}))], notJudged:[]},
    {t:T0-600e3, kind:'none', why:'an older reason'}]};
(async()=>{ const b=await chromium.launch(); try{
  const NEW=Object.assign({}, GOOD, {judged:10, same:8, nothingJudged:2, compared:7, decisionCompared:5});   /* v5.171: Worker v3.200 answer: same counts only judged checks */
  for(const mode of ['good','404','neterr','401','good-full','good-v3200']){ const ctx=await b.newContext({viewport:{width:1280,height:900}, timezoneId:'America/Chicago'});
    await ctx.addInitScript(()=>{ try{ localStorage.setItem('mbev.pass','pw-secret'); localStorage.setItem('mbev.syncKey','sync-secret'); }catch(e){} });
    const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e))); const seen=[];
    await p.route(/^https?:/,r=>{ const u=r.request().url(); if(/\/brain\/shadow/.test(u)){ seen.push({u, h:r.request().headers()});
        if(mode==='404') return r.fulfill({status:404, contentType:'application/json', body:'{"error":"not found"}'});
        if(mode==='neterr') return r.abort();
        if(mode==='401') return r.fulfill({status:401, contentType:'application/json', body:'{"ok":false,"error":"wrong sync password","code":"bad_key"}'});
        return r.fulfill({status:200, contentType:'application/json', headers:{'access-control-allow-origin':'*'}, body:JSON.stringify(mode==='good-v3200'?NEW:GOOD)}); }
      return r.abort(); });
    await p.goto(CTL+(mode==='good-full'?'?full=1':'')); await p.waitForTimeout(700);
    if(mode!=='good-full') await p.evaluate(()=>{ document.getElementById('ctlMore').open=true; }); else await p.evaluate(()=>{ document.getElementById('tab-other').click(); });
    await p.waitForTimeout(150);
    const o=await p.evaluate(()=>{ const c=document.getElementById('bsCard'), L=document.getElementById('bsList'); return {title:c.querySelector('h2').textContent, vis:c.offsetHeight>0, box:document.getElementById('bsBox').textContent, items:L.hidden?[]:[...L.querySelectorAll('li')].map(x=>x.textContent), html:c.innerHTML, sys:document.getElementById('sysCard').offsetHeight>0, btn:!document.getElementById('bsGo').disabled}; });
    const nm=mode+': ';
    check(nm+'the card is there and named Worker brain check (practice only: it places nothing)', o.vis && /Worker brain check\s*\(practice only: it places nothing\)/.test(o.title), o.title);
    check(nm+'it asked GET /brain/shadow?days=1 once, with the passphrase and the sync code headers', seen.length===1 && /\/brain\/shadow\?days=1$/.test(seen[0].u) && seen[0].h['x-screener-pass']==='pw-secret' && seen[0].h['x-sync-key']==='sync-secret', seen.map(s=>s.u));
    check(nm+'no passphrase or sync code on the page', !/pw-secret|sync-secret/.test(o.html), null);
    if(mode==='good' || mode==='good-full'){
      check(nm+'last check time in Central, the same list in 9 of 12 checks, no comparison 4 with the latest reason', /Last check: Dec 10, 3:05 PM Central\./.test(o.box) && /The same list in 9 of 12 checks today\./.test(o.box) && /No comparison: 4 \(latest: the tab’s list is 7 minutes old \(more than 3\), so no comparison was made\)\./.test(o.box), o.box);
      check(nm+'up to 10 differences in plain words, each tagged data or decision, then how many more', o.items.length===11 && o.items[0]==='decisionOnly the Worker approved: NBA|player 1|points|O|2026-12-10 (the tab said: not past the floor)' && o.items[1].startsWith('dataOnly the Worker approved: NBA|player 2') && o.items[2]==='dataOnly the tab approved: NBA|player 3|points|O|2026-12-10 (the Worker’s saved loads have no row for it)' && o.items[3].startsWith('decisionOnly the tab approved:') && o.items[4]==='decisionStake differs: NBA|player 5|points|O|2026-12-10 (the tab $2.50, the Worker $3.00; the same row, another stake)' && o.items[10]==='and 2 more', o.items);
    } else if(mode==='good-v3200'){
      check(nm+'v5.171: with judged in the answer: the same list in 8 of 10 checks that could be judged, 5 picks had their decision compared, nothing to judge in 2, no comparison 4', /Last check: Dec 10, 3:05 PM Central\./.test(o.box) && /The same list in 8 of 10 checks that could be judged today\./.test(o.box) && /5 picks had their decision compared\./.test(o.box) && /Nothing to judge: 2 checks\./.test(o.box) && /No comparison: 4 \(latest: /.test(o.box) && !/of 12 checks/.test(o.box), o.box);
      check(nm+'the differences list is the same as before', o.items.length===11, o.items.length);
    } else {
      check(nm+'says plainly that the Worker brain check is not running yet, lists nothing', /^The Worker brain check is not running yet\./.test(o.box) && !o.items.length && (mode!=='401' || /sign in/.test(o.box)), o.box);
    }
    check(nm+'the rest of the page still works (Today strip shown, Check again ready), no page error', o.sys && o.btn && errs.length===0, errs);
    if(mode==='good'){ await p.evaluate(()=>document.getElementById('bsGo').click()); await p.waitForTimeout(300); check(nm+'Check again asks once more', seen.length===2, seen.length); }
    await ctx.close(); }
}catch(e){ fail++; console.log('FAIL crashed: '+(e&&e.stack||e)); } finally{ await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); } })();
