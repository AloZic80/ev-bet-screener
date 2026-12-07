// node tests/v5153-pm-match-test.js [index.html] — v5.153 (owner 2026-12-07: "Build Polymarket"): the pure pmap-pure block. pmMatch finds the Polymarket US market for a moneyline pick from the price the Worker
// already read there (/live): the same league, both teams of the game, the pick's team on the YES side (the first team in the slug), the game day. Any doubt = no market (fails closed): no price, no slug,
// a NO side, another team, another game, another day, a spread or a total, a Draw, a league Polymarket does not list. pmNoWorse: Polymarket is used only when its cost after its fee is no worse than Novig's after Novig's.
const path=require('path'), fs=require('fs');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,600))); };
const m=html.match(/\/\* pmap-pure:start[^\n]*\*\/\n([\s\S]*?)\/\* pmap-pure:end \*\//); check('the pmap-pure block is in index.html', !!m);
const { pmMatch, pmNoWorse, pmSlugParts, pmLeagueOf, pmDaysOf }=new Function(m[1]+'\nreturn {pmMatch, pmNoWorse, pmSlugParts, pmLeagueOf, pmDaysOf};')();
const P=o=>Object.assign({sport:'NBA', kind:'moneyline', team:'LAL', away:'LAL', home:'BOS', startISO:'2026-12-06T00:30:00Z'}, o||{});   /* 7:30 pm Eastern on Dec 5 = 00:30 UTC on Dec 6 */
const Q=o=>Object.assign({ok:true, src:'poly', price:0.46, ref:'aec-nba-lal-bos-2026-12-05', title:'Lakers vs. Celtics'}, o||{});
const r=pmMatch(P(), Q());
check('exact: the YES team of this game on its Eastern game day → the slug and the league', r.ok===true && r.pmSlug==='aec-nba-lal-bos-2026-12-05' && r.league==='nba', r);
check('the same game on its Eastern day matches; a game whose Eastern day is another day than the slug does not (UTC day no longer counts)', pmMatch(P({startISO:'2026-12-05T20:00:00Z'}), Q()).ok===true && pmMatch(P({startISO:'2026-12-06T14:00:00Z'}), Q()).ok===false && pmMatch(P({sport:'NHL',startISO:'2026-12-12T00:00Z'}), Q({ref:'aec-nhl-lal-bos-2026-12-12'})).ok===false, null);
check('baseball gets no pick (doubleheader or series)', pmMatch(P({sport:'MLB'}), Q({ref:'aec-mlb-lal-bos-2026-12-05'})).ok===false, null);
check('a team code alias the Worker uses (GS = gsw)', pmMatch(P({team:'GS', away:'GS', home:'BOS'}), Q({ref:'aec-nba-gsw-bos-2026-12-05'})).ok===true, null);
// no market -> no pick
check('no Polymarket answer → none', pmMatch(P(), null).ok===false, null);
check('the Worker found no market (ok false) → none', pmMatch(P(), Q({ok:false, note:'Polymarket: game not found'})).ok===false, null);
check('an answer from another book (src not poly) → none', pmMatch(P(), Q({src:'novig'})).ok===false, null);
check('no slug, or a slug with a capital, a space or a slash → none', [undefined,'','AEC-nba-lal-bos-2026-12-05','aec nba','aec/nba-lal-bos-2026-12-05'].every(x=>pmMatch(P(), Q({ref:x})).ok===false), null);
check('no price, or a price of 0 or 1 → none', [null,0,1,1.2,-0.1,'x'].every(x=>pmMatch(P(), Q({price:x})).ok===false), null);
// inexact team -> no pick
check('the pick is on the second team of the slug (the NO side) → none', pmMatch(P({team:'BOS'}), Q()).ok===false, pmMatch(P({team:'BOS'}), Q()));
check('the Worker answered a NO side ("NO · ...") → none, whatever the slug', pmMatch(P(), Q({title:'NO · Lakers vs. Celtics'})).ok===false, null);
check('the slug is another game (one team differs) → none', pmMatch(P(), Q({ref:'aec-nba-lal-nyk-2026-12-05'})).ok===false && pmMatch(P(), Q({ref:'aec-nba-mia-bos-2026-12-05'})).ok===false, null);
check('a team that is neither team of the game, no team, or the same code twice → none', pmMatch(P({team:'NYK'}), Q()).ok===false && pmMatch(P({team:''}), Q()).ok===false && pmMatch(P({away:'LAL', home:'LAL'}), Q({ref:'aec-nba-lal-lal-2026-12-05'})).ok===false, null);
// inexact time -> no pick
check('another day (the day before, the day after) → none', pmMatch(P(), Q({ref:'aec-nba-lal-bos-2026-12-04'})).ok===false && pmMatch(P(), Q({ref:'aec-nba-lal-bos-2026-12-07'})).ok===false, null);
check('no start time, or one that cannot be read → none', pmMatch(P({startISO:''}), Q()).ok===false && pmMatch(P({startISO:'soon'}), Q()).ok===false, null);
// other kinds and leagues
check('a spread, a total, a prop, or a Draw → none', ['spread','total','prop'].every(k=>pmMatch(P({kind:k}), Q()).ok===false) && pmMatch(P({draw:true}), Q()).ok===false, null);
check('a league Polymarket does not list here (soccer, tennis) → none; the slug of another league → none', pmMatch(P({sport:'EPL'}), Q()).ok===false && pmMatch(P({sport:'TENNIS'}), Q()).ok===false && pmMatch(P(), Q({ref:'aec-nfl-lal-bos-2026-12-05'})).ok===false, null);
check('a slug with anything after the day (a second game, a spread market) is not read → none', pmMatch(P(), Q({ref:'aec-nba-lal-bos-2026-12-05-2'})).ok===false && pmMatch(P(), Q({ref:'aec-nba-lal-bos-2026-12-05-spread-4pt5'})).ok===false, null);
check('the slug parts, the leagues the Worker reads, the two calendars', JSON.stringify(pmSlugParts('aec-nba-lal-bos-2026-12-05'))==='{"league":"nba","t1":"lal","t2":"bos","date":"2026-12-05"}' && pmLeagueOf('ncaab')==='cbb' && pmLeagueOf('EPL')===null && JSON.stringify(pmDaysOf('2026-12-06T00:30:00Z'))==='["2026-12-05"]', null);
check('a broken pick or answer never throws: none', pmMatch(null, Q()).ok===false && pmMatch(P(), 'x').ok===false && pmMatch({kind:'moneyline', sport:'NBA'}, Q()).ok===false, null);
// pmNoWorse: after both fees
const kal=p=>0.0695*(1-p), nov=p=>0.03*(1-p);
check('Polymarket cheaper after its fee → yes (0.44 + 6.95% x 0.56 vs Novig 0.47 + 3% x 0.53)', pmNoWorse(0.44, kal(0.44), 0.47, nov(0.47))===true, null);
check('the same raw price is worse at Polymarket (its fee is larger) → no', pmNoWorse(0.46, kal(0.46), 0.46, nov(0.46))===false, null);
check('the same cost after the fee → yes (no worse)', pmNoWorse(0.5, 0, 0.5, 0)===true, null);
check('a price or a fee that cannot be read → no', pmNoWorse(null,0,0.5,0)===false && pmNoWorse(0.5,NaN,0.5,0)===false && pmNoWorse(0.5,0,0,0)===false && pmNoWorse(0.5,-0.1,0.5,0)===false, null);
check('the cost order is the EV order: for a fair chance 0.55, the lower cost has the higher EV after the fee', (()=>{ const ev=(p,f)=>((0.55/p-1)-f)/(1+f); const a=[0.44,kal(0.44)], b=[0.47,nov(0.47)]; return pmNoWorse(a[0],a[1],b[0],b[1])===(ev(a[0],a[1])>=ev(b[0],b[1])); })(), null);
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0);
