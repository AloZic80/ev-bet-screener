// node tests/v594-approve-tomorrow-test.js — v5.94 (owner 2026-11-30: "The approve Daily Button. YES."): the control page's Approve tomorrow button for each system (needs Worker v3.106), the TODAY | headings, and the page heading that names both systems
const fs=require('fs'), path=require('path');
const L=require('./v527-jarvis-lib.js'); const {check}=L;
const ctl=fs.readFileSync(path.join(__dirname,'..','control.html'),'utf8'), idx=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const ver=(idx.match(/const SCREENER_VERSION='(v[\d.]+)'/)||[])[1];
check('control.html shows the same version as the screener', !!ver && new RegExp('id="ctlVer"[^>]*>'+ver.replace(/\./g,'\\.')+'<').test(ctl), ver);
['autopilot'].forEach(sy=>{   /* v5.168: the Hands-free card is removed */
  check(sy+': an Approve tomorrow button and a Take back button, each tied to its own system', new RegExp('data-sys="'+sy+'" data-act="armnext">NEXT DAY<').test(ctl) && new RegExp('data-sys="'+sy+'" data-act="disarmnext" title="Take back tomorrow\'s approval">CANCEL NEXT<').test(ctl)); });
check('Approve tomorrow asks first, says from 4 AM until midnight, and sends only {system, armTomorrow:true}', /if\(act==='armnext'\) return act2\('Approve tomorrow for '\+name,'\/autobet\/system',\{system:sys,armTomorrow:true\},'Approve tomorrow for the '/.test(ctl) && /from 4 AM Central tomorrow until midnight/.test(ctl));
check('Take back sends only {system, armTomorrow:false} and needs no question', /if\(act==='disarmnext'\) return act2\('Take back the approval for tomorrow for '\+name,'\/autobet\/system',\{system:sys,armTomorrow:false\}\);/.test(ctl));
check('on an older Worker (no armedTomorrow in its answer) the two buttons are hidden', /has=\('armedTomorrow' in x\)/.test(ctl) && /vis\('armnext',has&&!x\.armedTomorrow\)/.test(ctl));
check('the page shows the Worker version from its status answer, or says it is older than v3.107', /id="wkVer"/.test(ctl) && /S\.version\?'Worker '\+S\.version:'Worker: older than v3\.107'/.test(ctl));
{ const m=ctl.match(/function whyOf\(o\)\{.*\}\n/); const fn=m?new Function('HF','hfPct','hfRetiredTxt','return ('+m[0].replace(/^function whyOf/,'function')+')')(  {log:[{marketId:'m1',outcomeId:'o1',fair:0.34,price:0.32,net:0.058,result:'placed'}]}, x=>x==null?'–':(x*100).toFixed(1)+'%', ()=>'Hands-free (retired)' /* v5.172: the page's one label */):null;
  check('v5.168: an old Hands-free order (key hf:...) says plainly it is an old Hands-free pick', !!fn && /^Why: a Hands-free \(retired\) pick/.test(fn({key:'hf:m1:o1'})) /* v5.172: the retired label */, fn&&fn({key:'hf:m1:o1'}));
  check('an Autopilot order says La Contadora approved it on the Board; no key, no line', !!fn && /La Contadora approved it on the Board/.test(fn({key:'k:abc'})) && fn({})===''); }
check('the PLACED ticker shows the time of each bet, and the Armed tile says until midnight Central (owner: "it dont say time")', /return \(r\.t\?clockD\(r\.t\)\+' ':''\)/.test(ctl) && /'until 11:59 PM'/.test(ctl) && /Armed until 11:59 PM/.test(ctl));
check('the page shows when each Proceed was pressed and a Her numbers card from the Worker (settings and approved picks)', /id="caCard"/.test(ctl) && /call\('\/ca\/settings'\)/.test(ctl) && /call\('\/ca\/picks'\)/.test(ctl));
check('the page heading names the Autopilot (v5.168: no Hands-free) and each card starts with TODAY |', /<h1>Autopilot <span/.test(ctl) && !/<h1>[^<]*Hands-free/.test(ctl) && /<h3>TODAY \| Autopilot /.test(ctl) && /<h3>TODAY \| By hand /.test(ctl) && !/<h3>TODAY \| Hands-free /.test(ctl));
check('the Autopilot looks at a pick only if autoTabOk is true, for Novig and for ProphetX', /LIVE_BOOK\(r\.book\)==='novig' && (?:!\/\^plb-\/\.test\(String\(r\.apiKey\|\|''\)\) && )?(?:!tnRow\(r\) (?:\/\*[^*]*\*\/ )?&& )?autoTabOk\(r\) && autoSportOk\(r\) && !sent\.keys/.test(idx) && /prophetx\/i\.test\(String\(x\.book\|\|''\)\) && (?:!\/\^plb-\/\.test\(String\(x\.apiKey\|\|''\)\) && )?autoTabOk\(x\) && autoSportOk\(x\) && (?:!tnRow\(x\) (?:\/\*[^*]*\*\/ )?&& )?!sent\.keys/.test(idx));
(async()=>{ const {chromium,open,ev,safe}=L; const b=await chromium.launch(); const X=await open(b,1280);
  await safe('auto tabs', async()=>{
    const o=await ev(X.p,()=>{ const t=a=>autoTabOk({actProb:a}); return {boring:t(0.76), tranqui:t(0.72), safe:t(0.67), parejo:t(0.62), volado:t(0.57), dado:t(0.52), lucky:t(0.48), hail:t(0.30), none:autoTabOk({}), nul:autoTabOk(null), nan:t(NaN), edge75:t(0.75), edge50:t(0.50), tabs:autoTabs()}; });
    check('the five tabs (50% to under 75%) are allowed: 70–75%, 65–70%, 60–65%, 55–60%, 50–55%', o.tranqui===true && o.safe===true && o.parejo===true && o.volado===true && o.dado===true, o);
    check('75%\+ (75%\+), 45–50% (45 to 50%) and under 45% (under 45%) are never sent by the Autopilot; the edges are half-open (75% out, 50% in)', o.boring===false && o.lucky===false && o.hail===false && o.edge75===false && o.edge50===true, o);
    check('no chance saved, NaN or null fails closed (not sent)', o.none===false && o.nul===false && o.nan===false, o); });
  check('no page errors', X.errs.length===0, X.errs.slice(0,3));
  await b.close(); const r=L.res(); console.log('\n'+r.pass+' passed, '+r.fail+' failed'); process.exit(r.fail?1:0); })();
