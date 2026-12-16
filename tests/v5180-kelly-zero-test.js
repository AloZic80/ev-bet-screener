// node tests/v5180-kelly-zero-test.js — v5.180 (MONEY; found by the review robot on the v5.179 pull request).
// Before v5.179 a 0 typed in the Bankroll $ or the Kelly fraction box sized no bet: it was the owner's own way to stop the stakes. v5.179's guard for the money
// boxes took that 0 for a bad value (its ranges are the Worker's: bankroll 1 to 1,000,000, Kelly 0.01 to 1): it kept using the last good number while he typed and
// put it back when he left the box, so bets kept being sized after he typed 0. Checked here: a typed 0 in one of these two boxes is read as 0 at once (every stake $0,
// nothing approved, no pick in the list for the Worker), stays in the box when he leaves it, is saved as 0, comes back as 0 when the page opens, and is said at the box
// and on the Board; typing a real number sizes exactly the same bets again. An empty, negative or too-large value still keeps the last good one (v5.179), a 0 that
// was only passed through while typing is not kept, no other box changes meaning, and nothing overflows at 4 widths.
const L=require('./v527-jarvis-lib.js'); const {chromium, ev, safe, open}=L;
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const HELP=()=>{ window.T={ set:(id,v,leave)=>{ const e=document.getElementById(id); e.value=v; e.dispatchEvent(new Event('input',{bubbles:true})); if(leave) e.dispatchEvent(new Event('change',{bubbles:true})); },
  leave:id=>document.getElementById(id).dispatchEvent(new Event('change',{bubbles:true})), box:id=>document.getElementById(id).value, note:id=>(document.getElementById(id+'MB')||{}).textContent||'',
  inv:id=>document.getElementById(id).getAttribute('aria-invalid'), saved:()=>JSON.parse(localStorage.getItem('mbev.cfg')||'{}'),
  appr:()=>(lastRows||[]).filter(r=>{ try{ return scApproved(r); }catch(e){ return false; } }).map(r=>[r.name, r.stake]).sort(),
  staked:()=>(lastRows||[]).filter(r=>r.stake>0 && !r.prior).length,
  list:()=>caPicksBody().picks.map(p=>[p.name, p.stake]).sort(),
  board:()=>{ const n=document.getElementById('noApprNote'); return n && !n.hidden ? n.textContent : ''; } }; };
const ZTXT_K='0 here means no bet is sized. To size bets again, type a number from 0.01 to 1.', ZTXT_B='0 here means no bet is sized. To size bets again, type a number from 1 to 1,000,000.';
(async()=>{ const b=await chromium.launch(); try{
  const X=await open(b,1280); await ev(X.p,HELP);

  await safe('a 0 typed in the Kelly fraction box', async()=>{
    const a=await ev(X.p,()=>{ const o={}; T.set('bank','500',true); T.set('kelly','0.25',true); o.appr0=T.appr(); o.list0=T.list(); o.staked0=T.staked(); o.st0=kellyFor(cfgRead(),0.05,0.5); o.board0=T.board();
      T.set('kelly','0'); o.read=cfgRead().kelly; o.st=kellyFor(cfgRead(),0.05,0.5); o.box=T.box('kelly'); o.note=T.note('kelly'); o.inv=T.inv('kelly'); o.saved=T.saved().kelly; o.appr=T.appr(); o.staked=T.staked(); o.list=T.list(); o.board=T.board(); o.miss=mbMissing(); o.sent=caSettingsBody().kelly; o.bank=cfgRead().bank;
      T.leave('kelly'); o.boxL=T.box('kelly'); o.readL=cfgRead().kelly; o.noteL=T.note('kelly'); o.savedL=T.saved().kelly; o.apprL=T.appr(); o.boardL=T.board(); return o; });
    check('first, with bankroll 500 and Kelly 0.25 the test Board HAS approved bets with stakes and lists them for the Worker (so the checks below can fail)', a.appr0.length>=2 && a.appr0.every(x=>x[1]>0) && a.list0.length>=2 && a.st0>0 && a.board0==='', [a.appr0,a.list0,a.st0,a.board0]);
    check('typing 0 in Kelly is read as 0 AT ONCE, before leaving the box (v5.179 kept using 0.25)', a.read===0 && a.st===0, [a.read,a.st]);
    check('so every stake is $0 and nothing is approved', a.staked===0 && a.appr.length===0, [a.staked,a.appr]);
    check('and the list this tab sends the Worker’s Autopilot holds no pick', a.list.length===0, a.list);
    check('the 0 stays in the box while he types and the box says what it does, in plain words', a.box==='0' && a.note===ZTXT_K, [a.box,a.note]);
    check('the box is not marked as a wrong entry (the 0 is used)', a.inv==='false', a.inv);
    check('the 0 is saved as 0 the moment it is typed (a reload before leaving the box keeps the stop)', a.saved==='0', a.saved);
    check('the Board says so where the bets would be: Kelly fraction is 0, and where to change it', a.board==='✗ No bet is sized: Kelly fraction is 0. To size bets again, change it on the 🧠 Brain tab, under Stake sizing.' && JSON.stringify(a.miss)==='["kelly"]', [a.board,a.miss]);
    check('the bankroll is untouched (500), and the settings sent to the Worker carry the 0 as it is read (the Worker refuses a 0, as it did before v5.179)', a.bank===500 && a.sent===0, [a.bank,a.sent]);
    check('LEAVING the box keeps the 0: it is NOT put back to 0.25 (v5.179 put 0.25 back and bets were sized again)', a.boxL==='0' && a.readL===0 && a.noteL===ZTXT_K && a.savedL==='0' && a.apprL.length===0 && /Kelly fraction is 0/.test(a.boardL), a);
    const c=await ev(X.p,()=>{ const o={}; T.set('kelly',''); o.eRead=cfgRead().kelly; o.eNote=T.note('kelly'); o.eSaved=T.saved().kelly; o.eAppr=T.appr().length; T.leave('kelly'); o.eBack=T.box('kelly'); o.eBackNote=T.note('kelly'); o.eInv=T.inv('kelly');
      T.set('kelly','-1'); o.nRead=cfgRead().kelly; T.leave('kelly'); o.nBack=T.box('kelly'); o.nBackNote=T.note('kelly'); T.set('kelly','7'); o.bRead=cfgRead().kelly; T.leave('kelly'); o.bBack=T.box('kelly'); o.board=T.board(); o.appr=T.appr().length; return o; });
    check('after his 0, an EMPTY Kelly box keeps the 0 (never a guess, never the older 0.25) and says the 0 sizes no bet', c.eRead===0 && c.eSaved==='0' && c.eAppr===0 && /The app keeps 0 until it is, and 0 means no bet is sized\./.test(c.eNote), c);
    check('leaving it empty puts his 0 back and says so', c.eBack==='0' && c.eBackNote==='It was empty, so it was put back to 0. '+ZTXT_K && c.eInv==='false', c);
    check('a negative (-1) and a too-large (7) Kelly after his 0 also keep the 0, and the Board still says no bet is sized', c.nRead===0 && c.nBack==='0' && /It was -1, so it was put back to 0\./.test(c.nBackNote) && c.bRead===0 && c.bBack==='0' && /Kelly fraction is 0/.test(c.board) && c.appr===0, c);
    const d=await ev(X.p,()=>{ const o={}; T.set('kelly','0.25'); o.read=cfgRead().kelly; o.note=T.note('kelly'); o.appr=T.appr(); o.list=T.list(); o.board=T.board(); o.saved=T.saved().kelly; o.miss=mbMissing(); T.leave('kelly'); o.box=T.box('kelly'); o.inv=T.inv('kelly'); return o; });
    check('typing 0.25 again sizes EXACTLY the same bets as before the 0 (same picks, same stakes), clears the note and the Board line, and saves 0.25', d.read===0.25 && d.note==='' && JSON.stringify(d.appr)===JSON.stringify(a.appr0) && JSON.stringify(d.list)===JSON.stringify(a.list0) && d.board==='' && d.saved==='0.25' && d.miss.length===0 && d.box==='0.25' && d.inv==='false', [d,a.appr0]);
  });

  await safe('a 0 typed in the Bankroll box', async()=>{
    const a=await ev(X.p,()=>{ const o={}; T.set('bank','500',true); T.set('kelly','0.25',true); o.appr0=T.appr(); o.c0=[cfgRead().sMin,cfgRead().sMax,cfgRead().gameCap];
      T.set('bank','0'); o.read=cfgRead().bank; o.kelly=cfgRead().kelly; o.st=kellyFor(cfgRead(),0.05,0.5); o.note=T.note('bank'); o.inv=T.inv('bank'); o.saved=T.saved().bank; o.appr=T.appr(); o.staked=T.staked(); o.list=T.list(); o.board=T.board(); o.miss=mbMissing();
      T.leave('bank'); o.boxL=T.box('bank'); o.readL=cfgRead().bank; o.savedL=T.saved().bank;
      T.set('kelly','0',true); o.both=T.board(); o.missBoth=mbMissing(); T.set('kelly','0.25',true); o.one=T.board();
      T.set('bank','500',true); o.back=[cfgRead().bank,cfgRead().sMin,cfgRead().sMax,cfgRead().gameCap]; o.apprB=T.appr(); o.boardB=T.board(); o.noteB=T.note('bank'); o.savedB=T.saved().bank; return o; });
    check('typing 0 in Bankroll is read as 0 at once: every stake $0, nothing approved, no pick listed for the Worker (v5.179 kept using 500)', a.read===0 && a.st===0 && a.staked===0 && a.appr.length===0 && a.list.length===0 && a.kelly===0.25, a);
    check('the box says what the 0 does, is not marked wrong, and the 0 is saved', a.note===ZTXT_B && a.inv==='false' && a.saved==='0', [a.note,a.inv,a.saved]);
    check('the Board says Bankroll $ is 0', a.board==='✗ No bet is sized: Bankroll $ is 0. To size bets again, change it on the 🧠 Brain tab, under Stake sizing.' && JSON.stringify(a.miss)==='["bank"]', [a.board,a.miss]);
    check('leaving the box keeps the 0 (not put back to 500)', a.boxL==='0' && a.readL===0 && a.savedL==='0', a);
    check('with both at 0 the Board names both, and with one put right it names the other only', a.both==='✗ No bet is sized: Bankroll $ is 0 and Kelly fraction is 0. To size bets again, change them on the 🧠 Brain tab, under Stake sizing.' && JSON.stringify(a.missBoth)==='["bank","kelly"]' && /^✗ No bet is sized: Bankroll \$ is 0\. /.test(a.one), [a.both,a.missBoth,a.one]);
    check('typing 500 again gives the same bets and the same limits as before ($1 to $5, $10 a game), and clears the note and the Board line', JSON.stringify(a.back)===JSON.stringify([500].concat(a.c0)) && JSON.stringify(a.apprB)===JSON.stringify(a.appr0) && a.boardB==='' && a.noteB==='' && a.savedB==='500', a);
  });

  await safe('only a written zero, only these two boxes, never a half-typed one', async()=>{
    const z=await ev(X.p,()=>({yes:['0','0.0','0.00','.0','00','-0','+0',' 0 ','0.','-0.0','0e0','0E0','0e5','0.0e-3','0x0'].map(v=>[v,mbZero('kelly',v),mbZero('bank',v)]), no:['','   ','0.001','0.01','1','-1','abc','.','-','0,0','0 0','1e-9',null,undefined].map(v=>[String(v),mbZero('kelly',v),mbZero('bank',v)]),
      other:['eMin','eMax','devig','gameCapPct','dayMaxPct','dayMaxMevPct','fKalshi','fNovig','shrink','mWeight','oMin'].map(id=>[id,mbZero(id,'0')])}));
    check('a written zero in any spelling the box takes (0, 0.0, .0, 00, -0, and 0e0: found by the review, it was read as the old number) is the stop', z.yes.every(x=>x[1]===true && x[2]===true), z.yes);
    check('an EMPTY box is never taken for a 0, nor is 0.001, a negative, text, or a number that cannot be read', z.no.every(x=>x[1]===false && x[2]===false), z.no);
    const e0=await ev(X.p,()=>{ const o={}; T.set('bank','500',true); T.set('kelly','0.25',true); o.appr0=T.appr().length; T.set('kelly','0e0'); o.box=T.box('kelly'); o.read=cfgRead().kelly; o.appr=T.appr().length; o.list=T.list().length; o.note=T.note('kelly'); T.set('kelly','0.25',true); o.back=T.appr().length; return o; });
    check('0e0 typed in the Kelly box (a zero the number box accepts) is read as 0 at once: nothing approved, nothing listed, the box says so; 0.25 brings the bets back', e0.appr0>=2 && e0.box==='0e0' && e0.read===0 && e0.appr===0 && e0.list===0 && e0.note===ZTXT_K && e0.back===e0.appr0, e0);
    check('no other box has this rule (a 0% floor, a 0 fee and a 0 daily max mean what they meant)', z.other.every(x=>x[1]===false), z.other);
    const a=await ev(X.p,()=>{ const o={}; T.set('bank','500',true); T.set('kelly','0.25',true);
      T.set('kelly','0'); o.r1=cfgRead().kelly; T.set('kelly','0.2'); o.r2=cfgRead().kelly; o.n2=T.note('kelly'); T.set('kelly','0.25'); o.r3=cfgRead().kelly; T.leave('kelly');
      T.set('kelly','0'); T.set('kelly',''); o.passed=cfgRead().kelly; o.passedNote=T.note('kelly'); T.leave('kelly'); o.passedBack=T.box('kelly');
      T.set('kelly','0.001'); o.tiny=cfgRead().kelly; o.tinyNote=T.note('kelly'); T.leave('kelly'); o.tinyBack=T.box('kelly');
      T.set('eMin','0',true); o.floor0=[cfgRead().eMin,T.note('eMin'),T.box('eMin')]; T.set('eMin','1.5',true); T.set('dayMaxPct','0',true); o.day0=[cfgRead().dayMaxPct,T.note('dayMaxPct')]; T.set('dayMaxPct','10',true); o.appr=T.appr().length; return o; });
    check('typing 0.25 from scratch: 0 is read while only "0" is there, then 0.2, then 0.25, each used at once', a.r1===0 && a.r2===0.2 && a.n2==='' && a.r3===0.25, a);
    check('a 0 he only passed through (typed, then deleted without leaving the box) is NOT kept: the last good 0.25 is used and put back', a.passed===0.25 && /keeps 0\.25 until it is\.$/.test(a.passedNote) && a.passedBack==='0.25', a);
    check('a number above 0 but under the smallest (Kelly 0.001) is still refused with a note and 0.25 kept, as in v5.179', a.tiny===0.25 && /Not used/.test(a.tinyNote) && a.tinyBack==='0.25', a);
    check('a 0% floor and a 0 daily max are used as before, with no note', a.floor0[0]===0 && a.floor0[1]==='' && a.floor0[2]==='0' && a.day0[0]===0 && a.day0[1]==='' && a.appr>=2, a);
  });

  await safe('the Worker hears it within seconds, and its refusal is explained', async()=>{
    const a=await ev(X.p,()=>{ window._pp=[]; window.caPicksPush=function(force){ window._pp.push(force===true); return Promise.resolve(); }; T.set('bank','500',true); T.set('kelly','0.25',true); window._pp.length=0; T.set('kelly','0'); return {now:window._pp.length}; });
    await X.p.clock.runFor(1700);
    const c=await ev(X.p,()=>{ const o={n:window._pp.filter(x=>x===true).length, all:window._pp.slice()}; window._pp.length=0; T.set('kelly','0.3'); return o; });   /* only the forced sends are counted: the page's own minute timer may send an unforced one at any time */
    await X.p.clock.runFor(1700);
    const d=await ev(X.p,()=>{ const o={n:window._pp.filter(x=>x===true).length}; window._caSErr='out of range or not a number: kelly'; T.set('kelly','0',true); o.zero=acErrHtml(); T.set('kelly','0.25',true); o.fine=acErrHtml(); window._caSErr=null; o.none=acErrHtml(); return o; });
    check('a typed 0 asks for the pick list to be sent again about 1.5 seconds later, even with the tab in the background (forced), not at the next minute tick', a.now===0 && c.n===1, [a,c]);
    check('a real number (0.3) asks for no such extra send', d.n===0, d.n);
    check('when the Worker refuses the settings because of the 0, the Autopilot line says that is the 0 and that this page lists no pick', /Your settings did not reach the Worker/.test(d.zero) && /That is the 0 in the Bankroll or Kelly box/.test(d.zero) && /lists no pick for the Autopilot/.test(d.zero), d.zero);
    check('with a real Kelly the same refusal is shown without that sentence, and with no refusal nothing is shown', /Your settings did not reach the Worker/.test(d.fine) && !/That is the 0/.test(d.fine) && !/did not reach/.test(d.none), [d.fine,d.none]);
  });
  check('no page error while typing', X.errs.length===0, X.errs);
  await X.ctx.close();

  const CFG=o=>Object.assign({books:'Novig, Kalshi',cfgVer:5.89,oMin:'-300',oMax:'500',eMin:'1.5',eMax:'40',devig:'2',bank:'500',kelly:'0.25',shrink:'0.5',mWeight:'0.35',gameCapPct:'2',dayMaxPct:'10',dayMaxMevPct:'50',fKalshi:'7',fProphet:'2',fPoly:'6.95',fNovig:'0',fFliff:'0',fBook:'0',fFdp:'2'},o);
  const openWith=async cfg=>{ const Y=await open(b,1280,{init:`try{ localStorage.setItem('mbev.cfg',${JSON.stringify(JSON.stringify(cfg))}); }catch(e){}`}); await ev(Y.p,HELP); return Y; };
  const look=()=>{ const c=cfgRead(), o={c:[c.bank,c.kelly], box:[T.box('bank'),T.box('kelly')], note:[T.note('bank'),T.note('kelly')], inv:[T.inv('bank'),T.inv('kelly')], miss:mbMissing(), stake:kellyFor(cfgRead(),0.05,0.5)}; render(lastRows,cfgRead()); o.board=T.board(); o.appr=T.appr().length; o.list=T.list().length; save(); o.saved=[T.saved().bank,T.saved().kelly]; return o; };

  await safe('a saved 0 when the page opens', async()=>{
    const Y=await openWith(CFG({kelly:'0'})); const a=await ev(Y.p,look);
    check('a saved Kelly of 0 opens as 0: no bet is sized, the box keeps its 0 and says what it does, nothing is approved or listed', JSON.stringify(a.c)==='[500,0]' && a.stake===0 && JSON.stringify(a.box)==='["500","0"]' && a.note[1]===ZTXT_K && a.note[0]==='' && a.inv[1]==='false' && a.appr===0 && a.list===0, a);
    check('the Board says Kelly fraction is 0, and saving keeps the 0 (v5.179 saved it empty)', /^✗ No bet is sized: Kelly fraction is 0\. /.test(a.board) && JSON.stringify(a.miss)==='["kelly"]' && JSON.stringify(a.saved)==='["500","0"]', a);
    const c=await ev(Y.p,()=>{ T.set('kelly','0.25',true); render(lastRows,cfgRead()); return {k:cfgRead().kelly, appr:T.appr().length, board:T.board(), note:T.note('kelly'), saved:T.saved().kelly}; });
    check('typing 0.25 sizes bets again', c.k===0.25 && c.appr>=2 && c.board==='' && c.note==='' && c.saved==='0.25', c);
    check('no page error', Y.errs.length===0, Y.errs); await Y.ctx.close();
    const Z=await openWith(CFG({bank:'0'})); const z=await ev(Z.p,look);
    check('a saved Bankroll of 0 opens as 0 the same way', JSON.stringify(z.c)==='[0,0.25]' && z.stake===0 && JSON.stringify(z.box)==='["0","0.25"]' && z.note[0]===ZTXT_B && z.appr===0 && z.list===0 && /^✗ No bet is sized: Bankroll \$ is 0\. /.test(z.board) && JSON.stringify(z.saved)==='["0","0.25"]', z);
    check('no page error', Z.errs.length===0, Z.errs); await Z.ctx.close();
    const E=await openWith(CFG({bank:'',kelly:''})); const e=await ev(E.p,look);
    check('two EMPTY saved boxes are still "no usable number", v5.179’s sentence word for word, and stay empty when saved', JSON.stringify(e.c)==='[0,0]' && e.board==='✗ No bet is sized: the Bankroll $ and the Kelly fraction boxes hold no usable number. Type them on the 🧠 Brain tab, under Stake sizing.' && /Type a number from 1 to 1,000,000\. No bet is sized until you do\./.test(e.note[0]) && e.inv[0]==='true' && JSON.stringify(e.saved)==='["",""]' && e.appr===0, e);
    check('no page error', E.errs.length===0, E.errs); await E.ctx.close();
    const M=await openWith(CFG({bank:'',kelly:'0'})); const m=await ev(M.p,look);
    check('one empty and one 0: the Board says each as it is', m.board==='✗ No bet is sized: the Bankroll $ box holds no usable number and Kelly fraction is 0. To size bets again, change them on the 🧠 Brain tab, under Stake sizing.' && JSON.stringify(m.saved)==='["","0"]', m);
    check('no page error', M.errs.length===0, M.errs); await M.ctx.close();
  });

  for(const W of [390,1000,1280,1960]){ await safe(W+'px', async()=>{
    const Z=await open(b,W); await ev(Z.p,HELP);
    const bd=await ev(Z.p,()=>{ T.set('bank','0',true); T.set('kelly','0',true); const n=document.getElementById('noApprNote'), q=n?n.getBoundingClientRect():null; return {txt:T.board(), l:q?Math.round(q.left):null, r:q?Math.round(q.right):null, h:q?Math.round(q.height):null, vw:window.innerWidth, wide:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth}; });
    check(W+'px: the Board line for two zeros shows inside the screen, with no sideways scroll', /Bankroll \$ is 0 and Kelly fraction is 0/.test(bd.txt) && bd.h>0 && bd.l>=0 && bd.r<=bd.vw+1 && bd.wide<=bd.cw+1, bd);
    await ev(Z.p,()=>{ document.querySelector('.tab[data-view="v-brain"]').click(); document.querySelectorAll('#v-brain details').forEach(d=>{ d.open=true; }); });
    await Z.p.waitForTimeout(250);
    const a=await ev(Z.p,()=>{ const r=id=>{ const m=document.getElementById(id+'MB'), q=m?m.getBoundingClientRect():null, f=m?m.closest('.field'):null, fr=f?f.getBoundingClientRect():null; return q?{w:Math.round(q.width), h:Math.round(q.height), l:Math.round(q.left), r:Math.round(q.right), txt:m.textContent, in:!!fr && q.left>=fr.left-1 && q.right<=fr.right+1}:null; };
      return {bank:r('bank'), kelly:r('kelly'), wide:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth, vw:window.innerWidth}; });
    const ok=n=>!!n && n.h>0 && n.w>0 && n.l>=0 && n.r<=a.vw+1 && n.in;
    check(W+'px: the two "0 here means no bet is sized" notes show under their boxes, inside the box’s own column and inside the screen', ok(a.bank) && ok(a.kelly) && /0 here means/.test(a.bank.txt) && /0 here means/.test(a.kelly.txt), a);
    check(W+'px: no sideways scroll with the notes showing', a.wide<=a.cw+1, [a.wide,a.cw]);
    check(W+'px: no page error', Z.errs.length===0, Z.errs);
    await Z.ctx.close(); }); }
 }catch(e){ check('no error', false, String(e&&e.stack||e)); } finally{ await b.close(); }
 console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
