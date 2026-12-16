// node tests/v5179-money-boxes-test.js — v5.179 (audit M1; owner 2026-12-15: "Make sure I'm betting only good bets").
// Before: an empty Net EV floor box was read as a 0% floor (every bet with any edge passed), a negative one was used as typed, an empty or negative fee made a bet look
// better than it is, and an empty bankroll or Kelly made every stake $0 with no message. Only the odds range, the Edge haircut and the Model weight were guarded (v5.167, v5.168).
// Checked here: such a value is never read, saved or sent; the last good value stays in use and the box says so; leaving the box puts it back; a half-typed number never
// becomes the "last good"; a saved copy with a bad value is put right when the page opens; the bankroll and Kelly are never guessed (no bet is sized, and the Board says so);
// a good value is used exactly as before (no limit moves); the two 0-to-1 boxes are read the way their note says; 4 widths with no sideways scroll.
const L=require('./v527-jarvis-lib.js'); const {chromium, ev, safe, open}=L; const fs=require('fs'), path=require('path');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,700))); };
const HELP=()=>{ window.T={ set:(id,v,leave)=>{ const e=document.getElementById(id); e.value=v; e.dispatchEvent(new Event('input',{bubbles:true})); if(leave) e.dispatchEvent(new Event('change',{bubbles:true})); },
  leave:id=>document.getElementById(id).dispatchEvent(new Event('change',{bubbles:true})), box:id=>document.getElementById(id).value, note:id=>(document.getElementById(id+'MB')||{}).textContent||'',
  inv:id=>document.getElementById(id).getAttribute('aria-invalid'), saved:()=>JSON.parse(localStorage.getItem('mbev.cfg')||'{}') }; };
(async()=>{ const b=await chromium.launch(); try{
  const X=await open(b,1280); await ev(X.p,HELP);

  await safe('the table', async()=>{
    const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
    const R=await ev(X.p,()=>({spec:mbSpec(), nums:NUMS.slice()}));
    const dflt=id=>{ const m=html.match(new RegExp('<input[^>]*\\bid="'+id+'"[^>]*>')); const v=m && m[0].match(/\bvalue="([^"]*)"/); return v?v[1]:null; };
    const ids=Object.keys(R.spec||{});
    check('fifteen money boxes are guarded: floor, ceiling, devig, bankroll, Kelly, the three caps and the seven fees', ids.sort().join(',')==='bank,dayMaxMevPct,dayMaxPct,devig,eMax,eMin,fBook,fFdp,fFliff,fKalshi,fNovig,fPoly,fProphet,gameCapPct,kelly', ids);
    check('every guarded box is a saved setting (it is in NUMS)', ids.every(id=>R.nums.includes(id)), ids.filter(id=>!R.nums.includes(id)));
    const off=ids.filter(id=>R.spec[id][2]!=null && R.spec[id][2]!==dflt(id));
    check('the value put back when there is no last good one is the box’s own value on a new page (the HTML), for every box that has one', off.length===0, off.map(id=>[id,R.spec[id][2],dflt(id)]));
    check('the bankroll and Kelly have NO such value: they are never guessed', R.spec.bank[2]===null && R.spec.kelly[2]===null, [R.spec.bank, R.spec.kelly]);
    check('every box’s own new-page value is inside its range (a new page is never refused)', ids.every(id=>{ const d=Number(dflt(id)); return d>=R.spec[id][0] && d<=R.spec[id][1]; }), ids.map(id=>[id,dflt(id)]));
    check('the ranges are the Worker’s own (src/cabridge.js), except that a fee is never below 0: floor 0 to 50%, ceiling 0 to 500%, devig 0 to 20%, bankroll 1 to 1,000,000, Kelly 0.01 to 1, caps 0 to 100', JSON.stringify([R.spec.eMin.slice(0,2),R.spec.eMax.slice(0,2),R.spec.devig.slice(0,2),R.spec.bank.slice(0,2),R.spec.kelly.slice(0,2),R.spec.gameCapPct.slice(0,2),R.spec.dayMaxPct.slice(0,2),R.spec.dayMaxMevPct.slice(0,2),R.spec.fKalshi.slice(0,2),R.spec.fNovig.slice(0,2)])==='[[0,50],[0,500],[0,20],[1,1000000],[0.01,1],[0,100],[0,100],[0,100],[0,100],[0,100]]', R.spec);
  });

  await safe('the floor', async()=>{
    const a=await ev(X.p,()=>{ T.set('eMin','1.5',true); const o={}; o.before=cfgRead().eMin; o.mxBefore=maxPriceFor(0.54175,'Novig',cfgRead().eMin);
      T.set('eMin',''); o.empty=cfgRead().eMin; o.mxEmpty=maxPriceFor(0.54175,'Novig',cfgRead().eMin); o.note=T.note('eMin'); o.inv=T.inv('eMin'); o.saved=T.saved().eMin; o.sent=caSettingsBody().eMin;
      T.leave('eMin'); o.back=T.box('eMin'); o.backNote=T.note('eMin'); o.after=cfgRead().eMin; return o; });
    check('an EMPTY Net EV floor box is not a 0% floor: the app keeps 1.5%', a.before===0.015 && a.empty===0.015, a);
    check('so "OK up to" does not move when the box is emptied (it rose from 52.6% to 53.4% before)', a.mxBefore!=null && a.mxEmpty===a.mxBefore, [a.mxBefore,a.mxEmpty]);
    check('the box says so while it is empty: not used, a number from 0 to 50, the app keeps 1.5', /Not used/.test(a.note) && /0 to 50/.test(a.note) && /keeps 1\.5 /.test(a.note) && a.inv==='true', [a.note,a.inv]);
    check('the empty value is not saved (1.5 stays in the saved settings) and not sent to the Worker (0.015)', a.saved==='1.5' && a.sent===0.015, [a.saved,a.sent]);
    check('leaving the box empty puts 1.5 back and says what it was', a.back==='1.5' && /It was empty/.test(a.backNote) && /put back to 1\.5/.test(a.backNote) && a.after===0.015, a);
    const n=await ev(X.p,()=>{ const o={}; T.set('eMin','-5'); o.read=cfgRead().eMin; o.saved=T.saved().eMin; o.sent=caSettingsBody().eMin; o.note=T.note('eMin'); T.leave('eMin'); o.back=T.box('eMin'); o.backNote=T.note('eMin'); return o; });
    check('a NEGATIVE floor (-5) is never used, saved or sent: 1.5% stays (a bet at -0.9% passed before)', n.read===0.015 && n.saved==='1.5' && n.sent===0.015 && /Not used/.test(n.note), n);
    check('leaving the box puts 1.5 back and says it was -5', n.back==='1.5' && /It was -5/.test(n.backNote), n);
    const g=await ev(X.p,()=>{ const o={}; T.set('eMin','2.5'); o.live=cfgRead().eMin; o.liveNote=T.note('eMin'); o.liveInv=T.inv('eMin'); o.savedLive=T.saved().eMin; T.leave('eMin');
      T.set('eMin','9'); o.half=cfgRead().eMin; T.set('eMin',''); o.afterHalf=cfgRead().eMin; o.savedHalf=T.saved().eMin; o.noteHalf=T.note('eMin'); T.leave('eMin'); o.back=T.box('eMin');
      T.set('eMin','0',true); o.zero=cfgRead().eMin; o.zeroNote=T.note('eMin'); T.set('eMin','60'); o.over=cfgRead().eMin; T.leave('eMin'); o.overBack=T.box('eMin'); T.set('eMin','1.5',true); return o; });
    check('a good value (2.5) is used at once, as before, and the warning goes away', g.live===0.025 && g.liveNote==='' && g.liveInv==='false' && g.savedLive==='2.5', g);
    check('a half-typed number is never the last good one: 2.5, then "9", then empty keeps 2.5 (not 9), and 2.5 is what is saved and put back', g.half===0.09 && g.afterHalf===0.025 && g.savedHalf==='2.5' && /keeps 2\.5 /.test(g.noteHalf) && g.back==='2.5', g);
    check('a typed 0 is still yours to choose (no limit is changed), and 60 is outside 0 to 50 so the last good one stays', g.zero===0 && g.zeroNote==='' && g.over===0 && g.overBack==='0', g);
  });

  await safe('the fees, the ceiling and the devig', async()=>{
    const a=await ev(X.p,()=>{ const o={}; T.set('fKalshi','7',true); T.set('fNovig','0',true); o.k0=feeRate('Kalshi',0.5,cfgRead().fees,false); o.n0=feeRate('Novig',0.5,cfgRead().fees,false);
      T.set('fKalshi',''); o.kEmpty=cfgRead().fees.kalshi; o.kFee=feeRate('Kalshi',0.5,cfgRead().fees,false); o.kSaved=T.saved().fKalshi; o.kSent=caSettingsBody().fees.kalshi; o.kNote=T.note('fKalshi'); T.leave('fKalshi'); o.kBack=T.box('fKalshi');
      T.set('fNovig','-3'); o.nNeg=cfgRead().fees.novig; o.nFee=feeRate('Novig',0.5,cfgRead().fees,false); o.nSaved=T.saved().fNovig; o.nSent=caSettingsBody().fees.novig; T.leave('fNovig'); o.nBack=T.box('fNovig'); o.nNote=T.note('fNovig');
      T.set('fPoly',''); o.poly=cfgRead().fees.poly; T.leave('fPoly'); T.set('fProphet','abc'); o.pro=cfgRead().fees.prophet; T.leave('fProphet'); T.set('fFdp','-1'); o.fdp=cfgRead().fees.fdp; T.leave('fFdp'); T.set('fFliff',''); o.fliff=cfgRead().fees.fliff; T.leave('fFliff'); T.set('fBook','101'); o.book=cfgRead().fees.book; T.leave('fBook');
      T.set('fKalshi','6.5'); o.kGood=cfgRead().fees.kalshi; T.set('fKalshi','7',true); return o; });
    check('an EMPTY Kalshi fee box is not a 0% fee: 7 stays, so the fee on an even-money bet is still 3.5% of the stake', a.kEmpty===7 && Math.abs(a.kFee-0.035)<1e-12 && a.kFee===a.k0, a);
    check('it is not saved or sent empty (7 stays), the box says so, and leaving it puts 7 back', a.kSaved==='7' && a.kSent===7 && /Not used/.test(a.kNote) && /keeps 7 /.test(a.kNote) && a.kBack==='7', a);
    check('a NEGATIVE Novig extra fee (-3) is never used (it turned a -0.9% bet into +2.1% before): 0 stays, the fee is still 1.5% of the stake at even money', a.nNeg===0 && Math.abs(a.nFee-0.015)<1e-12 && a.nFee===a.n0 && a.nSaved==='0' && a.nSent===0, a);
    check('leaving the box puts 0 back and says it was -3', a.nBack==='0' && /It was -3/.test(a.nNote), a);
    check('the other fee boxes the same: empty Polymarket keeps 6.95, a non-number ProphetX keeps 2, -1 at FanDuel Predicts keeps 2, empty Fliff keeps 0, 101 at the licensed books keeps 0', a.poly===6.95 && a.pro===2 && a.fdp===2 && a.fliff===0 && a.book===0, a);
    check('a good fee (6.5) is used at once, as before', a.kGood===6.5, a.kGood);
    const c=await ev(X.p,()=>{ const o={}; T.set('eMax','40',true); T.set('devig','2',true); T.set('eMax',''); o.eMax=cfgRead().eMax; o.eSaved=T.saved().eMax; T.leave('eMax'); o.eBack=T.box('eMax');
      T.set('devig',''); o.devig=cfgRead().devig; o.dSaved=T.saved().devig; T.leave('devig'); o.dBack=T.box('devig'); T.set('devig','-1'); o.dNeg=cfgRead().devig; T.leave('devig'); T.set('eMax','35'); o.eGood=cfgRead().eMax; T.set('eMax','40',true); return o; });
    check('an EMPTY Gross EV ceiling box is not a 0% ceiling (every bet failed it before): 40% stays, is what is saved, and goes back in the box', c.eMax===0.4 && c.eSaved==='40' && c.eBack==='40', c);
    check('an EMPTY or negative Devig tolerance box keeps 2% (empty meant every two-sided price failed before)', c.devig===0.02 && c.dSaved==='2' && c.dBack==='2' && c.dNeg===0.02, c);
    check('a good ceiling (35) is used at once', c.eGood===0.35, c.eGood);
  });

  await safe('the bankroll, Kelly and the caps', async()=>{
    const a=await ev(X.p,()=>{ const o={}; T.set('bank','500',true); T.set('kelly','0.25',true); const st=()=>kellyFor(cfgRead(),0.05,0.5); o.st0=st(); o.c0=[cfgRead().bank,cfgRead().kelly,cfgRead().sMin,cfgRead().sMax];
      T.set('bank',''); o.bEmpty=[cfgRead().bank,cfgRead().sMin,cfgRead().sMax,cfgRead().gameCap]; o.stB=st(); o.bSaved=T.saved().bank; o.bSent=caSettingsBody().bank; o.bNote=T.note('bank'); o.boxes=[T.box('sMin'),T.box('sMax')]; T.leave('bank'); o.bBack=T.box('bank');
      T.set('bank','2000000'); o.bHuge=cfgRead().bank; T.leave('bank'); o.bBack2=T.box('bank');   /* v5.180 (money): a typed 0 is no longer "outside the range, put back": it is the owner's own "size no bet" (tests/v5180-kelly-zero-test.js) */
      T.set('kelly',''); o.kEmpty=cfgRead().kelly; o.stK=st(); o.kSaved=T.saved().kelly; o.kNote=T.note('kelly'); T.leave('kelly'); o.kBack=T.box('kelly'); T.set('kelly','1.5'); o.kBig=cfgRead().kelly; T.leave('kelly'); o.kBack2=T.box('kelly');
      T.set('bank','800'); o.bGood=[cfgRead().bank,cfgRead().sMin,cfgRead().sMax]; T.set('bank','500',true); o.miss=mbMissing(); return o; });
    check('an EMPTY Bankroll box does not make every stake $0: $500 stays, with its $1 to $5 bets and its $10 a game', JSON.stringify(a.bEmpty)==='[500,1,5,10]' && a.stB===a.st0 && a.st0>0, a);
    check('it is not saved or sent empty, the box says so, the Smallest and Largest bet boxes still show $1 and $5, and leaving it puts 500 back', a.bSaved==='500' && a.bSent===500 && /Not used/.test(a.bNote) && /1 to 1,000,000/.test(a.bNote) && JSON.stringify(a.boxes)==='["1.00","5.00"]' && a.bBack==='500', a);
    check('2,000,000 is outside 1 to 1,000,000: 500 stays (v5.180: a typed 0 is his own "size no bet", tests/v5180-kelly-zero-test.js)', a.bHuge===500 && a.bBack2==='500', a);
    check('an EMPTY Kelly box keeps 0.25 (the stake does not move), is not saved empty, says so, and goes back', a.kEmpty===0.25 && a.stK===a.st0 && a.kSaved==='0.25' && /keeps 0\.25 /.test(a.kNote) && a.kBack==='0.25', a);
    check('1.5 is outside 0.01 to 1: 0.25 stays (v5.180: a typed 0 is his own "size no bet")', a.kBig===0.25 && a.kBack2==='0.25', a);
    check('a good bankroll (800) is used at once, as before ($1.50 to $8)', JSON.stringify(a.bGood)==='[800,1.5,8]', a.bGood);
    check('with a good bankroll and Kelly nothing is reported missing', Array.isArray(a.miss) && a.miss.length===0, a.miss);
    const c=await ev(X.p,()=>{ const o={}; T.set('gameCapPct','1',true); T.set('dayMaxPct','6',true); T.set('gameCapPct',''); o.gEmpty=cfgRead().gameCapPct; o.gSaved=T.saved().gameCapPct; T.leave('gameCapPct'); o.gBack=T.box('gameCapPct');
      T.set('dayMaxPct','-4'); o.dNeg=cfgRead().dayMaxPct; o.dMax=cfgRead().dayMax; o.dSaved=T.saved().dayMaxPct; T.leave('dayMaxPct'); o.dBack=T.box('dayMaxPct'); T.set('dayMaxPct',''); o.dEmpty=cfgRead().dayMaxPct; T.leave('dayMaxPct');
      T.set('dayMaxPct','150'); o.dBig=cfgRead().dayMaxPct; T.leave('dayMaxPct'); T.set('dayMaxPct','0'); o.dZero=cfgRead().dayMaxPct; T.set('gameCapPct','2',true); T.set('dayMaxPct','10',true); return o; });
    check('an EMPTY Max per game box keeps YOUR 1% (it became the app’s 2% before, twice your number)', c.gEmpty===1 && c.gSaved==='1' && c.gBack==='1', c);
    check('a NEGATIVE Daily max (-4) keeps your 6% and its $30 (it became 0 before, and 0 means no daily limit)', c.dNeg===6 && c.dMax===30 && c.dSaved==='6' && c.dBack==='6', c);
    check('an empty Daily max keeps 6 (it became 10 before), 150 is outside 0 to 100, and a typed 0 (off) is still yours to choose', c.dEmpty===6 && c.dBig===6 && c.dZero===0, c);
  });

  await safe('the two 0-to-1 boxes', async()=>{
    const a=await ev(X.p,()=>{ const o={}; T.set('shrink','0.5',true); T.set('mWeight','0.35',true); T.set('shrink','5'); o.sBig=cfgRead().shrink; T.set('shrink',''); o.sEmpty=cfgRead().shrink; T.set('shrink','-1'); o.sNeg=cfgRead().shrink; T.leave('shrink'); o.sBack=T.box('shrink');
      T.set('mWeight','2.5'); o.mBig=cfgRead().mWeight; T.set('mWeight',''); o.mEmpty=cfgRead().mWeight; T.leave('mWeight'); o.mBack=T.box('mWeight'); T.set('mWeight','0.2'); o.mGood=cfgRead().mWeight; T.set('mWeight','0.35',true); T.set('shrink','0.4'); o.sGood=cfgRead().shrink; T.set('shrink','0.5',true); return o; });
    check('Edge haircut: 5, empty and -1 are not used while they sit in the box (5 was used, ten times the stake math, until you left it): 0.5 stays', a.sBig===0.5 && a.sEmpty===0.5 && a.sNeg===0.5 && a.sBack==='0.5', a);
    check('Model weight: 2.5 is not read as 1 (all model, no market) and empty keeps your 0.35', a.mBig===0.35 && a.mEmpty===0.35 && a.mBack==='0.35', a);
    check('good values (0.2 and 0.4) are used at once, as before', a.mGood===0.2 && a.sGood===0.4, a);
  });
  check('no page error while typing', X.errs.length===0, X.errs);
  await X.ctx.close();

  await safe('a saved copy with bad values', async()=>{
    const Y=await open(b,1280,{init:()=>{ try{ localStorage.setItem('mbev.cfg',JSON.stringify({books:'Novig, Kalshi',cfgVer:5.89,oMin:'-300',oMax:'500',eMin:'',eMax:'40',devig:'-2',bank:'',kelly:'0',shrink:'0.5',mWeight:'0.35',gameCapPct:'1',dayMaxPct:'-5',dayMaxMevPct:'50',fKalshi:'',fProphet:'2',fPoly:'6.95',fNovig:'-3',fFliff:'0',fBook:'0',fFdp:'2'})); }catch(e){} }});
    await ev(Y.p,HELP);
    const a=await ev(Y.p,()=>{ const c=cfgRead(), o={c:{eMin:c.eMin,devig:c.devig,bank:c.bank,kelly:c.kelly,gameCapPct:c.gameCapPct,dayMaxPct:c.dayMaxPct,fees:c.fees,sMin:c.sMin,sMax:c.sMax}};
      o.box={eMin:T.box('eMin'),devig:T.box('devig'),bank:T.box('bank'),kelly:T.box('kelly'),gameCapPct:T.box('gameCapPct'),dayMaxPct:T.box('dayMaxPct'),fKalshi:T.box('fKalshi'),fNovig:T.box('fNovig')};
      o.note={eMin:T.note('eMin'),bank:T.note('bank'),kelly:T.note('kelly'),fNovig:T.note('fNovig'),gameCapPct:T.note('gameCapPct')}; o.miss=mbMissing(); o.stake=kellyFor(cfgRead(),0.05,0.5);
      render(lastRows,cfgRead()); const n=document.getElementById('noApprNote'); o.board=n && !n.hidden ? n.textContent : ''; o.approved=(lastRows||[]).filter(r=>{ try{ return scApproved(r); }catch(e){ return false; } }).length;
      save(); o.saved=T.saved(); const body=caSettingsBody(); o.sent={bank:body.bank,kelly:body.kelly,eMin:body.eMin,fees:body.fees}; return o; });
    check('when the page opens, a saved EMPTY floor is put back to 1.5 (never 0%), a negative devig to 2, a negative Daily max to 10, an empty Kalshi fee to 7, a negative Novig fee to 0', a.c && a.c.eMin===0.015 && a.c.devig===0.02 && a.c.dayMaxPct===10 && a.c.fees.kalshi===7 && a.c.fees.novig===0 && a.box.eMin==='1.5' && a.box.devig==='2' && a.box.dayMaxPct==='10' && a.box.fKalshi==='7' && a.box.fNovig==='0', a);
    check('each of those boxes says what it was', /It was empty/.test(a.note.eMin) && /put back to 1\.5/.test(a.note.eMin) && /It was -3/.test(a.note.fNovig), a.note);
    check('a good saved value is left alone (Max per game 1%) with no note', a.c.gameCapPct===1 && a.box.gameCapPct==='1' && a.note.gameCapPct==='', a);
    check('a saved EMPTY bankroll and a saved Kelly of 0 are NOT guessed: no bet is sized ($0), the boxes are left as they were, the empty one says to type a number and the 0 says what it does (v5.180)', a.c.bank===0 && a.c.kelly===0 && a.stake===0 && a.box.bank==='' && a.box.kelly==='0' && /Type a number from 1 to 1,000,000/.test(a.note.bank) && /No bet is sized/.test(a.note.bank) && /0 here means no bet is sized/.test(a.note.kelly) && /type a number from 0\.01 to 1/.test(a.note.kelly), a);
    check('and the Board says so where the bets would be (it said nothing before): which boxes, and where to type them', JSON.stringify(a.miss)==='["bank","kelly"]' && /No bet is sized/.test(a.board) && /the Bankroll \$ box holds no usable number and Kelly fraction is 0/.test(a.board) /* v5.180: the saved 0 is said as a 0 */ && /Brain tab, under Stake sizing/.test(a.board) && a.approved===0, [a.miss,a.board,a.approved]);
    check('saving keeps the empty one empty (never a guess), keeps his 0 as 0 (v5.180: it was saved empty) and saves the put-back values', a.saved.bank==='' && a.saved.kelly==='0' && a.saved.eMin==='1.5' && a.saved.fKalshi==='7' && a.saved.fNovig==='0' && a.saved.dayMaxPct==='10' && a.saved.devig==='2', a.saved);
    const c=await ev(Y.p,()=>{ const o={}; T.set('bank','500',true); T.set('kelly','0.25',true); o.c=[cfgRead().bank,cfgRead().kelly]; o.stake=kellyFor(cfgRead(),0.05,0.5); o.miss=mbMissing(); o.note=[T.note('bank'),T.note('kelly')];
      render(lastRows,cfgRead()); const n=document.getElementById('noApprNote'); o.board=n && !n.hidden ? n.textContent : ''; o.saved=[T.saved().bank,T.saved().kelly]; return o; });
    check('typing a bankroll and a Kelly sizes bets again, clears the notes and the Board line, and saves them', JSON.stringify(c.c)==='[500,0.25]' && c.stake>0 && c.miss.length===0 && c.note.join('')==='' && !/No bet is sized/.test(c.board) && JSON.stringify(c.saved)==='["500","0.25"]', c);
    check('no page error with a bad saved copy', Y.errs.length===0, Y.errs);
    await Y.ctx.close();
  });

  for(const W of [390,1000,1280,1960]){ await safe(W+'px', async()=>{
    const Z=await open(b,W); await ev(Z.p,HELP);
    await ev(Z.p,()=>{ document.querySelector('.tab[data-view="v-brain"]').click(); document.querySelectorAll('#v-brain details').forEach(d=>{ d.open=true; }); });
    await Z.p.waitForTimeout(250);
    const a=await ev(Z.p,()=>{ T.set('eMin','1.5',true); T.set('bank','500',true); T.set('fKalshi','7',true); T.set('eMin',''); T.set('bank',''); T.set('fKalshi','-2');
      const r=id=>{ const m=document.getElementById(id+'MB'), q=m?m.getBoundingClientRect():null, f=m?m.closest('.field'):null, fr=f?f.getBoundingClientRect():null; return q?{w:Math.round(q.width), h:Math.round(q.height), l:Math.round(q.left), r:Math.round(q.right), txt:m.textContent, in:!!fr && q.left>=fr.left-1 && q.right<=fr.right+1, col:getComputedStyle(m).color}:null; };
      return {eMin:r('eMin'), bank:r('bank'), fK:r('fKalshi'), wide:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth, vw:window.innerWidth}; });
    const ok=n=>!!n && n.h>0 && n.w>0 && n.l>=0 && n.r<=a.vw+1 && n.in;
    check(W+'px: the three notes show under their boxes, inside the box’s own column and inside the screen', ok(a.eMin) && ok(a.bank) && ok(a.fK), a);
    check(W+'px: no sideways scroll with the notes showing', a.wide<=a.cw+1, [a.wide,a.cw]);
    check(W+'px: no page error', Z.errs.length===0, Z.errs);
    await Z.ctx.close(); }); }
 }catch(e){ check('no error', false, String(e&&e.stack||e)); } finally{ await b.close(); }
 console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
