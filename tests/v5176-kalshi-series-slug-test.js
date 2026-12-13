// node tests/v5176-kalshi-series-slug-test.js [index.html] — v5.176: the Worker v3.205 adds seriesTitle to the Kalshi /live quote. A quote as the Worker sends it
// (its own page url with the slug "x", the market ticker, and seriesTitle "NBA Total") opens the owner's exact link: the series title gives Kalshi's slug, even when the Worker url says "x".
// Checked through kalshiPrefillFor (the 8-point, OK up to and side checks the cards use) and on the quote object the Compare step keeps (Object.assign copies every field).
// No code change in v5.176 for this (v5.175 built it): this pins it. Nothing is ordered.
const path=require('path'); const INDEX=path.join(__dirname,'..','index.html');
const { chromium } = require('playwright'); const fs=require('fs');
const html=fs.readFileSync(process.argv[2]||INDEX,'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,600))); };
(async()=>{ const b=await chromium.launch(); const ctx=await b.newContext({timezoneId:'America/Chicago', viewport:{width:1400,height:1000}});
  const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.route('**/*',r=>{ const u=r.request().url(); if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html}); if(/espn/.test(u)) return r.fulfill({contentType:'application/json',body:'{"events":[]}'}); return r.abort(); });
  await p.goto('http://app.test/'); await p.waitForTimeout(1500);
  const OWNER='https://kalshi.com/markets/kxnbatotal/nba-total/kxnbatotal-26dec12orlphi?op_market_ticker=KXNBATOTAL-26DEC12ORLPHI-213&op_order_side=yes';
  const R=await p.evaluate(()=>{ const t='KXNBATOTAL-26DEC12ORLPHI-213', w='https://kalshi.com/markets/kxnbatotal/x/kxnbatotal-26dec12orlphi';
    const q0={ok:true, src:'kalshi', price:0.52, bid:0.51, ask:0.52, title:'Over 212.5 points', ref:t, url:w, seriesTitle:'NBA Total', size:50};
    const q=Object.assign({}, q0, {_at:Date.now()});   /* as the Compare step keeps a quote */
    const r={book:'Kalshi', kind:'total', name:'ORL @ PHI', game:'ORL @ PHI', sport:'NBA', market:'212.5 Total', side:'O', offeredProb:0.52, fairProb:0.58, mktProb:0.56, stake:5};
    return { url:kalshiPrefillUrl(q,'yes'), urlAuto:kalshiPrefillUrl(q), forRow:kalshiPrefillFor(r, q, null), noTitle:kalshiPrefillUrl(Object.assign({}, q, {seriesTitle:undefined})), slug:kalshiSlugOf('NBA Total') }; });
  check('a Worker quote with seriesTitle "NBA Total" (and its own url with slug x) gives the owner’s exact link', R.url===OWNER && R.urlAuto===OWNER, R);
  check('the same through kalshiPrefillFor (the price passed the card checks)', R.forRow===OWNER, R);
  check('without seriesTitle the Worker’s own slug stays (x)', R.noTitle===OWNER.replace('/nba-total/','/x/'), R);
  check('the slug of "NBA Total" is nba-total', R.slug==='nba-total', R);
  check('no page errors', !errs.length, errs);
  console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail?1:0); })();
