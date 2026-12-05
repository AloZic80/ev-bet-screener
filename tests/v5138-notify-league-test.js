// node tests/v5138-notify-league-test.js — v5.138: a browser notification for a pick names the league (NBA, NCAAB, NHL, NFL, NCAAF, MLB, ATP, WTA) next to the sport emoji.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); try{ const A=await openPractice(b,{html,width:1280,height:900,settleMs:1500}); const P=A.page;
  const out=await P.evaluate(()=>{ const o={}; ['NBA','NCAAB','NHL','NFL','NCAAF','MLB','ATP','WTA','nba','Soccer',''].forEach(s=>{ o[s||'(none)']=ntTitle({sport:s,market:'x',name:'y'},'BET: Board'); }); o.perfecta=ntTitle({sport:'NHL'},'◎ PERFECTA'); o.bodyUnchanged=ntBody({offeredProb:0.5,stake:2,book:'novig',sport:'NBA'},'Victor Eklund Over 0.5 Shots on Goal',true); return o; });
  const exp={NBA:'\u{1F3C0} NBA · BET: Board', NCAAB:'\u{1F3C0} NCAAB · BET: Board', NHL:'\u{1F3D2} NHL · BET: Board', NFL:'\u{1F3C8} NFL · BET: Board', NCAAF:'\u{1F3C8} NCAAF · BET: Board', MLB:'⚾ MLB · BET: Board', ATP:'\u{1F3BE} ATP · BET: Board', WTA:'\u{1F3BE} WTA · BET: Board', nba:'\u{1F3C0} NBA · BET: Board'};
  Object.keys(exp).forEach(k=>check(k+': the title carries the emoji and the league ('+exp[k]+')', out[k]===exp[k], out[k]));
  check('a sport that is not on the list keeps its emoji only (no invented code)', out.Soccer==='⚽ BET: Board' && out['(none)']==='BET: Board', [out.Soccer,out['(none)']]);
  check('the PERFECTA title ends with the same word as before', /^\u{1F3D2} NHL · ◎ PERFECTA$/u.test(out.perfecta), out.perfecta);
  check('the body is unchanged', /^Victor Eklund O 0\.5 SOG \(50%\)/.test(out.bodyUnchanged), out.bodyUnchanged);
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
