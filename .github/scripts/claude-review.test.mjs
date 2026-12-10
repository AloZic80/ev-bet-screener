// node .github/scripts/claude-review.test.mjs — the review robot script, with a fake fetch (no key, no network).
import { gate, trimDiff, worstCase, run, emptyWhy, DIFF_MAX, RUN_CAP_USD, MODEL, MAX_TOKENS } from "./claude-review.mjs";
let pass = 0, fail = 0; const check = (n, ok, got) => { ok ? pass++ : fail++; console.log((ok ? "PASS " : "FAIL ") + n + (ok ? "" : "  → " + JSON.stringify(got).slice(0, 400))); };
const ev = (head = "o/r", base = "o/r") => JSON.stringify({ pull_request: { number: 7, head: { repo: { full_name: head } }, base: { repo: { full_name: base } } } });
const f = (name, n) => "diff --git a/" + name + " b/" + name + "\n" + "+x".repeat(n) + "\n";
check("no key: quiet skip", gate(JSON.parse(ev()), {}).skip === "no key");
check("a fork's pull request is refused", gate(JSON.parse(ev("fork/r", "o/r")), { ANTHROPIC_API_KEY: "k" }).skip === "fork");
check("an own-branch pull request is accepted", gate(JSON.parse(ev()), { ANTHROPIC_API_KEY: "k" }).ok === true);
const big = f("README.md", 100000) + f("src/autobet.js", 30000) + f("docs/a.md", 100000);
const t = trimDiff(big); check("diff cut to 150 KB, money file first", t.text.length <= DIFF_MAX + 100 && t.cut && t.text.startsWith("diff --git a/src/autobet.js"), [t.text.length, t.text.slice(0, 40)]);
check("a 150 KB diff stays under the $1.50 run cap", worstCase(DIFF_MAX + 40000) < RUN_CAP_USD, worstCase(DIFF_MAX + 40000));
const calls = []; const fake = (anthropicOk = true, answer = null /* v5.149: another API answer */) => async (url, init = {}) => { calls.push({ url, init }); if (/pulls\/7$/.test(url)) return { ok: true, text: async () => f("src/ai.js", 50) }; if (/anthropic/.test(url)) return { ok: anthropicOk, status: anthropicOk ? 200 : 500, json: async () => (answer || { content: [{ type: "text", text: "Looks fine. sk-ant-abcdefghij1234\nVerdict: OK" }], usage: { input_tokens: 1000, output_tokens: 200 } }) }; return { ok: true, status: 201 }; };
const files = { "/e.json": ev(), "CLAUDE.md": "rules here" }; const rd = (p) => files[p] || "";
let r = await run({ ANTHROPIC_API_KEY: "KEY123456789", GITHUB_TOKEN: "t", GITHUB_REPOSITORY: "o/r", GITHUB_EVENT_PATH: "/e.json" }, fake(), rd);
const post = calls.find((c) => /comments$/.test(c.url)), ant = calls.find((c) => /anthropic/.test(c.url));
check("one comment posted, with the verdict, the footer, the key-looking text removed", r.posted && /Verdict: OK/.test(post.init.body) && /Generated with \[Claude Code\]/.test(post.init.body) && !/sk-ant-abcdefghij/.test(post.init.body), r);
check("the request: the strongest model, the rules and the diff, the key only in its header", JSON.parse(ant.init.body).model === MODEL && /rules here/.test(ant.init.body) && !ant.init.body.includes("KEY123456789") && ant.init.headers["x-api-key"] === "KEY123456789");
check("no review call is an approval, merge or push: only a comment endpoint is used", calls.filter((c) => /github\.com/.test(c.url)).every((c) => /pulls\/7$|issues\/7\/comments$/.test(c.url)));
calls.length = 0; r = await run({ GITHUB_EVENT_PATH: "/e.json", GITHUB_REPOSITORY: "o/r" }, fake(), rd);
check("without the secret nothing is fetched and nothing posted", !r.posted && calls.length === 0, r);
calls.length = 0; files["/e.json"] = ev("fork/r", "o/r"); r = await run({ ANTHROPIC_API_KEY: "k", GITHUB_EVENT_PATH: "/e.json", GITHUB_REPOSITORY: "o/r" }, fake(), rd);
check("a fork pull request: nothing fetched, nothing posted", !r.posted && calls.length === 0, r);
calls.length = 0; files["/e.json"] = ev(); r = await run({ ANTHROPIC_API_KEY: "k", GITHUB_TOKEN: "t", GITHUB_EVENT_PATH: "/e.json", GITHUB_REPOSITORY: "o/r" }, fake(false), rd);
check("an API error posts nothing", !r.posted && !calls.some((c) => /comments$/.test(c.url)), r);
// v5.149: an answer with no text says why (pull requests 257 and 258 logged a bare "empty answer")
check("the request leaves room to answer: max_tokens 16000, still under the run cap", MAX_TOKENS === 16000 && JSON.parse(ant.init.body).max_tokens === 16000 && worstCase(DIFF_MAX + 40000) < RUN_CAP_USD, [MAX_TOKENS, worstCase(DIFF_MAX + 40000)]);
const env = { ANTHROPIC_API_KEY: "k", GITHUB_TOKEN: "t", GITHUB_EVENT_PATH: "/e.json", GITHUB_REPOSITORY: "o/r" };
calls.length = 0; r = await run(env, fake(true, { stop_reason: "max_tokens", content: [{ type: "thinking", thinking: "" }], usage: { input_tokens: 30000, output_tokens: 16000 } }), rd);
check("cut while still thinking: nothing posted, the reason names the limit and the tokens used, the cost is kept", !r.posted && !calls.some((c) => /comments$/.test(c.url)) && r.why === "empty answer: cut at the 16000-token limit before any text (16000 tokens used, all of it thinking)" && Math.abs(r.cost - 0.22) < 0.001 /* 2026-12-10: Sonnet 5.5 prices (was 0.88 at Fable) */, r);
calls.length = 0; r = await run(env, fake(true, { stop_reason: "refusal", stop_details: { type: "refusal", category: "cyber", explanation: "x" }, content: [], usage: { input_tokens: 1000, output_tokens: 0 } }), rd);
check("declined by a safety check: nothing posted, the reason says so with its category", !r.posted && !calls.some((c) => /comments$/.test(c.url)) && r.why === "empty answer: declined by a safety check (cyber)", r);
check("an unknown empty answer keeps the old words, with the stop reason when there is one", emptyWhy({}) === "empty answer" && emptyWhy(null) === "empty answer" && emptyWhy({ stop_reason: "end_turn" }) === "empty answer (stop reason end_turn)" && emptyWhy({ stop_reason: "x\n<b>y" }) === "empty answer (stop reason xby)", [emptyWhy({}), emptyWhy({ stop_reason: "x\n<b>y" })]);
calls.length = 0; r = await run(env, fake(true, { stop_reason: "max_tokens", content: [{ type: "thinking", thinking: "" }, { type: "text", text: "1. A real finding" }], usage: { input_tokens: 1000, output_tokens: 16000 } }), rd);
{ const c = calls.find((x) => /comments$/.test(x.url)); check("text that was cut at the limit is still posted, and the comment says it may stop early", r.posted && !!c && /1\. A real finding/.test(c.init.body) && /the answer was cut at the token limit, so it may stop early/.test(c.init.body), r); }
calls.length = 0; r = await run(env, fake(), rd);
{ const c = calls.find((x) => /comments$/.test(x.url)); check("a whole answer says nothing about a cut", r.posted && !!c && !/cut at the token limit/.test(c.init.body), r); }
console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
