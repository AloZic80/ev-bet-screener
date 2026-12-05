// node tests/v5137-outlier-look-test.js — v5.137 (owner 2026-12-05, outliers stay on the Board as hand-bet test cards): an outlier card (r.outlier) says
// "Not approved, by hand only · test bet" and its I bet this button is quiet grey (class out-hand), never the green "Place $" verdict. A normal card is unchanged.
// A label only: the stake, the order and the bet form are not touched (the TYPE THIS panel and the button order stay).
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
const NOW=Date.parse('2026-11-14T22:00:00Z'), H=3600e3, iso=ms=>new Date(ms).toISOString();
const T=(ha,abbr)=>({ha,id:abbr,abbr,name:abbr+' Team',loc:abbr,nick:'Team',logo:'',rec:'',color:'333333',alt:'ffffff'});
const ROWS=[{name:'Card Test',team:'PHX',game:'CHA @ PHX',matchup:'CHA @ PHX',side:'O',sport:'NBA',market:'2.5 Threes',kind:'prop',book:'DraftKings',offeredRaw:'+110',offeredProb:0.476,fairProb:0.55,fairRaw:'',mktProb:0.52,stars:3,evModel:'market',
  gameInfo:{state:'pre',startISO:iso(NOW+5*H),eventId:'g1',timeCT:'',detail:'',teams:[T('away','CHA'),T('home','PHX')]},src:'api:NBA:props',apiKey:'ct',loadedAt:iso(NOW-60e3)}];
const SEED=([R])=>{ try{ if(sessionStorage.getItem('s')) return; sessionStorage.setItem('s','1'); localStorage.clear(); localStorage.setItem('mbev.tbBooks','1');
  localStorage.setItem('mbev.cfg',JSON.stringify({books:'DraftKings,FanDuel,Novig',bank:'1000',cfgVer:3.03})); localStorage.setItem('mbev.board',JSON.stringify({v:1,savedAt:new Date().toISOString(),slate:'2026-11-14',rows:R})); }catch(e){} };
(async()=>{
  check('static: outHand and outHandHtml are hoisted function declarations', /\nfunction outHand\(r\)\{/.test(html) && /\nfunction outHandHtml\(r\)\{/.test(html));
  const b=await chromium.launch(); const errs=[];
  try{ const out={}; for(const w of [390,1280]){
    const ctx=await b.newContext({viewport:{width:w,height:900},timezoneId:'America/Chicago'}); await ctx.clock.install({time:new Date(NOW)}); await ctx.addInitScript(SEED,[ROWS]);
    const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(w+': '+e.message)); await p.goto('file://'+path.join(__dirname,'..','index.html')); await p.waitForTimeout(1500);
    out[w]=await p.evaluate(()=>{ const base=lastRows.find(x=>x.apiKey==='ct'), cfg=cfgRead(), host=document.createElement('div'); document.body.appendChild(host);
      const one=o=>{ const r=Object.assign({},base,o); host.innerHTML=placeCardHtml(r,cfg,{}); const b=host.querySelector('button.bet-btn'), g=host.querySelector('.sc-vd.good');
        return {stake:r.stake, label:/Not approved, by hand only · test bet/.test(host.textContent), place:/Place \$/.test(host.textContent), good:!!g, quietBtn:!!(b&&b.classList.contains('out-hand')), btnBg:b?getComputedStyle(b).backgroundColor:'', btnText:b?b.textContent:'', type:!!host.querySelector('.sc-kx,.sc-ticket,[class*="tkt"],.sc-act')}; };
      return {normal:one({outlier:false,stake:2.5}), outlier:one({outlier:true,stake:2.5}), outlierOld:one({outlier:true,stake:2.5,prior:null})}; });
    await ctx.close(); }
  for(const w of [390,1280]){ const o=out[w];
    check(w+'px (fails without the change): an outlier card has the label and no green "Place $" verdict', o.outlier.label && !o.outlier.place && !o.outlier.good, o.outlier);
    check(w+'px: its I bet this button is the quiet grey one (transparent), still labelled I bet this', o.outlier.quietBtn && o.outlier.btnBg==='rgba(0, 0, 0, 0)' && /I bet this/.test(o.outlier.btnText), o.outlier);
    check(w+'px: a normal card is unchanged (Place $ shown, no label, normal button)', !o.normal.label && !o.normal.quietBtn && o.normal.place, o.normal); }
  check('no page errors', errs.length===0, errs);
  } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
