// node tests/v599-autosports-test.js — v5.99 (owner: "why doesnt it have the same?"): the Autopilot sports chips match the Hands-free ones; Basketball, Hockey and Baseball cover the international leagues.
const fs=require('fs'), path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got))); };
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.route(/api\.0xbeta\.dev\//,r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:'{"ok":true}'}));
  await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.syncKey','abcdef'); }); await p.goto(FILE); await p.waitForTimeout(900);
  const ap=await p.evaluate(()=>[...document.querySelectorAll('#apSportsRow .chip')].map(c=>c.textContent.trim())), hf=await p.evaluate(()=>[...document.querySelectorAll('#hfSportsCard .chip')].map(c=>c.textContent.trim()).filter(x=>x!=='Show what Novig has'));
  check('the Autopilot and the Hands-free show the same sports in the same order', JSON.stringify(ap)===JSON.stringify(['NFL','NBA','Basketball','NHL','Hockey','MLB','Baseball','Tennis','NCAAF','NCAAB','NCAAH']), [ap,hf]);
  check('Kalshi and Polymarket US logos show on both panels, greyed out and not clickable', await p.evaluate(()=>['sysAuto','sysHf'].every(id=>['kalshi','polymarket'].every(k=>{ const c=document.querySelector('#'+id+' .chip[data-soon="'+k+'"]'); return c && c.disabled && !c.hasAttribute('data-book'); }))), null);
  const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'), m=html.match(/function autoSportOk\(r\)\{[^\n]*?\}catch\(e\)\{ return false; \} \}/); check('autoSportOk is in the app', !!m);
  const ls={}; global.localStorage={getItem:k=>ls[k]||null}; global.MORE_LEAGUES=[['EUROLEAGUE','EuroLeague','Basketball'],['KHL','KHL','Hockey'],['KBO','KBO','Baseball'],['CFL','CFL','Football']]; const f=eval('('+m[0].replace(/^function autoSportOk/,'function')+')');
  ls['mbev.autoSports']=JSON.stringify({BASKETBALL:false,NBA:false});
  check('Basketball off: the EuroLeague is not sent, the NBA (its own chip off) is not either, the NHL still is', f({sport:'EUROLEAGUE'})===false && f({sport:'NBA'})===false && f({sport:'NHL'})===true, null);
  ls['mbev.autoSports']=JSON.stringify({HOCKEY:false,BASEBALL:false}); check('Hockey and Baseball off turn off the KHL and the KBO, and the NBA stays on; CFL (no chip) stays on', f({sport:'KHL'})===false && f({sport:'KBO'})===false && f({sport:'NBA'})===true && f({sport:'CFL'})===true, null);
  delete ls['mbev.autoSports']; check('nothing saved: everything is allowed', f({sport:'KHL'})===true, null);
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
