// node tests/v5138-band-results-test.js — v5.138 (owner 2026-12-05: "compare to the WINNINGS so we can TWEAK ... BUT, Unknown is what i struggle with, im thinking its the Handsfree Pinnacle discrep"): the Cover range breakdown rows show their settled results, a Who select, All days, an Unknown split by who placed the bet, and a Pinnacle band source for a Hands-free fill whose order record carries it.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,700))); };
(async()=>{ const b=await chromium.launch(); try{ const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page;
  const out=await P.evaluate(()=>{ const save=logged.slice(), saveDay=lcDay;
    // a $2 bet at +100 and no fee: a win is +$2.00, a loss -$2.00
    const mk=(id,sys,res,o)=>Object.assign({id, name:'Player '+id, sport:'NBA', market:'Over 20.5 Points', side:'O', book:'Novig', odds:'+100', price:0.5, stake:2, kind:'prop', date:'2026-12-01', placedAt:'2026-12-01T18:00:00Z', start:'2026-12-01T23:00:00Z', result:res, snap:{act:0.52, actNet:0.04, at:'2026-12-01T18:00:00Z', cap:{system:sys}}}, o||{});
    const noCover=(id,sys,res,o)=>mk(id,sys,res,Object.assign({snap:{act:null, at:'2026-12-01T18:00:00Z', cap:{system:sys}}},o||{}));
    logged.length=0;
    // the 52% band (row of 0.52): Autopilot win, Autopilot loss, by hand win, Hands-free open
    logged.push(mk('p1','autopilot','win'), mk('p2','autopilot','loss'), mk('p3','hand','win'), mk('p4','handsfree',undefined));
    // no cover: Hands-free win + loss (+ one with the Worker's Pinnacle chance 0.62), Autopilot open, by hand loss, a book fill with no card win
    logged.push(noCover('u1','handsfree','win'), noCover('u2','handsfree','loss'), noCover('u3','handsfree','win',{pinFair:{p:0.62}}), noCover('u4','autopilot',undefined), noCover('u5','hand','loss'), noCover('u6','hand','win',{autoFrom:'novig'}));
    // a bet on another day (only All days sees it)
    logged.push(mk('d2','autopilot','win',{date:'2026-12-02', start:'2026-12-02T23:00:00Z', placedAt:'2026-12-02T18:00:00Z', snap:{act:0.52, at:'2026-12-02T18:00:00Z', cap:{system:'autopilot'}}}));
    const row52=logRowOf(logged[0]), row62=cvRow(0.62);
    const day=lcBands('2026-12-01'), allDays=lcBands('all'), ap=lcBands('2026-12-01','autopilot'), hf=lcBands('2026-12-01','handsfree'), man=lcBands('2026-12-01','manual');
    const res=k=>{ const r=bandResult(day.R[k]); return r&&{n:r.n,w:r.w,l:r.l,p:r.p,open:r.open,hit:r.hit,avg:r.avg,profit:r.profit,roi:r.roi,pin:r.pin}; };
    // the screen
    const det=document.getElementById('lcCovBox'); det.open=true; lcDay='2026-12-01'; lcBandAll=false; lcBandWho='all'; lcRender();
    const txt=()=>document.getElementById('lcBands').innerText.replace(/\s+/g,' '), s1=txt();
    const dd=document.getElementById('lcBandDays'), ww=document.getElementById('lcBandWho'); dd.value='all'; dd.dispatchEvent(new Event('change',{bubbles:true})); const sAll=txt();
    dd.value='day'; dd.dispatchEvent(new Event('change',{bubbles:true})); ww.value='handsfree'; ww.dispatchEvent(new Event('change',{bubbles:true})); const sHf=txt(); ww.value='all'; ww.dispatchEvent(new Event('change',{bubbles:true}));
    // fillPinMark: exact order number only
    const bx=noCover('x1','handsfree','win'); window.apStatus={orders:[{orderId:'777',result:'placed',system:'handsfree',pin:{fair:0.6,at:1}},{orderId:'888',result:'placed',system:'handsfree',pin:{fair:null}}]};
    const m1=fillPinMark(bx,{order:'777'}), p1=bx.pinFair&&bx.pinFair.p, by=noCover('x2','handsfree','win'), m2=fillPinMark(by,{order:'888'}), m3=fillPinMark(noCover('x3','handsfree','win'),{order:'999'});
    const bc=bandCover(bx,'act'), src=bc&&bc.source;
    logged.length=0; save.forEach(x=>logged.push(x)); lcDay=saveDay; lcBandAll=false; lcBandWho='all'; lcRender();
    return {row52,row62,S:day.S,U:day.U,Sall:allDays.S,n:day.n,nAll:allDays.n,apN:ap.n,hfN:hf.n,manN:man.n,r52:res(row52),r62:res(row62),s1,sAll,sHf,m1,p1,m2,m3,src}; });
  // hand-computed: the 52% band holds 4 singles: AP win, AP loss, hand win, HF open => 2-1-0 settled, $+2.00 on $6 risked
  check('the 0.52 chance fell in one 2.5-point row with the 4 bets (+1 on another day only under All days)', out.S[out.row52]===4 && out.Sall[out.row52]===5, [out.row52,out.S,out.Sall]);
  const r=out.r52; check('band results: 4 singles, W-L-P 2-1-0, 1 open', r && r.n===4 && r.w===2 && r.l===1 && r.p===0 && r.open===1, r);
  check('band results: actual win rate 66.7% (2 of 3) next to the average chance 52.0%', r && Math.abs(r.hit-2/3)<1e-9 && Math.abs(r.avg-0.52)<1e-9, r);
  check('band results: profit +$2.00 and ROI +33.3% (2 on 6 risked); the open bet is not counted', r && Math.abs(r.profit-2)<1e-9 && Math.abs(r.roi-1/3)<1e-9, r);
  check('on screen: the row reads "2–1–0", "won 66.7% of 3", "chance 52.0%", "+$2.00", "+33.3%", "1 open (not counted)"', /2–1–0/.test(out.s1) && /won 66\.7% of 3 · chance 52\.0%/.test(out.s1) && /\+\$2\.00/.test(out.s1) && /\+33\.3%/.test(out.s1) && /1 open \(not counted\)/.test(out.s1), out.s1);
  check('Unknown has 5 bets with no cover; the Hands-free one with a Pinnacle chance left it for its own band', out.S[0]===5 && out.U.handsfree===2 && out.U.autopilot===1 && out.U.hand===1 && out.U.fill===1, [out.S[0],out.U]);
  check('the Pinnacle bet lands in the 62% row, labelled as placed by the Pinnacle chance', out.r62 && out.r62.n===1 && out.r62.pin===1 && /banded by Pinnacle chance/.test(out.s1) && out.S[out.row62]===1, [out.r62,out.row62]);
  check('Unknown is split by who placed it, with W-L-P: Hands-free 2 no cover 1–1–0, Autopilot 1 open, Manual 1 loss, Book fill with no card 1 win', /Hands-free \(retired\) · 2 no cover · 2 singles · 1–1–0/.test(out.s1) && /Autopilot · 1 no cover · 1 single · 0–0–0/.test(out.s1) && /Manual \(from a card\) · 1 no cover · 1 single · 0–1–0/.test(out.s1) && /Book fill with no card · 1 no cover · 1 single · 1–0–0/.test(out.s1), out.s1);
  check('Who select: Autopilot 4 picks, Hands-free 4, Manual 3 (by hand + book fill)', out.apN===3 && out.hfN===4 && out.manN===3, [out.apN,out.hfN,out.manN]);
  check('All days adds the bet of the other day (the screen counts 11 picks)', out.n===10 && out.nAll===11 && /5 · 45\.5%/.test(out.sAll), [out.n,out.nAll,out.sAll.slice(0,200)]);
  check('Who = Hands-free on screen: only its bets (no Autopilot line in Unknown)', !/Autopilot · \d+ no cover/.test(out.sHf) && /Hands-free \(retired\) · /.test(out.sHf), out.sHf);
  check('fillPinMark keeps the order-record Pinnacle chance on an exact order number only (0.6), not a null one or another number; the band source says pin', out.m1===true && out.p1===0.6 && out.m2===false && out.m3===false && out.src==='pin', [out.m1,out.p1,out.m2,out.m3,out.src]);
  for(const w of [390,1000,1280,1960]){ const B2=await openPractice(b,{html,width:w,height:900,settleMs:1500}); const Q=B2.page;
    const m=await Q.evaluate(()=>{ const mk=(id,sys,res)=>({id, name:'Player '+id, sport:'NBA', market:'Over 20.5 Points', side:'O', book:'Novig', odds:'+100', price:0.5, stake:2, kind:'prop', date:'2026-12-01', placedAt:'2026-12-01T18:00:00Z', start:'2026-12-01T23:00:00Z', result:res, snap:{act:sys==='handsfree'?null:0.52, at:'2026-12-01T18:00:00Z', cap:{system:sys}}});
      logged.length=0; logged.push(mk('1','autopilot','win'),mk('2','handsfree','loss'),mk('3','hand','win'),mk('4','handsfree',undefined)); lcDay='2026-12-01'; try{ document.querySelector('.tab[data-view="v-log"]').click(); }catch(e){}
      document.getElementById('lcCovBox').open=true; lcRender(); const el=document.getElementById('lcBands'); const W=document.documentElement.clientWidth; return {sw:document.documentElement.scrollWidth<=W+1, over:[...el.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>W+1).length, h:el.getBoundingClientRect().height>0}; });
    check(w+' px: the band results fit, no sideways scroll', m.sw && m.over===0, m);
    try{ await Q.waitForTimeout(300); await Q.locator('#lcCovBox').screenshot({path:'/tmp/claude-0/s/580766444162/scratchpad/v5138-bands-'+w+'.png'}); }catch(e){}
  }
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
