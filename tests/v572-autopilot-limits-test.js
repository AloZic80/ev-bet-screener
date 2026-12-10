// node tests/v572-autopilot-limits-test.js — v5.72, reworded v5.99, v5.168 (owner 2026-12-09: "remove all remnants" of Hands-free): the limits you change yourself now live only in the Autopilot card ("Autopilot: bet size and daily limit", Autopilot tab); the old Hands-free card (bets a day, $ an order) is gone.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html')+'?full=1' /* v5.170: the old layout (no drawer), so the cards this test presses are on the page */;
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got))); };
(async()=>{ const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1280,height:900}}); const p=await ctx.newPage(); const errs=[], posts=[], dialogs=[]; p.on('pageerror',e=>errs.push(String(e))); p.on('dialog',d=>{ dialogs.push(d.message()); d.accept(); });
  const NOW=Date.now(); let mode='ok', now={daily:2,order:1,apDaily:20,apOrder:10,apMin:1}, pend=[];
  await p.route(/api\.0xbeta\.dev\//,r=>{ const u=new URL(r.request().url()); let out={ok:true}; const m=r.request().method();
    if(/autopilot\/limits/.test(u.pathname)){ if(mode==='404') return r.fulfill({status:404,contentType:'application/json',body:'{}'});
      if(m==='POST'){ const bd=JSON.parse(r.request().postData()); posts.push(bd); const ch=[]; if(bd.apDaily!=null){ if(bd.apDaily>now.apDaily){ pend.push({field:'apDaily',to:bd.apDaily,from:new Date(NOW+8*3600e3).toISOString()}); ch.push('Autopilot per day $'+now.apDaily+' → $'+bd.apDaily+' (from midnight Chicago)'); } else { ch.push('Autopilot per day $'+now.apDaily+' → $'+bd.apDaily+' (at once)'); now.apDaily=bd.apDaily; } } out={ok:true,changed:ch}; }
      out=Object.assign({ok:true,now:now,pending:pend,ceiling:{daily:25,order:5,apDaily:50,apOrder:10},floor:{daily:1,order:1,apDaily:2.5,apOrder:2.5},usingDefaults:false,log:[{at:new Date(NOW-60000).toISOString(),device:'Control page',change:'Autopilot most per bet $10 → $10 (at once)'}]},out,{ok:true}); }
    r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(out)}); });
  await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.syncKey','abcdef'); localStorage.setItem('mbev.ctl.tab','all'); });
  await p.goto(FILE); await p.waitForTimeout(1300); await p.evaluate(()=>{ document.getElementById('apLABox').open=true; });
  check('the Autopilot card sits on the Autopilot tab; the old Hands-free card and its boxes are gone', await p.evaluate(()=>!!document.querySelector('#pane-ap #apLACard') && !document.getElementById('apLCard') && !document.getElementById('apLBets') && !document.getElementById('apLSave') && !/Hands-free/.test(document.getElementById('apLACard').textContent)));
  let sum=await p.evaluate(()=>document.getElementById('apLASum').textContent);
  check('the closed line shows what is in force', /Limits · \$20 a day · up to \$10 a bet/.test(sum), sum);
  check('the boxes are filled from the Worker', await p.evaluate(()=>document.getElementById('apLApDaily').value==='20' && document.getElementById('apLApOrder').value==='10' && document.getElementById('apLApMin').value==='1'));
  check('the change log shows what changed, when and from which device', /Control page · Autopilot most per bet \$10 → \$10/.test(await p.evaluate(()=>document.getElementById('apLLog').textContent)), 0);
  await p.fill('#apLApDaily','15'); await p.click('#apLASave'); await p.waitForTimeout(500);
  check('LOWERING asks first, showing the change and "(at once)", then sends only what changed', dialogs.length===1 && /Autopilot per day \$20 → \$15 \(at once\)/.test(dialogs[0]) && posts.length===1 && posts[0].apDaily===15 && Object.keys(posts[0]).length===1, [dialogs,posts]);
  check('and the line now shows $15 a day', /\$15 a day/.test(await p.evaluate(()=>document.getElementById('apLASum').textContent)), await p.evaluate(()=>document.getElementById('apLASum').textContent));
  await p.fill('#apLApDaily','30'); await p.click('#apLASave'); await p.waitForTimeout(500);
  check('RAISING asks first too', /Autopilot per day \$15 → \$30 \(at once\)/.test(dialogs[1]||''), dialogs);
  const t2=await p.evaluate(()=>({sum:document.getElementById('apLASum').textContent,cls:document.getElementById('apLASum').className,title:document.getElementById('apLASum').title}));
  check('a change the Worker holds for later shows as waiting (orange); what is in force is unchanged', /\$15 a day/.test(t2.sum) && /a change is waiting/.test(t2.sum) && t2.cls==='full' && /Autopilot per day → \$30 from/.test(t2.title), t2);
  dialogs.length=0; posts.length=0; await p.fill('#apLApDaily','15'); await p.click('#apLASave'); await p.waitForTimeout(300); check('saving with nothing changed says so and asks nothing', dialogs.length===0 && posts.length===0 && /Nothing changed/.test(await p.evaluate(()=>document.getElementById('apLAMsg').textContent)), 0);
  mode='404'; await p.reload(); await p.waitForTimeout(1000); check('on an older Worker the card says so plainly', /not on the Worker yet/.test(await p.evaluate(()=>document.getElementById('apLASum').textContent)), 0);
  check('no page errors', !errs.length, errs);
  console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail?1:0); })();
