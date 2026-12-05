// node tests/v5142-px-props-test.js [index.html] — v5.142 (owner 2026-12-05: "build props at ProphetX"): a player prop is sent to the Worker (v3.165) as player, stat family, Over/Under and line;
// anything the Worker does not map is not sent; an automatic order only goes when ProphetX's own player id matched the exact name and the side. Fake Worker, no real API, no page errors.
const L=require('./v527-jarvis-lib.js'); const {chromium,check,open,ev,safe}=L;
(async()=>{ const b=await chromium.launch(); const X=await open(b,1280); const errs=X.errs||[]; if(!X.errs) X.p.on('pageerror',e=>errs.push(String(e)));
  await safe('prop qs', async()=>{
    const out=await ev(X.p,()=>{ const T=(ha,abbr,loc,nick)=>({ha,abbr,loc,nick,name:loc+' '+nick}); const gi={startISO:'2026-12-06T02:00:00.000Z',teams:[T('away','UCLA','UCLA','Bruins'),T('home','GONZ','Gonzaga','Bulldogs')]};
      const bet=(m,s,k)=>({kind:k||'prop', name:'Braden Huff', market:m, side:s, gameInfo:gi, start:gi.startISO});
      const q=x=>{ const r=pxSlipQs(x); return r?Object.fromEntries(new URLSearchParams(r)):null; };
      return {pts:q(bet('14.5 Points','O')), reb:q(bet('6.5 Rebounds','U')), pra:q(bet('30.5 Pts + Reb + Ast','O')), threes:q(bet('2.5 3-Pointers Made','O')),
        noSide:pxSlipQs(bet('14.5 Points','')), weird:pxSlipQs(bet('14.5 Dunks Of The Night','O')), noLine:pxSlipQs(bet('Points','O')), game:q({kind:'total', market:'150.5 Total', side:'O', gameInfo:gi, start:gi.startISO}), anyTd:pxSlipQs(bet('Anytime TD','O')), noGame:pxSlipQs({kind:'prop',name:'x',market:'14.5 Points',side:'O'})}; });
    check('points Over 14.5 → kind=prop, player, stat=pts, side O, line 14.5, both teams and the start', out.pts && out.pts.kind==='prop' && out.pts.player==='Braden Huff' && out.pts.stat==='pts' && out.pts.side==='O' && out.pts.line==='14.5' && out.pts.home==='Gonzaga Bulldogs' && out.pts.away==='UCLA Bruins' && out.pts.start==='2026-12-06T02:00:00.000Z', out.pts);
    check('rebounds Under keeps its side; PRA and 3-pointers use the families the Worker maps', out.reb && out.reb.stat==='reb' && out.reb.side==='U' && out.pra && out.pra.stat==='pra' && out.threes && out.threes.stat==='threes', out);
    check('no side, an unknown stat, no line, an anytime TD, or no game: nothing is sent (null)', out.noSide===null && out.weird===null && out.noLine===null && out.anyTd===null && out.noGame===null, out);
    check('a game total still builds the old query (no player, no stat)', out.game && out.game.kind==='total' && !out.game.player && !out.game.stat, out.game); });
  await safe('place', async()=>{
    const slips=[], posts=[]; let slip;
    await X.p.route(/api\.0xbeta\.dev\/mine\/prophetx\/slip/,r=>{ slips.push(r.request().url()); r.fulfill({contentType:'application/json',body:JSON.stringify(slip)}); });
    await X.p.route(/api\.0xbeta\.dev\/autobet/,r=>{ const q=r.request(); const cors={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST, GET, OPTIONS'}; if(q.method()==='OPTIONS') return r.fulfill({status:204,headers:cors}); posts.push(JSON.parse(q.postData()||'{}')); r.fulfill({status:200,headers:cors,contentType:'application/json',body:JSON.stringify({ok:true,placed:true,orderId:'O1',filled:1,price:-115})}); });
    X.p.on('dialog',d=>d.accept());
    const run=async(sj,auto)=>{ slip=sj; posts.length=0; return await ev(X.p,async(auto)=>{ const T=(ha,abbr,loc,nick)=>({ha,abbr,loc,nick,name:loc+' '+nick}); const gi={startISO:new Date(Date.now()+6*3600e3).toISOString(),teams:[T('away','UCLA','UCLA','Bruins'),T('home','GONZ','Gonzaga','Bulldogs')]};
        SY.on=true; SY.key='sk-test-key'; SY.dev='Test'; const r={idx:1,book:'ProphetX',kind:'prop',name:'Braden Huff',market:'14.5 Points',side:'O',offeredRaw:'-115',stake:5,gameInfo:gi,game:'UCLA @ GONZ',apiKey:'k1'};
        const say=m=>{}; const o=await pxPlaceOrder(r,'k1',say,null,auto); return {ok:!!(o&&o.ok), said:(o&&o.said)||'', reason:o&&o.j&&o.j.reason}; }, auto); };
    const good={ok:true,strikeId:'abc123',eventId:'555',event:'UCLA at Gonzaga',market:'Braden Huff Total Points',selection:'Over',player:'Braden Huff',viaPlayerId:true};
    let o=await run(good,true); check('automatic: matched by ProphetX player id, exact name, Over: one order is sent with the strike id and the exact limit -115', o.ok && posts.length===1 && posts[0].strikeId==='abc123' && posts[0].limit===-115, [o,posts]);
    o=await run(Object.assign({},good,{viaPlayerId:false}),true); check('automatic: matched by name only (no player id): nothing is sent', !o.ok && posts.length===0, [o,posts]);
    o=await run(Object.assign({},good,{player:'Other Guy'}),true); check('automatic: ProphetX matched a different player: nothing is sent', !o.ok && posts.length===0, [o,posts]);
    o=await run(Object.assign({},good,{selection:'Under'}),true); check('automatic: ProphetX matched the Under for an Over pick: nothing is sent', !o.ok && posts.length===0, [o,posts]);
    o=await run(Object.assign({},good,{player:'Other Guy'}),false); check('by hand: a different player is refused too', !o.ok && posts.length===0, [o,posts]);
    o=await run({ok:false,why:'ProphetX does not list player props for this game (yet)'},true); check('the Worker saying there is no prop: the reason is shown, nothing is sent', !o.ok && posts.length===0 && /does not list player props/.test(o.said), [o,posts]); });
  check('no page errors', errs.length===0, errs.slice(0,3)); await b.close(); const r=L.res(); console.log('\n'+r.pass+' passed, '+r.fail+' failed'); process.exit(r.fail?1:0); })();
