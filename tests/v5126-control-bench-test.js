// node tests/v5126-control-bench-test.js — v5.126: the Polymarket Bench table, the sport drop-downs (with a count), and the two short Cancel buttons.
const fs=require('fs'), path=require('path'); const s=fs.readFileSync(path.join(__dirname,'..','control.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,300))); };
const m=s.match(/var R=(\[\[.*?\]\]); var t=document\.getElementById\('pmbT'\)/); let R=[]; try{ R=JSON.parse(m[1]); }catch(e){}
check('the Bench table has its data (rows of sport, league, count, 1/0)', R.length>100 && R.every(r=>r.length===4&&(r[3]===0||r[3]===1)&&r[2]>0), R.length);
check('NBA, NHL and CBB are Active; a soccer league and Setka Cup are on the Bench', ['NBA','NHL','CBB'].every(n=>R.some(r=>r[1]===n&&r[3]===1)) && R.some(r=>r[0]==='Soccer'&&r[3]===0) && R.some(r=>/Setka/.test(r[1])&&r[3]===0), 0);
check('the Bench card is in Data and tools, a closed drop-down', /id="pane-other"[\s\S]*id="pmbCard"><details class="hf-d">/.test(s) && s.split('id="pmbCard"').length===2, 0);
check('the Autopilot sport group is a closed drop-down with a count (v5.168: the Hands-free one is gone)', /<details id="apSportsCard"[^>]*><summary>Sports <span[^>]*id="apSportsN"/.test(s) && !/hfSportsCard/.test(s) && !/<details[^>]*apSportsCard[^>]* open/.test(s), 0);
check('the next-day cancel says CANCEL NEXT, the today one says CANCEL (v5.168: the Autopilot only)', !s.includes('data-sys="handsfree"') && ['autopilot'].every(sy=>s.includes('data-sys="'+sy+'" data-act="disarmnext" title="Take back tomorrow\'s approval">CANCEL NEXT<') && s.includes('data-sys="'+sy+'" data-act="disarm" title="Take back today\'s Proceed">CANCEL<')), 0);
console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
