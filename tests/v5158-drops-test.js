// node tests/v5158-drops-test.js — v5.158 (owner 2026-12-08: "a TOTAL, a DAILY by the WEEK and those are drop down. Only the DAYS COUNT showing"): Control, Are they profitable: a closed Total drop-down and closed Daily drop-downs per week; the bars show only the day count.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const IDX=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'), CTL=path.join(__dirname,'..','control.html'), CTLS=fs.readFileSync(CTL,'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
check('Data health bar says only "Data health" unless the Worker copy is missing or late, or browser storage is at 80% or more (then it says the app trims itself and the bets are backed up by the Worker, never "back up now") (v5.177)', /function dhWarnBar\(o\)\{[^\n]*pc>=80 && b\.state==='ok' && o\.syncAt>0\) return[^\n]*trimming itself/.test(IDX) && !/back up now/.test(IDX.slice(IDX.indexOf('function dhWarnBar'), IDX.indexOf('function dhCardHtml'))) && /<summary><b>Data health<\/b>'\+dhWarnBar\(o\)\+'<\/summary>/.test(IDX));
(async()=>{ const b=await chromium.launch(); try{
  const today=new Date().toLocaleDateString('en-CA',{timeZone:'America/Chicago'});
  function shift(d,n){ const t=new Date(d+'T12:00:00Z'); t.setUTCDate(t.getUTCDate()+n); return t.toISOString().slice(0,10); }
  const dow=new Date(today+'T12:00:00Z').getUTCDay(), mon=shift(today,-dow);   /* mon = the Sunday that starts this week (weeks run Sun to Sat) */
  const mkDay=(day,pr)=>({day, a:{done:pr?1:0,w:pr>0?1:0,l:pr<0?1:0,p:0,profit:pr||0,roi:pr?0.1:null}, h:{done:0,w:0,l:0,p:0,profit:0,roi:null}, b:{done:pr?1:0,w:pr>0?1:0,l:pr<0?1:0,p:0,profit:pr||0,roi:pr?0.1:null}});
  const days=[mkDay(mon,1.5), mkDay(shift(mon,-1),-2), mkDay(shift(mon,-2),0), mkDay(shift(mon,-8),3)];   /* Sunday of this week (never in the future), the two days before it (last week), and one in the week before that */
  const saved=JSON.stringify({at:Date.now(), from:'2026-11-27', days:days, rows:[{k:'autopilot',lab:'Autopilot',done:2,w:1,l:1,p:0,open:0,profit:1.5,roi:0.2},{k:'handsfree',lab:'Hands-free',done:3,w:2,l:1,p:0,open:0,profit:1,roi:0.1},{k:'both',lab:'Both together',done:5,w:3,l:2,p:0,open:0,profit:2.5,roi:0.1}]});
  for(const W of [390,1000,1280,1960]){
    const p=await (await b.newContext({viewport:{width:W,height:900}})).newPage(); await p.route(/api\.0xbeta\.dev\//,r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{"ok":true}'}));
    await p.addInitScript(s=>{ localStorage.setItem('mbev.autoHead',s); }, saved); await p.goto('file://'+CTL); await p.waitForTimeout(1200);
    const C=await p.evaluate(()=>{ const t=document.getElementById('autoHeadD'), w=[...document.querySelectorAll('#autoHead details.autoWk')]; return {tHas:!!t, tOpen:t?t.open:null, tSum:t?t.querySelector('summary').textContent.trim():'', wk:w.map(x=>({open:x.open, sum:x.querySelector('summary').textContent.trim()})), tables:[...document.querySelectorAll('#autoHead table')].filter(x=>x.checkVisibility()).length, noScroll:document.documentElement.scrollWidth<=window.innerWidth+1}; });
    if(W===1280){
      check('Total is a closed drop-down; its bar says only the number of days', C.tHas && C.tOpen===false && /^Total · 4 days$/.test(C.tSum), C);
      check('Daily is one closed drop-down per week, bars say only the week and the day count', C.wk.length===3 && C.wk.every(x=>x.open===false) && /^Daily · this week · 1 day$/.test(C.wk[0].sum) && /^Daily · last week · 2 days$/.test(C.wk[1].sum) && /^Daily · week of /.test(C.wk[2].sum), C);
      check('nothing but the closed bars shows (no table visible until one is opened)', C.tables===0, C);
      await p.evaluate(()=>{ document.querySelectorAll('#autoHead details.autoWk')[1].open=true; });
      const R=await p.evaluate(()=>{ const t=document.querySelectorAll('#autoHead details.autoWk')[1].querySelector('table'); return [...t.rows].slice(1).map(r=>[...r.cells].map(c=>c.textContent.replace(/\s+/g,' ').trim())); });
      check('opening last week lists that week\'s days only, one row per day, newest first, that day only (a day with no settled bet shows a dash)', R.length===2 && R[0][3]==='−$2.00' && R[1][1]==='—', R);   /* v5.172: no retired Hands-free bet settled on these days, so its column is not shown and Profit is the 4th cell */
    }
    check('Control at '+W+' px: the closed bars fit, no sideways scroll', C.noScroll, C);
  }
} finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
