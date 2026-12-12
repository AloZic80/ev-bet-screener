// node tests/v5173-compa-off-test.js [index.html] — v5.173 (owner 12/11: "i think we can remove EL COMPA as well"; then "NOt the Claude API, but that feature for now"):
// El Compa is switched off by one switch, compaOn(). With it off and the AI helper ON: (1) no 🤝 button, no chat panel, no "El Compa chat" in the feature list, compaOpen() opens nothing;
// (2) the other AI helper features are still drawn (Ask my log, the screenshot reader, the AI helper switch in Settings); (3) its code is still there, and switching it back on (compaOn
// returning true) draws the button and panel again; (4) the page script parses; (5) the bottom dock at 390 and 1280 px has no gap or leftover for the 🤝 button; no page errors.
const L=require('./v527-jarvis-lib.js'); const {chromium,open,ev}=L; const fs=require('fs'), path=require('path');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
(async()=>{ const b=await chromium.launch(); const errs=[]; try{
  const re=/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g; let m, bad=[]; while((m=re.exec(html))){ try{ new Function(m[1]); }catch(e){ bad.push(e.message); } }
  check('(4) every page script parses', bad.length===0, bad);
  check('(3) the switch is one function, off: function compaOn(){ return false; }; El Compa’s functions and styles are still in the file', /function compaOn\(\)\{ return false; \}/.test(html) && /function compaOpen\(/.test(html) && /function compaSend\(|async function compaSend\(/.test(html) && /#compaBtn\{/.test(html), null);
  for(const W of [390,1280]){
    const X=await open(b,W,{ai:true, html}); X.p.on('pageerror',e=>errs.push(String(e)));
    const R=await ev(X.p,`(async()=>{ const reg=(typeof EASY_REGISTRY!=='undefined')?EASY_REGISTRY:[]; try{ compaOpen(); }catch(e){} await new Promise(z=>setTimeout(z,100));
      const vis=id=>{ const e=document.getElementById(id); return !!(e && e.getClientRects().length); };
      const dock=document.getElementById('apiDock'), dr=dock?dock.getBoundingClientRect():null;
      const fixedRight=[...document.querySelectorAll('body *')].filter(e=>{ const cs=getComputedStyle(e); return cs.position==='fixed' && /🤝/.test(e.textContent||'') && e.getClientRects().length; }).length;
      return {ai:aiOn(), btn:!!document.getElementById('compaBtn'), panel:!!document.getElementById('compaPanel'), open:document.documentElement.classList.contains('cp-open'), reg:reg.some(x=>x[4]==='#compaBtn' || /El Compa/.test(x[0])),
        ask:!!document.getElementById('aiRpPanel'), shot:!!document.getElementById('aiShotBtn'), aiBox:!!document.getElementById('aiOnBox'), fixedRight, dock:dr?{w:Math.round(dr.width), bottom:Math.round(dr.bottom), vh:innerHeight}:null, noScroll:document.documentElement.scrollWidth<=innerWidth}; })()`);
    check('(1) '+W+' px, AI helper on: no 🤝 button, no chat panel, nothing opens, no "El Compa chat" in the feature list', R && R.ai===true && !R.btn && !R.panel && !R.open && !R.reg && R.fixedRight===0, R);
    check('(2) '+W+' px: Ask my log, the screenshot reader and the AI helper switch are still drawn', R && R.ask && R.shot && R.aiBox, R);
    check('(5) '+W+' px: the bottom dock spans the page and sits at the bottom, no sideways scroll', R && R.dock && R.dock.w>=W-20 && Math.abs(R.dock.bottom-R.dock.vh)<=2 && R.noScroll, R);
    await X.p.context().close(); }
  /* (3) back on */
  const on=html.replace('function compaOn(){ return false; }','function compaOn(){ return true; }');
  const Y=await open(b,1280,{ai:true, html:on}); Y.p.on('pageerror',e=>errs.push(String(e)));
  const O=await ev(Y.p,`(async()=>{ const b=document.getElementById('compaBtn'); if(b) b.click(); await new Promise(z=>setTimeout(z,150)); const p=document.getElementById('compaPanel'); return {btn:!!b, panel:!!p, opened:!!(p && !p.hidden), reg:EASY_REGISTRY.some(x=>x[4]==='#compaBtn')}; })()`);
  check('(3) compaOn() true: the 🤝 button, its panel (it opens) and its feature-list entry come back', O && O.btn && O.panel && O.opened && O.reg, O);
  await Y.p.context().close();
  check('(5) no page errors', errs.length===0, errs.slice(0,3));
}catch(e){ fail++; console.log('FAIL crashed: '+(e&&e.stack||e)); } finally{ await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); } })();
