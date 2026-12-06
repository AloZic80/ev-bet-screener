// node tests/v5148-px-guard-test.js — v5.148 (from the review of v5.146, pull request 256): since v5.146 the ProphetX ticket really fills (partner_id), and the ProphetX tap skipped the check every other exchange gets before a slip opens.
// Now the ticket opens only when the price the Worker read at ProphetX (1) is readable American odds, (2) is not above the pick's "OK up to" (a pick with a stake), and (3) is within the same guard as the other books (8 points) of the card's price.
// Any refusal: no tab, nothing sent to ProphetX, the reason in the slip bar. No new number: SLIP_GUARD and jvMax are the app's own. The REAL Board card is tapped; a fake Worker, no real API.
const L=require('./v527-jarvis-lib.js'); const {chromium,check,open,ev,safe}=L;
const NOW=Date.parse('2026-12-06T15:00:00Z'), iso=ms=>new Date(ms).toISOString();
const T=(ha,abbr,loc,nick)=>({ha,id:abbr,abbr,name:loc+' '+nick,loc,nick,logo:'',rec:'',color:'333333',alt:'ffffff'});
const GI={state:'pre',startISO:'2026-12-06T20:30:00.000Z',eventId:'401900',timeCT:'',detail:'',teams:[T('away','PHX','Phoenix','Suns'),T('home','HOU','Houston','Rockets')]};
const am=p=>p>=0.5?String(Math.round(-100*p/(1-p))):'+'+Math.round(100*(1-p)/p);
// the owner's card: Jabari Smith Jr. Over 1.5 Assists, ProphetX +105 (48.8%), Phoenix @ Houston
const ROW={name:'Jabari Smith Jr.',team:'HOU',game:'PHX @ HOU',matchup:'PHX @ HOU',side:'O',sport:'NBA',market:'1.5 Assists',kind:'prop',book:'ProphetX',offeredRaw:'+105',offeredProb:100/205,fairProb:0.545,fairRaw:am(0.545),mktProb:0.53,stars:4,evModel:'projection',projValue:2.1,gameInfo:GI,src:'api:seed:NBA',apiKey:'px1',loadedAt:iso(NOW-60e3)};
const STRIKE='987745a324ad87c638ef46e771e13882';
const ANS=odds=>({ok:true,strikeId:STRIKE,odds,event:'Phoenix Suns at Houston Rockets',eventId:'1704802391',market:'Jabari Smith Jr. Total Assists',selection:'over 1.5',player:'Jabari Smith Jr.',viaPlayerId:true,levels:3});
const IPHONE='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const INIT=phone=>'try{ '+(phone?'Object.defineProperty(navigator,"userAgent",{get:function(){ return '+JSON.stringify(IPHONE)+'; }}); ':'')+'localStorage.setItem("mbev.cfg",JSON.stringify({books:"Novig, Kalshi, ProphetX",bank:"500",cfgVer:3.03})); localStorage.setItem("mbev.board",JSON.stringify({v:1,savedAt:new Date().toISOString(),slate:"2026-12-06",rows:'+JSON.stringify([ROW])+'})); }catch(e){}';
async function board(b, W, phone){ const X=await open(b, W, {at:NOW, init:INIT(phone), ctxRoute:true}); const S={odds:105, asks:[], seen:[], pages:[]}; const cors={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
  await X.ctx.route(/api\.0xbeta\.dev\/mine\/prophetx\/slip/, r=>{ if(r.request().method()==='OPTIONS') return r.fulfill({status:204, headers:Object.assign({'access-control-allow-methods':'GET, OPTIONS'},cors)});
    S.asks.push(1); const a=ANS(S.odds); if(S.odds===undefined) delete a.odds; return r.fulfill({headers:cors, contentType:'application/json', body:JSON.stringify(a)}); });
  X.ctx.on('request', q=>{ if(/prophetx\.co|onelink\.me/.test(q.url())) S.seen.push(q.url()); }); X.ctx.on('page', pg=>S.pages.push(pg));
  await ev(X.p, ()=>{ const t=document.querySelector('#v-board button[data-mode="dado"]'); if(t) t.click(); }); await X.p.waitForTimeout(400);
  X.S=S; return X; }
// tap the price box of the real card with the Worker answering these odds, then say what happened
async function tap(X, odds){ const S=X.S; S.odds=odds; S.asks.length=0; S.seen.length=0; S.pages.length=0; await ev(X.p, ()=>{ const g=document.getElementById('slipGo'); if(g) g.remove(); });
  const had=await ev(X.p, ()=>{ const c=document.querySelector('#placeCards .pcard.sc-card'), box=c&&c.querySelector('.sc-price.book'); if(!box) return false; box.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true})); return true; });
  await X.p.waitForTimeout(900);
  const bar=await ev(X.p, ()=>{ const el=document.getElementById('slipGo'), a=el&&el.querySelector('.slip-go-a'), t=el&&el.querySelector('.slip-go-t'), r=el&&!el.hidden?el.getBoundingClientRect():null;
    return {shown:!!el&&!el.hidden&&getComputedStyle(el).display!=='none', text:el?el.innerText.replace(/\s+/g,' ').trim():'', href:a?a.getAttribute('href'):null, rect:r?{l:Math.round(r.left), r:Math.round(r.right), t:Math.round(r.top), b:Math.round(r.bottom)}:null, vw:innerWidth, vh:innerHeight, sw:document.documentElement.scrollWidth, clipped:t?t.scrollWidth>t.clientWidth+1:null}; });
  return {had, bar, asks:S.asks.length, seen:S.seen.slice(), tabs:S.pages.length, tabsOpen:S.pages.filter(pg=>!pg.isClosed()).length}; }
(async()=>{ const b=await chromium.launch();
  await safe('computer', async()=>{ const X=await board(b,1280,false);
    // the card's own numbers, read from the app (nothing is assumed here)
    const N=await ev(X.p, ()=>{ const r=(lastRows||[]).find(x=>/Jabari/.test(x.name||'')); return r?{stake:+r.stake||0, lim:jvMax(r), p0:toProb(r.offeredRaw), guard:SLIP_GUARD, pass:!!r.pass}:null; });
    check('the card is a pick with a stake, and its "OK up to" is above its own price of 48.8% (so the tests below mean something)', !!N && N.stake>0 && N.lim>N.p0 && Math.abs(N.p0-100/205)<1e-9 && N.guard===0.08, N);
    const lim=N?N.lim:0, limTxt=(lim*100).toFixed(1)+'%';
    // 1. the price ProphetX shows is the card's price: the ticket opens (as v5.146)
    const ok=await tap(X,105);
    check('same price as the card (+105): the ticket opens at ProphetX with the id, the partner id and the odds, and no warning shows', ok.had && ok.asks===1 && ok.tabs===1 && ok.seen.length===1 && ok.seen[0]==='https://www.prophetx.co/?action=addtobetslip&line_id='+STRIKE+'&line_ids='+STRIKE+'&partner_id=ProphetX&odds=105' && ok.bar.shown===false, {seen:ok.seen, bar:ok.bar.text});
    const better=await tap(X,125);
    check('a better price for him (+125, 44.4%, 4.3 points under the card): the ticket opens with those odds', better.seen.length===1 && /&odds=125$/.test(better.seen[0]) && better.bar.shown===false, {seen:better.seen, bar:better.bar.text});
    // 2. far from the card: another bet was matched, or the price ran
    const far=await tap(X,200);
    check('a price far from the card (+200 is 33.3%, the card says 48.8%: more than 8 points): NO ticket, no tab left open, nothing sent to ProphetX', far.asks===1 && far.seen.length===0 && far.tabsOpen===0, {seen:far.seen, open:far.tabsOpen});
    check('and the bar says both prices and to check the market, with a link to ProphetX’s home page only', far.bar.shown && /ProphetX slip is 33\.3%, the card says 48\.8% — not prefilled, check the market/.test(far.bar.text) && far.bar.href==='https://www.prophetx.co/', far.bar);
    // 3. above "OK up to" (within 8 points of the card, so only the limit refuses it)
    const overOdds=(()=>{ for(let o=-101;o>=-140;o--){ const p=(-o)/((-o)+100); if(p>lim+1e-9 && Math.abs(p-100/205)<=0.08) return o; } return null; })();
    check('there is a price above his limit of '+limTxt+' that is still within 8 points of the card (the limit alone must refuse it)', overOdds!=null, {lim, overOdds});
    const over=await tap(X,overOdds), pOver=overOdds!=null?((-overOdds)/((-overOdds)+100)*100).toFixed(1)+'%':'?';
    check('a price above his limit ('+overOdds+' is '+pOver+', the limit is '+limTxt+'): NO ticket, nothing sent to ProphetX', over.seen.length===0 && over.tabsOpen===0, {seen:over.seen, open:over.tabsOpen});
    check('and the bar says the price now, his limit, and that the slip was not opened', over.bar.shown && over.bar.text.indexOf('ProphetX price is now '+pOver+', above your limit '+limTxt+': slip not opened')>=0, over.bar.text);
    // 4. no readable price
    const none=await tap(X,null);
    check('the Worker found the bet but with no price: NO ticket (ProphetX fills a ticket only from a link with odds), and the bar says no price could be read', none.seen.length===0 && none.tabsOpen===0 && none.bar.shown && /no price could be read for this bet right now\. Not prefilled: find the bet at ProphetX yourself/.test(none.bar.text), {seen:none.seen, bar:none.bar.text});
    const missing=await tap(X,undefined);
    check('the same when the answer has no odds at all', missing.seen.length===0 && /no price could be read/.test(missing.bar.text), missing.bar.text);
    const dec=await tap(X,2.05);
    check('odds that are not American odds (2.05) are not read as a price: NO ticket', dec.seen.length===0 && /no price could be read/.test(dec.bar.text), dec.bar.text);
    // 5. the rule itself, at its edges (the function, with the app's own numbers)
    const F=await ev(X.p, ()=>{ const r=(lastRows||[]).find(x=>/Jabari/.test(x.name||'')), lim=jvMax(r), bet={odds:'+100'}, noStake=Object.assign({},r,{stake:0});
      const o={in:pxSlipGuard({odds:-138}, bet, null), out:pxSlipGuard({odds:-139}, bet, null), low:pxSlipGuard({odds:138}, bet, null), low2:pxSlipGuard({odds:139}, bet, null),
        str:pxSlipGuard({odds:'+105'}, {odds:'+105'}, r), noCard:pxSlipGuard({odds:105}, {}, null), noStake:pxSlipGuard({odds:-125}, {odds:'+105'}, noStake), withStake:pxSlipGuard({odds:-125}, {odds:'+105'}, r), logged:pxSlipGuard({odds:-125}, {odds:'+105'}, null),
        zero:pxSlipGuard({odds:0}, bet, null), small:pxSlipGuard({odds:50}, bet, null), nul:pxSlipGuard(null, bet, null), txt:pxSlipGuard({odds:'abc'}, bet, null), empty:pxSlipGuard({odds:''}, bet, null), lim, p125:125/225};
      return o; });
    check('the 8-point guard is the other books’ own, both ways: from a card at +100 (50%), -138 (57.98%) and +138 (42.02%) open, -139 (58.16%) and +139 (41.84%) do not', F.in==='' && F.low==='' && /ProphetX slip is 58\.2%, the card says 50\.0%/.test(F.out) && /ProphetX slip is 41\.8%, the card says 50\.0%/.test(F.low2), [F.in,F.out,F.low,F.low2]);
    check('odds as text ("+105") are read too; a bet with no price of its own (nothing to compare) is not refused for distance', F.str==='' && F.noCard==='', [F.str,F.noCard]);
    check('the limit refuses only a pick WITH a stake (as on the other books): the same price on a row with no stake, or on a logged bet, is not refused by the limit', F.p125>F.lim && /above your limit/.test(F.withStake) && F.noStake==='' && F.logged==='', [F.withStake,F.noStake,F.logged,F.lim]);
    check('0, 50, text, an empty value and no answer are never a price: no ticket', [F.zero,F.small,F.nul,F.txt,F.empty].every(x=>/no price could be read/.test(x)), [F.zero,F.small,F.nul,F.txt,F.empty]);
    check('no page errors (computer)', X.errs.length===0, X.errs.slice(0,3)); await X.ctx.close(); });
  await safe('phone', async()=>{ const X=await board(b,390,true);
    const ok=await tap(X,105);
    check('phone, same price: the bar says the slip is ready and links ProphetX’s app link with the odds', ok.bar.shown && /ProphetX slip is ready/.test(ok.bar.text) && ok.bar.href==='https://prophetx.onelink.me/E5Yi/autofill?deep_link_value=addtobetslip&deep_link_sub1=ProphetX&deep_link_sub2='+STRIKE+'&deep_link_sub3=105', ok.bar);
    const far=await tap(X,200), R=far.bar.rect||{};
    check('phone, a price far from the card: no app link, the bar gives the reason and links ProphetX’s home page', far.bar.shown && /ProphetX slip is 33\.3%, the card says 48\.8%/.test(far.bar.text) && far.bar.href==='https://www.prophetx.co/' && !/slip is ready/.test(far.bar.text), far.bar);
    check('390 px: that bar is on screen, inside the window, with no sideways scroll and no cut text', R.l>=0 && R.r<=far.bar.vw && R.b<=far.bar.vh && R.t>=0 && far.bar.sw<=far.bar.vw && far.bar.clipped===false, {rect:R, vw:far.bar.vw, sw:far.bar.sw, clipped:far.bar.clipped});
    check('no page errors (phone)', X.errs.length===0, X.errs.slice(0,3)); await X.ctx.close(); });
  for(const W of [1000,1960]) await safe('width '+W, async()=>{ const X=await board(b,W,false); const r=await tap(X,200), B=r.bar, R=B.rect||{};
    check(W+' px: the refusal bar is on screen, inside the window, with no sideways scroll and no cut text', B.shown && R.l>=0 && R.r<=B.vw && R.b<=B.vh && R.t>=0 && B.sw<=B.vw && B.clipped===false, {rect:R, vw:B.vw, sw:B.sw, clipped:B.clipped}); await X.ctx.close(); });
  await b.close(); const r=L.res(); console.log('\n'+r.pass+' passed, '+r.fail+' failed'); process.exit(r.fail?1:0); })();
