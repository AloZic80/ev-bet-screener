# 0xBeta Screener: notes for Claude and other agents

> **The notes moved (owner, 2026-11-28: "i do want them private ... as long as i dont have to get the paid version of Github").** GitHub Pages serves this repo for free only while it is public, so the app stays public and the notes went to a private repo: **`AloZic80/ev-bet-notes`** (attach it to the session with `add_repo`, access `push`, then clone it). It holds `agent-notes/`, `memory/`, `HANDOFF.md` and the audit reports. Every path below that starts `agent-notes/`, `memory/` or `HANDOFF.md` means that repo. Only `agent-notes/dk-predictions-2026-11-22_import.json` stays here, because two tests read it. Write new reports, history lines and decision notes in the private repo, never in this one. Never put the owner's bet exports, backups or a key in this public repo.

## What this is
- A sports-betting screener in one file: `index.html` (HTML, CSS and JavaScript, about 11,700 lines).
  `phone.html` only frames `index.html` at phone width (Settings > Layout > Phone on a computer). There is no build step.
- Live at props.0xbeta.dev (see `CNAME`), served by GitHub Pages from `main`; merging a pull request is what deploys (about a minute).
  Claude Code may merge its own pull requests, but only after the owner says go. Before each merge ask plainly ("Publish v3.7x to props.0xbeta.dev now?")
  and quote the owner's answer in the report; "build" alone is not a go to publish (agreed 2026-11-04, Ref 2026-11-04-02).
  Owner, 2026-11-05: "Publish if they pass. Always publish if it passes." So for the app: when `node tests/run-all.js` ends
  "All tests passed", merge and publish without asking, and say so in the PR and the reply. Any failing test: do not publish, report it. The Worker (AloZic80/prop-bet-api, on GitHub since 2026-11-05) deploys itself: merging into its
  `main` runs `.github/workflows/deploy.yml` (route test, then `wrangler deploy`, token in the `CLOUDFARE_API_TOKEN` secret). Same rule: ask before merging.
- Who does what (`agent-notes/how-we-work_2026-11-03_v1.md`): Claude Code is the only one that changes the app's code
  (branch, tests, publish on the owner's go). The claude.ai Project's agent keeps the history, researches and writes specs;
  ChatGPT gives second opinions; the owner decides, deploys the Worker and carries notes. Code drafted elsewhere comes in
  as a note to merge and test, never as an upload over `main`.
  Handoff SOP (owner, 11/17: "make this a standard. SOP"): handoffs from Chat arrive in the private repo `AloZic80/claude-handoffs` (`inbox/`, once he creates it);
  a handoff is a proposal, not a go; Code replies in `done/`. Details: `agent-notes/sop-chat-to-code-handoff_2026-11-18_v1.md`.
- Crew names (owner, 2026-11-11: "Love it!"), used in agent labels and reports: El Jefe (Alonzo), El Juez (the test suite), El Capataz (Claude Code),
  El Consultor (ChatGPT), El Historiador (the Project's agent), Los Desconfiados (skeptic agents), Los Chismosos (reviewer agents), Los Chambeadores (worker agents),
  Las Karens (owner, 2026-11-13: "assign workers to just play the part of a customer ... Beta testers. Almost like Karens"; "so we add to the crew"): customer agents who use the live app
  like picky strangers (the newcomer, the phone-only one, the know-it-all bettor, and the professional bettor, a he: owner, "and add the Professional bettor too", "he's the pro") and list complaints worst first; they change nothing, the owner picks. They test the WHOLE app every time (owner, 2026-11-14: "make sure Karens get to
  see whole app, as they will check EVERYTHING works"): every bottom tab, every More ▾ item (Leagues, Parole, Moneylines), Settings, Reports,
  the Bet log and its calendar, + Add a bet, Paste, phone and computer; each one rated 1–5 stars, and a page that does not work is a 1-star review. Four is fine, no odd number needed for a tie (owner: "if Pro agrees
  with Karens, then we are good"): a complaint the Pro agrees with goes to the top of the list. The Pro can raise a complaint, never drop one
  (owner: "BUILD", 2026-11-13): one she disagrees with stays, marked "newcomer only" (the end game is people who may not know betting); one only she raises stays too.
  El Diseñador (owner, 2026-11-13: "okie"): a designer agent who starts after Las Karens' first list: one look everywhere, a clear order on each screen,
  mockups only (never the code); the owner picks one, El Capataz builds it. A real human designer for the logo and brand before any sale.
  Added by El Capataz on the owner's "Add what you feel we need" (2026-11-13): La Guardia, a security and privacy reviewer agent, read-only, run before any
  sale and after any change to keys, sync or the Worker (no key, passphrase or user email ever on screen, in a log, a URL or a file); and El Licenciado,
  a seat kept for a real lawyer (not an agent): legal advice is asked for before the app is offered to anyone else.
  La Chamba (the crew page, artifact c448ccbe-…): owner, 2026-11-14: "workers never texted me" … "fixx". At every step (each ~20 test files, each failure,
  each publish, each Karens report) update `world/state` AND post a crew message in #todos (and complaints in 🎥 Quejas); timestamps never in the future.
  Code word **"Frijolito"** (owner, 2026-11-11): show him the crew's first names from `agent-notes/crew-names_2026-11-11_v1.md` (Javiera's picks win).
- Owner (2026-11-05): "build without my other agent". No relay blocks or reports for the other agents unless the owner asks;
  keep the record in the PR description. Still ask plainly before each publish.
- Notes for the Project's agent or ChatGPT: the owner copy-pastes them into those chats. Always put the full text in the
  reply as one copy-paste block per note (say where it goes); the `agent-notes/` file is the record.
- Para ChatGiPiTiTi (owner, 2026-11-08: "every time I ask something or something is changed, I can download that MD so I can ask my ChatGPT ...
  name it Para ChatGiPiTiTi with version or date"): every build also gets `agent-notes/para-chatgipititi_<version>_<YYYY-MM-DD>.md`, a standalone
  note for ChatGPT (what the app is, what was asked, what was built, the numbers, a question to check), sent to the owner as a file with the reply.
- Reports: after each step, write one report in `agent-notes/` (`<topic>_<YYYY-MM-DD>_v<N>.md`, header with a `CC-` Ref, times in
  America/Chicago) and give it to the owner, who adds it to the claude.ai Project "Betting-for-Pros" (Project knowledge).
- Prices come through the owner's Cloudflare Worker (`API_BASE`; a separate repo, `~/prop-bet-api` on the owner's Mac,
  deployed with `npx wrangler deploy`). Scores, schedules and grading come from ESPN's public scoreboard (free, no key).
- Everything a user saves lives in their browser's localStorage under `mbev.*` keys (`mbev.log` bet log, `mbev.board`,
  `mbev.theme`, `mbev.layout`, ...), optionally synced to the Worker with a sync password.

## The end game (owner, 2026-11-07)
- For now a personal app for Alonzo and Augi. They love the math; keep replies about building, not advice.
- Later, possibly an app for other people who may not know sports or betting at all. They only need to know a bet has an
  **edge** (+EV): like flipping a coin at a price better than its true chance, many times. Any one bet can lose, and it is never
  always a profit, but over enough bets the math says it is. So every change should keep it simple to follow:
  find the edge (La Contadora), size the stake, say exactly what to type at the book (like the Kalshi strip), and track results
  honestly (only settled bets win or lose; the Scorecard's 1,000-bet test shows whether the edge is real or luck so far).
- Owner, 2026-11-14: "we are not selling them the product they want to buy (bet) we want to facilitate how they buy the product." The app is a buyer's tool
  (price checker and receipt book), not a seller: no pressure, urgency or hype; calm verbs ("Compare", "Place at …", "Log my bet"); the fair price, the best book,
  what to type and how fresh the price is come first; "skip / not worth it" is shown as plainly as a good price.
- Legal advice will be asked for before it is offered to anyone else.
- Dev mode (owner, 2026-11-17: "from now on, we are making my dev app. when we are ready after 1k or more, we change go reg mode"): labels and
  studies run live with no minimum sample, always showing the count; a label still never changes a decision or stake; Reports keeps its careful wording.
  After 1,000+ settled bets the owner decides when to switch to Regular mode (sample gates, as a paid version would have). No mode switch is built yet.
- Owner, 2026-11-16: "i want the AI as my companion. lots of the features we have will not go out as the app that we will charge FYI. this is mine personally."
  This app is his personal edition: the AI helper, scout, schedule and alerts are for him. A paid public version, if any, is a separate build
  that leaves personal features out; mark new personal-only features in `memory/decisions/personal-edition.md`.

## Data sources (behind the Worker unless noted)
| Source | Used for |
|---|---|
| BettingPros | The main board: player props and game lines, projections, cover %, consensus. 50 calls a day. |
| Pinnacle (pinnapi) | Sharp prices: the fair reference with the vig removed. |
| SportsGameOdds | Props and game lines from FanDuel, DraftKings, BetMGM, Caesars, ESPN Bet, Bovada and others. 2,500 games a month on the free plan. |
| Sportsbook API | Its own +EV picks, re-checked by the screener. 1 call per load. |
| The Odds API | Game lines only (moneyline, spreads, totals); exchanges double the cost. Credits. |
| OddsPapi | NFL game totals: Pinnacle no-vig next to Bovada. 1 call per game, monthly allowance. |
| Kalshi, Polymarket US, Novig | The owner's own fills and settlements (read-only): My books, settlement grading, live exchange prices. |
| ESPN (direct, no key) | Scores, live stats, schedules and automatic grading. |

## Working rules
- **A ChatGPT reply is a proposal, not a go** (owner, 2026-11-10: "don't just build after they respond. You should have questions and not until you both
  agree to build, is when it will be built"). When the owner pastes one: check it against the code, answer with questions and objections in a block he
  can paste back, and build nothing. Build only when Claude Code and ChatGPT agree on the exact scope and the owner says build.
- **Answer first** (owner, 2026-11-23: "I want you to first answer before you start to build, always answer with a yes, no, why, etc."):
  a question gets a plain answer (yes / no / why / what it would take) and nothing is built until he says build.
- Never push to `main`. Work on a feature branch and push that. Open a pull request only when the owner asks.
- Change only what was asked, found by exact text. Don't reformat, rename or reorder. Report anything else you notice instead of fixing it.
- Keep the file's style: long one-line records, a `// vX.YY:` comment on lines you change, and new CSS in a versioned block
  (`/* v3.54 ... */`) near the end of the first `<style>` instead of editing old rules.
- A version bump is exactly three places: `SCREENER_VERSION`, `<title>` and `#verTag`. Every change or addition bumps the version (owner, 2026-11-26: "A version bump happens Everytime a change is made ... It's the only way we can revert if something doesn't work or I don't like. So We always need THE VERSION TO CHANGE"). Tell him the new number in the reply.
- **Every publish gets a NEW version number, and the owner never has to ask for it** (owner, 2026-11-29: "i do want you to update version, but, it can be several changes. i dont need to tell you the bump the version."): bump it yourself, in the three places, every time something is published, and say the number in the reply. The next rule only says one number may cover several changes.
- **One version per publish, not per change** (owner, 2026-11-29: "Yes, batch them and update the rule. So, it can be a Take Notes and then Build, etc."; he saw that a number for every change meant a full test run, a pull request and a publish for each one). Several changes may go out under one version number. Each change is still its own commit inside the version, so one of them can be undone alone and the next number published. (owner, 2026-11-29, later the same day: "Didn't we say to add or put multiple changes in one build so we dont spend lots of time or tokens": a change that touches money does NOT need a version of its own. It goes in the batch like the others, as its own commit, so it can still be undone alone; it still gets its independent review before it is published.) Run the full test suite once per version, not once per change. The owner's reason for the old rule stays: every publish has a new number he can go back to.
- **Asks during a build are notes, automatically** (owner, 2026-11-29: "lets say i keep adding, and the previous build hasnt finished, so you automatically take the adding as notes. and when the next build is done and ready for next, you put everything i added for the next build, whether it was only 1 thing, or 10, etc."): while a build or a full test run is going, every new ask is queued, not built: answer it (yes, no, why) and add it to `memory/queue.md` in the private notes repo. When that build is published, the next build takes the WHOLE queue as one version with one full test run. Show him the queue when he asks.
- **DEFAULT IS TO KEEP BUILDING, NEVER RE-ASK** (owner, 2026-12-03: "You seem to ALWAYS forget"; "we agree we dont stop a build, unless it just started, but, if others arent then, we combine them. I thought that was agreed upon already and you had it hardcoded"): once a batch is agreed, or he says "build" about any item, everything he says afterwards joins the next version automatically. Do not stop a build that is running (queue the ask, answer it, build it in the next version). If the next build has not started, fold the new items into it. Money items go in as their own commit with the independent review. NEVER ask him to say "build" again for an agreed list. Only the words "take notes" (or "talk only") mean wait for "build"; that rule below applies only then. Still ask once, at the end, before merging a Worker change.
- **Take notes, then build** (owner, 2026-11-29): when he says "take notes", write down each ask in a short numbered list in the reply and in the private notes repo, answer each one (yes, no, why), and build nothing. He says "build" (or "build 1 and 3") and then the listed changes are built together as one version under the rule above.
- Grading and the 4-hour rule (`evOkFor`): a bet added by hand names its game (picked from the ESPN list, matched by exact
  start time, or typed with a chosen date) and is graded against it even when saved after kickoff. Board bets and exchange
  fills can't name their game, so they keep the rule: a game that started more than 4 hours before the bet was saved is ignored.
- No new external dependencies, CDNs or build tools.
- **Briefs for helper agents** (owner, 2026-11-25, from the prompting framework he shared): four parts: the job (the goal, not the steps), the why (who it is for, with the real numbers),
  the guardrails (the few limits that matter, each with its reason, in calm words), and done means (three to five checks it can run, pass or fail). Builders at medium effort,
  reviewers and the final check at high. Start each task with a one-line model and effort tip for the owner.
- **Save tokens** (owner, 2026-11-15: "save tokens with what we are doing"; "LETS CHOOSE SONNET instead of Haiku"): helper agents that read, list,
  measure or run tests use `model: 'sonnet'`; Opus only for the math, money, grading and the final review. Fewest agents that do the job (one skeptic
  where two add little); read files in parts (grep, offset/limit), never `index.html` whole; check with the tests before sending another reviewer.
  No prompts or data to services outside Anthropic (the ARMS guide's OpenRouter "Jev" router is out).

## Rules that hold in every session
- **The file:** much of the HTML is built inside single-quoted JavaScript strings. An apostrophe in that text ("it's") ends the string and breaks the
  whole app: write "it is", `’` or `\'`. A `//` comment in the middle of a long line comments out the rest of it: use `/* */` there.
- **Startup order:** code that a render can reach must be a function declaration (hoisted), never a `const` / `let` helper defined further down.
- **A saved bet:** `addToLog` copies a fixed list of fields; a new field on a row must be added there or it is dropped. Never rewrite a bet's `snap`.
  Never swallow a log save error. Never clear saved results to force a regrade: grade first, replace only when the new grade exists.
- **Already bet:** a bet the owner placed must never stay bettable on the board. When in doubt, mark it.
- **The math:** one conservative chance, `min(model, market + 0.35 × (model − market))`, and the EV it gives (`actNet`) drive every decision: the floor,
  "OK up to", the stake, the order, the score's Edge, the EV shown (v4.53), the highest Make price and the best book (v4.54). The model's own EV is a diagnostic. A label (ring, leg, band,
  score, signal) or a mode never changes a decision or a stake. The six ◎ checks are frozen. Do not change a floor, a threshold, a fee, Kelly or a cap
  without the owner's go in his own words; do not tune anything on the bets used to judge it; do not call a small sample evidence.
- **Books:** exchange integrations are read-only. Keys stay as Worker secrets. Never print the passphrase. The Worker is merged only on the owner's go.
- **Screens:** check every layout change at 390, 1000, 1280 and 1960 px. Counts on screen must match what is listed.
- **Words:** plain language for someone who may not know betting; say exactly what to type at the book.

## Where things are written down (all `memory/` paths are in the private repo `AloZic80/ev-bet-notes`)
| Need | Read |
|---|---|
| The current rule for something (formula, version, tests) | `memory/index.md`, then the one file it points to |
| How to change the math, the grading or matching, or how to release | the skill: `.claude/skills/betting-math`, `grading-and-matching`, `release-and-tests`; a Worker AI job or its answer form: `worker-ai-jobs` |
| Why a function is the way it is, version by version | `memory/history.md` (search by function name; do not read it whole) |
| The written math policy | `docs/EV-CALCULATOR.md` |
| Bugs that came back and the test that stops each | `memory/incidents/recurring-bugs.md` |
| What is confirmed about each book | `memory/platforms/books.md` |
| The periodic review that proposes changes (never makes them) | `memory/dream-review.md` |

Why the automation exists: `memory/conference-room.md` (private notes repo).

After a build: update the decision file it touched and add its line to `memory/history.md`. Keep this file short.

## Testing
`tests/README.md` has the details. Before pushing:

```bash
node tests/run-all.js
```

It must end with "All tests passed".
For layout or colour changes, also look at `node tests/a11y-report.js` and `node tests/table-width-report.js`.
