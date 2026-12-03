// node tests/v5129-novig-ticket-test.js — v5.129 (owner 2026-12-03, the Dawson Mercer card: "this bet DOESNT say what to bet on. It just says YES"): the Novig "Type this" ticket and the Contract line of Copy for Claude. Names the market as Novig lists it, the button, the highest price and the most to pay. No bet, stake or decision changes.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); try{ const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page;
  const R=(o)=>Object.assign({book:'Novig',kind:'prop',name:'Dawson Mercer',sport:'NHL',market:'1.5 Shots',side:'O',offeredProb:0.475,fairProb:0.523,stake:2.5},o||{});
  const q=await P.evaluate((r)=>scNovigParts(r), R());
  check('Over 1.5 Shots at Novig is the 2+ market, press YES, named as Novig lists it (Shots on Goal)', q && q.market==='Dawson Mercer 2+ Shots on Goal' && q.btn==='YES', q);
  const u=await P.evaluate((r)=>scNovigParts(r), R({side:'U'})); check('Under 1.5 is the same 2+ market, press NO', u && u.market==='Dawson Mercer 2+ Shots on Goal' && u.btn==='NO', u);
  const w=await P.evaluate((r)=>scNovigParts(r), R({market:'2 Shots'})); check('a whole-number line can push: no ticket rather than a wrong one', w===null, w);
  const g=await P.evaluate((r)=>scNovigParts(r), R({kind:'moneyline'})); check('a game line gets no player ticket', g===null, g);
  const k=await P.evaluate((r)=>scNovigParts(r), R({book:'Kalshi'})); check('only Novig rows use this ticket', k===null, k);
  const line=await P.evaluate((r)=>scNovigLine(r), R()); check('the ticket names the market, the button, a limit in cents and the most to pay', /On Novig/.test(line) && /Dawson Mercer 2\+ Shots on Goal/.test(line) && /Press <b>YES<\/b>/.test(line) && /Limit <b>\d+¢<\/b>/.test(line) && /Most to pay <b>\$2\.50<\/b>/.test(line), line);
  const none=await P.evaluate((r)=>scNovigLine(r), R({offeredProb:0.95})); check('a price above La Contadora\'s highest gets no ticket', none==='', none);
  const t=await P.evaluate((r)=>scTicket(r), R()); check('scTicket now shows the Novig ticket under "Type this"', /Type this/.test(t) && /On Novig/.test(t), t.slice(0,200));
  const c=await P.evaluate((r)=>scContractTxt(r), R()); check('Copy for Claude gets a Contract: press YES on "Dawson Mercer 2+ Shots on Goal"', c==='press YES on "Dawson Mercer 2+ Shots on Goal"', c);
  const brief=await P.evaluate((r)=>jvPrefillBrief(r), R()); check('the brief carries a Contract line after the Pick line', /Pick: [^\n]*\nContract: press YES on/.test(brief), brief.slice(0,400));
  const nb=await P.evaluate((r)=>jvPrefillBrief(r), R({market:'2 Shots'})); check('when the app cannot work the contract out, the brief says so and tells Claude to ask', /Contract: not worked out by the app, so stop and ask me/.test(nb), nb.slice(0,300));
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
