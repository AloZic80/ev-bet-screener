// claude-review.mjs — the review robot (J2, brief CC-2026-12-04-AI1). Node 22, NO dependency (fetch only). It reads a pull request's diff, sends it with the repo's CLAUDE.md rules to the API,
// and posts ONE comment with findings and a verdict line. It only comments: it never approves, merges, pushes or blocks. The key is read from the environment (the repository secret ANTHROPIC_API_KEY) and is never printed.
// Quiet exits: no key; a pull request from a fork (a fork must never reach the secret).
import fs from "node:fs";
import { pathToFileURL } from "node:url";

export const MODEL = "claude-sonnet-5-5";   // owner 2026-12-10 ("lets do your recomendation"): Sonnet 5.5, a quarter of Fable's price; Fable stays only in the Worker's weekly review
export const PRICE = { in: 2, out: 10, cacheRead: 0.10, cacheWrite: 2.50 };   // USD per million tokens (Sonnet 5.5 list price; was Fable 5.2: 8 / 40)
export const DIFF_MAX = 150 * 1024;               // the diff sent, in bytes
export const RUN_CAP_USD = 1.5;                   // a run is never started when its worst case is over this, and never trimmed above it
export const MAX_TOKENS = 16000;                // v5.149: was 8000. This model always thinks first and the thinking counts in this limit: on pull requests 257 and 258 the whole 8000 went on thinking and no text came back ("empty answer"). The run cap above is unchanged (worst case about $1.16)
export const MONEY = ["autobet.js", "autobet_logic.js", "aplimits.js", "novig_sign.js", "handsfree.js", "pxorder.js", "pmorder.js", "contadora.js", "glscreen.js", "apworker.js", "closewatch.js", "addToLog", "evOkFor", "betProfit", "actNet", "okProb", "maxPriceFor", "kelly"];
export const FOOTER = "\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)";
const moneyScore = (name, body) => { let s = 0; for (const m of MONEY) { if (name.includes(m)) s += 10; if (body.includes(m)) s += 1; } return s; };

// split a unified diff into files, money files first, and cut to `max` bytes (whole files while they fit, then the head of the next one)
export function trimDiff(diff, max = DIFF_MAX) {
  const parts = String(diff || "").split(/^(?=diff --git )/m).filter(Boolean).map((p, i) => ({ p, i, name: (p.match(/^diff --git a\/(\S+)/) || [])[1] || "", }));
  parts.sort((a, b) => moneyScore(b.name, b.p) - moneyScore(a.name, a.p) || a.i - b.i);
  let out = "", cut = false;
  for (const f of parts) { if (out.length + f.p.length <= max) { out += f.p; continue; } cut = true; const room = max - out.length; if (room > 2000) out += f.p.slice(0, room) + "\n[... file cut ...]\n"; break; }
  return { text: out, cut, files: parts.length };
}
export const worstCase = (bytes) => (Math.ceil(bytes / 3) * PRICE.in + MAX_TOKENS * PRICE.out) / 1e6;   // one token per three bytes: a ceiling
export const costOf = (u) => ((u.input_tokens || 0) * PRICE.in + (u.output_tokens || 0) * PRICE.out + (u.cache_read_input_tokens || 0) * PRICE.cacheRead + (u.cache_creation_input_tokens || 0) * PRICE.cacheWrite) / 1e6;
export function promptFor(rules, diffText, cut) {
  return { system: "You review one pull request for the owner of a sports-betting screener. You only comment. Check the diff against the repository rules below. Money paths come first: stakes, limits, grading, order placing, the math. Report real bugs and broken rules with the file and what is wrong; say nothing about style. Never print or ask for a key. Finish with exactly one line: 'Verdict: OK' or 'Verdict: CHECK' (CHECK when any finding could lose money or break a rule), then one short reason.\n\nREPOSITORY RULES:\n" + rules,
    user: "Pull request diff" + (cut ? " (cut to fit: money files first, the rest may be missing)" : "") + ":\n\n" + diff_(diffText) };
}
const diff_ = (t) => "<diff>\n" + t + "\n</diff>";

// v5.149: why an answer has no text, from the API's own stop reason (never the answer itself): cut at the token limit while still thinking, declined by a safety check, or unknown
export function emptyWhy(j) {
  const s = String((j && j.stop_reason) || "").replace(/[^a-z_]/gi, "").slice(0, 30), o = +((j && j.usage && j.usage.output_tokens) || 0), d = j && j.stop_details;
  if (s === "max_tokens") return "empty answer: cut at the " + MAX_TOKENS + "-token limit before any text (" + o + " tokens used, all of it thinking)";
  if (s === "refusal") return "empty answer: declined by a safety check" + (d && d.category ? " (" + String(d.category).replace(/[^a-z_]/gi, "").slice(0, 40) + ")" : "");
  return "empty answer" + (s ? " (stop reason " + s + ")" : "");
}

// pure decision: should this run happen at all
export function gate(event, env) {
  if (!env.ANTHROPIC_API_KEY) return { skip: "no key" };
  const pr = event && event.pull_request; if (!pr) return { skip: "not a pull request" };
  const head = pr.head && pr.head.repo && pr.head.repo.full_name, base = pr.base && pr.base.repo && pr.base.repo.full_name;
  if (!head || head !== base) return { skip: "fork" };
  return { ok: true, number: pr.number };
}

export async function run(env, fetchImpl = fetch, readFile = (f) => (fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "")) {
  const event = JSON.parse(readFile(env.GITHUB_EVENT_PATH) || "{}"), g = gate(event, env); if (!g.ok) return { posted: false, why: g.skip };
  const repo = env.GITHUB_REPOSITORY, gh = { Authorization: "Bearer " + env.GITHUB_TOKEN, "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "claude-review" };
  const dres = await fetchImpl("https://api.github.com/repos/" + repo + "/pulls/" + g.number, { headers: { ...gh, Accept: "application/vnd.github.v3.diff" } });
  if (!dres.ok) return { posted: false, why: "diff " + dres.status };
  const t = trimDiff(await dres.text()); if (!t.text) return { posted: false, why: "empty diff" };
  const rules = readFile("CLAUDE.md").slice(0, 40000) || "Money paths are never changed without the owner's words. No key, passphrase or user email in any file, log or URL. Keep changes small and tested.";
  const w = worstCase(t.text.length + rules.length); if (w > RUN_CAP_USD) return { posted: false, why: "over the run cap (" + w.toFixed(2) + ")" };
  const P = promptFor(rules, t.text, t.cut);
  const ares = await fetchImpl("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODEL, max_tokens: MAX_TOKENS, system: P.system, messages: [{ role: "user", content: P.user }], output_config: { effort: "high" } }) });
  if (!ares.ok) return { posted: false, why: "anthropic " + ares.status };
  const j = await ares.json(), text = (j.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n").trim(), cost = costOf(j.usage || {});
  if (!text) return { posted: false, why: emptyWhy(j), cost };   // v5.149: the reason and what it cost (it was a bare "empty answer")
  const capped = j.stop_reason === "max_tokens";   // v5.149: text came back but was cut at the limit: post it and say so
  const body = "### Claude review (comments only)\n\n" + text.replace(/sk-ant-[A-Za-z0-9_-]{8,}/g, "[removed]") + "\n\n<sub>Model " + MODEL + " · about $" + cost.toFixed(2) + " · " + t.files + " file(s)" + (t.cut ? " · diff cut to 150 KB" : "") + (capped ? " · the answer was cut at the token limit, so it may stop early" : "") + ". It never approves, merges or blocks.</sub>" + FOOTER;
  const cres = await fetchImpl("https://api.github.com/repos/" + repo + "/issues/" + g.number + "/comments", { method: "POST", headers: { ...gh, "Content-Type": "application/json" }, body: JSON.stringify({ body }) });
  return { posted: cres.ok, why: cres.ok ? "posted" : "comment " + cres.status, cost };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) run(process.env).then((r) => console.log("claude-review:", r.posted ? "comment posted" : "no comment (" + r.why + ")" + (r.cost != null ? ", about $" + r.cost.toFixed(2) : "") /* v5.149 */)).catch((e) => { console.log("claude-review: stopped (" + String(e && e.message).replace(/sk-ant-\S+/g, "[removed]").slice(0, 120) + ")"); });   // never fails the pull request
