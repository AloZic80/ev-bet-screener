// v5.131 (owner 2026-12-03: "make the PAPER MONEY section a Drop Down"): Paper money is a closed <details> with the same content; the extra Novig % box warns when not 0.
const fs=require('fs'), path=require('path');
const s=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let f=0; function check(n,ok){ console.log((ok?'PASS ':'FAIL ')+n); if(!ok) f++; }
check('Paper money is a <details> drop down, closed by default (no "open" attribute)', /<details class="panel fold god-only" id="ppPanel"(?![^>]*\bopen\b)/.test(s));
check('its heading sits in the summary and its body (ppBody) is inside the details', /<summary><h2>📝 Paper money[\s\S]*?<\/summary>\s*<div id="ppBody">[\s\S]*?<\/details>/.test(s));
check('the Novig extra % note exists, is hidden by default and shows only when the box is not 0', /id="fNovigNote" hidden/.test(s) && /n\.hidden=!\(Math\.abs\(Number\(i\.value\)\|\|0\)>0\)/.test(s));
check('version is v5.162 in the three places', /<title>0xBeta Screener v5\.162<\/title>/.test(s) && /id="verTag">v5\.162</.test(s) && /SCREENER_VERSION='v5\.162'/.test(s));
console.log(f?'\n'+f+' failed':'\n4 passed, 0 failed'); process.exit(f?1:0);
