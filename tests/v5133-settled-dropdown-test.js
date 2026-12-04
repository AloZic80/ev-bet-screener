// node tests/v5133-settled-dropdown-test.js — v5.133 (owner 2026-12-03: "make this drop down as well"): Reports > Settled bets is a drop-down, closed by default, count in the heading.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
const tag=(id)=>{ const m=html.match(new RegExp('<details[^>]*id="'+id+'"[^>]*>')); return m?m[0]:''; };
const inner=(id)=>{ const i=html.indexOf('id="'+id+'"'); const j=html.indexOf('</details>',i); return html.slice(i,j); };
(async()=>{ const b=await chromium.launch(); try{
  check('#rpSetFold is a details with no open attribute', /^<details/.test(tag('rpSetFold')) && !/\sopen[\s>]/.test(tag('rpSetFold')), tag('rpSetFold'));
  check('rpSetN is inside its summary and rpSettled inside the details', /<summary>[^]*id="rpSetN"[^]*<\/summary>/.test(inner('rpSetFold')) && /id="rpSettled"/.test(inner('rpSetFold')), 0);
  const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page;
  await P.evaluate(()=>{ const save=logged.slice(); window._save=save; const mk=(id)=>({id, name:'Settled '+id, sport:'NBA', market:'Over 20.5 Points', side:'O', book:'Novig', odds:'+100', price:0.5, stake:2, kind:'prop', date:'2026-12-01', placedAt:'2026-12-01T18:00:00Z', start:'2026-12-01T23:00:00Z', result:'win', snap:{act:0.55, actNet:0.04, at:'2026-12-01T18:00:00Z'}}); logged.length=0; for(let i=0;i<3;i++) logged.push(mk('s'+i)); RP.per='all'; document.querySelector('.tab[data-view="v-reports"]').click(); });
  await P.waitForTimeout(500);
  const s1=await P.evaluate(()=>{ rpRender(); const f=document.getElementById('rpSetFold'); return {open:f.open, vis:document.getElementById('rpSettled').checkVisibility({contentVisibilityAuto:true}), n:document.getElementById('rpSetN').textContent}; });
  check('Settled list is closed and hidden at first, count in the heading', !s1.open && !s1.vis && /3/.test(s1.n), s1);
  await P.click('#rpSetFold>summary'); await P.waitForTimeout(150);
  const s2=await P.evaluate(()=>{ rpRender(); const f=document.getElementById('rpSetFold'); return {open:f.open, vis:document.getElementById('rpSettled').checkVisibility({contentVisibilityAuto:true})}; });
  check('after a tap it opens and stays open after rpRender()', s2.open && s2.vis, s2);
  await P.evaluate(()=>{ logged.length=0; window._save.forEach(x=>logged.push(x)); });
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
