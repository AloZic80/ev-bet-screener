// node tests/v589-moved-test.js [index.html] — v5.89 (audit part 3): a bet you hold at one line shows "Same bet, different line" on a row at another line even when the book words the stat differently ("74.5 Rec Yards" held, "75.5 Receiving Yards" on the board). Before, only an identical stat wording matched.
const L=require('./v527-jarvis-lib.js'); const {chromium,check,open,ev,safe}=L;
(async()=>{ const b=await chromium.launch(); const X=await open(b,1280);
  await safe('moved', async()=>{
    const out=await ev(X.p,()=>{ const r0=lastRows.find(r=>r && r.name && r.gameInfo && r.gameInfo.startISO); if(!r0) return {none:true}; const keep=JSON.parse(JSON.stringify(logged));
      const mk=(heldMarket)=>{ const r=Object.assign({}, r0, {kind:'prop', market:'75.5 Receiving Yards', side:'O', prior:false, waitOrder:false}); const Lg={id:'tm1', name:r.name, kind:'prop', market:heldMarket, side:'O', sport:r.sport, book:'Novig', stake:1, odds:'-110', offeredRaw:'-110', date:r.gameDay||ctDay(Date.parse(r.gameInfo.startISO)), start:r.gameInfo.startISO, game:r.game, gameInfo:r.gameInfo, team:r.team, result:null};
        logged.length=0; keep.forEach(x=>logged.push(x)); logged.push(Lg); const res=audit([r], cfgRead()); const a=Array.isArray(res)?res[0]:r; return {moved:!!(a&&a.moved||r.moved), flag:((a&&a.flags)||r.flags||[]).map(f=>f[1]).filter(t=>/different line/.test(t))}; };
      const o={same:mk('74.5 Receiving Yards'), other:mk('74.5 Rec Yards'), diff:mk('74.5 Rushing Yards')}; logged.length=0; keep.forEach(x=>logged.push(x)); return o; });
    check('the same stat in the same words at another line is flagged (it was before)', out.same && out.same.moved===true, out);
    check('the same stat in the book\'s other words ("Rec Yards" held, "Receiving Yards" on the board) is flagged too, with the note', out.other && out.other.moved===true && out.other.flag.length===1, out.other);
    check('a different stat (Rushing Yards held) is NOT flagged', out.diff && out.diff.moved===false, out.diff); });
  check('no page errors', X.errs.length===0, X.errs.slice(0,3));
  await b.close(); const r=L.res(); console.log('\n'+r.pass+' passed, '+r.fail+' failed'); process.exit(r.fail?1:0); })();
