// node tests/v5163-keeper-button-test.js — v5.163 (owner 2026-12-08: "let me have a Button so that i can activate"; Worker v3.182): the Control page's Tab-free mode card. OFF by default; ACTIVATE asks first and posts {on:true}; TURN OFF posts {on:false}; a wrong password or no connection is said plainly; nothing else is posted.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html')+'?full=1' /* v5.170: the old layout (no drawer), so the cards this test presses are on the page */;
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); const errs=[];
  const open=async(mode)=>{ const p=await (await b.newContext({viewport:{width:1280,height:1000}})).newPage(); p.on('pageerror',e=>errs.push(String(e))); const W={on:false, at:null, posts:[], dialogs:[]}; p.on('dialog',d=>{ W.dialogs.push(d.message()); d.accept(); });
    await p.route(/api\.0xbeta\.dev\//,r=>{ const q=r.request(), u=new URL(q.url()); let st=200, out={ok:true};
      if(u.pathname==='/keeper/switch'){ if(mode==='401'){ st=401; out={ok:false,error:'wrong sync password'}; } else if(mode==='down'){ r.abort(); return; } else if(q.method()==='POST'){ const j=JSON.parse(q.postData()||'{}'); W.posts.push({path:u.pathname, body:j}); W.on=j.on; W.at=Date.now(); out={ok:true,on:W.on,at:W.at}; } else out={ok:true,on:W.on,at:W.at,by:'Control page',log:W.on?{rev:3,at:Date.now(),recent:41}:null}; }
      else if(q.method()==='POST') W.posts.push({path:u.pathname}); 
      r.fulfill({status:st,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(out)}); });
    await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.syncKey','abcdef'); }); await p.goto(FILE); await p.waitForTimeout(700); await p.click('#tab-ap'); await p.waitForTimeout(500); return {p,W}; };
  const read=p=>p.evaluate(()=>({state:document.getElementById('kpState').textContent, note:document.getElementById('kpNote').textContent, on:document.getElementById('kpOn').disabled, off:document.getElementById('kpOff').disabled, over:document.documentElement.scrollWidth>document.documentElement.clientWidth}));
  let {p,W}=await open('ok'); let s=await read(p);
  check('default: the card says OFF, ACTIVATE is pressable, TURN OFF is not, and nothing was posted', s.state==='OFF' && s.on===false && s.off===true && W.posts.length===0, s);
  await p.click('#kpOn'); await p.waitForTimeout(700); s=await read(p);
  check('ACTIVATE asks first (the confirm names Proceed), posts exactly {on:true} to /keeper/switch, then says ON with the time', W.dialogs.length===1 && /Proceed/.test(W.dialogs[0]) && W.posts.length===1 && W.posts[0].path==='/keeper/switch' && W.posts[0].body.on===true && /^ON since /.test(s.state) && /Central$/.test(s.state), {W,s});
  check('ON: ACTIVATE is greyed, TURN OFF is pressable, and the note says what the Worker read from the Bet log', s.on===true && s.off===false && /41 bets/.test(s.note) && /Tab-free mode is ON/.test(s.note), s);
  await p.click('#kpOff'); await p.waitForTimeout(700); s=await read(p);
  check('TURN OFF needs no question, posts {on:false}, and says OFF', W.dialogs.length===1 && W.posts.length===2 && W.posts[1].body.on===false && s.state==='OFF' && /Tab-free mode is OFF/.test(s.note), {W,s});
  check('nothing else was posted and no page overflow', W.posts.every(x=>x.path==='/keeper/switch') && !s.over, {posts:W.posts,over:s.over});
  await p.context().close();
  ({p,W}=await open('401')); s=await read(p);
  check('a refused password is said plainly, no change', /did not accept the passphrase or the sync password/.test(s.note) && s.state==='unknown', s); await p.context().close();
  ({p,W}=await open('down')); s=await read(p);
  check('no connection is said plainly', /Could not reach the Worker/.test(s.note), s); await p.context().close();
  check('no page errors', errs.length===0, errs.slice(0,3));
  await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
