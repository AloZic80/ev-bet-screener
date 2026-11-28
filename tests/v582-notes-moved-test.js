// node tests/v582-notes-moved-test.js — v5.82 (owner 2026-11-28: "i do want them private ... as long as i dont have to get the paid version of Github"): the notes live in the private repo AloZic80/ev-bet-notes.
// GitHub Pages serves this repo for free only while it is public, so nothing but the one file two tests read may stay in agent-notes/, and no memory/ folder, HANDOFF.md, bet export or backup may come back.
const fs=require('fs'), path=require('path'); const R=path.join(__dirname,'..');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got))); };
const notes=fs.existsSync(path.join(R,'agent-notes'))?fs.readdirSync(path.join(R,'agent-notes')):[];
check('agent-notes/ holds only the one file two tests read', notes.length===1 && notes[0]==='dk-predictions-2026-11-22_import.json', notes);
check('no memory/ folder and no HANDOFF.md in the public repo', !fs.existsSync(path.join(R,'memory')) && !fs.existsSync(path.join(R,'HANDOFF.md')), null);
const bad=[]; (function walk(d){ for(const f of fs.readdirSync(d)){ if(f==='.git'||f==='node_modules') continue; const p=path.join(d,f), st=fs.statSync(p); if(st.isDirectory()) walk(p); else if(/(bets?[-_ ]?(export|import|master)|backup_|alonzo)/i.test(f) && !/^dk-predictions/.test(f) && !/^v\d+/.test(f) && !/\.js$/.test(f)) bad.push(path.relative(R,p)); } })(R);
check('no bet export or backup file of the owner anywhere in the public repo', bad.length===0, bad);
const cm=fs.readFileSync(path.join(R,'CLAUDE.md'),'utf8'); check('CLAUDE.md says where the notes went (the private repo) and never to put bet data here', /AloZic80\/ev-bet-notes/.test(cm) && /Never put the owner's bet exports/.test(cm), null);
console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
