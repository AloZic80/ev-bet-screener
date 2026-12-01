// node tests/v5113-aplimit-box-test.js — v5.113 (owner: control of the Autopilot's $10 max): the control page limits card has an "Autopilot most per bet" box that shows the number in force, and saving a change sends apOrder only (a lower number says "at once", a higher one "from midnight Chicago").
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,400))); };
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[], posts=[], dialogs=[]; p.on('pageerror',e=>errs.push(String(e))); p.on('dialog',d=>{ dialogs.push(d.message()); d.accept(); });
  await p.route(/api\.0xbeta\.dev\//,r=>{ const u=new URL(r.request().url()), m=r.request().method(); let out={ok:true};
    if(/autopilot\/limits/.test(u.pathname)){ if(m==='POST'){ posts.push(JSON.parse(r.request().postData()||'{}')); } out={ok:true,now:{daily:10,order:1,apOrder:10},pending:[],ceiling:{daily:25,order:5,apOrder:25},floor:{daily:1,order:1,apOrder:2.5},usingDefaults:false,log:[],changed:m==='POST'?['Autopilot most per order $10 → $5 (at once)']:undefined}; }
    r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(out)}); });
  await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.ctl.tab','all'); localStorage.setItem('mbev.syncKey','abcdef'); });
  await p.goto(FILE); await p.waitForTimeout(1200);
  await p.evaluate(()=>{ var e=document.getElementById('apLApOrder'); while(e){ if(e.tagName==='DETAILS') e.open=true; if(e.hidden) e.hidden=false; e=e.parentElement; } });
  const box=await p.$('#apLApOrder'); check('the limits card has the Autopilot most-per-bet box', !!box, 0);
  if(box){ const v=await box.evaluate(e=>[e.value,e.min,e.max]); check('it shows the $10 in force and allows 2.5 to 25', v[0]==='10' && v[1]==='2.5' && v[2]==='25', v); }
  await p.fill('#apLApOrder','5'); await p.click('#apLSave'); await p.waitForTimeout(500);
  check('saving a lower number sends ONLY apOrder (5) and the confirm says it is at once', posts.length===1 && posts[0].apOrder===5 && posts[0].daily===undefined && posts[0].order===undefined && dialogs.some(d=>/Autopilot most per bet \$10 → \$5 \(at once\)/.test(d)), [posts,dialogs]);
  await p.fill('#apLApOrder','15'); await p.click('#apLSave'); await p.waitForTimeout(500);
  check('a higher number says it starts from midnight Chicago in the confirm', dialogs.some(d=>/\$10 → \$15 \(from midnight Chicago\)/.test(d)), dialogs);
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
