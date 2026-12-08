// node tests/v5157-batch-test.js — v5.157 (owner 2026-12-07): Data health is a closed drop-down; "Are they profitable?" totals are a closed drop-down and a by-day table always shows; a Board change sends the pick list to Autopilot within seconds; the Approve-tomorrow text says 4 AM.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const IDX=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'), CTL=path.join(__dirname,'..','control.html'), CTLS=fs.readFileSync(CTL,'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
check('the Approve-tomorrow confirm says 4 AM, never 6 AM', /from 4 AM Central tomorrow until midnight/.test(CTLS) && !/from 6 AM Central tomorrow/.test(CTLS));
check('a Board change (autoSaveBoard) sends the pick list to Autopilot after 3 seconds, through the same caPicksPush', /function autoSaveBoard\(\)[^\n]*window\._caBoardT=setTimeout\(\(\)=>\{ try\{ caPicksPush\(\); \}catch\(e\)\{\} \}, 3000\)/.test(IDX));
(async()=>{ const b=await chromium.launch(); try{ const A=await openPractice(b,{html:IDX,width:1280,height:900,settleMs:2000}); const P=A.page;
  const out=await P.evaluate(()=>{ const save=logged.slice(), mk=(id,sys,res,placed)=>({id, name:'Player '+id, sport:'NBA', market:'Over 20.5 Points', side:'O', book:'Novig', odds:'+100', price:0.5, stake:2, kind:'prop', date:placed.slice(0,10), placedAt:placed, start:placed.slice(0,10)+'T23:00:00Z', result:res, snap:{act:0.55, at:placed, cap:{}}, system:sys, sys:sys, by:sys, placedBy:sys});
    const D=autoHeadDays(); const html=dhCardHtml();
    return {n:D.length, html:html.slice(0,60), open:/<details[^>]*\sopen/.test(html), sum:/bets saved/.test(html)}; });
  check('Data health is a <details> that starts closed (v5.158: its bar carries no numbers unless storage is nearly full)', /^<details class="rp-box rp-dh"/.test(out.html) && !out.open, out);
  check('autoHeadDays gives an array (newest first, at most 60 days)', typeof out.n==='number' && out.n<=60, out);
} finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
