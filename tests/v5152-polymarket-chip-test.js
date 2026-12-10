// node tests/v5152-polymarket-chip-test.js — v5.152 (Worker v3.171): the Autopilot's Polymarket chip on the control page works like the Novig and ProphetX chips. It reads GET /autobet/books, shows OFF by default,
// ON asks first (a $1 test first, only a YES-side buy is sent) and a No sends nothing; OFF never asks; it sends only {book:"polymarket", on, system:"autopilot"}. The card says "Polymarket picks are not published by the screener yet".
// The Hands-free's Polymarket logo stays greyed. A Worker without GET /autobet/books (404): the chip follows the status the page already has.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
(async()=>{ const b=await chromium.launch(); const errs=[];
  const page=async(mode,w)=>{ const p=await (await b.newContext({viewport:{width:w||1280,height:1000}})).newPage(); p.on('pageerror',e=>errs.push(String(e))); const D={answer:true, said:[]}; p.on('dialog',d=>{ D.said.push(d.message()); D.answer?d.accept():d.dismiss(); });
    const W={books:{autopilot:{novig:true,prophetx:false,polymarket:false},handsfree:{novig:true,prophetx:false,polymarket:false}}, posts:[], gets:0};
    await p.route(/api\.0xbeta\.dev\//,r=>{ const q=r.request(), u=new URL(q.url()), body=q.postData()?JSON.parse(q.postData()):null; let st=200, out={ok:true};
      if(u.pathname==='/autobet/books'){ if(!body){ if(mode==='404'){ st=404; out={ok:false}; } else { W.gets++; out={ok:true,books:W.books,mode:'LIVE'}; } } else { W.posts.push(body); W.books[body.system][body.book]=body.on; out={ok:true,books:W.books,mode:'LIVE'}; } }
      else if(u.pathname==='/autobet/status') out={ok:true,mode:'LIVE',killed:false,requireArm:true,armed:false,budget:10,reserved:0,left:10,orders:[],systems:{autopilot:{},handsfree:{}},books:mode==='404'?W.books:{autopilot:{novig:true,prophetx:false},handsfree:{novig:true,prophetx:false}}};
      r.fulfill({status:st,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(out)}); });
    await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.syncKey','abcdef'); }); await p.goto(FILE); await p.waitForTimeout(1200); return {p,W,D}; };
  const chip=p=>p.evaluate(()=>{ const c=document.getElementById('apPmChip'); return {hfPanel:!!document.getElementById('sysHf'), txt:c.textContent, on:c.classList.contains('on'), dis:c.disabled, aria:c.getAttribute('aria-label'), inAuto:!!c.closest('#sysAuto'), note:(document.getElementById('apPmNote')||{}).textContent, hfGrey:(()=>{ const h=document.querySelector('#sysHf .chip[data-soon="polymarket"]'); return !!h && h.disabled; })(), logo:getComputedStyle(c,'::before').backgroundImage.slice(0,22)}; });
  let {p,W,D}=await page('ok'); let s=await chip(p);
  check('the Autopilot panel has a working Polymarket chip, OFF by default, with the logo; the old greyed one is gone there', s.inAuto && !s.dis && s.txt==='OFF' && !s.on && s.aria==='Polymarket: OFF' && /^url\("data:image\/png/.test(s.logo) && W.gets===1 && await p.evaluate(()=>!document.querySelector('#sysAuto .chip[data-soon="polymarket"]')), s);
  check('the card has the Polymarket line (v5.153: what the screener published, read from GET /ca/picks; this Worker stub sends no list, so it says it could not read it)', s.note==='Polymarket picks: could not read what the screener published.', s.note);
  check('v5.168: there is no Hands-free panel, so no Hands-free Polymarket logo', !s.hfGrey && !s.hfPanel, s);
  D.answer=false; await p.click('#apPmChip'); await p.waitForTimeout(300); s=await chip(p);
  check('ON asks first: a $1 test first, only a YES-side buy, picks not published yet; a No sends nothing and it stays OFF', D.said.length===1 && /first live use a \$1 test/.test(D.said[0]) && /Only a YES-side buy is ever sent/.test(D.said[0]) && /only next to a Novig moneyline it approved/.test(D.said[0]) /* v5.153: the screener now publishes them */ && W.posts.length===0 && s.txt==='OFF', [D.said,W.posts]);
  D.answer=true; await p.click('#apPmChip'); await p.waitForTimeout(500); s=await chip(p);
  check('a Yes sends exactly {book:"polymarket", on:true, system:"autopilot"} and the chip reads ON', W.posts.length===1 && JSON.stringify(W.posts[0])==='{"book":"polymarket","on":true,"system":"autopilot"}' && s.txt==='ON' && s.on, [W.posts,s]);
  const n=D.said.length; await p.click('#apPmChip'); await p.waitForTimeout(500); s=await chip(p);
  check('OFF never asks and sends {book:"polymarket", on:false, system:"autopilot"}', D.said.length===n && W.posts.length===2 && JSON.stringify(W.posts[1])==='{"book":"polymarket","on":false,"system":"autopilot"}' && s.txt==='OFF', [W.posts,s]);
  await p.locator('#sysAuto').screenshot({path:'/tmp/claude-0/s/580766444162/scratchpad/shots52/pm-chip-1280.png'}).catch(()=>{}); await p.context().close();
  ({p,W,D}=await page('404',390)); s=await chip(p);
  check('a Worker without GET /autobet/books (404): the chip follows the status (OFF), no error', s.txt==='OFF' && !s.dis, s);
  const over=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth); check('390 px: the Books row does not push the page sideways', over<=0, over);
  await p.locator('#sysAuto').screenshot({path:'/tmp/claude-0/s/580766444162/scratchpad/shots52/pm-chip-390.png'}).catch(()=>{}); await p.context().close();
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
