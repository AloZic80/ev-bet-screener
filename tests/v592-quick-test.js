// node tests/v592-quick-test.js [index.html] — v5.92 (owner 2026-11-30, the quick group): the Novig link carries the amount, the mode tabs show the chance (no emojis), the sources bar, control.html (version tag, sport chips, no ProphetX test card, a cleaner Games table)
const fs=require('fs'), path=require('path');
const L=require('./v527-jarvis-lib.js'); const {chromium,check,open,ev,safe}=L;
const idx=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'), ctl=fs.readFileSync(path.join(__dirname,'..','control.html'),'utf8');
const ver=(idx.match(/const SCREENER_VERSION='(v[\d.]+)'/)||[])[1];
check('control.html shows the same version as the screener', !!ver && new RegExp('id="ctlVer"[^>]*>'+ver.replace(/\./g,'\\.')+'<').test(ctl), ver);
check('the ProphetX test card is gone from the control page (its card and its code)', !/pxTest|pxtLoad|pxtPlace|pxtState/.test(ctl));
const chipBox=(ctl.match(/<div class="chips"[^>]*>(?:(?!<\/div>)[\s\S])*id="hfFb"[\s\S]*?<\/div>/)||[''])[0];
check('the Hands-free sport chips are the name with a circle: NFL, NBA, NHL, MLB, Tennis; Basketball, Hockey and Baseball (international) are greyed out; NCAAF, NCAAB, NCAAH for college', ['hfFb">NFL<','hfNba">NBA<','hfNhl">NHL<','hfTn">Tennis<','hfCfb" hidden>NCAAF<','hfCbb" hidden>NCAAB<','hfChk" hidden>NCAAH<'].every(t=>chipBox.includes(t)) && ['hfBk:Basketball','hfHk:Hockey','hfMlb:MLB','hfBb:Baseball'].every(x=>{ const [id,w]=x.split(':'); return new RegExp('id="'+id+'" disabled[^>]*>'+w+'<').test(chipBox); }), chipBox.slice(0,200));
check('the Games table Match cell no longer prints every side (the numbers are in the Fair, Novig and Edge columns)', !/li\.className='m3 '\+\(s2\.go/.test(ctl) && /mc\.title=det\.join/.test(ctl));
check('the "also at" link is built with the stake at that price', idx.includes('bookUrl(src, a.q, altStakeAt(r, a.p, a.book)'));
(async()=>{ const b=await chromium.launch(); const X=await open(b,1280);
  await safe('mode tabs', async()=>{
    const o=await ev(X.p,()=>{ const out={}; ['boring','tranqui','safe','parejo','volado','dado','lucky','clair','old','awol'].forEach(m=>{ const e=document.querySelector('#modeBar button[data-mode="'+m+'"]'); out[m]=e?{t:e.textContent.replace(/\s+/g,' ').trim(), take:e.classList.contains('mode-take')}:null; }); return out; });
    const EM=/\p{Extended_Pictographic}/u;
    check('the eight chance tabs show the range, no emoji and no name', ['boring','tranqui','safe','parejo','volado','dado','lucky','clair'].every(m=>o[m] && !EM.test(o[m].t) && /\d%|<45%/.test(o[m].t) ), o);
    check('Old and AWOL keep their words and emoji', o.old && /Old/.test(o.old.t) && o.awol && /AWOL/.test(o.awol.t), o);
    check('the five tabs the Autopilot may send from are greenish, the rest are not', ['tranqui','safe','parejo','volado','dado'].every(m=>o[m].take) && ['boring','lucky','clair','old','awol'].every(m=>!o[m].take), o); });
  await safe('altStakeAt', async()=>{
    /* v5.130 (Novig pre-game fee 3%): the Novig also-at price moved 0.61 -> 0.6025 so its EV stays about +1.8% (at 0.61 the fee leaves +0.5%, under the 1.5% floor, so no stake); her chance 0.6202 = 0.56 + 0.35 × (0.732 − 0.56) */
    const o=await ev(X.p,()=>{ const cfg=cfgRead(); const base={stake:2.5, fairProb:0.732, mktProb:0.56, outlier:true, book:'Caesars'};
      return {cfg:{sMin:cfg.sMin}, atNovig:altStakeAt(base,0.6025,'Novig'), noStake:altStakeAt(Object.assign({},base,{stake:0}),0.6025,'Novig'), dear:altStakeAt(base,0.80,'Novig'), noFair:altStakeAt(Object.assign({},base,{fairProb:null}),0.6025,'Novig'), big:altStakeAt(Object.assign({},base,{stake:2.5,outlier:false}),0.50,'Novig'), url:bookUrl('novig',{ok:true,outcome:'abc'},2.5)}; });
    check('an also-at price gets the card\'s stake sized at that price, never above the card\'s stake', o.atNovig>0 && o.atNovig<=2.5+1e-9 && Math.abs(o.atNovig*100-Math.round(o.atNovig*100))<1e-6, o);
    check('no stake on the card, no fair price, or a price too dear: no amount (0), as before', o.noStake===0 && o.noFair===0 && o.dear===0, o);
    check('the amount never exceeds the card even when Kelly would give more', o.big<=2.5+1e-9, o);
    check('the Novig link carries /2.50', /\/2\.50$/.test(o.url||''), o.url); });
  await safe('sources bar', async()=>{
    const o=await ev(X.p,()=>{ srcInfo=[{id:'pinnacle',name:'Pinnacle (pinnapi)',key:true,loads:true},{id:'sgo',name:'SportsGameOdds',key:true,loads:true},{id:'oddsapi',name:'The Odds API',key:false}]; paintSources(); return document.getElementById('srcBar').textContent.replace(/\s+/g,' '); });
    check('the Pinnacle source is called pinnapi only, with what is left under it', /pinnapi/.test(o) && !/Pinnacle/.test(o) && /\d+\/Day/.test(o), o);
    check('a source shows its number, not the word connected (v5.142, owner 2026-12-05: a monthly pool shows what it gives for today, e.g. SportsGameOdds 118/Day, never the raw 2500/Mo), and never a bare "on"', /SportsGameOdds\s*\d+\/Day/.test(o) && !/\d\/Mo/.test(o) && !/connected/.test(o) && !/ on( |$)/.test(o), o); });
  check('no page errors', X.errs.length===0, X.errs.slice(0,3));
  await b.close(); const r=L.res(); console.log('\n'+r.pass+' passed, '+r.fail+' failed'); process.exit(r.fail?1:0); })();
