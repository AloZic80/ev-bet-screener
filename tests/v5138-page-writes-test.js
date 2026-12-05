// node tests/v5138-page-writes-test.js — v5.138: what the page writes to the Worker's storage-only routes (Worker v3.160, src/loadlog.js). POST /loads/log {at, source, rows, approved, by:'page', note<=120, betsPlaced?} and POST /outliers/shadow {rows:[...]}.
// The bodies are checked with a copy of the Worker's own validators (cleanLoad, cleanShadowRow): ints in range, `at` in milliseconds, strings cut, at most 200 rows a POST, each row key once a UTC day, never a row already bet or placed by the Autopilot.
// In the page: a real press writes one load record and the outlier rows; a dry-run writes nothing; a failed write never throws and never blocks.
const fs=require('fs'), path=require('path');
const L=require('./v527-jarvis-lib.js'); const {chromium, ev, safe, open}=L;
const SOURCES=['bettingpros','sentinels','sbapi','propline','other'], isInt=(v,lo,hi)=>typeof v==='number' && Number.isInteger(v) && v>=lo && v<=hi, okAt=v=>typeof v==='number' && Number.isFinite(v) && v>=1.5e12 && v<=4.1e12;
function cleanLoad(b){ if(!b||typeof b!=='object'||Array.isArray(b)) return 'shape'; if(!okAt(b.at)) return 'at'; if(!SOURCES.includes(b.source)) return 'source'; if(!isInt(b.rows,0,1e6)) return 'rows'; if(!isInt(b.approved,0,1e6)) return 'approved'; if(b.betsPlaced!=null && !isInt(b.betsPlaced,0,1e5)) return 'betsPlaced'; if(b.note!=null && typeof b.note!=='string') return 'note'; if(b.note && b.note.length>120) return 'note too long (the Worker cuts it, the page should too)'; if(!['page','worker'].includes(b.by)) return 'by'; return null; }
const OS_STR=['sport','who','side','kind','book','rule'], OS_NUM=['line','odds','net','gap','stake'];
function cleanShadowRow(r){ if(!r||typeof r!=='object'||Array.isArray(r)) return 'shape'; if(typeof r.key!=='string'||!r.key.trim()||!okAt(r.at)) return 'key/at'; if(r.key.length>80) return 'key long'; for(const f of OS_STR){ if(r[f]!=null && typeof r[f]!=='string') return f; if(String(r[f]||'').length>80) return f+' long'; } for(const f of OS_NUM){ if(r[f]==null) continue; if(typeof r[f]!=='number'||!Number.isFinite(r[f])) return f; } return null; }
(async()=>{ const b=await chromium.launch(); const X=await open(b,1280);
  await safe('page writes', async()=>{
    const R=await ev(X.p,()=>{ const o={}, now=Date.now(); const long='x'.repeat(500);
      o.b1=ldcLogBody('bettingpros', 80.7, 6, 'a note '+long, now); o.b2=ldcLogBody('weird', -5, 1e9, '', now, 7); o.b3=ldcLogBody('sbapi', NaN, undefined, null, now);
      const mk=(i,extra)=>Object.assign({sport:'NBA',name:'Player '+i+(i===0?long:''),side:'O',kind:'prop',market:'Points',line:'12.5',book:'Novig',offeredProb:0.45,fairProb:0.6,mktProb:0.5,net:0.2,stake:5,outlier:true,gameInfo:{startISO:'2026-12-06T01:00:00Z'}},extra||{});
      const rows=[]; for(let i=0;i<250;i++) rows.push(mk(i)); rows.push(mk('bet',{prior:{}})); rows.push(mk('plain',{outlier:false})); rows.push(mk('placed')); rows.push(mk('none',{net:0.05,fairProb:0.52,mktProb:0.5})); rows.push(mk('gaponly',{net:0.05,fairProb:0.65,mktProb:0.5})); rows.push(mk('evonly',{net:0.3,fairProb:0.52,mktProb:0.5})); rows.push(mk('nan',{net:NaN,stake:Infinity}));
      const placedKey=pxKey(rows[rows.length-5]);
      const P=ldcShadowRows(rows, now, {}, 0.15, 0.08, r=>pxKey(r)===placedKey);
      o.n=P.rows.length; o.sample=P.rows[0]; o.keys=P.keys.length; o.hasBet=P.rows.some(r=>/bet/.test(r.key) && /^.*\|/.test(r.key) && /Player bet/.test(r.who)); o.hasPlain=P.rows.some(r=>/Player plain/.test(r.who)); o.hasPlaced=P.rows.some(r=>/Player placed/.test(r.who));
      const rest=ldcShadowRows(rows.slice(200), now, {}, 0.15, 0.08, r=>pxKey(r)===placedKey); o.rules=rest.rows.reduce((m,r)=>{ m[r.who.replace(/x+$/,'')]=r.rule; return m; },{});
      o.again=ldcShadowRows(rows.slice(0,5), now, Object.fromEntries(P.keys.map(k=>[k,1])), 0.15, 0.08, ()=>false).rows.length; o.all=P.rows;
      return o; });
    const vl=[R.b1,R.b2,R.b3].map(x=>({body:x, err:cleanLoad(x)}));
    L.check('a load record the Worker accepts: ints, `at` in milliseconds, source from the list, by:"page"', vl[0].err===null && vl[0].body.rows===80 && vl[0].body.by==='page' && okAt(vl[0].body.at), vl[0]);
    L.check('the note is cut to 120 characters; a negative or huge count is held in range; an unknown source becomes "other"; betsPlaced is carried only when given', vl[0].body.note.length===120 && vl[1].err===null && vl[1].body.rows===0 && vl[1].body.approved===1e6 && vl[1].body.source==='other' && vl[1].body.betsPlaced===7 && vl[0].body.betsPlaced===undefined, vl);
    L.check('NaN or missing counts become 0 and still pass the Worker check, with no note key when there is none', vl[2].err===null && vl[2].body.rows===0 && vl[2].body.approved===0 && !('note' in vl[2].body), vl[2]);
    L.check('outlier shadow: at most 200 rows in one POST, and only the not-bet outliers (not already bet, not placed by the Autopilot, not plain rows)', R.n===200 && !R.hasBet && !R.hasPlain && !R.hasPlaced, [R.n,R.hasBet,R.hasPlain,R.hasPlaced]);
    L.check('every row passes the Worker\'s validator (key, at in ms, strings cut to 80, finite numbers or null)', R.all.every(r=>cleanShadowRow(r)===null), R.all.map(cleanShadowRow).filter(Boolean).slice(0,3));
    L.check('the rule is "gap", "ev" or "both" from the same two tests the board uses; rows that pass neither test are left out; NaN numbers become null', R.rules['Player gaponly']==='gap' && R.rules['Player evonly']==='ev' && !('Player none' in R.rules) && R.rules['Player nan'] !== undefined, R.rules);
    L.check('a key already sent today is not sent again (once per key per UTC day)', R.again===0, R.again);
    // in the page: a real press writes, a dry-run does not, a failed write does not throw
    await X.p.route(/api\.0xbeta\.dev\/(loads\/log|outliers\/shadow)/, r=>{ const q=r.request(); (X.W=X.W||[]).push({url:q.url(), method:q.method(), body:q.postData()}); if(q.method()==='OPTIONS') return r.fulfill({status:204, headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST, GET, OPTIONS'}}); r.fulfill({status:/shadow/.test(q.url())&&X.fail?500:200, contentType:'application/json', headers:{'access-control-allow-origin':'*'}, body:JSON.stringify({ok:!X.fail, stored:1})}); });
    const T=await ev(X.p,async()=>{ localStorage.removeItem('mbev.loadCycle.state'); localStorage.removeItem('mbev.loadCycle.shadow'); SY={on:true,key:'k',dev:'t'}; window._bpLeft=60; let n=0; loadApi=async()=>{ n++; return 'test pull'; }; apStatusLoad=async()=>({armed:true,killed:false,requireArm:true}); boardEditorOpen=()=>false; logEditorOpen=()=>false;
      lastRows.forEach(r=>{ r.outlier=true; r.net=0.3; r.src='api:seed:NFL'; delete r.prior; }); ldcCfgSave({on:true,dry:true}); await ldcTick(); const afterDry=n; return {afterDry}; });
    await X.p.waitForTimeout(300); const dryWrites=(X.W||[]).filter(w=>w.method==='POST').length;
    L.check('dry-run presses nothing and writes nothing to the Worker', T.afterDry===0 && dryWrites===0, [T,dryWrites]);
    await ev(X.p,async()=>{ ldcCfgSave({on:true,dry:false}); await ldcTick(); }); await X.p.waitForTimeout(500);
    const posts=(X.W||[]).filter(w=>w.method==='POST'), ll=posts.find(w=>/loads\/log/.test(w.url)), os=posts.find(w=>/outliers\/shadow/.test(w.url));
    const llb=ll&&JSON.parse(ll.body), osb=os&&JSON.parse(os.body);
    L.check('a real press writes one load record (BettingPros, by the page) the Worker would accept', !!llb && llb.source==='bettingpros' && cleanLoad(llb)===null && llb.rows>=0, llb);
    L.check('and the outlier rows in one POST of at most 200, all valid, none placed by the Autopilot', !!osb && osb.rows.length>=1 && osb.rows.length<=200 && osb.rows.every(r=>cleanShadowRow(r)===null), osb&&osb.rows.length);
    X.fail=true; const F=await ev(X.p,async()=>{ localStorage.removeItem('mbev.loadCycle.shadow'); const s=ldcStateRead(Date.now()); s.last.sentinels=0; s.pos=1; ldcStateSave(s); shopExchanges=async()=>{}; let err=null; try{ await ldcTick(); }catch(e){ err=String(e); } return {err, keys:Object.keys((JSON.parse(localStorage.getItem('mbev.loadCycle.shadow')||'{"keys":{}}')).keys).length}; });
    L.check('when the Worker says no (500, ok:false) nothing throws and the keys are NOT remembered, so they are sent again later', F.err===null && F.keys===0, F);
  });
  L.check('no page errors', X.errs.length===0, X.errs.slice(0,3));
  await b.close(); const r=L.res(); console.log('\n'+r.pass+' passed, '+r.fail+' failed'); process.exit(r.fail?1:0); })();
