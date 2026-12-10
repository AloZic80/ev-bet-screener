// node tests/v5168-brain-test.js — v5.168 (owner 2026-12-09: "a tab where 'the brain' lives. only 1 place").
// Checks: the 🧠 Brain tab opens; it shows the flow from the Board to Novig with the live numbers (odds range, EV floor, bankroll stakes), the Board's rules (same list as Settings) and the Worker's Autopilot limits; at 390, 1000, 1280 and 1960 px with no sideways scroll and no page error.
const L=require('./v527-jarvis-lib.js'); const {chromium,open,ev}=L;
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); try{
  for(const W of [390,1000,1280,1960]){ const X=await open(b,W); const errs=[]; X.p.on('pageerror',e=>errs.push(String(e)));
    await X.p.route(/\/autopilot\/limits/,rt=>rt.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({ok:true,now:{apDaily:20,apOrder:5,apMin:1}})}));
    await ev(X.p,`(()=>{ SY.on=true; SY.key=SY.key||'k'; document.getElementById('bank').value='500'; document.getElementById('bank').dispatchEvent(new Event('input')); document.querySelector('.tab[data-view="v-brain"]').click(); })()`);
    await X.p.waitForTimeout(700);
    const a=await ev(X.p,`(()=>{ const v=document.getElementById('v-brain'), t=v.textContent; return {on:v.classList.contains('on') && v.offsetHeight>0, flow:/-300 to \\+500/.test(t) && /\\$1\\.00 \\(0\\.2% of the bankroll\\) to \\$5\\.00 \\(1%\\)/.test(t) && /only automatic sender/.test(t) && /3 hours/.test(t), rules:document.querySelectorAll('#v-brain #rgGrid .rg-g').length, ap:document.getElementById('brainCtl').getAttribute('src')==='control.html?part=brain',   /* v5.169: the rules are on the tab itself; the Worker limits come from the control page part */ wide:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth}; })()`);
    check(W+'px: the Brain tab shows the flow with the live numbers, the Board rules and the Worker limits, with no sideways scroll or page error', a.on && a.flow && a.rules>=3 && a.ap && a.wide<=a.cw+1 && errs.length===0, {a, errs});
    await X.p.context().close(); }
}catch(e){ fail++; console.log('FAIL crashed: '+(e&&e.stack||e)); } finally{ await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); } })();
