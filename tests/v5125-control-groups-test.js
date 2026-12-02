// node tests/v5125-control-groups-test.js — v5.125: the Control page is grouped by system: the Autopilot tab holds its own limits, Props that pass, ProphetX and Samson's log; the Hands-free tab holds Price sources and the Chance window; the old Other tab is "Data and tools".
const fs=require('fs'), path=require('path'); const s=fs.readFileSync(path.join(__dirname,'..','control.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,300))); };
const pane=id=>{ const i=s.indexOf('id="'+id+'"'); const j=s.indexOf('class="tabpane"',i+10); return s.slice(i, j>0?j:s.length); };
const has=(p,id)=>pane(p).includes('id="'+id+'"');
check('Autopilot tab: its own limits, Props that pass, ProphetX read only, Samson\'s log', ['apLACard','psCard','pxCard','samsonBox'].every(i=>has('pane-ap',i)), 0);
check('Hands-free tab: its own limits, Hands-free limits, Price sources, Chance window', ['apLCard','limCard','srcCard','cwCard'].every(i=>has('pane-hf',i)), 0);
check('the Autopilot box is not in the Hands-free card, and Per day / One bet are not in the Autopilot card', !pane('pane-hf').includes('id="apLApOrder"') && !pane('pane-ap').includes('id="apLDaily"'), 0);
check('the old Other tab is named "Data and tools" and still holds the data checks', /id="tab-other"[^>]*>Data and tools</.test(s) && has('pane-other','auCard') && has('pane-other','owlCard'), 0);
check('each moved card exists once', ['psCard','pxCard','samsonBox','srcCard','cwCard'].every(i=>s.split('id="'+i+'"').length===2), 0);
console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
