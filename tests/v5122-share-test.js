// node tests/v5122-share-test.js — v5.122 (the Worker's game-line screen needs these numbers; information only, nothing here places an order): the screener shares its fee and outlier settings (/ca/settings: fees for all 7 books in percent, swOutlier, swGap) and, with its approved picks (/ca/picks), the money its log counts per game day (dayUsed), each bet of the last days with team codes (mineGames) and each pick's source and team codes; a log save pushes within seconds.
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','index.html');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.goto(FILE); await p.waitForTimeout(900);
  const r=await p.evaluate(()=>{ const td=ctDay(Date.now());
    const mk=(i,o)=>Object.assign({id:'t'+i,date:td,name:'Knicks ML',sport:'NBA',market:'Moneyline',odds:'+110',book:'Kalshi',kind:'single',stake:10,game:'NYK @ BOS',start:null,snap:{at:new Date().toISOString()}},o);
    logged=[mk(1,{}), mk(2,{name:'Jaylen Brown Over 22.5 Pts',stake:5.5,book:'FanDuel',game:'NYK @ BOS'}), mk(3,{name:'Free bet',stake:7,free:true,game:'LAL @ DEN'})]; removedBets=[];
    const S=caSettingsBody(), P=caPicksBody(); return {S:{fees:S.fees, swOutlier:S.swOutlier, swGap:S.swGap, bank:S.bank}, dayUsed:P.dayUsed, mg:P.mineGames, td, keys:Object.keys(P)}; });
  check('settings share the fees for all 7 books as numbers (percent)', ['kalshi','prophet','poly','novig','fliff','fdp','book'].every(k=>typeof r.S.fees[k]==='number' && isFinite(r.S.fees[k])), r.S);
  check('settings share the outlier and gap settings as numbers (the defaults 15 and 8 when untouched)', r.S.swOutlier===15 && r.S.swGap===8, r.S);
  check('dayUsed is what the log counts as staked for that game day ($15.50; a free bet counts 0)', r.dayUsed && Math.abs(r.dayUsed[r.td]-15.5)<0.005, r.dayUsed);
  check('mineGames lists every bet of the last days with its team codes', Array.isArray(r.mg) && r.mg.length===3 && r.mg[0].teams.length===2 && r.mg[0].teams[1]==='BOS' && /^NY/.test(r.mg[0].teams[0]) && r.mg[2].teams.join(',')==='LAL,DEN' && /Knicks/.test(r.mg[0].name), r.mg);
  check('the picks body carries picks, mine, dayUsed and mineGames', ['picks','mine','dayUsed','mineGames'].every(k=>r.keys.includes(k)), r.keys);
  const src=await p.evaluate(()=>caPicksBody.toString());
  check('every pick carries its source and its team codes', /src:String\(r\.src/.test(src) && /teams:/.test(src), src.slice(0,80));
  const f=await p.evaluate(()=>{ window._pushed=0; const o=window.apFetch; window.SY=window.SY||{}; return typeof caPicksPush; });
  check('caPicksPush can be forced (a log save pushes within seconds)', f==='function' && /caPicksPush\(true\)/.test(await p.evaluate(()=>saveLog.toString())), f);
  check('no page errors', errs.length===0, errs); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0); })();
