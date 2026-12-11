// node tests/v5129-by-system-test.js — v5.129 (owner 2026-12-03: "how much we've made when we do Manual Bets ... Autopilot ... Hands-free"): a placed fill takes the system of the Worker order that matches it (Hands-free or Autopilot), Reports names Hands-free, and the money strip's dropdown has "Today, by who placed it". Display and tags only.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); try{ const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page;
  const r=await P.evaluate(()=>{ const now=Date.now(); apStatus={orders:[{t:now-60000,result:'placed',system:'handsfree',name:'Dawson Mercer O 1.5 Shots'},{t:now-30000,result:'placed',system:'autopilot',name:'Jack Eichel O 2.5 Shots'},{t:now-8*3600e3,result:'placed',system:'handsfree',name:'Old Player O 1.5 Points'}]};
    return {hf:workerSysOf({name:'Dawson Mercer'}), ap:workerSysOf({name:'Jack Eichel'}), old:workerSysOf({name:'Old Player'}), none:workerSysOf({name:'Someone Else'}), noname:workerSysOf({})}; });
  check('a fill matching a Hands-free order is tagged handsfree', r.hf==='handsfree', r);
  check('a fill matching a Worker Autopilot order is tagged autopilot', r.ap==='autopilot', r);
  check('an order older than 6 hours, no match, or no name leaves the old tag (null)', r.old===null && r.none===null && r.noname===null, r);
  check('Reports names Hands-free in "System that placed it" (v5.172: as "Hands-free (retired)", written once in hfRetiredTxt)', /handsfree:hfRetiredTxt\(\)/.test(html) && /function hfRetiredTxt\(\)\{ return 'Hands-free \(retired\)'; \}/.test(html), 0);
  check('the money strip has a "Today, by who placed it" block with By hand, Autopilot, Hands-free, Book fill and Untagged rows', /Today, by who placed it/.test(html) && ['By hand \\(from a card\\)','Autopilot','Hands-free','Book fill \\(no card\\)','Untagged \\(before 11\\/30\\)'].every(w=>new RegExp(w).test(html)), 0);
  check('the Worker stamps each placed order with its system (read from the order record, never from the page)', /system:'autopilot'|x\.system==='handsfree'/.test(html), 0);
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
