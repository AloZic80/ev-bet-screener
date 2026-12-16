// node tests/v5179-load-age-test.js — v5.179 (audit GATE-11; owner 2026-12-15: "Make sure I'm betting only good bets").
// The Autopilot sends nothing whose chance was loaded more than 3 hours ago (owner 12/09: "yes, 3 hours"). A saved answer whose fetch time could not be read
// is marked priceAt 'unknown'; caLoadAt read that as "no price time" and fell back to the moment the row was put on the Board, so a chance of UNKNOWN age
// counted as loaded now. It now has no load time: the pick goes out without loadAt (the Worker holds such a pick) and Place it for me is not offered.
const fs=require('fs'), path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,500))); };
const m=html.match(/function caLoadAt\(r\)\{[^\n]*?rowSeenAt\(r\)\|\|0\); \}/);
if(!m){ check('caLoadAt is in index.html', false); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(1); }
let seen=0; const caLoadAt=new Function('rowSeenAt', m[0]+'; return caLoadAt;')(()=>seen);
const NOW=Date.parse('2026-12-15T18:00:00Z'), iso=ms=>new Date(ms).toISOString(), H=3600e3;
check('a row loaded now with a price fetched 2 hours ago counts from the fetch (the older of the two)', caLoadAt({loadedAt:iso(NOW), priceAt:iso(NOW-2*H)})===NOW-2*H);
check('a row loaded 1 hour ago whose price time is newer counts from the load', caLoadAt({loadedAt:iso(NOW-H), priceAt:iso(NOW)})===NOW-H);
check('a row with a load time and no price time counts from the load, as before', caLoadAt({loadedAt:iso(NOW-H)})===NOW-H);
check('a row with only a price time counts from it, as before', caLoadAt({priceAt:iso(NOW-H)})===NOW-H);
seen=NOW-5*60e3; check('a row with neither counts from when it was last seen, as before', caLoadAt({})===NOW-5*60e3); seen=0;
check('a saved answer of UNKNOWN age (priceAt "unknown") has no load time, even when the row was put on the Board just now', caLoadAt({loadedAt:iso(NOW), priceAt:'unknown'})===0, caLoadAt({loadedAt:iso(NOW), priceAt:'unknown'}));
seen=NOW; check('and it does not fall back to when the row was last seen', caLoadAt({priceAt:'unknown'})===0 && caLoadAt({loadedAt:iso(NOW), priceAt:'not a time'})===0); seen=0;
check('no row at all still gives 0', caLoadAt(null)===0 && caLoadAt(undefined)===0);
// what reads it
check('the pick list sends loadAt only when there is one (the Worker holds a pick without it)', /loadAt:caLoadAt\(r\)\|\|undefined/.test(html));
check('the old-price path needs a load time', /const la=caLoadAt\(r\); return !!la && Date\.now\(\)-la<=3\*3600e3;/.test(html));
check('Place it for me is offered only inside 3 hours of the load (no load time = not offered)', /plc=cmp && LIVE_BOOK\(r\.book\)==='novig' && Date\.now\(\)-caLoadAt\(r\)<=10800000/.test(html));
console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
