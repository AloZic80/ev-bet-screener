// v5.113: the plain verdict in the stake box is a label only (source checks + the page still parses)
const fs=require('fs'); const s=fs.readFileSync(__dirname+'/../index.html','utf8'); let pass=0, fail=0;
const check=(n,ok)=>{ console.log((ok?'PASS ':'FAIL ')+n); ok?pass++:fail++; };
check('the verdict has the three states', /'Place \$'\+st\.toFixed\(2\)/.test(s) && /Wait: refresh the price first/.test(s) && /Skip: price is above the most to pay/.test(s) && /Check the price: read /.test(s));
check('it is drawn inside the stake box', /vdH\+'<\/div>'\+/.test(s) || /:vdH\)\+'<\/div>'\+/.test(s)); // v5.172: the compact card hides only the green Place $X label next to the real Place it for me button; the verdict is still drawn in the stake box
check('it never reads the stake from anywhere but st (no decision changes)', !/r\.stake\s*=[^=][^;]*vdA/.test(s));
check('the projection tile says how far it is from the line', /with you':' against you'/.test(s));
check('the hit rate tile shows the season next to the last 15', /' · season '\+pct\(r\.seasonHit,0\)/.test(s));
check('the css block is versioned', /\/\* v5\.113 \(owner 2026-12-01\): a plain verdict/.test(s));
const m=[...s.matchAll(/<script>([\s\S]*?)<\/script>/g)]; let ok=true; try{ new Function(m.map(x=>x[1]).join('\n')); }catch(e){ ok=false; }
check('the page script still parses', ok);
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0);
