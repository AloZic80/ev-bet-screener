// node tests/v595-her-numbers-test.js — v5.95 (owner 2026-11-30: "build it ALL"): stage 1, the screener shares your sizing settings and the picks La Contadora approved with the Worker (v3.108); nothing places an order and it fails quietly
const fs=require('fs'), path=require('path');
const L=require('./v527-jarvis-lib.js'); const {chromium,check,open,ev,safe}=L;
const idx=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'), ctl=fs.readFileSync(path.join(__dirname,'..','control.html'),'utf8');
const ver=(idx.match(/const SCREENER_VERSION='(v[\d.]+)'/)||[])[1];
check('control.html shows the same version as the screener', !!ver && new RegExp('id="ctlVer"[^>]*>'+ver.replace(/\./g,'\\.')+'<').test(ctl), ver);
check('saving Settings schedules the share, and the timer starts after the page has loaded', /try\{ caSettingsSoon\(\); \}catch\(e\)\{\}/.test(idx) && /setTimeout\(\(\)=>\{ caSettingsPush\(\); setInterval\(\(\)=>\{ caSettingsPush\(\); caPicksPush\(\); \}, 60000\); \}, 25000\)/.test(idx));
check('the share only reads the Board and the settings: it calls no order code', !/apSend|pxPlaceOrder|\/autobet\/prophetx/.test((idx.match(/function caPicksBody[\s\S]*?\ntry\{ setTimeout/)||[''])[0]));
(async()=>{ const b=await chromium.launch(); const X=await open(b,1280);
  await safe('bodies', async()=>{
    const o=await ev(X.p,()=>{ const sb=caSettingsBody(), k=Object.keys(sb); const r0=lastRows.find(r=>r&&r.name); return {sb, k, pb:caPicksBody(), n:(lastRows||[]).length, sy:typeof SY}; });
    check('the settings body carries the sizing numbers (bankroll, Kelly, smallest and largest bet) as numbers', typeof o.sb.bank==='number' && typeof o.sb.kelly==='number' && typeof o.sb.sMin==='number' && typeof o.sb.sMax==='number' && Array.isArray(o.sb.books), o.sb);
    check('every number in the settings body is inside the range the Worker accepts, so the share is not refused', (()=>{ const R={bank:[1,1e6],kelly:[0.01,1],shrink:[0,1],sMin:[0.5,1000],sMax:[0.5,1000],mWeight:[0,1],eMin:[0,0.5],eMax:[0,5],oMin:[-1e5,1e5],oMax:[-1e5,1e5],devig:[0,0.2],gameCapPct:[0,100],dayMaxPct:[0,100],dayMaxMevPct:[0,100]}; return Object.keys(R).every(k=>o.sb[k]>=R[k][0] && o.sb[k]<=R[k][1]); })(), o.sb);
    check('v5.100: every pick carries ap (true or false), ref and outcome; with Automatic sending off none is marked for the Worker', o.pb.picks.every(p=>typeof p.ap==='boolean' && typeof p.ref==='string' && typeof p.outcome==='string' && p.ap===false), o.pb.picks.slice(0,2));
    check('v5.100: ap needs Automatic sending, Novig, an allowed tab and sport, a start time and the Novig market and side', /ap=autoOn\(\) && LIVE_BOOK\(r\.book\)==='novig' && (?:!\/\^plb-\/\.test\(String\(r\.apiKey\|\|''\)\) && )?autoTabOk\(r\) && autoSportOk\(r\)/.test(idx) && /ap:!!\(\(ap && q && q\.ref && q\.outcome\) \|\| px\)/.test(idx), null);
    check('v5.101: the shared settings carry Automatic sending, the allowed tabs and the sports, in the form the Worker accepts', typeof o.sb.apAuto==='boolean' && Array.isArray(o.sb.apTabs) && o.sb.apTabs.every(x=>['boring','tranqui','safe','parejo','volado','dado','lucky','clair'].indexOf(x)>=0) && o.sb.apSports && typeof o.sb.apSports==='object', o.sb);
    check('v5.100: the picks body carries mine, the players you already bet (letters only), for the Worker', Array.isArray(o.pb.mine) && o.pb.mine.every(x=>/^[a-z]+$/.test(x)), o.pb.mine);
    check('the picks body is a list (possibly empty) of approved picks with the stake and the limit', Array.isArray(o.pb.picks) && o.pb.picks.every(p=>p.key && typeof p.stake==='number'), o.pb.picks.slice(0,2)); });
  await safe('no sync, no call', async()=>{
    const o=await ev(X.p,async()=>{ const calls=[]; const keep=window.fetch; window.fetch=(u)=>{ calls.push(String(u)); return Promise.resolve(new Response('{}')); }; const sy=SY; try{ SY=null; await caSettingsPush(); await caPicksPush(); }finally{ SY=sy; window.fetch=keep; } return calls.filter(u=>/\/ca\//.test(u)); });
    check('with no sync password set the screener makes no call to the Worker for this', o.length===0, o); });
  check('no page errors', X.errs.length===0, X.errs.slice(0,3));
  await b.close(); const r=L.res(); console.log('\n'+r.pass+' passed, '+r.fail+' failed'); process.exit(r.fail?1:0); })();
