// node tests/v5173-statmap-copy-test.js [index.html] — v5.173 (with Worker v3.203): ONE stat table for the app and the Worker.
// (1) index.html holds STAT_MAP between "/* STAT_MAP begin */" and "/* STAT_MAP end */", and its object literal is BYTE-FOR-BYTE the Worker's (src/statmap.js; Worker folder from
//     env WORKER_DIR, default /home/user/wt-w3203; when that file is absent the file comparison is skipped with a PASS-skip line); STAT_MAP_V and the period words are the Worker's too;
//     ALWAYS: the literal's sha256 equals the pin in tests/fixtures/statmap-sm2.sha256 (the Worker table at 93e359a, sm2), so a session without the Worker folder still checks it; a mismatch fails;
// (2) statCanon, statPeriod, statNested and statSame in the app give exactly the Worker's answers on every alias of every entry, in each sport, with and without period words, and odd input;
// (3) the app's own copy works by itself (a known stat has an id, a quarter is a period, an unknown text is null); (4) the page script still parses.
const path=require('path'), fs=require('fs');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
const WDIR=process.env.WORKER_DIR||'/home/user/wt-w3203', WFILE=path.join(WDIR,'src','statmap.js');
let pass=0, fail=0; const check=(n,ok,got)=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'  → '+JSON.stringify(got===undefined?null:got).slice(0,900))); };
const between=(s)=>{ const b=s.indexOf('/* STAT_MAP begin */'), e=s.indexOf('/* STAT_MAP end */'); if(b<0 || e<0 || e<b) return null; const m=s.slice(b+'/* STAT_MAP begin */'.length, e); const i=m.indexOf('{'), j=m.lastIndexOf('}'); return (i>=0 && j>i)?m.slice(i, j+1):null; };
(async()=>{ try{
  /* (4) parse */
  const re=/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g; let m, bad=[]; while((m=re.exec(html))){ try{ new Function(m[1]); }catch(e){ bad.push(e.message); } }
  check('(4) every page script parses', bad.length===0, bad);
  /* the app's block, run on its own */
  const a=html.indexOf('const STAT_MAP_V'), z=html.indexOf('/* v5.173 STAT_MAP block end */');
  check('(1) index.html has the stat table block (STAT_MAP_V, the two markers, the functions)', a>0 && z>a && between(html)!=null, {a, z});
  const APP=(a>0 && z>a)?new Function(html.slice(a, z)+'\nreturn {STAT_MAP_V, STAT_MAP, STAT_PERIODS, statCanon, statPeriod, statNested, statSame};')():null;
  /* (3) by itself */
  const ids=APP?Object.keys(APP.STAT_MAP):[]; const e0=ids.length?APP.STAT_MAP[ids[0]]:null;
  check('(3) the app copy: a known alias has its id, a quarter is a period, unknown text is null', !!APP && !!e0 && APP.statCanon(e0.sports[0], e0.aliases[0])===ids[0] && APP.statPeriod('1st Quarter '+e0.aliases[0])!=='full' && APP.statPeriod(e0.aliases[0])==='full' && APP.statCanon(e0.sports[0], 'Totally Unknown Stat')===null && APP.statCanon('', e0.aliases[0])===null, {ids:ids.length});
  /* (1) the pin: the app's literal must hash to the Worker table pinned in this repo (tests/fixtures/statmap-sm2.sha256), with or without the Worker folder */
  { const PIN=path.join(__dirname,'fixtures','statmap-sm2.sha256'); let pin=null; try{ pin=(fs.readFileSync(PIN,'utf8').match(/^[0-9a-f]{64}/)||[])[0]||null; }catch(e){ pin=null; }
    const al0=between(html), got=al0!=null?require('crypto').createHash('sha256').update(al0,'utf8').digest('hex'):null;
    check('(1) the STAT_MAP literal in index.html matches the pinned Worker table hash ('+(pin||'no pin file')+')', !!pin && got===pin, {pin, got}); }
  /* (1)+(2) against the Worker */
  if(!fs.existsSync(WFILE)){ console.log('PASS skip: the Worker file '+WFILE+' is not here, so the byte and behaviour comparison with the Worker is skipped (set WORKER_DIR to check it)'); pass++; }
  else {
    const W=fs.readFileSync(WFILE,'utf8'), wl=between(W), al=between(html);
    check('(1) the STAT_MAP object literal in index.html is byte-for-byte the Worker\'s', wl!=null && al===wl, {w:wl&&wl.length, a:al&&al.length, firstDiff:(()=>{ if(!wl||!al) return null; let i=0; while(i<wl.length && wl[i]===al[i]) i++; return i; })()});
    const WM=await import('data:text/javascript;charset=utf-8,'+encodeURIComponent(W));
    check('(1) STAT_MAP_V is the Worker\'s', APP && APP.STAT_MAP_V===WM.STAT_MAP_V, [APP&&APP.STAT_MAP_V, WM.STAT_MAP_V]);
    check('(1) the period words are the Worker\'s', APP && JSON.stringify(APP.STAT_PERIODS)===JSON.stringify(WM.STAT_PERIODS), null);
    const sports=new Set(['NFL','NBA','NHL','MLB','NCAAF','NCAAB','WNBA','TENNIS','', 'nba', ' Nfl ']); Object.values(WM.STAT_MAP).forEach(e=>e.sports.forEach(s=>sports.add(s)));
    const texts=new Set(['', null, undefined, 'Points', 'Pts+Rebs+Asts', 'Fantasy Points', 'PP Points', '1st Quarter Points', 'First Half Rebounds', 'Alt Points', 'Hits + Runs + RBIs', 'H+R+RBI', 'Shots on Goal', 'Totally Unknown Stat', 'Moneyline', 'Spread', 'Total', 'Rushing Yards (1H)', 'Pünkte', 42]);
    Object.values(WM.STAT_MAP).forEach(e=>e.aliases.forEach(al=>{ texts.add(al); texts.add(al.toUpperCase()); texts.add('1st Quarter '+al); texts.add(al+' (Alt)'); texts.add('First 5 Innings '+al); texts.add('Power Play '+al); texts.add(al.replace(/ /g,' + ')); }));
    WM.STAT_PERIODS.forEach(([p, ph])=>ph.forEach(x=>{ texts.add(x+' points'); texts.add('points '+x); }));
    let n=0; const diff=[];
    for(const t of texts){ const wp=WM.statPeriod(t), ap=APP.statPeriod(t); n++; if(wp!==ap) diff.push(['period', t, wp, ap]);
      for(const sp of sports){ const wc=WM.statCanon(sp, t), ac=APP.statCanon(sp, t); n++; if(wc!==ac) diff.push(['canon', sp, t, wc, ac]); } }
    const W_ids=Object.keys(WM.STAT_MAP).concat([null, '', 'nope']);
    for(const x of W_ids) for(const y of W_ids){ n+=2; if(WM.statNested(x,y)!==APP.statNested(x,y)) diff.push(['nested', x, y]); if(WM.statSame(x,y)!==APP.statSame(x,y)) diff.push(['same', x, y]); }
    check('(2) statCanon, statPeriod, statNested and statSame give the Worker\'s answers ('+n+' cases)', diff.length===0, diff.slice(0,10));
  }
}catch(e){ fail++; console.log('FAIL crashed: '+(e&&e.stack||e)); } console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0); })();
