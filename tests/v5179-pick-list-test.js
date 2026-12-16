// node tests/v5179-pick-list-test.js — v5.179 (audit GATE-1, owner 2026-12-14: "check why it didn't make bets today even when armed").
// The Worker refuses the WHOLE pick list (HTTP 400) when one logged bet's team code is not 2 to 6 letters or digits. Since v5.174 the app reads college codes
// with & or - (TA&M, M-OH, W&M), so ONE logged bet on such a game stopped every publish for 3 days, and nothing on screen said so (the error went to a variable
// nobody read). Checked here: such a bet is sent with no codes (so the list is accepted), a plain pair is sent as before, every entry passes the Worker's own
// rule, and a list the Worker did not take is said in the Autopilot line and cleared when the next one goes through.
const L=require('./v527-jarvis-lib.js'); const {chromium, ev, safe, open}=L;
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,700))); };
const WORKER_OK=x=>!!x && typeof x==='object' && typeof x.name==='string' && x.name.length<=80 && Array.isArray(x.teams) && x.teams.length<=2 && x.teams.every(t=>typeof t==='string' && /^[A-Za-z0-9]{2,6}$/.test(t));   // the rule in the Worker (src/cabridge.js)
(async()=>{ const b=await chromium.launch(); const X=await open(b,1280);
  await safe('the team codes', async()=>{
    const R=await ev(X.p,()=>{ const d=ctDay(Date.now()); logged=[
        {name:'Aggie QB Over 200.5 Passing Yards', date:d, kind:'prop', game:'TA&M @ TEX', start:''},
        {name:'Duke', date:d, kind:'moneyline', game:'DUKE @ UNC', start:''},
        {name:'Miami OH +3.5', date:d, kind:'spread', game:'M-OH @ BGSU', start:''},
        {name:'Tribe guard Over 12.5 Points', date:d, kind:'prop', game:'W&M @ UNC', start:''},
        {name:'A bet with no game text', date:d, kind:'prop', game:'', start:''}];
      return {raw:[teamsOf('TA&M @ TEX'), teamsOf('M-OH @ BGSU'), teamsOf('DUKE @ UNC')], mg:caMineGames()}; });
    check('the app still READS a college code with & or - (v5.174): TA&M, M-OH', JSON.stringify(R.raw)==='[["TA&M","TEX"],["M-OH","BGSU"],["DUKE","UNC"]]', R.raw);
    const by=n=>(R.mg||[]).find(x=>x.name.indexOf(n)===0)||{};
    check('a logged bet whose game has a code with & or - is sent with NO codes (TA&M, M-OH, W&M)', JSON.stringify([by('Aggie').teams, by('Miami').teams, by('Tribe').teams])==='[[],[],[]]', R.mg);
    check('a plain pair is sent as before (DUKE, UNC)', JSON.stringify(by('Duke').teams)==='["DUKE","UNC"]', by('Duke'));
    check('a bet with no game text is sent with no codes, as before', JSON.stringify(by('A bet').teams)==='[]', by('A bet'));
    check('all five bets are in the list and EVERY entry passes the Worker’s own rule (one failing entry refuses the whole list)', (R.mg||[]).length===5 && R.mg.every(WORKER_OK), R.mg);
  });
  await safe('a refused list is said on screen', async()=>{
    let answer={status:400, body:{ok:false, error:'mineGames: [{name, kind, teams:[code, code], start}], up to 400'}}, posts=0;
    await X.p.route(/api\.0xbeta\.dev\/ca\/picks/, r=>{ if(r.request().method()==='POST') posts++; return r.fulfill({status:answer.status, contentType:'application/json', body:JSON.stringify(answer.body)}); });
    let R=await ev(X.p,async()=>{ SY={on:true,key:'k',dev:'t'}; window._caPErr=null; await caPicksPush(true); return {err:window._caPErr, html:acErrHtml(), line:(document.getElementById('acLine')||{}).innerHTML||''}; });
    check('the list was posted and refused', posts===1 && /mineGames/.test(String(R.err||'')), [posts,R.err]);
    check('the Autopilot line says the pick list did not reach the Worker, with the Worker’s reason, and that it is tried again', /Your pick list did not reach the Worker: mineGames/.test(R.html) && /tried again each minute/.test(R.html) && /Your pick list did not reach the Worker/.test(R.line), [R.html,R.line.slice(-300)]);
    answer={status:200, body:{ok:true, count:1, at:1}};
    R=await ev(X.p,async()=>{ await caPicksPush(true); return {err:window._caPErr, html:acErrHtml(), line:(document.getElementById('acLine')||{}).innerHTML||''}; });
    check('once a list goes through, the words are gone', posts===2 && !R.err && !/pick list did not reach/.test(R.html) && !/pick list did not reach/.test(R.line), [posts,R.err,R.html]);
    answer={status:500, body:null};
    R=await ev(X.p,async()=>{ await caPicksPush(true); return {err:window._caPErr, html:acErrHtml()}; });
    check('a Worker error with no words says the status', /status 500/.test(String(R.err||'')) && /Your pick list did not reach the Worker: status 500/.test(R.html), R);
  });
  check('no page errors', X.errs.length===0, X.errs.slice(0,3));
  await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
