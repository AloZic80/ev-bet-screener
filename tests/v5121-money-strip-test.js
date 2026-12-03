// node tests/v5121-money-strip-test.js — v5.121 (owner 2026-12-02: "a line with REAL true math ... Money Betted, i consider LOST ... money lost > money won. Make a Possible against it, but subtle ... in a drop down, but in a streak 1 LINE"): the one-line money strip on the Bet log: Lost = every dollar bet (open bets included), Won back = what settled bets paid (stake and win), Net = won back minus lost, a quiet possible for the open ones; click it for today, the month and all time.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','index.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.goto(FILE); await p.waitForTimeout(900);
  const r=await p.evaluate(()=>{ try{ document.querySelector('.tab[data-view="v-log"]').click(); }catch(e){} const td=ctDay(Date.now()); lcMonth=td.slice(0,7); lcDay=td;
    const mk=(o)=>Object.assign({id:'t'+Math.random(),date:td,name:'T',sport:'NHL',market:'Over 2.5',book:'FanDuel',kind:'single',snap:{at:new Date().toISOString()}},o);
    logged=[mk({stake:10,odds:'+110',result:'win'}), mk({stake:5,odds:'+100',result:'loss'}), mk({stake:4,odds:'+100',result:''})]; removedBets=[];
    try{ lcRender(); }catch(e){ return {err:String(e)}; }
    const ms=document.getElementById('moneyStrip'); return {hidden:ms.hidden, open:ms.open, sum:document.getElementById('msSum').textContent.replace(/\s+/g,' ').trim(), body:document.getElementById('msBody').textContent.replace(/\s+/g,' ').trim()}; });
  check('the strip shows (not hidden) and starts closed', r.hidden===false && r.open===false, r);
  check('Today: 3 bets, Wagered $19.00 (every dollar put on the line, the open one too; v5.129: the word is Wagered, no minus sign)', /3 bets/i.test(r.sum) && /Wagered\s*\$19\.00/i.test(r.sum) && !/Lost/i.test(r.sum), r.sum);
  check('Won back +$21.00 (the $10 stake and its $11 win; the loss pays nothing)', /Won back\s*\+\$21\.00/i.test(r.sum), r.sum);
  check('Net +$2.00 (won back minus lost)', /Net\s*\+\$2\.00/i.test(r.sum), r.sum);
  check('the quiet possible line says 1 open, and the money it could bring is only in the dropdown, never in the net', /possible: 1 open/.test(r.sum) && !/\$8\.00/.test(r.sum) && /up to about \$8\.00 back/.test(r.body), {sum:r.sum, body:r.body});
  check('the dropdown has Today, the month and All time rows and says it is not counted', /Today/.test(r.body) && /All time/.test(r.body) && /not counted/.test(r.body), r.body);
  const o=await p.evaluate(()=>{ const ms=document.getElementById('moneyStrip'); ms.querySelector('summary').click(); return {open:ms.open, vis:!!document.getElementById('msBody').offsetParent}; });
  check('clicking the line opens the detail', o.open && o.vis, o);
  const w=await p.evaluate(()=>{ const out=[]; for(const x of [390,1000,1280,1960]){ out.push(x); } return out; });
  for(const x of [390,1000,1280,1960]){ await p.setViewportSize({width:x,height:900}); await p.waitForTimeout(150); const sw=await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1); check('nothing scrolls sideways at '+x+' px', sw, x); }
  const e=await p.evaluate(()=>{ logged=[]; removedBets=[]; lcRender(); return document.getElementById('moneyStrip').hidden; });
  check('with no bets the strip is hidden', e===true, e);
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
