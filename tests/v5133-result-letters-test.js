// node tests/v5133-result-letters-test.js — v5.133 (owner 2026-12-03: "instead of Pending, maybe just a P in Italic"; "Bold"; "Loss is L and Win is W"): the Bet log result is a bold letter; Push keeps its word.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); try{ const A=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const P=A.page;
  const r=await P.evaluate(()=>{ const bet=(res,o)=>Object.assign({id:'x'+res,kind:'prop',book:'DraftKings',odds:'+150',stake:10,result:res},o||{});
    const d=document.createElement('div'); d.innerHTML=resultBadge(bet('pending')); const pc=getComputedStyle((document.body.appendChild(d),d.firstChild)); const ital=pc.fontStyle, bold=+pc.fontWeight; d.remove();
    return {pend:resultBadge(bet('pending')), win:resultBadge(bet('win')), loss:resultBadge(bet('loss')), push:resultBadge(bet('push')), sold:resultBadge(bet('win',{sold:{price:12}})), q:resultBadge(bet('?')), none:resultBadge({id:'n'}), ital, bold}; });
  check('pending is a P with the res-p class and a title', />P<\/span>/.test(r.pend) && /res-p/.test(r.pend) && /title="Pending/.test(r.pend), r.pend);
  check('the P is italic and bold', r.ital==='italic' && r.bold>=700, [r.ital,r.bold]);
  check('a win is a W', />W<\/span>/.test(r.win) && /title="Win"/.test(r.win), r.win);
  check('a loss is an L and still has the dollars line', />L<\/span>/.test(r.loss) && /bl-pl/.test(r.loss), r.loss);
  check('a push still says PUSH', />PUSH</.test(r.push), r.push);
  check('SOLD, the ? tag and the dash are unchanged', /SOLD \$12\.00/.test(r.sold) && /\? ⓘ/.test(r.q) && /—/.test(r.none), [r.sold,r.q,r.none]);
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
