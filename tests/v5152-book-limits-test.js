// node tests/v5152-book-limits-test.js — v5.152 (Worker v3.171): the control page's Stake per book card (Autopilot tab). Nothing is asked until the card is opened and nothing is sent until Save or Clear is pressed;
// Save sends {book, least, most} (0 < least <= most <= 10, checked on the page first), Clear sends {book, clear:true}; a 409 (the saved setting cannot be read) is said plainly and nothing that could wipe it is offered;
// a Worker without the route (404) reads "Not available yet", calmly (no error colour).
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html')+'?full=1' /* v5.170: the old layout (no drawer), so the cards this test presses are on the page */;
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
(async()=>{ const b=await chromium.launch(); const errs=[];
  const page=async(mode)=>{ const p=await (await b.newContext({viewport:{width:390,height:900}})).newPage(); p.on('pageerror',e=>errs.push(String(e))); p.on('dialog',d=>d.accept());
    const W={L:{}, readable:true, gets:0, posts:[]};
    await p.route(/api\.0xbeta\.dev\//,r=>{ const u=new URL(r.request().url()), m=r.request().method(); let st=200, out={ok:true};
      if(u.pathname==='/autobet/booklimits'){ const view=()=>({ok:true, readable:W.readable, limits:W.readable?W.L:null, shared:{least:1,most:10}, hardMost:10, books:['novig','polymarket','prophetx']});
        if(mode==='404'){ st=404; out={ok:false,error:'not found'}; }
        else if(m==='GET'){ W.gets++; out=view(); }
        else { const body=JSON.parse(r.request().postData()||'{}'); W.posts.push(body); if(!W.readable){ st=409; out={ok:false,readable:false,error:'cannot be read'}; } else if(body.clear===true){ delete W.L[body.book]; out=view(); } else if(!(body.least>0 && body.most<=10 && body.least<=body.most)){ st=400; out={ok:false,error:'least can never be above most'}; } else { W.L[body.book]={least:body.least,most:body.most}; out=view(); } } }
      r.fulfill({status:st,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(out)}); });
    await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.syncKey','abcdef'); localStorage.setItem('mbev.ctl.tab','ap'); }); await p.goto(FILE); await p.waitForTimeout(900); return {p,W}; };
  const look=p=>p.evaluate(()=>({sum:document.getElementById('bkLimSum').textContent, rows:[...document.querySelectorAll('#bkLimRows .bkl-row')].map(r=>r.getAttribute('data-bk')+'|'+r.querySelector('.bkl-now').textContent), msg:document.getElementById('bkLimMsg').textContent, msgBad:document.getElementById('bkLimMsg').className.includes('err'), box:document.getElementById('bkLimRows').textContent, boxBad:document.getElementById('bkLimRows').className.includes('err'), clear:[...document.querySelectorAll('#bkLimRows .bklClear')].map(x=>x.disabled)}));
  let {p,W}=await page('ok');
  check('the card is on the Autopilot tab, closed, and asks nothing until opened', await p.evaluate(()=>!!document.querySelector('#pane-ap #bkLimCard') && !document.getElementById('bkLimBox').open) && W.gets===0 && W.posts.length===0, W);
  await p.click('#bkLimSum'); await p.waitForTimeout(400); let s=await look(p);
  check('opened: one GET, three rows (Novig, Polymarket, ProphetX), each on the shared $1 to $10, Clear greyed', W.gets===1 && W.posts.length===0 && s.rows.join(';')==='novig|Now: no entry, uses the shared $1.00 to $10.00 a bet;polymarket|Now: no entry, uses the shared $1.00 to $10.00 a bet;prophetx|Now: no entry, uses the shared $1.00 to $10.00 a bet' && s.clear.every(Boolean) && /none set/.test(s.sum), [W,s]);
  check('the hint says: below least is skipped, above most is cut, the $10 ceiling holds, no entry uses the shared amounts', await p.evaluate(()=>{ const t=document.querySelector('#bkLimBox > .hint').textContent; return /below a book's least is skipped/.test(t) && /above its most is cut down/.test(t) && /\$10-an-order ceiling still holds/.test(t) && /no entry uses the shared amounts/.test(t); }), null);
  const row=k=>'#bkLimRows .bkl-row[data-bk="'+k+'"] ';
  await p.fill(row('novig')+'.bklLeast','3'); await p.fill(row('novig')+'.bklMost','2'); await p.click(row('novig')+'.bklSave'); await p.waitForTimeout(300); s=await look(p);
  check('least above most: refused on the page, nothing sent', W.posts.length===0 && /least can never be above the most/.test(s.msg), s.msg);
  await p.fill(row('novig')+'.bklMost','12'); await p.click(row('novig')+'.bklSave'); await p.waitForTimeout(300); s=await look(p);
  check('most above $10: refused on the page, nothing sent', W.posts.length===0 && /never be above \$10/.test(s.msg), s.msg);
  await p.fill(row('novig')+'.bklLeast','0'); await p.fill(row('novig')+'.bklMost','5'); await p.click(row('novig')+'.bklSave'); await p.waitForTimeout(300); s=await look(p);
  check('least of $0: refused on the page, nothing sent', W.posts.length===0 && /above \$0/.test(s.msg), s.msg);
  await p.fill(row('novig')+'.bklLeast','1.5'); await p.fill(row('novig')+'.bklMost','5'); await p.click(row('novig')+'.bklSave'); await p.waitForTimeout(400); s=await look(p);
  check('Save Novig $1.50 to $5: sends exactly {book:"novig", least:1.5, most:5}', W.posts.length===1 && JSON.stringify(W.posts[0])==='{"book":"novig","least":1.5,"most":5}', W.posts);
  check('after Save: Novig says $1.50 to $5.00, its Clear is on, the line says 1 of 3 set', s.rows[0]==='novig|Now: $1.50 to $5.00 a bet' && s.clear[0]===false && /1 of 3 set/.test(s.sum) && /Saved: Novig \$1\.50 to \$5\.00/.test(s.msg), s);
  await p.click(row('novig')+'.bklClear'); await p.waitForTimeout(400); s=await look(p);
  check('Clear Novig: sends exactly {book:"novig", clear:true} and it goes back to the shared amounts', W.posts.length===2 && JSON.stringify(W.posts[1])==='{"book":"novig","clear":true}' && /^novig\|Now: no entry/.test(s.rows[0]), [W.posts,s]);
  W.readable=false; await p.fill(row('prophetx')+'.bklLeast','1'); await p.fill(row('prophetx')+'.bklMost','4'); await p.click(row('prophetx')+'.bklSave'); await p.waitForTimeout(400); s=await look(p);
  check('a 409 (the saved setting cannot be read): said plainly, nothing changed, and no Save, Clear or reset is offered any more', /cannot read the saved stake/.test(s.msg) && /Nothing was changed/.test(s.msg) && s.rows.length===0 && s.boxBad && /holds every Autopilot pick back/.test(s.box) && !(W.posts.some(x=>x.reset)), s);
  await p.context().close();
  ({p,W}=await page('404')); await p.click('#bkLimSum'); await p.waitForTimeout(400); s=await look(p);
  check('a Worker without the route (404): "Not available yet", in the calm colour, and the line says not available yet', /^Not available yet/.test(s.box) && !s.boxBad && /not available yet/.test(s.sum), s);
  await p.screenshot({path:'/tmp/claude-0/s/580766444162/scratchpad/shots52/booklimits-404-390.png', fullPage:false}).catch(()=>{});
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
