// node tests/v5134-ai-pickcheck-test.js — v5.134 J3 + J4: the pick check is a WARNING LABEL only. It is asked once per pick key for 30 minutes, shows "⚠ check" or "ℹ news" with the reason (and the source page), never hides a pick, never touches the stake or the Place button, and is silent when the AI helper is off or the Worker is old.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
(async()=>{ const b=await chromium.launch(); try{ const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page;
  const out=await P.evaluate(async()=>{ const mk=(n,o)=>Object.assign({name:n, sport:'NBA', market:'Over 11.5 Rebounds', side:'O', book:'novig', stake:3.5, offeredRaw:'+105', game:'DEN @ LAL', gameInfo:{startISO:'2026-12-05T02:00:00Z'}}, o||{});
    const r1=mk('Nikola Jokic'), r2=mk('LeBron James'), r3=mk('Anthony Davis'); const stakes=[r1,r2,r3].map(r=>r.stake).join();
    const calls=[]; const keep=window.aiCall; _pck={}; _pckFail=0; localStorage.setItem('mbev.ai.on','1'); localStorage.setItem('mbev.ai.status', JSON.stringify({setUp:true}));
    window.aiCall=async(job,input)=>{ calls.push({job,input}); return {ok:true,out:{picks:[{key:pxKey(r1),flag:'news',why:'Listed questionable.',url:'https://www.espn.com/x',at:'6:10 PM'},{key:pxKey(r2),flag:'check',why:'Two players share this name.'},{key:pxKey(r3),flag:'ok'}]},usd:0.02}; };
    const root=document.createElement('div'); root.innerHTML=[r1,r2,r3].map(r=>'<p><span data-pck="'+esc(pxKey(r))+'"></span></p>').join(''); document.body.appendChild(root);
    await pcheckPaint([r1,r2,r3], root); const txt=[...root.querySelectorAll('[data-pck]')].map(e=>e.textContent), htm=root.innerHTML;
    const n1=calls.length; await pcheckRun([r1,r2]); const n2=calls.length;   /* cached: no second call */
    _pck[pxKey(r1)].t=Date.now()-31*60e3; await pcheckRun([r1]); const n3=calls.length;   /* 31 minutes old: asked again */
    window.aiCall=async()=>({ok:false,code:'unknown_job',err:'x'}); _pck={}; _pckFail=0; const R=await pcheckRun([r1]); const failN=Object.keys(R).length; let again=0; window.aiCall=async()=>{ again++; return {ok:true,out:{picks:[]}}; }; await pcheckRun([r1]);   /* a failed call is not repeated for 10 minutes */
    localStorage.removeItem('mbev.ai.on'); _pck={}; _pckFail=0; let off=0; window.aiCall=async()=>{ off++; return {ok:true,out:{picks:[]}}; }; await pcheckRun([r1]);
    window.aiCall=keep; root.remove(); return {calls:n1, n2, n3, txt, htm, stakes, after:[r1,r2,r3].map(r=>r.stake).join(), sent:calls[0].input.picks.map(p=>Object.keys(p).sort().join()), job:calls[0].job, failN, again, off, label:pcheckLabel({flag:'ok'}), bad:pcheckLabel({flag:'check',why:'<img src=x onerror=alert(1)>'}), ver:/\$|stake|offered|price|passphrase/i.test(JSON.stringify(calls[0].input))}; });
  check('one pickcheck call for the three picks, with key, name, market, side, game, start, book only', out.job==='pickcheck' && out.calls===1 && out.sent[0]==='book,game,key,market,name,side,start', out);
  check('news shows "ℹ news", the reason, the source link and the time; check shows "⚠ check" and the reason; ok shows nothing', /ℹ news/.test(out.txt[0]) && /Listed questionable/.test(out.txt[0]) && /espn\.com/.test(out.htm) && /6:10 PM/.test(out.txt[0]) && /⚠ check/.test(out.txt[1]) && /Two players/.test(out.txt[1]) && out.txt[2]==='', out.txt);
  check('answers are kept 30 minutes per pick: no second call at once, one more after 31 minutes', out.n2===1 && out.n3===2, [out.n2,out.n3]);
  check('a failed call is not repeated for 10 minutes; nothing is shown for it', out.failN===0 && out.again===0, [out.failN,out.again]);
  check('with the AI helper off nothing is sent at all', out.off===0, out.off);
  check('no stake, price or money field is sent, and the picks\' stakes are unchanged afterwards', !out.ver && out.stakes===out.after, [out.stakes,out.after]);
  check('a label with an ok flag is empty; a reason with markup is escaped, not run', out.label==='' && !/<img/.test(out.bad) && /&lt;img/.test(out.bad), out.bad);
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
