// node tests/v5118-now-test.js — v5.118 (owner 2026-12-02): the 🤖 Now button next to the Sentinels (Jarvis talks now, the Autopilot looks now), and the "0 approved because" line on the Autopilot report.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','index.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,400))); };
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.goto(FILE); await p.waitForTimeout(900);
  check('the 🤖 Now button sits right after the Sentinels button on the Board (v5.172: both inside More)', await p.evaluate(()=>{ const s=document.getElementById('shopBtn'), n=document.getElementById('nowBtn'); return !!s && !!n && s.nextElementSibling===n && /Now/.test(n.textContent) && !!n.closest('#boardMore'); }), null);
  const w=await p.evaluate(()=>apWhyTally([{why:'under your floor'},{why:'under your floor'},{why:'the price is old (last seen)'},{why:'no stake: screener said 5%, math says 9.5%'},{why:'under your floor'}]));
  check('the why-line counts the reasons, biggest first: 3 under your floor · 1 price old · 1 no stake', w==='3 under your floor · 1 price old · 1 no stake', w);
  const r=await p.evaluate(()=>{ window.apBoardCounts=()=>({novig:65,approved:0,near:[{name:'MIA to win',why:'under your floor'},{name:'TEN to win',why:'the price is old (last seen)'}]}); return apReportHtml(); });
  check('with 0 approved the report says why, in one line', /0 approved because:<\/b> 1 under your floor · 1 price old/.test(r), r);
  const r2=await p.evaluate(()=>{ window.apBoardCounts=()=>({novig:65,approved:2,near:[{name:'MIA to win',why:'under your floor'}]}); return apReportHtml(); });
  check('with approved picks the line is not shown (nothing to explain)', !/0 approved because/.test(r2) && !/approved because/.test(r2), r2);
  await p.evaluate(()=>{ window._nowCalls=0; window.autoTick=async function(m){ window._nowCalls+= m===true?1:0; return {sent:1}; }; });
  await p.evaluate(()=>{ document.getElementById('boardMore').open=true; }) /* v5.172: Now sits inside More */; await p.click('#nowBtn'); await p.waitForTimeout(400);
  const msg=await p.textContent('#nowMsg');
  check('pressing it runs the Autopilot look once (manual) and says what happened in one calm line', (await p.evaluate(()=>window._nowCalls))===1 && /Autopilot:/.test(msg) && /Jarvis/.test(msg), msg);
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
