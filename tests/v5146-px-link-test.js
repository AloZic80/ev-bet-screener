// node tests/v5146-px-link-test.js [index.html] — v5.146 (owner 2026-12-06, on a Jabari Smith Jr. Over 1.5 Assists card at ProphetX: "LINK is STILL NOT WORKING").
// What was wrong in the app: (1) the link had no partner_id, and ProphetX ignores an Auto-Fill link without one (it shows its home page; proven on its own site with his real bet);
// (2) on a computer a bet the Worker could not find opened ProphetX's home page in a new tab and said nothing: the v5.144 note was written into the card's "open slip" line,
// which the card of a ProphetX bet does not have (the v5.144 test used a hand-made card that had one). This test taps the REAL Board card, the one placeCardHtml draws.
// Covers: the real card has no "open slip" line; computer and found: the new tab goes to ProphetX's link with the Worker's id, the partner id and the odds; computer and not found
// (the Worker's own reason, HTTP 401, Worker unreachable): no tab is left on ProphetX's home page and a bar says why, with a link that opens ProphetX in a new tab; phone: the OneLink
// with the partner id; a Draw is never asked (it carries the home team's name); a soccer moneyline is not asked either (v5.148: ProphetX has a 2-way and a 3-way one and a card does not say which; v5.146 sent way=3); the bar fits at 390, 1000, 1280 and 1960 px. A fake Worker, no real API.
const L=require('./v527-jarvis-lib.js'); const {chromium,check,open,ev,safe}=L;
const NOW=Date.parse('2026-12-06T15:00:00Z'), iso=ms=>new Date(ms).toISOString();
const T=(ha,abbr,loc,nick)=>({ha,id:abbr,abbr,name:loc+' '+nick,loc,nick,logo:'',rec:'',color:'333333',alt:'ffffff'});
const GI={state:'pre',startISO:'2026-12-06T20:30:00.000Z',eventId:'401900',timeCT:'',detail:'',teams:[T('away','PHX','Phoenix','Suns'),T('home','HOU','Houston','Rockets')]};
const am=p=>p>=0.5?String(Math.round(-100*p/(1-p))):'+'+Math.round(100*(1-p)/p);
// his card: Jabari Smith Jr. Over 1.5 Assists, ProphetX +105, Phoenix @ Houston, 2:30 PM CT
const ROW={name:'Jabari Smith Jr.',team:'HOU',game:'PHX @ HOU',matchup:'PHX @ HOU',side:'O',sport:'NBA',market:'1.5 Assists',kind:'prop',book:'ProphetX',offeredRaw:'+105',offeredProb:100/205,fairProb:0.545,fairRaw:am(0.545),mktProb:0.53,stars:4,evModel:'projection',projValue:2.1,gameInfo:GI,src:'api:seed:NBA',apiKey:'px1',loadedAt:iso(NOW-60e3)};
const STRIKE='987745a324ad87c638ef46e771e13882';   /* ProphetX’s own id for that bet on 2026-12-06 (public market data) */
const OK={ok:true,strikeId:STRIKE,odds:105,event:'Phoenix Suns at Houston Rockets',eventId:'1704802391',market:'Jabari Smith Jr. Total Assists',selection:'over 1.5',player:'Jabari Smith Jr.',viaPlayerId:true,levels:3};   /* what Worker v3.167 answers for it */
const WHY='ProphetX lists this player, stat and line, but nobody is offering a price on that side right now';
const IPHONE='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const INIT=phone=>'try{ '+(phone?'Object.defineProperty(navigator,"userAgent",{get:function(){ return '+JSON.stringify(IPHONE)+'; }}); ':'')+'localStorage.setItem("mbev.cfg",JSON.stringify({books:"Novig, Kalshi, ProphetX",bank:"500",cfgVer:3.03})); localStorage.setItem("mbev.board",JSON.stringify({v:1,savedAt:new Date().toISOString(),slate:"2026-12-06",rows:'+JSON.stringify([ROW])+'})); }catch(e){}';
// one browser page on the real Board, with a fake Worker for the ProphetX lookup; S.mode picks its answer
async function board(b, W, phone){ const X=await open(b, W, {at:NOW, init:INIT(phone), ctxRoute:true}); const S={mode:'ok', asks:[], seen:[], pages:[]}; const cors={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
  await X.ctx.route(/api\.0xbeta\.dev\/mine\/prophetx\/slip/, r=>{ if(r.request().method()==='OPTIONS') return r.fulfill({status:204, headers:Object.assign({'access-control-allow-methods':'GET, OPTIONS'},cors)});
    S.asks.push(Object.fromEntries(new URL(r.request().url()).searchParams));
    if(S.mode==='down') return r.abort(); if(S.mode==='401') return r.fulfill({status:401, headers:cors, contentType:'application/json', body:JSON.stringify({error:'locked'})});
    return r.fulfill({headers:cors, contentType:'application/json', body:JSON.stringify(S.mode==='ok'?OK:S.mode==='why'?{ok:false, why:WHY, event:'Phoenix Suns at Houston Rockets'}:S.mode==='plain'?{ok:false, why:'no game with exactly these two teams at that time'}:{ok:false})}); });
  X.ctx.on('request', q=>{ if(/prophetx\.co|onelink\.me/.test(q.url())) S.seen.push(q.url()); }); X.ctx.on('page', pg=>S.pages.push(pg));
  await ev(X.p, ()=>{ const t=document.querySelector('#v-board button[data-mode="dado"]'); if(t) t.click(); }); await X.p.waitForTimeout(400);
  X.S=S; return X; }
// tap the price box of the real card (the ProphetX logo and price), then say what happened
async function tap(X, mode){ const S=X.S; S.mode=mode; S.asks.length=0; S.seen.length=0; S.pages.length=0; await ev(X.p, ()=>{ const g=document.getElementById('slipGo'); if(g) g.remove(); });
  const had=await ev(X.p, ()=>{ const c=document.querySelector('#placeCards .pcard.sc-card'), box=c&&c.querySelector('.sc-price.book'); if(!box) return false; box.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true})); return true; });
  await X.p.waitForTimeout(900);
  const bar=await ev(X.p, ()=>{ const el=document.getElementById('slipGo'), a=el&&el.querySelector('.slip-go-a'), t=el&&el.querySelector('.slip-go-t'), r=el&&!el.hidden?el.getBoundingClientRect():null;
    return {shown:!!el&&!el.hidden&&getComputedStyle(el).display!=='none', text:el?el.innerText.replace(/\s+/g,' ').trim():'', href:a?a.getAttribute('href'):null, target:a?a.getAttribute('target'):null, rel:a?a.getAttribute('rel'):null,
      rect:r?{l:Math.round(r.left), r:Math.round(r.right), t:Math.round(r.top), b:Math.round(r.bottom), w:Math.round(r.width)}:null, vw:innerWidth, vh:innerHeight, sw:document.documentElement.scrollWidth, clipped:t?t.scrollWidth>t.clientWidth+1:null, dockTop:Math.round((document.getElementById('apiDock')||document.body).getBoundingClientRect().top)}; });
  return {had, bar, asks:S.asks.slice(), seen:S.seen.slice(), tabs:S.pages.length, tabsOpen:S.pages.filter(pg=>!pg.isClosed()).length}; }
(async()=>{ const b=await chromium.launch();
  await safe('computer', async()=>{ const X=await board(b,1280,false);
    const card=await ev(X.p, ()=>{ const c=document.querySelector('#placeCards .pcard.sc-card'); if(!c) return null; const box=c.querySelector('.sc-price.book'), img=box&&box.querySelector('img.blogo');
      return {n:document.querySelectorAll('#placeCards .pcard.sc-card').length, text:c.innerText.replace(/\s+/g,' '), pick:(c.querySelector('.sc-pick')||{}).innerText||'', ppOpen:!!c.querySelector('.pp-open'), box:!!box, logo:img?img.getAttribute('alt'):null, price:box?box.innerText.replace(/\s+/g,' ').trim():''}; });
    check('the REAL Board card of his bet (Jabari Smith Jr., Over 1.5 Assists, ProphetX +105, Phoenix @ Houston) is on the Board, drawn by the app itself', !!card && card.n===1 && /Jabari Smith Jr\./.test(card.text) && /Assists/.test(card.text) && /Phoenix @ Houston/.test(card.text) && /^Over 1\.5/.test(card.pick.trim()) && card.logo==='ProphetX' && /\+105/.test(card.price), card && {n:card.n, pick:card.pick, logo:card.logo, price:card.price, text:card.text.slice(0,160)});
    check('that card has NO "open slip" line (a ProphetX card never had one): the place the v5.144 note was written does not exist on it', !!card && card.ppOpen===false && card.box===true, card && {ppOpen:card.ppOpen, box:card.box});
    const ok=await tap(X,'ok');
    check('the app asks the Worker for exactly this bet: the two teams, the start, the player, the stat, Over and the line', ok.had && ok.asks.length===1 && ok.asks[0].home==='Houston Rockets' && ok.asks[0].away==='Phoenix Suns' && ok.asks[0].kind==='prop' && ok.asks[0].player==='Jabari Smith Jr.' && ok.asks[0].stat==='ast' && ok.asks[0].side==='O' && ok.asks[0].line==='1.5' && /^2026-12-06T20:30/.test(ok.asks[0].start), ok.asks);
    check('computer, found: a new tab goes to ProphetX’s own Auto-Fill link with the Worker’s id (also as line_ids), partner_id and the odds', ok.tabs===1 && ok.seen.length===1 && ok.seen[0]==='https://www.prophetx.co/?action=addtobetslip&line_id='+STRIKE+'&line_ids='+STRIKE+'&partner_id=ProphetX&odds=105', ok.seen);
    check('and no warning bar is shown for a bet that was found', ok.bar.shown===false, ok.bar);
    const why=await tap(X,'why');
    check('computer, NOT found: no tab is left open (before: ProphetX’s home page, in silence) and nothing is sent to ProphetX', why.tabsOpen===0 && why.seen.length===0, {tabs:why.tabs, open:why.tabsOpen, seen:why.seen});
    check('a bar in the app says why, in the Worker’s own words, and that the bet is not prefilled', why.bar.shown && why.bar.text.indexOf(WHY)>=0 && /Not prefilled: find the bet at ProphetX yourself/.test(why.bar.text), why.bar.text);
    check('the reason is not prefixed twice ("ProphetX: ProphetX lists ...")', !/ProphetX: ProphetX/.test(why.bar.text), why.bar.text);
    check('the bar links ProphetX’s home page in a NEW tab (the app stays open behind it)', why.bar.href==='https://www.prophetx.co/' && why.bar.target==='_blank' && /noopener/.test(why.bar.rel||''), why.bar);
    const plain=await tap(X,'plain'); check('a reason that does not name ProphetX gets its name in front', /⚠ ProphetX: no game with exactly these two teams/.test(plain.bar.text), plain.bar.text);
    const locked=await tap(X,'401'); check('the Worker answers HTTP 401: the bar says so, and that the passphrase is wrong or missing', locked.bar.shown && /HTTP 401/.test(locked.bar.text) && /passphrase/.test(locked.bar.text) && locked.tabsOpen===0, locked.bar.text);
    const down=await tap(X,'down'); check('the Worker cannot be reached: the bar says so', down.bar.shown && /the Worker could not be reached/.test(down.bar.text) && down.tabsOpen===0, down.bar.text);
    const none=await tap(X,'noreason'); check('the Worker answers with no reason: the bar says that', none.bar.shown && /the Worker answered with no reason/.test(none.bar.text), none.bar.text);
    await ev(X.p, ()=>{ document.querySelector('#slipGo .slip-go-x').click(); }); const gone=await ev(X.p, ()=>{ const el=document.getElementById('slipGo'); return !el || el.hidden; });
    check('× closes the bar', gone===true, gone);
    // what is asked of the Worker for the other kinds of bet (the function itself, with the app’s own game shape)
    const qs=await ev(X.p, ()=>{ const T=(ha,abbr,loc,nick)=>({ha,id:abbr,abbr,name:loc+' '+nick,loc,nick}), giS={startISO:'2026-12-06T14:00:00.000Z',teams:[T('away','SUN','Sunderland','AFC'),T('home','NEW','Newcastle','United')]}, giN={startISO:'2026-12-06T20:30:00.000Z',teams:[T('away','PHX','Phoenix','Suns'),T('home','HOU','Houston','Rockets')]};
      const q=o=>{ const s=pxSlipQs(o); return s==null?null:Object.fromEntries(new URLSearchParams(s)); };
      return {draw:q({kind:'moneyline',sport:'EPL',name:'Draw',team:'NEW',market:'',gameInfo:giS}), drawNoPre:pxNoPrefill({idx:901,book:'ProphetX',kind:'moneyline',sport:'EPL',name:'Draw',team:'NEW',market:'',gameInfo:giS,offeredRaw:'+250'}),
        socMl:q({kind:'moneyline',sport:'EPL',name:'Newcastle United',team:'NEW',market:'',gameInfo:giS}), socNoPre:pxNoPrefill({idx:902,book:'ProphetX',kind:'moneyline',sport:'EPL',name:'Newcastle United',team:'NEW',market:'Moneyline',gameInfo:giS,offeredRaw:'+120'}), socWhy:pxWhyNoQs({kind:'moneyline',sport:'EPL',name:'Newcastle United',team:'NEW',market:'Moneyline',gameInfo:giS}), nbaWhy:pxWhyNoQs({kind:'moneyline',sport:'NBA',name:'Houston Rockets',team:'HOU',market:'',gameInfo:giN}), drawWhy:pxWhyNoQs({kind:'moneyline',sport:'EPL',name:'Draw',team:'NEW',market:'',gameInfo:giS}), socSp:q({kind:'spread',sport:'EPL',name:'Newcastle United',team:'NEW',market:'-0.5',gameInfo:giS}), socTo:q({kind:'total',sport:'EPL',name:'Over',side:'O',market:'2.5',gameInfo:giS}),
        nbaMl:q({kind:'moneyline',sport:'NBA',name:'Houston Rockets',team:'HOU',market:'',gameInfo:giN}), nbaSp:q({kind:'spread',sport:'NBA',name:'Houston Rockets',team:'HOU',market:'-17.5',gameInfo:giN})}; });
    check('a Draw is never asked (its row carries the HOME team’s name: asking would put the home team’s bet in the ticket), and its card says ProphetX cannot prefill it', qs.draw===null && qs.drawNoPre===true, [qs.draw, qs.drawNoPre]);
    check('v5.148: a soccer moneyline is NOT asked at ProphetX (it lists a 2-way and a 3-way one, a card does not say which, and the wrong one is another bet), and its card says ProphetX cannot prefill it', qs.socMl===null && qs.socNoPre===true, [qs.socMl, qs.socNoPre]);
    check('v5.148: the reason is plain words about the two moneylines; an NBA moneyline has no such reason; v5.150: a Draw says its own reason (the app cannot look up a Draw there yet), not the two-moneylines one', /two moneylines for a soccer game \(a 2-way one and a 90-minute 3-way one\)/.test(qs.socWhy) && qs.nbaWhy==='' && /cannot look up a Draw there yet/.test(qs.drawWhy) && !/two moneylines/.test(qs.drawWhy), [qs.socWhy, qs.nbaWhy, qs.drawWhy]);
    check('the other bets are asked as before, and none says a way: a soccer spread and total, an NBA moneyline and spread', !!qs.socSp && !('way' in qs.socSp) && !!qs.socTo && !('way' in qs.socTo) && !!qs.nbaMl && !('way' in qs.nbaMl) && qs.nbaMl.team==='Houston Rockets' && qs.nbaMl.kind==='moneyline' && !!qs.nbaSp && !('way' in qs.nbaSp) && qs.nbaSp.line==='-17.5', [qs.socSp, qs.socTo, qs.nbaMl, qs.nbaSp]);
    check('no page errors (computer)', X.errs.length===0, X.errs.slice(0,3)); await X.ctx.close(); });
  await safe('phone', async()=>{ const X=await board(b,390,true);
    const ok=await tap(X,'ok');
    check('phone, found: the bar says "ProphetX slip is ready" and links ProphetX’s app link (OneLink) with the partner id, the Worker’s id and the odds', ok.had && ok.bar.shown && /ProphetX slip is ready/.test(ok.bar.text) && ok.bar.href==='https://prophetx.onelink.me/E5Yi/autofill?deep_link_value=addtobetslip&deep_link_sub1=ProphetX&deep_link_sub2='+STRIKE+'&deep_link_sub3=105' && ok.tabs===0, ok.bar);
    check('on a phone the link is a plain link (one tap hands it to the ProphetX app; a new tab would stay in the browser)', ok.bar.target===null, ok.bar.target);
    const why=await tap(X,'why'); check('phone, not found: the same bar with the reason, linking ProphetX’s home page', why.bar.shown && why.bar.text.indexOf(WHY)>=0 && why.bar.href==='https://www.prophetx.co/', why.bar);
    check('no page errors (phone)', X.errs.length===0, X.errs.slice(0,3)); await X.ctx.close(); });
  // the bar at the four widths (the longest message)
  for(const W of [390,1000,1280,1960]) await safe('width '+W, async()=>{ const X=await board(b,W,W<700); const r=await tap(X,'why'), B=r.bar, R=B.rect||{};
    check(W+' px: the bar is on screen, inside the window, with no sideways scroll and no cut text', B.shown && R.l>=0 && R.r<=B.vw && R.b<=B.vh && R.t>=0 && B.sw<=B.vw && B.clipped===false, {rect:R, vw:B.vw, vh:B.vh, sw:B.sw, clipped:B.clipped});
    if(W>=1000){ check(W+' px: on a wide screen it is not the whole width (900 px at most) and sits in the middle', R.w<=900 && Math.abs(R.l-(B.vw-R.r))<=2, R);
      check(W+' px: it sits above the bottom dock (the sources row and the tabs), not over its buttons', R.b<=B.dockTop, {bar:R.b, dockTop:B.dockTop}); }
    else check(W+' px: on a phone it keeps its 12 px margins', R.l===12 && B.vw-R.r===12, R);
    await X.ctx.close(); });
  await b.close(); const r=L.res(); console.log('\n'+r.pass+' passed, '+r.fail+' failed'); process.exit(r.fail?1:0); })();
