// node tests/v5174-nvmiss-card-test.js — v5.174 (owner: "with warning and on the bottom or greyed out in a way, or thinner so it wont take much space").
// A Novig logo tap that gets "Novig did not find this exact game" is kept on the pick (r.nvMiss = {at, why}, and by pick key so a board reload keeps it).
// While it stands, the approved card is one thin grey line at the bottom of the approved list, with the warning and no Place it for me
// ("Novig has not listed this game yet" when the game is more than 6 h away, else the tap's own words). A later live read that finds the market clears it
// (the tap, checkExchangeOpen) and the card comes back by itself. Display only: approval, stake and the row's numbers are unchanged.
// Layout: 390, 1000, 1280, 1960 px, light and dark: the thin card is short and nothing passes the page edge.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const ROWS=rs=>rs.map(r=>{ if(r.kind!=='spread'){ r.fairProb=Math.min(0.9,r.offeredProb+0.055); r.mktProb=Math.min(0.9,r.offeredProb+0.04); } return r; });
const CFG={bank:'20000', gameCapPct:'10', dayMaxPct:'60', dayMaxMevPct:'90'};
const tab=async(P,m)=>{ await P.evaluate(async(m)=>{ document.querySelector('#modeBar [data-mode="'+m+'"]').click(); await new Promise(r=>setTimeout(r,800)); }, m); };

(async()=>{ const b=await chromium.launch(); const errs=[]; try{
  /* the behaviour, at 1280 px */
  { const A=await openPractice(b,{html, width:1280, height:900, settleMs:2500, cfg:CFG, rows:ROWS}); const P=A.page; P.on('pageerror',e=>errs.push(String(e)));
    await P.evaluate(()=>{ render(lastRows,cfgRead()); }); await P.waitForTimeout(400); await tab(P,'dado');
    const pre=await P.evaluate(()=>{ const c=[...document.querySelectorAll('#placeCards .sc-card.sc-appr')].find(x=>x.querySelector('.sc-place')); if(!c) return null; const r=lastRows.find(x=>x.idx===+c.dataset.idx && pxKey(x)===c.dataset.pck);
      return {pck:c.dataset.pck, idx:r.idx, stake:r.stake, p:r.offeredProb, appr:scApproved(r), cards:document.querySelectorAll('#placeCards > .sc-card').length}; });
    check('(0) an approved Novig card with Place it for me is on the Board (50–55% tab)', !!pre && pre.appr, pre);
    if(pre){
      /* the tap: Novig did not find this exact game */
      const tap=await P.evaluate(async(pk)=>{ const keep=window.quoteFor; window.quoteFor=async()=>({ok:false, note:'Novig: game not found', at:new Date().toISOString()});
        const keepOpen=window.open; window.open=()=>({location:{}, close(){}}); const ks=window.slipWindow; window.slipWindow=()=>({location:{}, close(){}});
        const c=document.querySelector('#placeCards .sc-card[data-pck="'+CSS.escape(pk)+'"]'); c.querySelector('.pp-open').click(); await new Promise(r=>setTimeout(r,1500));
        window.quoteFor=keep; window.open=keepOpen; window.slipWindow=ks;
        const r=lastRows.find(x=>pxKey(x)===pk), cards=[...document.querySelectorAll('#placeCards > .sc-card')], n=cards.find(x=>x.dataset.pck===pk);
        return {miss:r.nvMiss||null, appr:scApproved(r), stake:r.stake, p:r.offeredProb, cls:n?n.className:null, place:!!(n&&n.querySelector('.sc-place')), last:cards.length && cards[cards.length-1]===n, nCards:cards.length,
          txt:n?n.textContent.replace(/\s+/g,' ').trim():null, h:n?Math.round(n.getBoundingClientRect().height):null, band:!!document.querySelector('#placeCards .sc-nvband'),
          nvOf:!!nvMissOf(r), placeAny:!!(n && n.querySelector('button.sc-place')) }; }, pre.pck);
      check('(1) the tap keeps the miss on the row with its time and the words', !!tap.miss && tap.miss.at>0 && /did not find this exact game/.test(tap.miss.why), tap);
      check('(1) after the redraw the card is thin and grey (sc-nvmiss), with no Place it for me', /sc-nvmiss/.test(tap.cls||'') && !tap.place, tap);
      check('(1) it sits at the bottom of the approved list, under its own band line', tap.last && tap.band, tap);
      check('(1) the card count is unchanged (it is still listed)', tap.nCards===pre.cards, {pre:pre.cards, now:tap.nCards});
      check('(1) one thin line: at most 60 px tall', tap.h!=null && tap.h<=60, tap.h);
      check('(1) the approval, the stake and the price are unchanged', tap.appr===true && tap.stake===pre.stake && tap.p===pre.p, tap);
      check('(1) the warning is on the card with the existing words (game within 6 h) or "not listed yet"', /⚠ (Novig did not find this exact game|Novig has not listed this game yet)/.test(tap.txt||''), tap.txt);
      /* the words by the game time */
      const words=await P.evaluate((pk)=>{ const r=lastRows.find(x=>pxKey(x)===pk), s0=r.gameInfo&&r.gameInfo.startISO, s=Date.parse(s0||r.start||''); if(!s) return {none:true};
        return {far:nvMissText(r, s-7*3600e3), near:nvMissText(r, s-2*3600e3)}; }, pre.pck);
      check('(1) more than 6 h before the game: "Novig has not listed this game yet"; nearer: the tap\'s words', words.far==='Novig has not listed this game yet' && /did not find this exact game/.test(words.near||''), words);
      /* a redraw and a board reload keep it */
      const keep=await P.evaluate((pk)=>{ render(lastRows,cfgRead()); const a=!!document.querySelector('#placeCards .sc-card.sc-nvmiss[data-pck="'+CSS.escape(pk)+'"]');
        const r=lastRows.find(x=>pxKey(x)===pk), copy=Object.assign({}, r); delete copy.nvMiss; return {redraw:a, reload:!!nvMissOf(copy)}; }, pre.pck);
      check('(1) a redraw keeps the thin card, and a reloaded row of the same pick keeps the miss', keep.redraw && keep.reload, keep);
      /* only Novig rows: another book is never marked */
      const other=await P.evaluate(()=>{ const r=lastRows.find(x=>LIVE_BOOK(x.book) && LIVE_BOOK(x.book)!=='novig'); if(!r) return 'none'; nvMissSet(r,'x'); return !nvMissOf(r); });
      check('(1) a Kalshi or Polymarket row is never marked', other===true || other==='none', other);
      /* a later live read finds it: the tap */
      const found=await P.evaluate(async(pk)=>{ const r=lastRows.find(x=>pxKey(x)===pk), keep=window.quoteFor; window.quoteFor=async()=>({ok:true, src:'novig', price:r.offeredProb, at:new Date().toISOString(), outcome:'o1'});
        const ks=window.slipWindow, ko=window.open; window.slipWindow=()=>({location:{}, close(){}}); window.open=()=>({location:{}, close(){}});
        document.querySelector('#placeCards .sc-card.sc-nvmiss[data-pck="'+CSS.escape(pk)+'"] .sc-nv-px').click(); await new Promise(r=>setTimeout(r,1500));
        window.quoteFor=keep; window.slipWindow=ks; window.open=ko; const n=document.querySelector('#placeCards .sc-card[data-pck="'+CSS.escape(pk)+'"]');
        return {miss:!!nvMissOf(r), cls:n?n.className:null, place:!!(n&&n.querySelector('.sc-place'))}; }, pre.pck);
      check('(1) a tap that finds the market clears it: the full card and Place it for me are back', !found.miss && !/sc-nvmiss/.test(found.cls||'') && found.place, found);
      /* checkExchangeOpen (the practice /live answers Novig) */
      const ex=await P.evaluate(async(pk)=>{ const r=lastRows.find(x=>pxKey(x)===pk); nvMissSet(r,'Novig did not find this exact game'); const a=!!nvMissOf(r); exCheckAt={}; await checkExchangeOpen([r]); return {set:a, after:!!nvMissOf(r)}; }, pre.pck);
      check('(1) a live read (checkExchangeOpen) that finds the market clears it', ex.set && !ex.after, ex);
    }
    /* v5.174 review: a tab whose ONLY approved cards are not listed at Novig yet still draws its box (it drew nothing while the tab and chip counts said 2) */
    const only=await P.evaluate(async()=>{ render(lastRows,cfgRead()); await new Promise(r=>setTimeout(r,200)); const ap=[...document.querySelectorAll('#placeCards .sc-card.sc-appr')].map(c=>lastRows.find(x=>x.idx===+c.dataset.idx && pxKey(x)===c.dataset.pck)).filter(Boolean);
      const nv=ap.filter(r=>LIVE_BOOK(r.book)==='novig'); nv.forEach(r=>nvMissSet(r,'Novig did not find this exact game')); const all=lastRows; render(all.filter(r=>nv.indexOf(r)>=0),cfgRead()); await new Promise(r=>setTimeout(r,200)); const box=document.getElementById('placeCards');
      const res={appr:nv.length, nv:box.querySelectorAll('.sc-card.sc-nvmiss').length, shown:box.style.display!=='none' && box.innerHTML.length>0, na:!!document.getElementById('naDrawer')};
      nv.forEach(r=>nvMissClear(r)); render(all,cfgRead()); return res; });
    check('(review) only not-at-Novig approved cards on the tab: the box is still drawn with each of them', only.appr>0 && only.shown && only.nv===only.appr, only);
    await A.ctx.close(); }
  /* layout */
  for(const theme of ['light','dark']) for(const W of [390,1000,1280,1960]){
    const A=await openPractice(b,{html, width:W, height:900, settleMs:2000, cfg:CFG, rows:ROWS, theme}); const P=A.page; P.on('pageerror',e=>errs.push(String(e)));
    await tab(P,'dado');
    const L=await P.evaluate(()=>{ const c=[...document.querySelectorAll('#placeCards .sc-card.sc-appr')].find(x=>x.querySelector('.sc-place')); if(!c) return null; const r=lastRows.find(x=>x.idx===+c.dataset.idx && pxKey(x)===c.dataset.pck);
      nvMissSet(r,'Novig did not find this exact game. Pick the right game, not another game of the same team'); render(lastRows,cfgRead()); const n=document.querySelector('#placeCards .sc-card.sc-nvmiss'); if(!n) return {none:true};
      const R=n.getBoundingClientRect(), w=n.querySelector('.sc-nv-w'), cw=getComputedStyle(w).color, out=[...n.querySelectorAll('*')].filter(e=>{ const q=e.getBoundingClientRect(); return q.width && (q.right>R.right+1 || q.left<R.left-1); }).length;
      return {h:Math.round(R.height), over:document.documentElement.scrollWidth>innerWidth+1, out, warnColor:cw, warnVar:getComputedStyle(document.documentElement).getPropertyValue('--warn').trim()}; });
    check(`(L) ${theme} ${W}px: the thin card is short (≤ ${W<500?84:60} px), nothing leaves the card or the page`, L && !L.none && L.h<=(W<500?84:60) && !L.over && L.out===0, L);
    await A.ctx.close(); }
  check('no page errors', errs.length===0, errs);
} catch(e){ check('ran without an error', false, String(e && e.stack || e)); } finally { await b.close(); }
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
