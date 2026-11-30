// node tests/v5104-px-test.js — v5.104 (owner: the ProphetX test order won but was not in the Bet log): an order the app places at ProphetX goes into the Bet log when it fills, and its result comes from ProphetX's own order (settled, profit or loss).
const path=require('path'); const INDEX=path.join(__dirname,'..','index.html'); const { chromium } = require('playwright'); const fs=require('fs'); const html=fs.readFileSync(process.argv[2]||INDEX,'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,400))); };
let ORDERS=[]; const calls=[];
const route=r=>{ const u=r.request().url(), H={'access-control-allow-origin':'*','access-control-allow-headers':'*'}; if(u.startsWith('http://app.test/')) return r.fulfill({contentType:'text/html',body:html});
  if(/api\.0xbeta\.dev\/mine\/prophetx\?/.test(u)){ calls.push(r.request().method()+' '+u); return r.fulfill({contentType:'application/json',headers:H,body:JSON.stringify({orders:ORDERS,fills:[]})}); }
  if(/espn\.com/.test(u)) return r.fulfill({contentType:'application/json',body:'{"events":[]}'}); return r.abort(); };
(async()=>{ const b=await chromium.launch(); const ctx=await b.newContext({timezoneId:'America/Chicago',viewport:{width:1280,height:900}}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); await p.route('**/*',route);
  await p.goto('http://app.test/'); await p.waitForTimeout(1000);
  const ROW={name:'Martha Matoula', market:'Moneyline', kind:'moneyline', side:'', team:'Martha Matoula', sport:'TENNIS', game:'Felitsata Dorofeeva-Rybas @ Martha Matoula', book:'ProphetX', offeredRaw:'+118', offeredProb:0.4587, fairProb:0.52, mktProb:0.5, stake:1, stars:3, src:'api:test', apiKey:'px-1', gameInfo:{state:'pre',startISO:new Date(Date.now()+3600e3).toISOString(),timeCT:'',detail:'',teams:[]}};
  const r1=await p.evaluate(({ROW})=>{ const n0=logged.length; const a=pxLogOrder(ROW,{orderId:'partner_a',filled:1,price:118}), b2=pxLogOrder(ROW,{orderId:'partner_a',filled:1,price:118}); const x=logged[logged.length-1]; return {added:a, again:b2, grew:logged.length-n0, book:x.book, stake:x.stake, odds:x.odds, px:x.pxOrder, result:x.result||null, name:x.name}; }, {ROW});
  check('an order the Worker says filled is saved to the Bet log: ProphetX, $1, +118, the order id kept, open', r1.added===true && r1.grew===1 && r1.book==='ProphetX' && r1.stake===1 && r1.odds==='+118' && r1.px==='partner_a' && !r1.result && /Martha/.test(r1.name), r1);
  check('the same order id is never saved twice', r1.again===false, r1);
  const r2=await p.evaluate(()=>pxLogOrder(Object.assign({},{name:'x',market:'Moneyline',kind:'moneyline',team:'X',sport:'NBA',game:'A @ B',book:'ProphetX',offeredRaw:'-110',offeredProb:.52,fairProb:.55,stake:1,gameInfo:{state:'pre',startISO:new Date(Date.now()+3600e3).toISOString(),teams:[]}}),{filled:1,price:-110}));
  check('a reply with no order id logs nothing (never a guess)', r2===false, r2);
  await p.evaluate(()=>{ SY={on:true,key:'abc'}; }); ORDERS=[{id:'partner_a',status:'open',win:null,profit:null}];
  let n=await p.evaluate(()=>pxSettleSync()); let x=await p.evaluate(()=>{ const b=logged.find(q=>q.pxOrder==='partner_a'); return {result:b.result||null}; });
  check('an order ProphetX still shows open stays open', n===0 && !x.result, [n,x]);
  ORDERS=[{id:'partner_a',status:'settled',win:'profit',profit:1.18}]; n=await p.evaluate(()=>pxSettleSync());
  x=await p.evaluate(()=>{ const b=logged.find(q=>q.pxOrder==='partner_a'); return {result:b.result, by:b.gradedBy, src:b.resultSrc, paid:b.bookPaid, profit:betProfit(b)}; });
  check('settled with profit: the bet is Won, graded by the book (ProphetX), paid back $2.18, profit about +$1.18 (before fees)', n===1 && x.result==='win' && x.by==='book' && x.src==='ProphetX' && x.paid===2.18 && x.profit>1.0 && x.profit<=1.18, [n,x]);
  await p.evaluate(({ROW})=>{ pxLogOrder(Object.assign({},ROW,{apiKey:'px-2',name:'Loser Team',team:'Loser Team'}),{orderId:'partner_b',filled:1,price:118}); pxLogOrder(Object.assign({},ROW,{apiKey:'px-3',name:'Push Team',team:'Push Team'}),{orderId:'partner_c',filled:1,price:118}); pxLogOrder(Object.assign({},ROW,{apiKey:'px-4',name:'Weird Team',team:'Weird Team'}),{orderId:'partner_d',filled:1,price:118}); }, {ROW});
  ORDERS=[{id:'partner_b',status:'settled',win:'loss',profit:-1},{id:'partner_c',status:'settled',win:'push',profit:0},{id:'partner_d',status:'settled',win:'something_new',profit:0}]; n=await p.evaluate(()=>pxSettleSync());
  const R=await p.evaluate(()=>Object.fromEntries(logged.filter(q=>q.pxOrder).map(q=>[q.pxOrder,{r:q.result||null,pl:betProfit(q)}])));
  check('a loss is Lost (−$1), a push is Push, and a result word I do not know leaves the bet open for you', n===2 && R.partner_b.r==='loss' && R.partner_b.pl===-1 && R.partner_c.r==='push' && !R.partner_d.r, R);
  check('it only reads ProphetX orders (GET /mine/prophetx), never posts', calls.length>=3 && calls.every(c=>c.startsWith('GET')), calls);
  await p.evaluate(()=>{ SY={on:false,key:''}; }); const n2=await p.evaluate(()=>pxSettleSync()); check('with sync off it asks nothing', n2===0, n2);
  check('no page errors', errs.length===0, errs);
  await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
