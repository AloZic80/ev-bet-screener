// node tests/v5101-scorecard-test.js — v5.101: the Scorecard puts the closing-price boxes first (queue: CLV as the headline), and the Automatic sending label no longer says the tab must stay open.
const fs=require('fs'), path=require('path'); const idx=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n); };
const g=idx.indexOf("h+='<div class=\"sc-grid\">'+"), seg=idx.slice(g, g+6000), at=k=>seg.indexOf('<div class="k">'+k+'</div>');
check('the Scorecard boxes read Beat the close, Median CLV, Mean CLV, then Profit, ROI, Worst drawdown', g>0 && at('Beat the close')>0 && at('Beat the close')<at('Median CLV') && at('Median CLV')<at('Mean CLV') && at('Mean CLV')<at('Profit') && at('Profit')<at('ROI') && at('ROI')<at('Worst drawdown'));
check('no box was dropped: all six keys are present once', ['Beat the close','Median CLV','Mean CLV','Profit','ROI','Worst drawdown'].every(k=>seg.split('<div class="k">'+k+'</div>').length===2));
check('the Automatic sending label says the Worker keeps going after the tab has been open, with the daily Proceed', /id="apAuto"> Send approved Novig picks to the Worker automatically while it is armed today \(the Worker keeps going after this tab has been open; it also needs your Proceed each day\)/.test(idx) && !/this tab must stay open\)<\/label>\n  <label class="bar-check" style="margin-top:4px"><input type="checkbox" id="apAutoPx"/.test(idx));
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0);
