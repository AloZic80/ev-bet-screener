// node tests/v5147-chance-card-test.js — v5.147 (owner 2026-12-06, a picture of the Hands-free Chance window card: "Look into thse, and see if these is even working"). The card showed 2 / 6 / 2 typed in three bet-mix boxes while the Worker held one band (55-60%, cap 5): the numbers were typed, "Save" saved only the window, and nothing on the card said so.
// Part 1: a typed box that is not saved is marked, counted on the dropdown line and named above Save mix; "Save" reads "Save window" and says when boxes are still not saved; an untouched box follows the saved number. Both cards (Hands-free and Autopilot).
// Part 2: the "How this works" words read the Hands-free limits in force, never a fixed "$1".
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
// the Worker's own rule for a bet-mix box (src/handsfree.js): a whole number from 1 to 10 is saved, a blank box clears the band, anything else keeps the last good cap
const mixRule=(base,sent)=>{ const o={}; for(let lo=35; lo<80; lo+=5){ const raw=sent[lo], n=raw===''||raw==null?null:Number(raw); if(n!=null && Number.isInteger(n) && n>=1 && n<=10) o[lo]=n; else if(n!=null && base[lo]!=null) o[lo]=base[lo]; } return o; };
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:390,height:900}})).newPage(); const errs=[], posts=[], dialogs=[]; p.on('pageerror',e=>errs.push(String(e))); p.on('dialog',d=>{ dialogs.push(d.message()); d.accept(); });
  const hf={win:{min:45,max:75}, mix:{55:5}}, ap={win:{min:50,max:65}, mix:{}};   /* his picture: the window 45 to 75, one band saved (55-60%, 5 a day) */
  const state={limits:{daily:15, order:1.5}};
  await p.route(/api\.0xbeta\.dev\//,r=>{ const u=new URL(r.request().url()), m=r.request().method(); let out={ok:true}; const body=m==='POST'?JSON.parse(r.request().postData()||'{}'):null;
    if(/handsfree\/limits/.test(u.pathname)){ if(body){ posts.push({path:'/handsfree/limits', body}); if(body.win) hf.win=body.win; if(body.mix) hf.mix=mixRule(hf.mix, body.mix); }
      out={ok:true,limits:Object.assign({perSport:{on:true,max:3},perGame:{on:true,max:1},perHour:{on:true,max:3},refusals:{on:true,n:4},bank:{on:false,bank:0,pct:5},pin:{budget:100},pnd:{budget:100},pnw:{budget:100},pnl:{budget:1000},pnp:{budget:600},oad:{budget:8}},hf),bandsToday:{55:0},hardBudget:10,ranges:{},defaults:{}}; }
    else if(/autobet\/chance/.test(u.pathname)){ if(body){ posts.push({path:'/autobet/chance', body}); if(body.win!==undefined) ap.win=body.win; if(body.mix) ap.mix=mixRule(ap.mix, body.mix); } out={ok:true,limits:{win:ap.win,mix:ap.mix},bandsToday:{}}; }
    else if(/autopilot\/limits/.test(u.pathname)) out=state.limits?{ok:true,now:{daily:state.limits.daily,order:state.limits.order,apOrder:10,apDaily:40,apMin:1,hfMin:1},pending:[],ceiling:{daily:25,order:5,apOrder:10,apDaily:50,apMin:10,hfMin:5},floor:{daily:1,order:1,apOrder:2.5,apDaily:2.5,apMin:1,hfMin:1},usingDefaults:false,log:[]}:{ok:false};
    r.fulfill({status:(out.ok===false?404:200),contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(out)}); });
  await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.ctl.tab','all'); localStorage.setItem('mbev.syncKey','abcdef'); });
  await p.goto(FILE); await p.waitForTimeout(1800);
  const openCard=id=>p.evaluate(i=>{ var e=document.getElementById(i); while(e){ if(e.tagName==='DETAILS') e.open=true; if(e.hidden) e.hidden=false; e=e.parentElement; } }, id);
  await openCard('cwCard'); await p.evaluate(()=>{ document.getElementById('cwMixD').open=true; });
  const box=lo=>'#cwBody input[data-lo="'+lo+'"]';
  const look=(pre)=>p.evaluate(pre=>{ const q=id=>document.getElementById(id), body=q(pre+'Body'); return {dirty:[...body.querySelectorAll('input.cw-dirty')].map(i=>i.dataset.lo), vals:Object.fromEntries([...body.querySelectorAll('input')].map(i=>[i.dataset.lo,i.value])), noteHidden:q(pre+'Dirty').hidden, note:q(pre+'Dirty').textContent, sum:q(pre+'MixSum').textContent, msg:q(pre+'Msg').textContent,
    counts:Object.fromEntries([...body.querySelectorAll('tr')].map(t=>[t.children[0].textContent,t.children[2].textContent]))}; }, pre);
  // ---- 1. as loaded: nothing typed, nothing marked
  let s=await look('cw');
  check('as loaded: the saved band shows its number (55-60% = 5, count 0/5), no box is marked and no warning line is shown', s.vals[55]==='5' && s.counts['55-60%']==='0/5' && s.dirty.length===0 && s.noteHidden===true && s.note==='', s);
  check('the dropdown line says what the Worker holds: 1 of 6 bands set', s.sum==='Bet mix (optional) · 1 of 6 bands set', s.sum);
  check('the window button says what it saves: "Save window" (and the boxes keep their own "Save mix")', (await p.textContent('#cwSave'))==='Save window' && (await p.textContent('#cwMixSave'))==='Save mix', [await p.textContent('#cwSave'), await p.textContent('#cwMixSave')]);
  // ---- 2. his picture: 2 / 6 / 2 typed in 50-55, 55-60 and 60-65
  await p.fill(box(50),'2'); await p.fill(box(55),'6'); await p.fill(box(60),'2'); s=await look('cw');
  check('2 / 6 / 2 typed: the three boxes are marked (fails without the fix: nothing told the typed numbers from the saved one)', JSON.stringify(s.dirty)==='["50","55","60"]', s.dirty);
  check('the line above Save mix names the bands and the button that saves them', s.noteHidden===false && s.note==='3 boxes changed and not saved yet (50-55%, 55-60%, 60-65%). Press Save mix to save them. Save window saves only the window.', s.note);
  check('the dropdown line still says 1 of 6 bands set, and adds 3 not saved', s.sum==='Bet mix (optional) · 1 of 6 bands set · 3 not saved', s.sum);
  check('the count next to 55-60% still reads the saved cap (0/5), not the typed 6', s.counts['55-60%']==='0/5' && s.counts['50-55%']==='0', s.counts);
  const bd=await p.evaluate(()=>{ const g=lo=>{ const e=document.querySelector('#cwBody input[data-lo="'+lo+'"]'), c=getComputedStyle(e), r=e.getBoundingClientRect(); return {col:c.borderTopColor, st:c.borderTopStyle, w:r.width, h:r.height}; }; return {m:g(50), plain:g(45), note:getComputedStyle(document.getElementById('cwDirty')).color}; });
  check('a marked box has a solid border in the warning colour, the same size as a plain box (nothing jumps), and the line is in the same colour', bd.m.st==='solid' && bd.m.col==='rgb(240, 184, 64)' && bd.plain.col!==bd.m.col && bd.m.w===bd.plain.w && bd.m.h===bd.plain.h && bd.note==='rgb(240, 184, 64)', bd);
  // ---- 3. "Save window" saves only the window, and now says the boxes are still not saved
  await p.click('#cwSave'); await p.waitForTimeout(500); s=await look('cw');
  check('Save window sends ONLY the window (45 and 75)', posts.length===1 && JSON.stringify(posts[0].body)==='{"win":{"min":45,"max":75}}', posts);
  check('after it the three boxes still hold 2 / 6 / 2 and are still marked', s.vals[50]==='2' && s.vals[55]==='6' && s.vals[60]==='2' && s.dirty.length===3 && s.noteHidden===false, s);
  check('its message says the boxes were not saved: "Saved: 45% to 75%. The window only: 3 bet-mix boxes are not saved yet (press Save mix)."', s.msg==='Saved: 45% to 75%. The window only: 3 bet-mix boxes are not saved yet (press Save mix).', s.msg);
  // ---- 4. typing the saved number back clears that box's mark
  await p.fill(box(55),'5'); s=await look('cw');
  check('typing the saved 5 back into 55-60%: 2 boxes left, named', JSON.stringify(s.dirty)==='["50","60"]' && s.note==='2 boxes changed and not saved yet (50-55%, 60-65%). Press Save mix to save them. Save window saves only the window.' && / · 2 not saved$/.test(s.sum), s);
  // ---- 5. Save mix saves them and clears the marks
  await p.click('#cwMixSave'); await p.waitForTimeout(500); s=await look('cw');
  check('Save mix sends the boxes (50:2, 55:5, 60:2)', posts.length===2 && JSON.stringify(posts[1].body)==='{"mix":{"50":2,"55":5,"60":2}}', posts[1]);
  check('after Save mix: no mark, no warning line, 3 of 6 bands set, the counts read 0/2, 0/5, 0/2', s.dirty.length===0 && s.noteHidden===true && s.sum==='Bet mix (optional) · 3 of 6 bands set' && s.counts['50-55%']==='0/2' && s.counts['55-60%']==='0/5' && s.counts['60-65%']==='0/2' && s.msg==='Saved the bet mix.', s);
  // ---- 6. a number the Worker does not take (12: a box takes 1 to 10) stays marked and the message says so
  await p.fill(box(50),'12'); await p.click('#cwMixSave'); await p.waitForTimeout(500); s=await look('cw');
  check('12 in a box: the Worker keeps the last good cap (0/2), the box stays marked, and the message says it was not taken', s.counts['50-55%']==='0/2' && JSON.stringify(s.dirty)==='["50"]' && s.note==='1 box changed and not saved yet (50-55%). Press Save mix to save it. Save window saves only the window.' && s.msg==='Saved the bet mix. 1 box was not taken: each box takes a whole number from 1 to 10 (or blank).', s);
  await p.fill(box(50),'2'); s=await look('cw'); check('typing the saved 2 back clears it', s.dirty.length===0 && s.noteHidden===true, s);
  // ---- 7. a repaint: a typed box keeps its number, an untouched box follows the saved number (it used to keep whatever it showed)
  await p.fill(box(70),'9'); hf.mix[65]=4;   /* saved from another device */
  await p.evaluate(()=>document.getElementById('hfScan').click()); await p.waitForTimeout(900); s=await look('cw');
  check('after a reload: the untouched 65-70% box follows the newly saved 4 (not marked); the typed 9 in 70-75% is kept and marked', s.vals[65]==='4' && s.counts['65-70%']==='0/4' && s.vals[70]==='9' && JSON.stringify(s.dirty)==='["70"]', s);
  check('no sideways scroll at 390 px with the warning line shown', await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1), await p.evaluate(()=>[document.documentElement.scrollWidth,window.innerWidth]));
  // ---- 8. the Autopilot card: the same
  await p.click('#tab-ap'); await p.evaluate(()=>{ document.getElementById('apcwMixD').open=true; }); s=await look('apcw');
  check('Autopilot card: "Save window", 3 bands (50 to 65), nothing marked', (await p.textContent('#apcwSave'))==='Save window' && Object.keys(s.vals).length===3 && s.dirty.length===0 && s.noteHidden===true && s.sum==='Bet mix (optional) · none set', s);
  await p.fill('#apcwBody input[data-lo="55"]','3'); s=await look('apcw');
  check('Autopilot card: a typed box is marked, named and counted', JSON.stringify(s.dirty)==='["55"]' && s.note==='1 box changed and not saved yet (55-60%). Press Save mix to save it. Save window saves only the window.' && s.sum==='Bet mix (optional) · none set · 1 not saved', s);
  await p.click('#apcwSave'); await p.waitForTimeout(500); s=await look('apcw');
  check('Autopilot card: Save window sends only the window and says the box is still not saved', JSON.stringify(posts[posts.length-1])==='{"path":"/autobet/chance","body":{"win":{"min":50,"max":65}}}' && s.msg==='Saved: 50% to 65%. The window only: 1 bet-mix box is not saved yet (press Save mix).' && s.dirty.length===1, [posts[posts.length-1], s.msg]);
  await p.click('#apcwMixSave'); await p.waitForTimeout(500); s=await look('apcw');
  check('Autopilot card: Save mix saves it (55:3) and clears the mark', JSON.stringify(posts[posts.length-1])==='{"path":"/autobet/chance","body":{"mix":{"55":3}}}' && s.dirty.length===0 && s.noteHidden===true && s.sum==='Bet mix (optional) · 1 band set' && s.msg==='Saved the bet mix.', [posts[posts.length-1], s]);
  check('the Hands-free route was never written to by the Autopilot card', posts.filter(x=>x.path==='/handsfree/limits').length===3, posts.map(x=>x.path));
  // ---- 9. the four widths: a marked box and its warning line never widen the page
  await p.fill('#apcwBody input[data-lo="50"]','7');
  for(const w of [390,1000,1280,1960]){ await p.setViewportSize({width:w,height:900}); const g={};
    for(const [tab,pre] of [['#tab-hf','cw'],['#tab-ap','apcw']]){ await p.click(tab); await p.evaluate(i=>{ document.getElementById(i+'MixD').open=true; }, pre);
      g[pre]=await p.evaluate(i=>{ const n=document.getElementById(i+'Dirty'), t=document.getElementById(i+'Tbl'), r=n.getBoundingClientRect(), tr=t.getBoundingClientRect(); return {page:document.documentElement.scrollWidth-innerWidth, shown:!n.hidden && r.width>40, noteIn:r.right<=innerWidth+1, tblIn:tr.right<=innerWidth+1 && tr.left>=0}; }, pre); }
    check('at '+w+' px: both cards show the warning line and nothing spills', ['cw','apcw'].every(k=>g[k].page<=1 && g[k].shown && g[k].noteIn && g[k].tblIn), g); }
  await p.setViewportSize({width:390,height:900});
  // ---- Part 2: the "How this works" words read the Hands-free limits in force (the card said "Up to 10 bets of $1 a day (your Hands-free limit)" whatever they were)
  const how=()=>p.evaluate(()=>({lim:(document.getElementById('cwHowLim')||{}).textContent||null, card:document.getElementById('cwCard').textContent}));
  let h=await how();
  check('limits $15 a day and $1.50 a bet: the card says so (fails without the fix: a fixed "$1 a day")', h.lim==='Each box takes 1 to 10 bets a day for its band. Your Hands-free limit now: $15 a day, up to $1.50 a bet (about 10 bets a day in all).' && !/Up to 10 bets of \$1 a day/.test(h.card), h.lim);
  state.limits={daily:22.5, order:1.5}; await p.reload(); await p.waitForTimeout(1800); h=await how();
  check('limits changed to $22.50 a day: the words follow (about 15 bets a day in all)', h.lim==='Each box takes 1 to 10 bets a day for its band. Your Hands-free limit now: $22.50 a day, up to $1.50 a bet (about 15 bets a day in all).', h.lim);
  state.limits={daily:1, order:1}; await p.reload(); await p.waitForTimeout(1800); h=await how();
  check('limits $1 a day and $1 a bet: "about 1 bet a day in all" (one bet, no s)', h.lim==='Each box takes 1 to 10 bets a day for its band. Your Hands-free limit now: $1 a day, up to $1 a bet (about 1 bet a day in all).', h.lim);
  state.limits=null; await p.reload(); await p.waitForTimeout(1800); h=await how();
  check('limits not readable: no amount is named (never a guessed "$1")', h.lim==='Each box takes 1 to 10 bets a day for its band. Your Hands-free day limit still applies.' && !/\$1 a day/.test(h.card), h.lim);
  check('the rest of the sentence is unchanged (a blank box: Hands-free decides on its own for that band)', /A blank box: Hands-free decides on its own for that band\. A band that is full is skipped; an empty band is left empty\./.test(h.card), 0);
  check('no page error', errs.length===0, errs);
  await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
