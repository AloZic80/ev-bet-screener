// node tests/v5137-outlier-snap-test.js — v5.137: a saved bet's snap carries outlierRule ('gap' | 'ev' | 'both' | null) and outlierCut {ev, gap} (the limits in force, as fractions),
// from the same two tests the board uses. Saved once with a NEW bet; nothing existing is rewritten. Facts only: no stake, floor or decision changes.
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
  check('static: the snap line carries outlierRule and outlierCut', /outlierRule:\(\(\)=>/.test(html) && /outlierCut:\(\(\)=>/.test(html));
  const b=await chromium.launch(); const errs=[];
  try{ const ctx=await b.newContext({viewport:{width:1280,height:900},timezoneId:'America/Chicago'}); await ctx.clock.install({time:new Date(NOW)}); await ctx.addInitScript(SEED,[ROWS]);
    const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(e.message)); await p.goto('file://'+path.join(__dirname,'..','index.html')); await p.waitForTimeout(1500);
    const o=await p.evaluate(()=>{ const base=lastRows.find(x=>x.apiKey==='ct'), save=logged.slice(), out={}; const one=(k,x)=>{ const n=logged.length; addToLog(Object.assign({},base,x,{stake:2.5, apiKey:'s'+k, name:'Snap '+k})); const L=logged[logged.length-1]; out[k]=logged.length>n&&L&&L.snap?{rule:L.snap.outlierRule, cut:L.snap.outlierCut, outlier:L.snap.outlier}:null; };
      one('gap',{outlier:true, net:0.05, fairProb:0.62, mktProb:0.50});   // gap 12 pts > 8, EV 5% < 15%
      one('ev',{outlier:true, net:0.2, fairProb:0.55, mktProb:0.54});    // EV 20% > 15%, gap 1 pt
      one('both',{outlier:true, net:0.2, fairProb:0.65, mktProb:0.50});
      one('none',{outlier:false, net:0.05, fairProb:0.55, mktProb:0.52});
      document.getElementById('swOutlier').value='12'; document.getElementById('swGap').value='6'; one('cut',{outlier:true, net:0.13, fairProb:0.55, mktProb:0.54});
      logged.length=0; save.forEach(x=>logged.push(x)); return out; });
    check('gap only: outlierRule gap, limits 0.15 and 0.08', o.gap && o.gap.rule==='gap' && o.gap.cut && o.gap.cut.ev===0.15 && o.gap.cut.gap===0.08, o.gap);
    check('EV only: outlierRule ev', o.ev && o.ev.rule==='ev', o.ev);
    check('both rules: outlierRule both', o.both && o.both.rule==='both', o.both);
    check('not an outlier: outlierRule null (the cut is still saved)', o.none && o.none.rule===null && o.none.outlier===false && o.none.cut && o.none.cut.ev===0.15, o.none);
    check('the limits in force are what is saved when you changed them (12% and 6 pts, as fractions)', o.cut && o.cut.rule==='ev' && o.cut.cut.ev===0.12 && o.cut.cut.gap===0.06, o.cut);
    check('no page errors', errs.length===0, errs);
  } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
