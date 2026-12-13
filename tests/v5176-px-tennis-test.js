// node tests/v5176-px-tennis-test.js [index.html] — v5.176 (owner: tennis automatic nowhere for now; Worker v3.205 places ProphetX tennis only with manual:true and reads the body's sport):
// every ProphetX order body carries sport (TENNIS/ATP/WTA for tennis, else the plain sport); manual:true only from a press by hand (the bet box and Jarvis Place), never from the automatic
// path (autoTick0, apSendPx); a ProphetX tennis pick is never sent automatically, never marked for the Worker (caPicksBody px), and its card says "Tennis: place it by hand (not automatic for now)".
// Fake Worker, no real API. Must FAIL on v5.175 and PASS on v5.176.
const L=require('./v527-jarvis-lib.js'); const {chromium,check,open,ev,safe}=L; const fs=require('fs'), path=require('path');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
(async()=>{ const b=await chromium.launch(); const X=await open(b,1280); await X.p.evaluate(()=>{ window.apTabSends=true; }); const posts=[]; let st;
  const reset=()=>{ posts.length=0; st={ok:true, mode:'LIVE', killed:false, requireArm:true, armed:true, budget:10, reserved:0, left:10, orders:[], books:{autopilot:{novig:true,prophetx:true},handsfree:{novig:true,prophetx:false},prophetx:true}, systems:{autopilot:{killed:false,armed:true},handsfree:{killed:false,armed:false}}}; };
  reset(); X.p.on('dialog',d=>d.accept());
  await X.p.route(/api\.0xbeta\.dev\/mine\/prophetx\/slip/,r=>r.fulfill({contentType:'application/json',body:JSON.stringify({ok:true, strikeId:'S9', eventId:'777', event:'A vs B', market:'Moneyline', selection:'Team A'})}));
  await X.p.route(/api\.0xbeta\.dev\/autobet/,r=>{ const q=r.request(); const cors={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST, GET, OPTIONS'}; if(q.method()==='OPTIONS') return r.fulfill({status:204,headers:cors});
    if(/\/autobet\/status/.test(q.url())) return r.fulfill({status:200,headers:cors,contentType:'application/json',body:JSON.stringify(st)});
    posts.push({path:new URL(q.url()).pathname, body:JSON.parse(q.postData()||'{}')}); r.fulfill({status:200, headers:cors, contentType:'application/json', body:JSON.stringify({ok:true, placed:true, orderId:'O'+posts.length, filled:1, price:-110})}); });
  const prep=(sport)=>ev(X.p,(sport)=>{ SY.on=true; SY.key='sk-test-key'; SY.dev='Test'; window.pxSlipQs=function(){ return 'home=A&away=B&start=2030-01-01T00:00:00.000Z&kind=moneyline&team=Team%20A'; }; window._apBusy=false;
    localStorage.setItem('mbev.autoSend','1'); localStorage.setItem('mbev.autoSendPx','1'); localStorage.removeItem('mbev.autoSent'); localStorage.setItem('mbev.pxProof', JSON.stringify({t:new Date().toISOString(), filled:1, price:-110})); localStorage.setItem('mbev.autobet','[]');
    apStatus=null; lastRows.forEach(r=>{ if(r._pxTest){ r.book=r._pxTest.book; r.sport=r._pxTest.sport; delete r._pxTest; } if(r._pxPrior){ r.prior=false; delete r._pxPrior; } }); const pool=lastRows.filter(r=>scApproved(r)&&r.gameInfo&&Date.parse(r.gameInfo.startISO)-Date.now()>3*60e3); const novig=pool.filter(r=>LIVE_BOOK(r.book)==='novig');
    const r=novig[0]; if(!r) return 'no row'; r._pxTest={book:r.book, sport:r.sport}; novig.slice(1).forEach(x=>{ x._pxTest={book:x.book, sport:x.sport}; x.prior=true; x._pxPrior=true; }); r.book='ProphetX'; r.offeredRaw='-110'; if(sport) r.sport=sport; window._t176=r; return 'ok'; }, sport);
  const tick=()=>ev(X.p,async()=>await autoTick0());
  await safe('px tennis', async()=>{
    check('the page has an approved row to work with', (await prep(null))==='ok', null);
    let o=await tick(); const sp0=await ev(X.p,()=>window._t176.sport);
    check('an automatic ProphetX order carries the row’s sport and no manual flag', posts.length===1 && posts[0].body.sport===sp0 && !!sp0 && !('manual' in posts[0].body), [posts, o]);
    reset(); await prep('ATP_PARIS_MASTERS'); o=await tick();
    check('a ProphetX tennis pick (ATP_PARIS_MASTERS) is never sent by the automatic tick', posts.length===0, [posts, o]);
    const s=await ev(X.p,async()=>{ const r=window._t176; return await apSendPx(r); });
    check('apSendPx refuses tennis before anything is sent (not sent, the reason says by hand)', posts.length===0 && s.notSent===true && /place it by hand/.test(s.j.reason||''), s);
    const mk=await ev(X.p,()=>{ const B=caPicksBody(), k=pxKey(window._t176), p=(B.picks||[]).find(x=>x.key===k); return p?{ap:p.ap, pxq:p.pxq||null}:'not listed'; });
    check('caPicksBody never marks a ProphetX tennis pick for the Worker', mk==='not listed' || mk.ap===false, mk);
    for(const [sp,want] of [['WTA','WTA'],['TENNIS','TENNIS'],['atp','ATP']]){ reset(); await prep(sp);
      const h=await ev(X.p,async()=>{ const r=window._t176; return await pxPlaceOrder(r, pxKey(r), ()=>{}, null, false, {manual:true}); });
      check('by hand ('+sp+'): the order goes with manual:true and sport '+want, posts.length===1 && posts[0].body.manual===true && posts[0].body.sport===want, [posts, h]); }
    reset(); await prep(null); await ev(X.p,async()=>{ const r=window._t176; return await pxPlaceOrder(r, pxKey(r), ()=>{}, null, true, {manual:true}); });
    check('the automatic flag wins: an automatic call never says manual, even if asked', posts.length===1 && !('manual' in posts[0].body), posts);
    check('both by-hand ProphetX buttons (the bet box and Jarvis Place) pass manual:true; the automatic path does not', /pxb, false, \{manual:true\}\)/.test(html) && /m=>jvSaid\(cur, m\), b, false, \{manual:true\}\)/.test(html) && /function apSendPx\(r\)\{ const out=await pxPlaceOrder\(r, pxKey\(r\), \(\)=>\{\}, null, true\)/.test(html), null);
    const card=await ev(X.p,()=>{ const r=Object.assign({}, window._t176, {sport:'WTA'}); try{ return typeof tnPxHandTxt==='function'?tnPxHandTxt():''; }catch(e){ return ''; } });
    check('the card line says "Tennis: place it by hand (not automatic for now)"', card==='Tennis: place it by hand (not automatic for now)' && /tnRow\(r\) && \/prophetx\/i\.test\(String\(r\.book\|\|''\)\)\?'<span class="meta sc-tn">'\+esc\(tnPxHandTxt\(\)\)/.test(html), card);
  });
  check('no page errors', X.errs.length===0, X.errs.slice(0,3));
  await b.close(); const r=L.res(); console.log('\n'+r.pass+' passed, '+r.fail+' failed'); process.exit(r.fail?1:0); })();
