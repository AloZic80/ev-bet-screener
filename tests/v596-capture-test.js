// node tests/v596-capture-test.js — v5.96 (owner 2026-11-30: "more data points" ... "items 1, 2"): data that cannot be recovered later is saved with each NEW bet (snap.cap: the system that placed it, minutes to kickoff, the price the board showed), and Reports can group by that system
const fs=require('fs'), path=require('path');
const L=require('./v527-jarvis-lib.js'); const {chromium,check,open,ev,safe}=L;
const idx=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'), ctl=fs.readFileSync(path.join(__dirname,'..','control.html'),'utf8');
const ver=(idx.match(/const SCREENER_VERSION='(v[\d.]+)'/)||[])[1];
check('control.html shows the same version as the screener', !!ver && new RegExp('id="ctlVer"[^>]*>'+ver.replace(/\./g,'\\.')+'<').test(ctl), ver);
check('a new bet saves snap.cap, and the old snap is never rewritten', /cap:capSnap\(r\),/.test(idx) && !/\.snap\.cap\s*=/.test(idx));
(async()=>{ const b=await chromium.launch(); const X=await open(b,1280);
  await safe('capSnap', async()=>{
    const o=await ev(X.p,()=>{ const iso=new Date(Date.now()+90*60000).toISOString(); const row={name:'Test Player', market:'Over 5.5 Points', side:'O', sport:'nba', offeredProb:0.5234, gameInfo:{startISO:iso}, actProb:0.58};
      const hand=capSnap(row), fill=capSnap(Object.assign({},row,{_fill:true})), k=pxKey(row); const as=autoSentGet(); as.keys[k]=Date.now(); localStorage.setItem('mbev.autoSent', JSON.stringify(as)); const auto=capSnap(row);
      const none=capSnap({name:'x'}); return {hand, fill, auto, none, bad:capSnap(null)}; });
    check('a bet placed from a card is tagged hand, with minutes to kickoff (about 90), the board price and its tab', o.hand.system==='hand' && Math.abs(o.hand.minToKick-90)<=1 && o.hand.sugPrice===0.5234 && o.hand.tab==='volado', o.hand);
    check('a book fill with no card is tagged fill', o.fill.system==='fill', o.fill);
    check('a pick the Autopilot sent today is tagged autopilot', o.auto.system==='autopilot', o.auto);
    check('a row with nothing to read gives empty fields, never a crash; null gives nothing', o.none && o.none.minToKick===null && o.none.sugPrice===null && (o.bad===undefined), o); });
  await safe('reports by system', async()=>{
    const o=await ev(X.p,()=>({a:rpGroupKey({snap:{cap:{system:'autopilot'}}},'sys'), f:rpGroupKey({snap:{cap:{system:'fill'}}},'sys'), h:rpGroupKey({snap:{cap:{system:'hand'}}},'sys'), u:rpGroupKey({snap:{}},'sys'), w:rpByWord('sys'), has:!!document.querySelector('#rpBy option[value="sys"]')}));
    check('Reports can group by the system that placed the bet; older bets are shown as untagged, never guessed', /Autopilot/.test(o.a) && /Book fill/.test(o.f) && /By hand/.test(o.h) && /Untagged \(saved before v5\.96\)/.test(o.u) && o.has && /System/.test(o.w), o); });
  check('no page errors', X.errs.length===0, X.errs.slice(0,3));
  await b.close(); const r=L.res(); console.log('\n'+r.pass+' passed, '+r.fail+' failed'); process.exit(r.fail?1:0); })();
