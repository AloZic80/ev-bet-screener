// node tests/v5152-kinds-test.js — v5.152 (Worker v3.171): the control page's Kinds of bet table (Hands-free tab). A row for each sport the Worker lists, with Props / Moneyline / Spread / Total, each Off / Shadow / Live.
// Nothing is asked until the card is opened; a tap sends {sport, kind, mode}; Live asks first (a No sends nothing); a Worker without the route reads "Not available yet", calmly.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
(async()=>{ const b=await chromium.launch(); const errs=[];
  const page=async(mode,w)=>{ const p=await (await b.newContext({viewport:{width:w||390,height:900}})).newPage(); p.on('pageerror',e=>errs.push(String(e))); const D={answer:true, said:[]}; p.on('dialog',d=>{ D.said.push(d.message()); D.answer?d.accept():d.dismiss(); });
    const W={gets:0, posts:[], kinds:{}}; ['football','basketball','hockey','tennis'].forEach(s=>{ W.kinds[s]={props:'shadow',moneyline:'shadow',spread:'shadow',total:'shadow'}; });
    await p.route(/api\.0xbeta\.dev\//,r=>{ const u=new URL(r.request().url()), m=r.request().method(); let st=200, out={ok:true};
      if(u.pathname==='/handsfree/kind'){ if(mode==='404'){ st=404; out={ok:false,error:'not found'}; } else if(m==='GET'){ W.gets++; out={ok:true, kinds:W.kinds, list:['props','moneyline','spread','total'], sports:['football','basketball','hockey','tennis'], default:'shadow'}; } else { const body=JSON.parse(r.request().postData()||'{}'); W.posts.push(body); W.kinds[body.sport][body.kind]=body.mode; out={ok:true, kinds:W.kinds}; } }
      r.fulfill({status:st,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(out)}); });
    await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.syncKey','abcdef'); localStorage.setItem('mbev.ctl.tab','hf'); }); await p.goto(FILE); await p.waitForTimeout(900); return {p,W,D}; };
  const look=p=>p.evaluate(()=>({sum:document.getElementById('hfkSum').textContent, head:[...document.querySelectorAll('#hfkBody th')].map(x=>x.textContent), rows:[...document.querySelectorAll('#hfkBody tbody tr')].map(tr=>tr.children[0].textContent+':'+[...tr.querySelectorAll('.seg')].map(s=>s.querySelector('[aria-pressed="true"]').textContent).join(',')), msg:document.getElementById('hfkMsg').textContent, body:document.getElementById('hfkBody').textContent, bad:document.getElementById('hfkBody').className.includes('err')}));
  let {p,W,D}=await page('ok');
  check('the card is on the Hands-free tab, closed, and asks nothing until opened', await p.evaluate(()=>!!document.querySelector('#pane-hf #hfkCard') && !document.getElementById('hfkBox').open) && W.gets===0, W.gets);
  await p.click('#hfkSum'); await p.waitForTimeout(400); let s=await look(p);
  check('opened: one GET; Sport / Props / Moneyline / Spread / Total; a row per sport, everything in Shadow', W.gets===1 && s.head.join('|').replace(/\u00ad/g,'')==='Sport|Props|Moneyline|Spread|Total' && s.rows.join(';').replace(/\u00ad/g,'')==='Football:Shadow,Shadow,Shadow,Shadow;Basketball:Shadow,Shadow,Shadow,Shadow;Hockey:Shadow,Shadow,Shadow,Shadow;Tennis:Shadow,Shadow,Shadow,Shadow' && s.sum==='Kinds of bet · 0 Live, 16 Shadow', s);
  check('the hint: every kind starts in Shadow, places nothing; Live only when its sport AND its kind are Live', await p.evaluate(()=>{ const t=document.querySelector('#hfkBox > .hint').textContent; return /Every kind starts in Shadow/.test(t) && /places nothing/.test(t) && /only when its sport AND its kind are Live/.test(t); }), null);
  const btn=(sp,k,m)=>'#hfkBody button[data-sp="'+sp+'"][data-k="'+k+'"][data-m="'+m+'"]';
  await p.click(btn('basketball','spread','shadow')); await p.waitForTimeout(300);
  check('tapping the mode it already has sends nothing', W.posts.length===0, W.posts);
  await p.click(btn('hockey','props','off')); await p.waitForTimeout(400); s=await look(p);
  check('Off on Hockey props: no question, sends exactly {sport:"hockey", kind:"props", mode:"off"}', D.said.length===0 && W.posts.length===1 && JSON.stringify(W.posts[0])==='{"sport":"hockey","kind":"props","mode":"off"}' && s.rows[2]==='Hockey:Off,Shadow,Shadow,Shadow' && /Hockey props is now OFF/.test(s.msg), [W.posts,s]);
  D.answer=false; await p.click(btn('basketball','total','live')); await p.waitForTimeout(300);
  check('Live asks first; answering No sends nothing', D.said.length===1 && /place .* orders on Basketball total bets by itself/.test(D.said[0]) && W.posts.length===1, D.said);
  D.answer=true; await p.click(btn('basketball','total','live')); await p.waitForTimeout(400); s=await look(p);
  check('Live, answered Yes: sends {sport:"basketball", kind:"total", mode:"live"} and the table shows it', W.posts.length===2 && JSON.stringify(W.posts[1])==='{"sport":"basketball","kind":"total","mode":"live"}' && s.rows[1].replace(/\u00ad/g,'')==='Basketball:Shadow,Shadow,Shadow,Live' && s.sum==='Kinds of bet · 1 Live, 14 Shadow, 1 Off', s);
  await p.screenshot({path:'/tmp/claude-0/s/580766444162/scratchpad/shots52/kinds-390.png'}).catch(()=>{});
  await p.context().close();
  ({p,W,D}=await page('ok',1280)); await p.click('#hfkSum'); await p.waitForTimeout(400);
  const wide=await p.evaluate(()=>{ const t=document.querySelector('#hfkBody table'), c=document.getElementById('hfkCard'); return {tw:t.scrollWidth, cw:c.clientWidth}; });
  check('1280 px: the table fits inside the card', wide.tw<=wide.cw, wide); await p.locator('#hfkCard').screenshot({path:'/tmp/claude-0/s/580766444162/scratchpad/shots52/kinds-1280.png'}).catch(()=>{}); await p.context().close();
  ({p,W,D}=await page('ok',390)); await p.click('#hfkSum'); await p.waitForTimeout(400);
  const nar=await p.evaluate(()=>{ const t=document.querySelector('#hfkBody table'), c=document.getElementById('hfkCard'); return {tw:t.scrollWidth, cw:c.clientWidth, doc:document.documentElement.scrollWidth, vw:innerWidth}; });
  check('390 px: the table fits inside the card and the page does not scroll sideways', nar.tw<=nar.cw && nar.doc<=nar.vw, nar); await p.locator('#hfkCard').screenshot({path:'/tmp/claude-0/s/580766444162/scratchpad/shots52/kinds-card-390.png'}).catch(()=>{}); await p.context().close();
  ({p,W,D}=await page('404')); await p.click('#hfkSum'); await p.waitForTimeout(400); s=await look(p);
  check('a Worker without the route (404): "Not available yet", calm colour', /^Not available yet/.test(s.body) && !s.bad && /not available yet/.test(s.sum), s);
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
