// node tests/v5164-bands.js [index.html] — v5.164 (owner: "every bet in a category"): (1) the Worker's chance for an order (GET /autobet/orders item.chance, Worker v3.188) is kept on the bet as wChance and banded like La Contadora's own chance (source act), never over snap.act; (2) a bet with odds but no forecast from any source goes in the study row "price only (no forecast)", built from its entry price, and stays out of the chance rows, the calibration, the EV and the Scorecard; a bet with no usable odds stays in "no cover saved". Run on the page before v5.164, it fails.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,700))); };
(async()=>{ const b=await chromium.launch(); try{ const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page;
  const out=await P.evaluate(()=>{ const save=logged.slice();
    const mk=(id,res,o)=>Object.assign({id, name:'Player '+id, sport:'NBA', market:'Over 20.5 Points', side:'O', book:'Novig', odds:'+100', price:0.5, stake:2, kind:'prop', date:'2026-12-01', placedAt:'2026-12-01T18:00:00Z', start:'2026-12-01T23:00:00Z', result:res},o||{});
    const R={}; const fn=(typeof fillChanceMark==='function')?fillChanceMark:null;
    // bandCover and wChance
    const w1=mk('w1','win',{wChance:{p:0.62,order:'1'}}), w2=mk('w2','win',{wChance:{p:0.62,order:'1'}, snap:{act:0.55, at:'2026-12-01T18:00:00Z'}});
    const c1=bandCover(w1,'act'), c2=bandCover(w2,'act'); R.c1=c1&&{p:c1.p,src:c1.source,cal:c1.cal}; R.c2=c2&&{p:c2.p,src:c2.source};
    // fillChanceMark
    window.apStatus={orders:[{orderId:'10',result:'placed',chance:0.6123456},{orderId:'11',result:'placed',chance:1},{orderId:'12',result:'placed',chance:0},{orderId:'13',result:'placed'},{orderId:'14',result:'placed',chance:'abc'}]};
    const t=(id,o)=>{ const x=mk('f'+id,'win',o); const r=fn?fn(x,{order:id}):'nofn'; return {r, wc:x.wChance}; };
    R.f10=t('10'); R.f11=t('11'); R.f12=t('12'); R.f13=t('13'); R.f14=t('14'); R.f99=t('99'); R.fAct=t('10',{snap:{act:0.55}}); R.fHave=t('10',{wChance:{p:0.7,order:'10'}});
    // the study
    logged.length=0;
    logged.push(mk('a1','win',{snap:{act:0.52,at:'2026-12-01T18:00:00Z'}}),            // chance row
      mk('p1','win',{odds:'+100', autoFrom:'novig'}), mk('p2','loss',{odds:'-110'}), mk('p3',undefined,{odds:'+150'}),   // price only
      mk('n1','win',{odds:'', price:undefined}), mk('n2','loss',{odds:'—', price:undefined}));   // no usable odds
    const q=id=>document.getElementById(id), sc=q('studyScope'); if(sc){ sc.value='all'; sc.dispatchEvent(new Event('change',{bubbles:true})); } renderStudy();
    const rows=[...q('studyRows').querySelectorAll('tr')].map(tr=>[...tr.children].map(td=>td.textContent.replace(/\s+/g,' ').trim()));
    R.rows=rows; R.sum=q('studySum').textContent; R.sing=logged.length;
    R.entry=logged.filter(x=>x.id[0]==='p').map(x=>[x.id, bandCover(x,'act'), entryP(x)]);
    logged.length=0; save.forEach(x=>logged.push(x)); renderStudy(); return R; });
  check('bandCover uses wChance: La Contadora source, p 0.62, judged', out.c1 && out.c1.src==='act' && out.c1.p===0.62 && out.c1.cal===true, out.c1);
  check('wChance never overrides snap.act', out.c2 && out.c2.src==='act' && out.c2.p===0.55, out.c2);
  check('fillChanceMark copies a valid chance for the matching order (4 places) and sets the order id', out.f10.r===true && out.f10.wc && out.f10.wc.p===0.6123 && out.f10.wc.order==='10', out.f10);
  check('fillChanceMark ignores 1, 0, missing, junk and an unknown order', [out.f11,out.f12,out.f13,out.f14,out.f99].every(x=>x.r===false && !x.wc), [out.f11,out.f12,out.f13,out.f14,out.f99]);
  check('fillChanceMark leaves a bet with snap.act, or an existing wChance, alone', out.fAct.r===false && !out.fAct.wc && out.fHave.r===false && out.fHave.wc.p===0.7, [out.fAct,out.fHave]);
  const row=s=>out.rows.find(r=>r[0].indexOf(s)===0), po=row('price only (no forecast)'), nc=row('no cover saved');
  check('the 3 bets with odds and no cover are in the row "price only (no forecast)": 3 tickets, 1 pending, 1–1–0, with the note', po && po[1]==='3' && po[2]==='1' && po[3]==='1–1–0' && /the price it cost, not a chance/.test(po[0]), po);
  check('the price-only row has no prediction, hit rate or difference (a price is not a chance)', po && po[4]==='—' && po[5]==='—' && po[6]==='—', po);
  check('the 2 bets with no usable odds stay in "no cover saved"', nc && nc[1]==='2', nc);
  const ch=out.rows.filter(r=>/^\d|^<|^\d+%\+/.test(r[0])&&r!==po&&r!==nc);
  check('the chance rows hold only the one bet with a chance (and the price-only bets are not in them)', ch.length===1 && ch[0][1]==='1', ch);
  check('the counts add up: rows total the number of bets, and the line says "3 price only" and "2 none"', out.rows.reduce((t,r)=>t+(+r[1]||0),0)===out.sing && /3 price only/.test(out.sum) && /2 none/.test(out.sum) && /0 typed|1 La Contadora/.test(out.sum), [out.sing,out.sum]);
  check('graded wins and losses leave the price-only bets out (only the chance bet and the no-odds ones count)', /3 graded wins and losses/.test(out.sum), out.sum);
  check('price-only bets still have an entry price and no cover', out.entry.every(e=>e[1]===null && e[2]>0 && e[2]<1), out.entry);
  check('no page errors', !A.errors || !A.errors.length, A.errors);
 }finally{ await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
