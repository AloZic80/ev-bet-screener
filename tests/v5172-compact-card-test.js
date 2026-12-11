// node tests/v5172-compact-card-test.js — v5.172 (owner 2026-12-10: "compact the app on the Board. Only the needed info to bet is needed.").
// An APPROVED card (sc-appr) shows only what is needed to place the bet: who and what, the side and line, one small line "chance · price · OK up to X% (odds)",
// the book and its odds, the stake and "wins", how fresh the price is, and the buttons (Place it for me, I bet this, open slip). Everything else keeps its
// class and text inside the card's closed "Why this play?" (details.sc-why); on a card with "Place it for me" the "Type this" box sits in a closed
// details.sc-tkt-d "Type it yourself". A Not approved card keeps everything. The Board's tools (Send the Sentinels, Scout now, its settings, Now) sit in More.
// Display only: the stake, the odds and the OK-up-to chance on the card equal the row's own values; the odds in brackets are the app's own conversion.
// (1) heights at 390 and 1280 px with Why closed; (2) kept items visible; (3) moved items inside sc-why / sc-tkt-d and hidden until opened, then visible
// and still working (Notes, Parlay, check exchanges); (4) the numbers; (5) a Not approved card unchanged; (6) the four tools in #boardMore, each still works.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
/* the practice board, made to pass (as the scout did): chance 5.5 points over the price, the market 4 points over, a bank big enough for real stakes */
const ROWS=rs=>rs.map(r=>{ if(r.kind!=='spread'){ r.fairProb=Math.min(0.9,r.offeredProb+0.055); r.mktProb=Math.min(0.9,r.offeredProb+0.04); } return r; });
const CFG={bank:'20000', gameCapPct:'10', dayMaxPct:'60', dayMaxMevPct:'90'};
const LIM={390:{plain:480, novig:600}, 1280:{plain:240, novig:400}};

/* runs in the page: everything the checks need about one card */
const cardFacts=(c)=>{ const vis=e=>!!(e && e.checkVisibility && e.checkVisibility()); const why=c.querySelector(':scope > details.sc-why'), tkd=c.querySelector(':scope > details.sc-tkt-d');
  const r=lastRows.find(x=>x.idx===+c.dataset.idx && pxKey(x)===c.dataset.pck), cfg=cfgRead(), mx=r&&r.fairProb!=null?maxPriceFor(okProbR(r), r.book, cfg.eMin):null;
  const inMoved=e=>!!(e && (e.closest('details.sc-why')===why || (tkd && e.closest('details.sc-tkt-d')===tkd)));
  const Q=s=>c.querySelector(s), QA=s=>[...c.querySelectorAll(s)];
  const kept={ okChip:Q('.sc-ok'), age:Q('.sc-pill.age'), who:Q('.sc-who .pc-nm'), stat:Q('.sc-who .sc-stat'), game:Q('.sc-who .sc-game'), pick:Q('.sc-pick'), ch:Q('.sc-pick .imp-ch'), imp:Q('.sc-pick .imp'), stake:Q('.sc-money > b'), wins:Q('.sc-money > span'), odds:Q('.sc-price .scp-o'), bet:Q('.sc-act .bet-btn'), whySum:why&&why.querySelector('summary') };
  if(c.classList.contains('sc-perf')) kept.ring=Q('.sc-ringb'); if(Q('.sc-place')) kept.place=Q('.sc-act .sc-place'); if(Q('.pp-open')) kept.slip=Q('.sc-act .pp-open'); if(tkd) kept.tkdSum=tkd.querySelector('summary');
  QA(':scope > .sc-tags .t-corr').forEach((e,i)=>kept['corr'+i]=e); QA(':scope > .sc-tags .shop-was').forEach((e,i)=>kept['was'+i]=e); QA(':scope > .sc-tags .t-warn').forEach((e,i)=>kept['warn'+i]=e);   /* the warnings on the card (the Notes list inside Why repeats some) */
  const moved={ score:Q('.sc-score'), word:Q('.sc-word'), ev:Q('.sc-pill.ev'), cv:Q('.cv-chip:not(.tr-chip)'), her:Q('.cv-her'), notes:Q('.ln-btn'), parlay:Q('.parlay-btn'), say:Q('.sc-say') };
  if(Q('.sc-pill.sh')) moved.hold=Q('.sc-pill.sh'); if(Q('.tr-chip')) moved.tr=Q('.tr-chip'); if(Q('.sweet')) moved.sweet=Q('.sweet'); if(Q('.sc-lim')) moved.lim=Q('.sc-lim'); if(Q('.sc-alts')) moved.alts=Q('.sc-alts'); if(Q('.sc-back')) moved.back=Q('.sc-back'); if(Q('.sc-tkt')) moved.tkt=Q('.sc-tkt');
  const keptOut={}, movedOut={}; Object.keys(kept).forEach(k=>keptOut[k]=!kept[k]?'missing':(k!=='whySum' && k!=='tkdSum' && inMoved(kept[k]))?'folded':vis(kept[k])?'ok':'hidden');
  Object.keys(moved).forEach(k=>movedOut[k]=!moved[k]?'missing':!inMoved(moved[k])?'on card':vis(moved[k])?'visible':'ok');
  const T=e=>e?e.textContent.replace(/\s+/g,' ').trim():null;
  return { h:Math.round(c.getBoundingClientRect().height), place:!!Q('.sc-place'), kept:keptOut, moved:movedOut, whyOpen:!!(why&&why.open), tkdOpen:!!(tkd&&tkd.open), tkt:!!Q('.sc-tkt'),
    scpP:QA('.sc-price .scp-p').map(T), vdGood:QA('.sc-money .sc-vd.good').length, sayTxt:T(Q('.sc-say')), impTxt:T(Q('.sc-pick .imp')), chTxt:T(Q('.sc-pick .imp-ch')),
    stakeTxt:T(Q('.sc-money > b')), oddsTxt:T(Q('.sc-price .scp-o b')), placeTxt:T(Q('.sc-place')), placeIdx:Q('.sc-place')?Q('.sc-place').dataset.idx:null, placePck:Q('.sc-place')?Q('.sc-place').dataset.pck:null,
    row:r?{idx:r.idx, pck:pxKey(r), stake:r.stake, p:r.offeredProb, raw:r.offeredRaw, mx, mxOdds:mx!=null?fmtOdds(Math.round(americanOf(mx))):null, oddsOf:fmtOdds(Math.round(americanOf(r.offeredProb))), act:r.actProb!=null?r.actProb:r.fairProb}:null }; };

(async()=>{ const b=await chromium.launch(); const errs=[]; const H={}; try{
  for(const W of [390,1280]){
    const A=await openPractice(b,{html, width:W, height:W===390?844:900, settleMs:2500, cfg:CFG, rows:ROWS}); const P=A.page; P.on('pageerror',e=>errs.push(String(e)));
    await P.evaluate(()=>{ render(lastRows,cfgRead()); }); await P.waitForTimeout(400);
    const tab=async m=>{ await P.evaluate(async(m)=>{ document.querySelector('#modeBar [data-mode="'+m+'"]').click(); await new Promise(r=>setTimeout(r,800)); }, m); };
    await tab('volado');
    const plain=await P.evaluate(fn=>{ const f=eval('('+fn+')'); const c=[...document.querySelectorAll('#placeCards .sc-card.sc-appr')].find(x=>!x.querySelector('.sc-place') && !x.querySelector('.sc-tkt')); return c?f(c):null; }, cardFacts.toString());
    await tab('dado');
    const nv=await P.evaluate(fn=>{ const f=eval('('+fn+')'); const c=[...document.querySelectorAll('#placeCards .sc-card.sc-appr')].find(x=>x.querySelector('.sc-place')); return c?f(c):null; }, cardFacts.toString());
    H[W]={plain:plain&&plain.h, novig:nv&&nv.h};
    check(`(0) ${W}px: an approved plain card (55–60% tab) and an approved Novig card with Place it for me (50–55% tab) are on the Board`, !!plain && !!nv, {plain:!!plain, nv:!!nv});
    if(!plain || !nv){ await A.ctx.close(); continue; }
    /* (1) heights */
    check(`(1) ${W}px: a plain approved card is at most ${LIM[W].plain} px tall with Why closed`, !plain.whyOpen && plain.h<=LIM[W].plain, {h:plain.h});
    check(`(1) ${W}px: an approved Novig card with Place it for me is at most ${LIM[W].novig} px tall with Why and Type it yourself closed`, !nv.whyOpen && !nv.tkdOpen && nv.h<=LIM[W].novig, {h:nv.h});
    /* (2) kept items visible */
    for(const [nm,F] of [['plain',plain],['Novig',nv]]){
      const bad=Object.entries(F.kept).filter(([k,v])=>v!=='ok');
      check(`(2) ${W}px ${nm}: every kept item is on the card and visible (APPROVED chip, Perfecta chip, price age, who, stat, game, side and line, chance, price and OK up to, stake, wins, odds, buttons, warnings, the Why title)`, bad.length===0, F.kept);
      const badM=Object.entries(F.moved).filter(([k,v])=>v!=='ok');
      check(`(3) ${W}px ${nm}: every moved item (score and word, EV pill, Hold, band chips, chance chip, sweet spot, capped, back, also at, Notes, Parlay, the banner sentences) is inside Why and not visible while it is closed`, badM.length===0, F.moved);
      check(`(3) ${W}px ${nm}: no repeated percent under the odds (scp-p) on the price chip`, F.scpP.length===0, F.scpP);
      check(`(3) ${W}px ${nm}: the banner sentences are in Why ("La Contadora says yes right now")`, /La Contadora says yes right now/.test(F.sayTxt||''), F.sayTxt);
      /* (4) the numbers */
      const R=F.row, P1=x=>(x*100).toFixed(1)+'%';
      check(`(4) ${W}px ${nm}: the stake on the card is the row's stake`, R && F.stakeTxt==='$'+(+R.stake).toFixed(2), {card:F.stakeTxt, row:R&&R.stake});
      check(`(4) ${W}px ${nm}: the odds on the price chip are the row's own price`, R && F.oddsTxt===R.oddsOf, {card:F.oddsTxt, row:R&&R.oddsOf});
      check(`(4) ${W}px ${nm}: ONE line under the side and line: "chance X% · price Y% · OK up to Z% (odds)", Z = the row's own OK up to, the odds = the app's own conversion of Z`,
        R && R.mx!=null && F.chTxt==='chance '+P1(R.act) && F.impTxt==='price '+P1(R.p)+' · OK up to '+P1(R.mx)+' ('+R.mxOdds+')', {ch:F.chTxt, imp:F.impTxt, row:R});
    }
    check(`(3) ${W}px Novig: the "Type this" box is inside a closed "Type it yourself" (details.sc-tkt-d)`, nv.tkt && nv.moved.tkt==='ok' && nv.kept.tkdSum==='ok', nv);
    check(`(3) ${W}px Novig: the green "Place $X" label is gone where the real Place it for me button is`, nv.vdGood===0, nv.vdGood);
    check(`(4) ${W}px Novig: Place it for me keeps its row index and pick key, and its amount is the stake`, nv.placeIdx===String(nv.row.idx) && nv.placePck===nv.row.pck && nv.placeTxt==='▶ Place it for me $'+(+nv.row.stake).toFixed(2), {idx:nv.placeIdx, pck:nv.placePck, txt:nv.placeTxt, row:nv.row});
    /* (3) open Why: the moved items show and still work */
    const work=await P.evaluate(async()=>{ const c=[...document.querySelectorAll('#placeCards .sc-card.sc-appr')].find(x=>x.querySelector('.sc-place')); const why=c.querySelector(':scope > details.sc-why'); why.open=true; await new Promise(r=>setTimeout(r,50));
      const vis=e=>!!(e && e.checkVisibility && e.checkVisibility()); const out={vis:{score:vis(c.querySelector('.sc-score')), ev:vis(c.querySelector('.sc-pill.ev')), cv:vis(c.querySelector('.cv-chip')), notes:vis(c.querySelector('.ln-btn')), parlay:vis(c.querySelector('.parlay-btn')), alts:c.querySelector('.sc-alts')?vis(c.querySelector('.sc-alts')):'none'}};
      const tk=c.querySelector('details.sc-tkt-d'); if(tk){ tk.open=true; await new Promise(r=>setTimeout(r,30)); out.tkt=vis(c.querySelector('.sc-tkt')) && /Type this/.test(c.querySelector('.sc-tkt').textContent); }
      c.querySelector('.ln-btn').click(); await new Promise(r=>setTimeout(r,50)); out.noteEd=!!document.querySelector('.ln-ed .ln-txt'); const ed=document.querySelector('.ln-ed'); if(ed) ed.remove();
      const idx=+c.dataset.idx, pck=c.dataset.pck, r=lastRows.find(x=>x.idx===idx && pxKey(x)===pck); const was=inParlay(r);
      c.querySelector('.parlay-btn').click(); await new Promise(r=>setTimeout(r,300)); out.parlay=inParlay(r)!==was; if(inParlay(r)!==was) toggleParlay(r); await new Promise(r=>setTimeout(r,300));
      const chk=document.querySelector('#placeCards .sc-card.sc-appr details.sc-why .sc-alt-chk'); if(chk){ const d=chk.closest('details.sc-why'); d.open=true; const keep=window.altCheck; let hit=null; window.altCheck=x=>{ hit=x&&x.idx; }; chk.click(); window.altCheck=keep; out.altChk=hit!=null; } else out.altChk='none';
      return out; });
    check(`(3) ${W}px: opened, Why shows the score, the EV pill, the band chip, Notes and Parlay`, Object.values(work.vis).every(v=>v===true||v==='none'), work.vis);
    check(`(3) ${W}px: opened, Type it yourself shows the Type this box`, work.tkt===true, work);
    check(`(3) ${W}px: Notes inside Why still opens the note box`, work.noteEd===true, work);
    check(`(3) ${W}px: Parlay inside Why still marks the bet`, work.parlay===true, work);
    check(`(3) ${W}px: check exchanges inside Why still runs its check (if any card has it)`, work.altChk===true || work.altChk==='none', work);
    /* (5) a Not approved card keeps everything */
    const na=await P.evaluate(()=>{ const c=document.querySelector('#placeCards .sc-card.sc-appr'); const r0=lastRows.find(x=>x.idx===+c.dataset.idx && pxKey(x)===c.dataset.pck); const r=Object.assign({}, r0, {stake:0});
      const box=document.createElement('div'); box.innerHTML=placeCardHtml(r, cfgRead(), {tags:'', nTags:0, worst:'', nKey:'x', nOpen:false, sweet:false, top:false}); const n=box.firstElementChild; document.getElementById('placeCards').prepend(n);
      const vis=e=>!!(e && e.checkVisibility && e.checkVisibility()), why=n.querySelector('details.sc-why'), out=e=>!!(e && !why.contains(e));
      const o={cls:n.className, na:vis(n.querySelector('.sc-na')), score:out(n.querySelector('.sc-top .sc-score')) && vis(n.querySelector('.sc-score')), ev:out(n.querySelector('.sc-top .sc-pill.ev')), cv:out(n.querySelector('.sc-tags .cv-chip')), her:out(n.querySelector('.sc-tags .cv-her')),
        scpP:!!n.querySelector('.sc-price .scp-p'), notes:out(n.querySelector('.sc-act .ln-btn')), parlay:out(n.querySelector('.sc-act .parlay-btn')), noTkd:!n.querySelector('.sc-tkt-d'), imp:(n.querySelector('.sc-pick .imp')||{}).textContent||'', ch:(n.querySelector('.sc-pick .imp-ch')||{}).textContent||'', alts:n.querySelector('.sc-alts')?out(n.querySelector('.sc-alts')):'none'};
      n.remove(); return o; });
    check(`(5) ${W}px: a Not approved card is unchanged: NOT APPROVED banner, score, EV pill, band chips, the repeated %, Notes and Parlay on the card, "chance to win" and "OK to"`,
      /sc-notappr/.test(na.cls) && !/sc-cmp/.test(na.cls) && na.na && na.score && na.ev && na.cv && na.her && na.scpP && na.notes && na.parlay && na.noTkd && /^chance to win /.test(na.ch) && /OK to /.test(na.imp) && !/OK up to/.test(na.imp) && na.alts!==false, na);
    /* (6) the tools in More */
    const tools=await P.evaluate(async()=>{ const box=document.getElementById('boardMore'), ids=['shopBtn','scoutBtn','scoutSet','nowBtn'], vis=e=>!!(e && e.checkVisibility && e.checkVisibility());
      box.open=false; const o={inMore:ids.map(i=>{ const e=document.getElementById(i); return !!(e && box.contains(e)); }), hiddenClosed:ids.map(i=>!vis(document.getElementById(i))),
        txt:ids.map(i=>(document.getElementById(i)||{}).textContent), keep:['bookChips','batBtn'].map(i=>{ const e=document.getElementById(i); return !!(e && !box.contains(e) && e.closest('.board-bar')); })};
      box.open=true; try{ boardMorePaint(); }catch(e){} await new Promise(r=>setTimeout(r,50)); o.visOpen=ids.map(i=>vis(document.getElementById(i))); o.inMoreAfterPaint=ids.map(i=>box.contains(document.getElementById(i)));
      const spy={}; const k1=window.nowGo, k2=window.scoutNow; window.nowGo=()=>{ spy.now=1; }; window.scoutNow=()=>{ spy.scout=1; };
      document.getElementById('nowBtn').click(); document.getElementById('scoutBtn').click(); window.nowGo=k1; window.scoutNow=k2; o.spy=spy; o.viewAfter=(document.querySelector('.view.on')||{}).id;
      box.open=true; const m=document.getElementById('shopMsg'); const before=m?m.textContent:''; document.getElementById('shopBtn').click(); await new Promise(r=>setTimeout(r,1200)); o.shop=!!(m && m.textContent && m.textContent!==before) || document.getElementById('shopBtn').disabled; o.shopMsgOutside=!!(m && !box.contains(m));
      box.open=true; document.getElementById('scoutSet').click(); await new Promise(r=>setTimeout(r,200)); o.setView=(document.querySelector('.view.on')||{}).id; return o; });
    check(`(6) ${W}px: Send the Sentinels, Scout now, its settings and Now are inside More (#boardMore), with the same ids and texts, hidden while More is closed`,
      tools.inMore.every(Boolean) && tools.hiddenClosed.every(Boolean) && /Send the Sentinels/.test(tools.txt[0]) && /Scout now/.test(tools.txt[1]) && /settings/.test(tools.txt[2]) && /Now/.test(tools.txt[3]), tools);
    check(`(6) ${W}px: they show when More is open, and stay in More after More is repainted`, tools.visOpen.every(Boolean) && tools.inMoreAfterPaint.every(Boolean), tools);
    check(`(6) ${W}px: the book chips and Bet all approved now stay in the bar`, tools.keep.every(Boolean), tools.keep);
    check(`(6) ${W}px: Now and Scout now still run from More, and the Board stays on screen`, tools.spy.now===1 && tools.spy.scout===1 && tools.viewAfter==='v-board', tools);
    check(`(6) ${W}px: Send the Sentinels still runs from More (its message stays in the bar)`, tools.shop===true && tools.shopMsgOutside, tools);
    check(`(6) ${W}px: settings still opens Settings`, tools.setView==='v-settings', tools.setView);
    await A.ctx.close(); }
  check('no page errors', errs.length===0, errs);
} catch(e){ check('ran without an error', false, String(e && e.stack || e)); } finally { await b.close(); }
  console.log('heights '+JSON.stringify(H));
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
