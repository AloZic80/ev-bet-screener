// node tests/v5178-backup-button-test.js — v5.178 (owner 2026-12-13: "i dont see a Press download a backup now"): the Data health backup buttons look like real buttons,
// and a finished shard keeps its ledger (only the parent deletes the shard ledgers, and only when every shard passed).
const fs = require('fs'), path = require('path');
let pass = 0, fail = 0; const check = (n, ok, got) => { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '  → ' + JSON.stringify(got).slice(0, 400))); };
const s = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), ra = fs.readFileSync(path.join(__dirname, 'run-all.js'), 'utf8');
check('both Download buttons and the Restore button carry the button class', (s.match(/class="linkbtn dh-btn" id="dhDl"/g) || []).length === 2 && /class="linkbtn dh-btn" id="dhRs"/.test(s), null);
check('the button class has a border and a fill in a versioned CSS block', /v5\.178[^*]*\*\/\s*button\.linkbtn\.dh-btn\{[^}]*border:1px solid[^}]*/.test(s) && /button\.linkbtn\.dh-btn\{[^}]*background:/.test(s), null);
check('the button keeps a 32px touch height on phones through the linkbtn rule', /button\.linkbtn\{padding:4px 6px\}/.test(s) || /min-height:32px/.test(s), null);
check('a shard does not delete its own ledger when it ends clean', /resume && !bad && !SHARD\) try \{ fs\.unlinkSync\(ledgerFile\)/.test(ra), null);
check('the parent deletes every shard ledger only when no shard failed', /!failed && resume\) for \(let j = 0; j < N; j\+\+\) try \{ fs\.unlinkSync\(path\.join\(require\('os'\)\.tmpdir\(\), 'run-all-ledger-' \+ j \+ '-of-' \+ N/.test(ra), null);
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
