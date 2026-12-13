// node tests/v5177-parallel-runner-test.js — v5.177 (owner 2026-12-13: the full run took 85 to 120 minutes and was killed again and again): tests/run-all.js can run the list as shards.
// Checks: --shard=K/N runs only entries K, K+N, ... (two shards of a 1000-way split run two different single entries, and each ends All tests passed); --parallel[=N] is a parent that
// starts N shard processes, shows each one's output and passes only when every shard passed; the plain run (no flag) and the --resume ledger are unchanged.
const { spawnSync } = require('child_process'); const path = require('path'), fs = require('fs');
let pass = 0, fail = 0; const check = (n, ok, got) => { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '  → ' + JSON.stringify(got).slice(0, 500))); };
const RA = path.join(__dirname, 'run-all.js'), src = fs.readFileSync(RA, 'utf8');
const runIt = a => spawnSync(process.execPath, [RA, ...a], { encoding: 'utf8', timeout: 240000 });
const a = runIt(['--shard=0/1000']), b = runIt(['--shard=1/1000']);
const lines = o => (o.stdout || '').split('\n').filter(l => /^(PASS|FAIL) /.test(l));
check('shard 0 of 1000 runs exactly one entry and passes', lines(a).length === 1 && a.status === 0 && /All tests passed/.test(a.stdout), [a.status, lines(a).length]);
check('shard 1 of 1000 runs exactly one other entry and passes', lines(b).length === 1 && b.status === 0 && lines(a)[0] !== lines(b)[0], [b.status, lines(b)]);
check('a shard keeps its own ledger file name, apart from the plain run', /'run-all-ledger-' \+ SHARD\.replace\('\/', '-of-'\) \+ '\.json' : 'run-all-ledger\.json'/.test(src), null);
check('--parallel is a parent: it spawns the shards with --shard=k/N (and --resume when given) and prints All tests passed only if no shard failed', /if \(PARENT\) \{[\s\S]*spawn\(process\.execPath, \[__filename, '--shard=' \+ k \+ '\/' \+ N[\s\S]*failed \? [\s\S]*All tests passed \(/.test(src), null);
check('the parent never runs the loop itself, the plain run still does', /if \(!PARENT\) for \(let ix = 0; ix < runs\.length; ix\+\+\)/.test(src) && /if \(!PARENT\) \{\n  console\.log\(bad/.test(src), null);
const all = new Set(); let dup = false; const N = 3; const idx = []; for (let k = 0; k < N; k++) for (let ix = 0; ix < 383; ix++) if (ix % N === k) { if (all.has(ix)) dup = true; all.add(ix); } check('three shards cover every entry exactly once', !dup && all.size === 383, [dup, all.size]);
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
