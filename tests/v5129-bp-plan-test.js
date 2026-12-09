// node tests/v5129-bp-plan-test.js — v5.129: the BettingPros call plan card on the Control page (Other tab): windows, a hold-back number, Save and Clear, read from and saved to the Worker's /autoload/plan.
const fs=require('fs'), path=require('path'); const s=fs.readFileSync(path.join(__dirname,'..','control.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got).slice(0,300))); };
const pane=id=>{ const i=s.indexOf('id="'+id+'"'); const j=s.indexOf('class="tabpane"',i+10); return s.slice(i, j>0?j:s.length); };
check('the plan card sits in the Other tab, inside the Auto loads card', /id="bpPlan"/.test(pane('pane-other')) && pane('pane-other').indexOf('id="auCard"')<pane('pane-other').indexOf('id="bpPlan"'), 0);
check('three window rows with from and to times (8 AM-7 PM and 11 PM-3 AM filled in as the example)', (s.match(/class="bpf"/g)||[]).length===3 && /class="bpf" value="08:00"/.test(s) && /class="bpt" value="19:00"/.test(s) && /class="bpf" value="23:00"/.test(s) && /class="bpt" value="03:00"/.test(s), 0);
check('a hold-back box that starts at 10 and allows 0 to 40', /id="bpHold"[^>]*min="0"[^>]*max="40"[^>]*value="10"/.test(s), 0);
check('Save sends windows and hold to /autoload/plan; Clear sends {clear:true} after asking', /call\('\/autoload\/plan','POST',bpRead\(\)\)/.test(s) && /call\('\/autoload\/plan','POST',\{clear:true\}\)/.test(s) && /Clear the plan\?/.test(s), 0);
check('the card is filled from the Worker when the page opens (GET /autoload/plan)', /call\('\/autoload\/plan'\)/.test(s) && /try\{ bpLoad\(\); \}catch\(e\)\{\}/.test(s), 0);
check('a refused plan shows the Worker\'s own plain reason ("Not saved: ...")', /'Not saved: '\+r\.j\.error/.test(s), 0);
check('the card says the reset is 6 PM Chicago in winter (midnight UTC) and shows "about one every N minutes"', /midnight UTC/.test(s) && /about one every '\+/.test(s), 0);
check('a turn-taking choice (1, 2 or 3 BettingPros calls, then one Sportsbook API call; or never) is sent as ratio and defaults to 2', /id="bpRatio"/.test(s) && /option value="2" selected/.test(s) && /ratio:Number\(document\.getElementById\('bpRatio'\)\.value\)/.test(s), 0);
check('the page version says v5.166', /id="ctlVer"[^>]*>[^<]*v5\.166/.test(s) || /v5\.166/.test(s.slice(s.indexOf('id="ctlVer"'), s.indexOf('id="ctlVer"')+400)), 0);
console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
