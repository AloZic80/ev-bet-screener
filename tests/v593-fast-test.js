// node tests/v593-fast-test.js [index.html] — v5.93 (owner 2026-11-30, the fast group): the professional tab names (Set A) in the tab tooltips, the Unknown cover row explained, the plain-words sample line on top of Reports
const fs=require('fs'), path=require('path');
const L=require('./v527-jarvis-lib.js'); const {chromium,check,open,ev,safe}=L;
const idx=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'), ctl=fs.readFileSync(path.join(__dirname,'..','control.html'),'utf8');
const ver=(idx.match(/const SCREENER_VERSION='(v[\d.]+)'/)||[])[1];
check('control.html shows the same version as the screener', !!ver && new RegExp('id="ctlVer"[^>]*>'+ver.replace(/\./g,'\\.')+'<').test(ctl), ver);
check('the control page ticker is called PLACED and lists only placed bets (no shadow or refused entries)', /class="tk-l">PLACED</.test(ctl) && !/DECISIONS/.test(ctl) && /filter\(function\(r\)\{ return r&&String\(r\.result\|\|''\)==='placed'&&/.test(ctl) /* v5.168: the Autopilot orders */);
check('the Unknown cover row has no extra info mark (owner: PULL IT)', !/Bets saved without a cover figure/.test(idx));
(async()=>{ const b=await chromium.launch(); const X=await open(b,1280);
  await safe('tab names', async()=>{
    const o=await ev(X.p,()=>{ const out={}; ['boring','tranqui','safe','parejo','volado','dado','lucky','clair'].forEach(m=>{ const e=document.querySelector('#modeBar button[data-mode="'+m+'"]'); out[m]={title:e.title, text:e.textContent.replace(/\s+/g,' ').trim(), name:tabProName(m)}; }); return out; });
    const want={boring:'Heavy Favorite',tranqui:'Strong Favorite',safe:'Favorite',parejo:'Lean',volado:'Slight Lean',dado:"Pick'em",lucky:'Slight Underdog',clair:'Longshot'};
    check('the eight tabs carry the professional names (Set A) in their tooltips, in order from 75%\+ down to under 45%', Object.keys(want).every(m=>o[m].name===want[m] && o[m].title.indexOf(want[m]+' · ')===0), o);
    check('the tab faces still show only the percent (no names)', Object.keys(want).every(m=>!new RegExp(want[m].replace("'","\\'")).test(o[m].text) && /\d%|<45%/.test(o[m].text)), o); });
  await safe('reports line', async()=>{
    const o=await ev(X.p,()=>({five:rpPlain({w:3,l:2,p:0}), one:rpPlain({w:1,l:0,p:0}), many:rpPlain({w:80,l:60,p:0}), zero:rpPlain({w:0,l:0,p:0}), fifteen:rpPlain({w:9,l:6,p:0})}));
    check('the plain line says how many settled bets are in the view and how much to trust that', /In this view: 5 settled bets \(too few to rank\)/.test(o.five) && /In this view: 15 settled bets \(extremely preliminary\)/.test(o.fifteen) && /In this view: 1 settled bet \(too few to rank\)/.test(o.one) && /In this view: 140 settled bets\./.test(o.many) && /In this view: 0 settled bets/.test(o.zero), o);
    check('it never calls a small sample evidence and points to the 1,000-bet test', /1,000-bet test is the judge/.test(o.five) && /first look/.test(o.five), o.five); });
  check('no page errors', X.errs.length===0, X.errs.slice(0,3));
  await b.close(); const r=L.res(); console.log('\n'+r.pass+' passed, '+r.fail+' failed'); process.exit(r.fail?1:0); })();
