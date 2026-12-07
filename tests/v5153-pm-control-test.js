// node tests/v5153-pm-control-test.js — v5.153: the Control page's Polymarket line on the Autopilot card says what the screener really published (GET /ca/picks): how many Polymarket picks are in the list now,
// or none yet; a pick the Worker stored without its market (a Worker that does not keep pmSlug) is said plainly (it cannot be sent); an unreadable list says so. The chip stays OFF by default and nothing is sent.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
const PM=o=>Object.assign({key:'pm|NBA|lakers', book:'Polymarket', ap:true, stake:5, okUpTo:0.49, kind:'moneyline', team:'Los Angeles Lakers', pmSlug:'aec-nba-lal-bos-2026-12-07', pmSide:'yes'}, o||{});
const NV={key:'NBA|lakers', book:'Novig', ap:true, stake:5, okUpTo:0.5, kind:'moneyline', team:'Los Angeles Lakers'};
(async()=>{ const b=await chromium.launch(); const errs=[];
  const page=async(picks,w)=>{ const p=await (await b.newContext({viewport:{width:w||1280,height:1000}})).newPage(); p.on('pageerror',e=>errs.push(String(e))); const said=[]; p.on('dialog',d=>{ said.push(d.message()); d.dismiss(); });
    const W={posts:[]};
    await p.route(/api\.0xbeta\.dev\//,r=>{ const q=r.request(), u=new URL(q.url()); let st=200, out={ok:true}; if(q.method()==='POST') W.posts.push(u.pathname);
      if(u.pathname==='/ca/picks'){ if(picks==='500'){ st=500; out={ok:false,error:'down'}; } else out={ok:true, count:picks.length, picks, at:Date.now()-120000, ageSec:120}; }
      else if(u.pathname==='/ca/settings') out={ok:true, saved:true, settings:{bank:100,kelly:0.25,sMin:1,sMax:10}, at:Date.now()};
      else if(u.pathname==='/autobet/books') out={ok:true, books:{autopilot:{novig:true,prophetx:false,polymarket:false},handsfree:{novig:true,prophetx:false,polymarket:false}}, mode:'LIVE'};
      else if(u.pathname==='/autobet/status') out={ok:true,mode:'LIVE',killed:false,requireArm:true,armed:false,budget:10,reserved:0,left:10,orders:[],systems:{autopilot:{},handsfree:{}},books:{autopilot:{novig:true,prophetx:false,polymarket:false},handsfree:{novig:true,prophetx:false}}};
      r.fulfill({status:st,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(out)}); });
    await p.addInitScript(()=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.syncKey','abcdef'); }); await p.goto(FILE); await p.waitForTimeout(1200);
    const s=await p.evaluate(()=>{ const c=document.getElementById('apPmChip'); return {note:(document.getElementById('apPmNote')||{}).textContent, chip:c.textContent, on:c.classList.contains('on'), over:document.documentElement.scrollWidth-innerWidth}; });
    s.posts=W.posts.slice(); s.said=said.slice(); await p.context().close(); return s; };
  let s=await page([NV]);
  check('no Polymarket pick in the list: "No Polymarket picks published by the screener yet." and when it would publish one', /^No Polymarket picks published by the screener yet\. It publishes one only next to a Novig moneyline it approved for the Autopilot, when Polymarket is no worse after its fee\.$/.test(s.note), s.note);
  check('the old line "not published by the screener yet" is gone', !/are not published by the screener yet/.test(s.note), s.note);
  check('the chip stays OFF by default, nothing is posted, nothing is asked', s.chip==='OFF' && !s.on && s.posts.length===0 && s.said.length===0, s);
  s=await page([NV, PM(), PM({key:'pm|NBA|knicks', team:'New York Knicks', pmSlug:'aec-nba-nyk-mia-2026-12-07'}), PM({key:'pm|NBA|x', ap:false})]);
  check('two Polymarket picks the Autopilot may send: "Polymarket picks published by the screener: 2 right now (published 2 min ago)." (a pick not marked for the Autopilot is not counted)', s.note==='Polymarket picks published by the screener: 2 right now (published 2 min ago).', s.note);
  check('still OFF, nothing posted', s.chip==='OFF' && s.posts.length===0, s);
  s=await page([NV, PM({pmSlug:undefined})]);
  check('a Worker that dropped the market: said plainly, it cannot be sent until the Worker is updated', s.note==='Polymarket picks published by the screener: 1 right now (published 2 min ago). The Worker did not keep its Polymarket market, so it cannot send it until the Worker is updated.', s.note);
  s=await page([PM(), PM({key:'pm|2', pmSlug:''}), PM({key:'pm|3', pmSlug:''})]);
  check('some without a market: the count is said', /: 3 right now .*Polymarket market of 2 of them, so it cannot send those until the Worker is updated\.$/.test(s.note), s.note);
  s=await page('500');
  check('an unreadable list: "Polymarket picks: could not read what the screener published."', s.note==='Polymarket picks: could not read what the screener published.', s.note);
  s=await page([NV, PM()], 390);
  check('390 px: the line does not push the page sideways', s.over<=0, s.over);
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
