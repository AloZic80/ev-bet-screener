// node tests/v5135-control-bets-today-test.js — v5.135 (owner 2026-12-04: "Cant we show the bets here on the Control.html from the BetLog?" + "add the books as well and the Sports as well"): control.html unpacks the screener's PACKED Bet log (z1:, made here with index.html's own lzEnc) read only, and lists today's (Central) hand bets with Book and Sport; a missing book or sport shows a dash.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','control.html');
const IDX=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'); const LZ=IDX.slice(IDX.indexOf('/* LZ-BEGIN'),IDX.indexOf('/* LZ-END */')); const lz=new Function(LZ+';return {lzEnc,lzDec,lsPack};')();
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,500))); };
const day=new Date().toLocaleDateString('en-CA',{timeZone:'America/Chicago'}); const now=Date.now();
const bet=(name,o)=>Object.assign({id:'i'+Math.random(),name,market:'Points',game:'A @ B',stake:5,snap:{at:new Date(now-60000).toISOString()}},o||{});
const old=[]; for(let i=0;i<4000;i++) old.push(bet('Old player '+i,{book:'DraftKings',sport:'NBA',snap:{at:new Date(now-5*86400000).toISOString()},notes:'filler filler filler '+i}));
const rows=old.concat([bet('Today One',{book:'Novig',sport:'NFL'}),bet('Today Two',{book:'Kalshi',sport:'NBA'}),bet('Today NoBook',{book:undefined,sport:undefined}),bet('Today Three',{book:'Novig',sport:'NFL'})]);
const json=JSON.stringify(rows), packed='z1:'+lz.lzEnc(json);
async function run(logVal){ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.route(/api\.0xbeta\.dev\//,r=>{ const u=new URL(r.request().url()); let out={ok:true}; if(/autobet\/status/.test(u.pathname)) out={ok:true,mode:'LIVE',killed:false,requireArm:true,armed:true,budget:55,reserved:0,left:50,day,apDaily:40,orders:[],systems:{autopilot:{killed:false,armed:true},handsfree:{killed:false,armed:true}},books:{autopilot:{novig:true},handsfree:{novig:true}},reservedBy:{autopilot:0,handsfree:0}};
    r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(out)}); });
  await p.addInitScript(([v])=>{ localStorage.setItem('mbev.pass','pass1234'); localStorage.setItem('mbev.ctl.tab','all'); localStorage.setItem('mbev.syncKey','abcdef'); localStorage.setItem('mbev.log',v); },[logVal]);
  await p.goto(FILE); await p.waitForTimeout(1500);
  const t=await p.evaluate(()=>{ const q=id=>(document.getElementById(id)||{}).textContent||''; const tr=[...document.querySelectorAll('#handList tr')].map(r=>[...r.children].map(c=>c.textContent.trim())); return {list:q('handList'), n:q('handN'), tr, tot:q('handTot'), logAfter:localStorage.getItem('mbev.log')}; });
  await b.close(); return {t,errs}; }
(async()=>{
  check('the packed log is real: it starts z1: and is over 100,000 characters and decodes back exactly', packed.slice(0,3)==='z1:' && json.length>100000 && lz.lzDec(packed.slice(3))===json, [packed.length,json.length]);
  const A=await run(packed);
  const names=A.t.tr.slice(1).map(r=>r[1]);
  check('the packed log is read: the 4 bets saved today are listed (count 4), none of the 4000 old ones', A.t.n.trim()==='(4)' && A.t.tr.length===5 && names.every(n=>/^Today/.test(n)) && !/Old player/.test(A.t.list), [A.t.n,A.t.tr.length,names]);
  check('the old note "stored packed, so it is read in the screener" is gone', !/stored packed/.test(A.t.list), A.t.list.slice(0,200));
  check('each row shows its Sport and Book: Novig NFL, Kalshi NBA', A.t.tr.some(r=>/Today One/.test(r[1])&&r[2]==='NFL'&&r[3]==='Novig') && A.t.tr.some(r=>/Today Two/.test(r[1])&&r[2]==='NBA'&&r[3]==='Kalshi'), A.t.tr);
  check('a bet with no book or sport shows dashes, never a guess', A.t.tr.some(r=>/Today NoBook/.test(r[1])&&r[2]==='—'&&r[3]==='—'), A.t.tr);
  check('totals by book and sport under the list', /By book: Novig 2/.test(A.t.tot) && /Kalshi 1/.test(A.t.tot) && /By sport: NFL 2/.test(A.t.tot), A.t.tot);
  check('read only: the stored log is exactly what was put there (still packed)', A.t.logAfter===packed, A.t.logAfter.slice(0,10));
  check('no page error', A.errs.length===0, A.errs);
  const P=await run(JSON.stringify(rows));
  check('an unpacked (plain) log gives the same 4 bets', P.t.n.trim()==='(4)' && P.t.tr.length===5, [P.t.n]);
  const U=await run('z1:\u0001\u0002brokenÿ');
  check('an unreadable packed log says so plainly and lists nothing (no crash)', /could not be unpacked/.test(U.t.list) && U.errs.length===0, [U.t.list,U.errs]);
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
