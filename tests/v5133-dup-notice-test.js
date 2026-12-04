// node tests/v5133-dup-notice-test.js — v5.133 (A7, the Kalshi double row): the duplicate notice from v5.129 gets one more button when exactly ONE of the two rows is the book's own fill row: "Keep the book's row" removes the other (kept in Removed, noted "merged into its twin"). Never automatic.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); try{ const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page;
  const r=await P.evaluate(()=>{ const T=Date.parse('2026-12-02T01:08:00Z'), mk=(id,o)=>Object.assign({id, name:'Kochetkov', sport:'NHL', market:'Over 20.5 Saves', side:'O', book:'Kalshi', odds:'+100', stake:2.4, kind:'prop', date:'2026-12-02', placedAt:new Date(T).toISOString(), start:'2026-12-02T03:00:00Z', snap:{at:new Date(T).toISOString()}}, o||{});
    const save=logged.slice(), rm=removedBets.slice(), out={};
    const txt=()=>{ dupRender(); const el=document.getElementById('logDup'); return {hidden:el.hidden, btns:[...el.querySelectorAll('button')].map(x=>x.textContent)}; };
    logged.length=0; logged.push(mk('api',{}), mk('fill',{stake:2.49, fills:['f1']})); out.one=txt();
    logged.length=0; logged.push(mk('a',{}), mk('b',{stake:2.45})); out.none=txt();
    logged.length=0; logged.push(mk('api',{}), mk('fill',{stake:2.49, fills:['f1']})); dupRender(); const keep=[...document.querySelectorAll('#logDup button')].find(x=>/book/.test(x.textContent)); keep.click();
    out.after={ids:logged.map(x=>x.id), rm:removedBets.map(x=>[x.id,x.removedWhy,x.lost]), stake:logged.reduce((t,x)=>t+(+x.stake||0),0)};
    logged.length=0; save.forEach(x=>logged.push(x)); removedBets.length=0; rm.forEach(x=>removedBets.push(x)); return out; });
  check('a pair with exactly one fill row has "Keep the book’s row" plus the old buttons', r.one.btns.some(x=>/Keep the book/.test(x)) && r.one.btns.some(x=>/two bets/.test(x)), r.one);
  check('a pair with no fill row has no such button (the old A/B buttons stay)', !r.none.btns.some(x=>/Keep the book/.test(x)) && r.none.btns.some(x=>/Keep A/.test(x)), r.none);
  check('pressing it removes only the other row, notes "merged into its twin", never placed ($0 lost), and the money equals the fill row alone', r.after.ids.join()==='fill' && r.after.rm[0][0]==='api' && r.after.rm[0][1]==='merged into its twin' && r.after.rm[0][2]===0 && Math.abs(r.after.stake-2.49)<1e-9, r.after);
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
