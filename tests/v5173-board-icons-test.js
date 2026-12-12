// node tests/v5173-board-icons-test.js [index.html] — v5.173 (owner: "just add the icons somewhere, no text, and ill know what they are. put those on the BOARD. next to THE BOARD, but leave the others there too.")
// (1) four icon-only buttons next to the THE BOARD heading: 🦑 Send the Sentinels, 🤖 Now, 🔭 Scout now, ⚙ Scout settings, each with a title and an aria-label of the full name and no visible text;
// (2) each presses its button in More ▾ (shopBtn, nowBtn, scoutBtn, scoutSet), so the same handler runs; the More ▾ buttons are still there; the messages they write still show (Now: #nowMsg);
// (3) at 390, 1000, 1280 and 1960 px, light and dark: one row beside the heading, the heading does not wrap, nothing overlaps More ▾, no sideways scroll; (4) no page errors.
const L=require('./v527-jarvis-lib.js'); const {chromium,open,ev}=L;
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,700))); };
const WANT=[['shopBtn','🦑','Send the Sentinels'],['nowBtn','🤖','Now'],['scoutBtn','🔭','Scout now'],['scoutSet','⚙','Scout settings']];
(async()=>{ const b=await chromium.launch(); try{
  const X=await open(b,1280); const P=X.p; const errs=[]; P.on('pageerror',e=>errs.push(String(e)));
  const I=await ev(P,`(()=>{ const box=document.getElementById('boardIcons'), h=document.getElementById('boardTitle'); if(!box) return null; return {next:!!(h && box && h.contains(box) && document.getElementById('boardTitleTxt') && document.getElementById('boardTitleTxt').nextElementSibling===box), icons:[...box.querySelectorAll('button')].map(x=>({for:x.dataset.for, txt:x.textContent.trim(), title:x.title, aria:x.getAttribute('aria-label')})), more:['shopBtn','nowBtn','scoutBtn','scoutSet'].map(id=>!!(document.getElementById(id) && document.getElementById(id).closest('#boardMore')))}; })()`);
  check('(1) the four icons sit right after the words THE BOARD, in the same heading', I && I.next && I.icons.length===4, I);
  check('(1) each is icon only, with the full name as title and aria-label, in this order: 🦑 🤖 🔭 ⚙', I && WANT.every(([id,ic,nm],k)=>I.icons[k] && I.icons[k].for===id && I.icons[k].txt===ic && I.icons[k].title===nm && I.icons[k].aria===nm), I && I.icons);
  check('(2) the More ▾ buttons are all still there', I && I.more.every(Boolean), I && I.more);
  const H=await ev(P,`(async()=>{ window._hits=[]; ['shopBtn','nowBtn','scoutBtn','scoutSet'].forEach(id=>document.getElementById(id).addEventListener('click',()=>window._hits.push(id))); window._runs=[];
    for(const i of document.querySelectorAll('#boardIcons .bdi')){ i.click(); await new Promise(z=>setTimeout(z,300)); if(i.dataset.for==='scoutSet'){ const t=document.querySelector('.tab[data-view="v-board"]'); window._setOpen=!!document.querySelector('#v-settings.on'); if(t) t.click(); await new Promise(z=>setTimeout(z,200)); } }
    return {hits:window._hits, runs:window._runs, nowMsg:(document.getElementById('nowMsg')||{}).textContent||'', nowShown:!!(document.getElementById('nowMsg')&&document.getElementById('nowMsg').getClientRects().length), set:window._setOpen}; })()`);
  check('(2) each icon presses its own More ▾ button, once, in order', H && H.hits.join()==='shopBtn,nowBtn,scoutBtn,scoutSet', H);
  check('(2) the same handlers run: Now writes its message (shown on the page), Scout now runs the scout, Scout settings opens Settings', H && H.nowMsg.length>0 && H.nowShown && H.runs.some(x=>/scout/.test(x)) && H.set===true, H);
  await X.p.context().close();
  for(const theme of ['light','dark']) for(const W of [390,1000,1280,1960]){
    const Y=await open(b,W,{init:`try{ localStorage.setItem('mbev.theme','${theme}'); }catch(e){}`}); Y.p.on('pageerror',e=>errs.push(String(e)));
    const G=await ev(Y.p,`(()=>{ const h=document.getElementById('boardTitleTxt'), box=document.getElementById('boardIcons'), mo=document.querySelector('#boardMore>summary'), pn=h.closest('.panel'); const r=x=>x.getBoundingClientRect(); const hr=r(h), br=r(box), mr=r(mo), pr=r(pn), lh=parseFloat(getComputedStyle(h).lineHeight)||parseFloat(getComputedStyle(h).fontSize)*1.3;
      const ov=(a,c)=>!(a.right<=c.left || c.right<=a.left || a.bottom<=c.top || c.bottom<=a.top); const ic=[...box.querySelectorAll('.bdi')].map(r);
      return {theme:document.documentElement.getAttribute('data-theme'), oneRow:ic.every(x=>Math.abs(x.top-ic[0].top)<2), beside:Math.abs((br.top+br.bottom)/2-(hr.top+hr.bottom)/2)<14 && br.left>=hr.right-1, headOneLine:(()=>{ const rg=document.createRange(); rg.selectNodeContents(h); return rg.getClientRects().length===1; })(), noOverlap:!ov(br,mr) && !ov(hr,mr), inPanel:br.right<=pr.right && br.left>=pr.left, noScroll:document.documentElement.scrollWidth<=innerWidth, visible:ic.every(x=>x.width>10 && x.height>10)}; })()`);
    check('(3) '+W+' px, '+theme+': one row beside the heading, heading on one line, clear of More ▾, inside the panel, no sideways scroll', G && G.theme===theme && G.oneRow && G.beside && G.headOneLine && G.noOverlap && G.inPanel && G.noScroll && G.visible, G);
    await Y.p.context().close(); }
  check('(4) no page errors', errs.length===0, errs.slice(0,3));
}catch(e){ fail++; console.log('FAIL crashed: '+(e&&e.stack||e)); } finally{ await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); } })();
