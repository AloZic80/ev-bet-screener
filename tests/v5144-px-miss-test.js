// node tests/v5144-px-miss-test.js [index.html] — v5.144: a ProphetX tap that cannot open a prefilled slip always says why on the card (before: silence when the card had nothing to send, or when the Worker answered with no reason or an error).
const L=require('./v527-jarvis-lib.js'); const {chromium,check,open,ev,safe}=L;
(async()=>{ const b=await chromium.launch(); const X=await open(b,1280);
  await safe('miss reasons', async()=>{
    let mode='noreason'; await X.p.route(/api\.0xbeta\.dev\/mine\/prophetx\/slip/,r=>{ const cors={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
      if(mode==='401') return r.fulfill({status:401,headers:cors,contentType:'application/json',body:JSON.stringify({error:'locked'})});
      if(mode==='why') return r.fulfill({headers:cors,contentType:'application/json',body:JSON.stringify({ok:false,why:'no ProphetX game with these two teams'})});
      r.fulfill({headers:cors,contentType:'application/json',body:JSON.stringify({ok:false})}); });
    const run=async(m,withGame)=>{ mode=m; return await ev(X.p,async(withGame)=>{ window.open=()=>({location:{}, focus(){}}); const T=(ha,abbr,loc,nick)=>({ha,abbr,loc,nick,name:loc+' '+nick}); const gi=withGame?{startISO:new Date(Date.now()+6*3600e3).toISOString(),teams:[T('away','UCLA','UCLA','Bruins'),T('home','GONZ','Gonzaga','Bulldogs')]}:null;
        const row={idx:777,book:'ProphetX',kind:'prop',name:'Braden Huff',market:'17.5 Points',side:'U',offeredRaw:'+108',stake:5,gameInfo:gi,game:'UCLA @ GONZ',apiKey:'k777'};
        lastRows=[row]; document.body.insertAdjacentHTML('beforeend','<div id="t777" class="pcard"><div data-idx="777"></div><span class="pp-open"><img class="blogo" id="img777" alt="ProphetX"></span></div>');
        document.getElementById('img777').click(); await new Promise(r=>setTimeout(r,700)); const t=(document.querySelector('#t777 .pp-open')||{}).textContent||''; document.getElementById('t777').remove(); return t; }, withGame); };
    const a=await run('noreason',true), c=await run('401',true), d=await run('why',true), e=await run('noreason',false);
    check('the Worker answered with no reason: the card says so', /ProphetX: the Worker answered with no reason/.test(a), a);
    check('the Worker answered HTTP 401: the card says the password is wrong or missing', /HTTP 401/.test(c) && /passphrase/.test(c), c);
    check('the Worker gave its own reason: that reason is shown', /no ProphetX game with these two teams/.test(d), d);
    check('a card with no game to send: the card says there is no game found for it', /no game found for it/.test(e), e); });
  check('no page errors', (X.errs||[]).length===0, (X.errs||[]).slice(0,3)); await b.close(); const r=L.res(); console.log('\n'+r.pass+' passed, '+r.fail+' failed'); process.exit(r.fail?1:0); })();
