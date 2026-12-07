// node tests/v5147-sys-bands-test.js [index.html] — v5.147 (owner 2026-12-06, a picture of the control page's Chance window card: every band read "none yet" under Results while Reports listed eleven Hands-free bets). The screener saves, for the control page, the results of the bets the Hands-free and the Autopilot placed on their own, per 5-point band of the price paid, for today and for all time (mbev.sysBands). Every number is rpAgg's own (the same money as Reports). Display only.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
// A $2 bet. odds = what the bet log saves (whole American odds): +130 is 43.5 cents, +100 is 50, -122 is 55 cents (54.95% as saved), +113 is 47, -150 is 60.
const SEED=(today)=>{ const mk=(id,sys,odds,res,o)=>Object.assign({id, name:'Player '+id, sport:'NHL', market:'Over 1.5 Shots', side:'O', book:'Novig', odds, stake:2, kind:'prop', date:'2026-12-01', placedAt:'2026-12-01T18:00:00Z', start:'2026-12-01T23:00:00Z', result:res, snap:{act:null, at:'2026-12-01T18:00:00Z', cap:sys?{system:sys}:undefined}}, o||{});
  logged.length=0;
  logged.push(mk('hf1','handsfree','+130','loss'), mk('hf2','handsfree','+130','loss',{kind:'total', name:'UCD @ NDSU', market:'141.5 Total', side:'U'}),   /* two at 43.5 cents: 40-45% */
    mk('hf3','handsfree','+100','win'),                                                                                                            /* 50 cents: 50-55% */
    mk('hf4','handsfree','-122','loss'),                                                                                                           /* 55 cents saved as -122 (54.95%): 55-60%, not 50-55% */
    mk('hf5','handsfree','+113',undefined,{placedAt:today+'T18:00:00Z', snap:{act:null, at:today+'T18:00:00Z', cap:{system:'handsfree'}}}),       /* open, placed today, 47 cents: 45-50% */
    mk('hf6','handsfree','+113','loss',{placedAt:today+'T18:05:00Z', snap:{act:null, at:today+'T18:05:00Z', cap:{system:'handsfree'}}}),          /* lost, placed today */
    mk('hf7','handsfree','','loss'),                                                                                                               /* no price saved: left out and counted as skipped */
    mk('ap1','autopilot','-150','win'), mk('ap2','autopilot','-150','push'),                                                                       /* the Autopilot: 60 cents */
    mk('hand1','hand','+100','loss'), mk('old1','','+100','loss'),                                                                                 /* yours and an untagged one: never counted */
    Object.assign(mk('par1','autopilot','+300','loss'),{kind:'parlay'}));                                                                           /* a parlay is not a single */
  return logged.length; };
(async()=>{ const b=await chromium.launch(); try{ const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page; const errs=A.errors||[];
  const r=await P.evaluate((seed)=>{ const save=logged.slice(), keep=localStorage.getItem('mbev.sysBands'); const today=ctDay(Date.now()); (new Function('return ('+seed+')')())(today); const out={today};
    out.price=['+130','+100','-122','+113','-150','','abc'].map(o=>sysBandPrice({odds:o}));
    const D=sysBandsData(); out.D=D;
    const sysL=(y,f)=>logged.filter(x=>x.kind!=='parlay' && betSysOf(x)===y && sysBandPrice(x)!=null && (!f||f(x)));
    const agg=L=>{ const x=rpAgg(L,[]); return {n:x.n, w:x.w, l:x.l, pu:x.p, o:x.pend, p:+x.profit.toFixed(2)}; };
    out.same={hfAll:agg(sysL('handsfree')), apAll:agg(sysL('autopilot'))};
    const sum=M=>Object.keys(M).reduce((t,k)=>({n:t.n+M[k].n, w:t.w+M[k].w, l:t.l+M[k].l, pu:t.pu+M[k].pu, o:t.o+M[k].o, p:+(t.p+M[k].p).toFixed(2)}),{n:0,w:0,l:0,pu:0,o:0,p:0});
    out.sum={hfAll:sum(D.handsfree.a), apAll:sum(D.autopilot.a), hfDay:sum(D.handsfree.d)};
    localStorage.removeItem('mbev.sysBands'); renderLog(); const st=JSON.parse(localStorage.getItem('mbev.sysBands')||'null'); out.stored=st;
    out.head=JSON.parse(localStorage.getItem('mbev.autoHead')||'null');
    const snapBefore=JSON.stringify(logged.map(x=>[x.id,x.snap,x.result,x.stake,x.odds])); sysBandsWrite(); out.untouched=snapBefore===JSON.stringify(logged.map(x=>[x.id,x.snap,x.result,x.stake,x.odds]));
    logged.length=0; save.forEach(x=>logged.push(x)); if(keep==null) localStorage.removeItem('mbev.sysBands'); else localStorage.setItem('mbev.sysBands',keep); try{ renderLog(); }catch(e){}
    return out; }, SEED.toString());
  check('the price is the saved odds to the nearest 0.1 cent: +130 = 0.435, +100 = 0.5, -122 = 0.55 (not 0.5495), +113 = 0.469, -150 = 0.6; no odds = none', JSON.stringify(r.price)==='[0.435,0.5,0.55,0.469,0.6,null,null]', r.price);
  const H=r.D.handsfree, Ap=r.D.autopilot;
  check('Hands-free, all time: 40-45% two losses (a prop and a total: every kind of bet counts)', H.a[40] && H.a[40].n===2 && H.a[40].w===0 && H.a[40].l===2 && H.a[40].o===0 && H.a[40].p===-4, H.a[40]);
  check('Hands-free, all time: 50-55% one win at even money (+$2.00)', H.a[50] && H.a[50].n===1 && H.a[50].w===1 && H.a[50].p===2, H.a[50]);
  check('a 55-cent bet saved as -122 lands in 55-60% (fails if the price is not rounded: 54.95% would put it in 50-55%)', H.a[55] && H.a[55].n===1 && H.a[55].l===1 && H.a[50].n===1, [H.a[50],H.a[55]]);
  check('Hands-free, all time: 45-50% one loss and one open bet (the open one has no result and no money)', H.a[45] && H.a[45].n===2 && H.a[45].l===1 && H.a[45].o===1 && H.a[45].p===-2, H.a[45]);
  check('Hands-free, today: only the two placed today (45-50%: one lost, one open); nothing from Dec 1', JSON.stringify(Object.keys(H.d))==='["45"]' && H.d[45].n===2 && H.d[45].l===1 && H.d[45].o===1 && H.d[45].p===-2, H.d);
  check('the bet with no price is left out and counted as skipped (1), never guessed into a band', H.skip===1 && r.sum.hfAll.n===6, [H.skip, r.sum.hfAll]);
  check('Autopilot, all time: 60-65% one win and one push; the parlay, your own bet and the untagged bet are not counted', Ap.a[60] && Ap.a[60].n===2 && Ap.a[60].w===1 && Ap.a[60].pu===1 && Ap.a[60].l===0 && Object.keys(Ap.a).length===1 && Ap.skip===0, Ap);
  check('the bands add up to Reports: Hands-free all = rpAgg over the same bets (W, L, pushes, open and dollars)', JSON.stringify(r.sum.hfAll)===JSON.stringify(r.same.hfAll), [r.sum.hfAll, r.same.hfAll]);
  check('the bands add up to Reports: Autopilot all = rpAgg over the same bets', JSON.stringify(r.sum.apAll)===JSON.stringify(r.same.apAll), [r.sum.apAll, r.same.apAll]);
  const hd=((r.head||{}).rows||[]).find(x=>x.k==='handsfree')||{};
  check('and to the profit headline the control page already shows. v5.151: the headline counts from Nov 27 (the first automatic bet), and this practice copy’s “today” is 11/15, so its two bets placed today (one open, one lost) are left out there: Hands-free 1 won, 4 lost counting the bet with no price, 0 open; the bands (all time) keep them', hd.w===1 && hd.l===4 && hd.open===0 && hd.w===r.sum.hfAll.w && hd.l===r.sum.hfAll.l+H.skip-1 && r.sum.hfAll.o===1 && r.today<'2026-11-27', [hd, r.sum.hfAll, r.today]);
  check('drawing the Bet log saves it for the control page (mbev.sysBands), stamped with today (Central) and the time', r.stored && r.stored.day===r.today && r.stored.at>0 && JSON.stringify(r.stored.handsfree.a)===JSON.stringify(H.a) && JSON.stringify(r.stored.autopilot.a)===JSON.stringify(Ap.a), r.stored && [r.stored.day, r.today]);
  check('writing it changes no saved bet (snapshot, result, stake and odds are as they were)', r.untouched===true, r.untouched);
  check('no page errors', errs.length===0, errs.slice(0,3));
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
