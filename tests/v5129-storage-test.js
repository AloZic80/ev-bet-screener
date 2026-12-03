// node tests/v5129-storage-test.js — v5.129 (owner 2026-12-03, "Storage used: 99% ... gradehistory 40%, board 34% ... how to fix this automatically?"): the grade history and the saved board are stored compressed once they are big (the same coder the bet log uses). Nothing is dropped; they read back exactly as saved.
const path=require('path'), fs=require('fs'); const { chromium } = require('playwright'); const { openPractice } = require('./practice-copy.js');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
(async()=>{ const b=await chromium.launch(); try{ const A=await openPractice(b,{html,width:1280,height:900,settleMs:2000}); const P=A.page;
  const g=await P.evaluate(()=>{ const big={}; for(let i=0;i<4000;i++){ big['2026-11-'+String(1+i%28).padStart(2,'0')+'|NBA|Player '+i+'|O 24.5 Points']={sport:'NBA',gross:0.55,won:i%2===0,cover:0.56,net:0.04,stars:3,mkt:0.52}; }
    const plain=JSON.stringify(big).length; gradeHistory=big; saveGradeHistory(); const raw=localStorage.getItem('mbev.gradehistory'); const back=loadGradeHistory();
    return {plain, rawLen:raw.length, z:raw.slice(0,3), same:JSON.stringify(back)===JSON.stringify(big), n:Object.keys(back).length}; });
  check('a big grade history is stored compressed (z1:) and much smaller', g.plain>400000 && g.z==='z1:' && g.rawLen<g.plain*0.5, g);
  check('it reads back exactly as saved (nothing dropped)', g.same && g.n===4000, g);
  const s=await P.evaluate(()=>{ const small={a:1}; gradeHistory=small; saveGradeHistory(); const raw=localStorage.getItem('mbev.gradehistory'); return {raw, back:JSON.stringify(loadGradeHistory())}; });
  check('a small one stays plain JSON', s.raw==='{"a":1}' && s.back==='{"a":1}', s);
  const bd=await P.evaluate(()=>{ const rows=[]; for(let i=0;i<3000;i++) rows.push({name:'Player '+i,sport:'NBA',market:'24.5 Points',side:'O',offeredProb:0.5,fairProb:0.55,book:'Novig',apiKey:'k'+i}); const orig=boardPayload; window.boardPayload=()=>({rows, savedAt:new Date().toISOString()}); autoSaveBoard(); window.boardPayload=orig;
    const raw=localStorage.getItem(BOARD_KEY), p=JSON.parse(lsPlain(BOARD_KEY)); return {z:raw.slice(0,3), rawLen:raw.length, n:p.rows.length, plain:JSON.stringify({rows}).length}; });
  check('a big saved board is stored compressed and reads back with all its rows', bd.z==='z1:' && bd.n===3000 && bd.rawLen<bd.plain*0.5, bd);
  check('the page reads the board and the grade history through lsPlain (no raw getItem left)', !/localStorage\.getItem\('mbev\.gradehistory'\)/.test(html) && !/localStorage\.getItem\(BOARD_KEY\)/.test(html) && !/syncLS\(BOARD_KEY\)\|\|'null'/.test(html), 0);
 } finally { await b.close(); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
