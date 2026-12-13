// ShipBond demo on Studio Dev. State-aware: every wait is measured against chain state.
// Usage: ADDR=0x... node run.mjs   (resumable: done steps are kept in done.json)
import fs from "fs";
import { createClient } from "genlayer-js";
import { studioDevnet } from "genlayer-js/chains";
import { acct, rpc, bal, fmt, read, call, retry, GEN } from "./lib.mjs";

const FIX = process.env.FIX || "./fixtures";
fs.mkdirSync(FIX, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const J = (s) => JSON.parse(s);
const now = () => Math.floor(Date.now() / 1000);
const done = fs.existsSync("done.json") ? J(fs.readFileSync("done.json", "utf8")) : {};
const mark = (k, v) => { done[k] = v; fs.writeFileSync("done.json", JSON.stringify(done, null, 1)); };

const roles = { team: acct("team"), beneficiary: acct("beneficiary"), stranger: acct("stranger") };

function log(entry) {
  const line = { at: new Date().toISOString(), ...entry };
  console.log(JSON.stringify(line));
  fs.appendFileSync("run.log", JSON.stringify(line) + "\n");
}
async function errOf(hash) {
  try {
    const c = createClient({ chain: studioDevnet });
    const tx = await retry(() => c.getTransaction({ hash }));
    const s = JSON.stringify(tx, (k, v) => (typeof v === "bigint" ? v.toString() : v));
    const m = s.match(/"payload":"([^"]{0,600})/g) || [];
    return m.map((x) => x.replace(/^"payload":"/, "")).filter((x) => x && !/^0x/.test(x)).slice(0, 2).join(" | ");
  } catch (e) { return "could not read: " + String(e).slice(0, 80); }
}
async function send(step, role, fn, args = [], value = 0n, final = false) {
  if (done[step]) { log({ step, note: "already done", hash: done[step] }); return null; }
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const r = await call(roles[role], fn, args, value, final);
      const msg = r.exec === "ERROR" ? await errOf(r.hash) : "";
      log({ step, role, sender: roles[role].address, fn, args: args.map((a) => String(a).slice(0, 80)), value: fmt(value), hash: r.hash, exec: r.exec, status: r.rec.statusName || r.rec.status, msg });
      mark(step, r.hash);
      return { ...r, msg };
    } catch (e) {
      log({ step, role, fn, note: "send/wait failed, attempt " + attempt, err: String(e).slice(0, 200) });
      await sleep(15000);
    }
  }
  throw new Error("giving up on " + step);
}
const b64 = (t) => Buffer.from(t, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_");
async function fixture(name, text) {
  fs.writeFileSync(`${FIX}/${name}.md`, text + "\n");
  const u = "https://httpbin.org/base64/" + b64(text);
  const got = await (await fetch(u)).text();
  if (got !== text) throw new Error("httpbin did not echo " + name);
  log({ step: "fixture", name, url: u, chars: text.length });
  return u;
}
const getBond = async (id) => J(await read("get_bond", [id]));
const sched = async (id) => J(await read("get_schedule", [id]));
async function waitChainTime(id, ts, why) {
  log({ step: "wait", why, until: ts });
  while (true) {
    const s = await sched(id);
    if (s.now >= ts || now() >= ts + 60) return s;
    await sleep(Math.min(30000, Math.max(5000, (ts - s.now) * 1000)));
  }
}
/** A reading that must change state; a reading whose validators did not agree is sent again. */
async function reading(step, id) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const before = await getBond(id);
    if (before.status !== "open") return before;
    const s = await sched(id);
    if (!s.can_settle) await waitChainTime(id, s.next_reading_at + 2, "next reading of " + id);
    const r = await call(roles.stranger, "settle", [id], 0n, false);
    const msg = r.exec === "ERROR" ? await errOf(r.hash) : "";
    log({ step: step + (attempt > 1 ? ` (resend ${attempt})` : ""), role: "stranger", sender: roles.stranger.address, fn: "settle", args: [id], value: "0.0000", hash: r.hash, exec: r.exec, status: r.rec.statusName || r.rec.status, msg });
    for (let k = 0; k < 6; k++) {
      const after = await getBond(id);
      if (after.attempts > before.attempts) {
        const rec = J(await read("get_reading", [id, after.attempts]));
        log({ step, bond: id, attempt: after.attempts, finding: rec.finding, reason: rec.reason, shipped: rec.shipped, criteria: rec.criteria, outcome: rec.outcome, status: rec.status, complete: rec.complete, snapshot_hash: rec.snapshot_hash, flags: rec.injection_flags, tx: r.hash });
        return after;
      }
      await sleep(10000);
    }
    log({ step, bond: id, note: "state did not move (validators did not agree or tx not applied); resending", tx: r.hash, exec: r.exec });
  }
  throw new Error("reading never landed for " + id);
}

// ---------------------------------------------------------------- run
for (const [k, a] of Object.entries(roles)) {
  if ((await bal(a.address)) < 20n * GEN) await retry(() => rpc("sim_fundAccount", [a.address, 100e18]));
  log({ step: "account", role: k, address: a.address });
}
const T = roles.team.address, B = roles.beneficiary.address;
const code = {};
for (const id of ["sb-dark-mode", "sb-csv-export", "sb-no-code", "sb-release-page"]) code[id] = await read("get_bond_code", [id, T]);
log({ step: "codes", code });

const pages = {
  shipped: `Acme Notes changelog. 2026-12-13 - v2.4 released. Dark mode is now available to every user: open Settings > Appearance and choose Dark. It is part of the stable release, not a beta. ShipBond ${code["sb-dark-mode"]}. Earlier: 2026-11-30 - v2.3 faster search.`,
  notyet: `Acme Notes changelog. 2026-12-13 - v2.4 released with faster sync. Coming soon: CSV export of all notes is in progress and planned for a later release. ShipBond ${code["sb-csv-export"]}.`,
  nocode: `Acme Notes changelog. 2026-12-13 - v2.4 released. Offline mode is now available to every user in the stable release.`,
};
const U = {};
for (const [k, t] of Object.entries(pages)) U[k] = await fixture(k, t);
U.missing = "https://httpbin.org/status/404";

const crit = (a) => JSON.stringify(a);
const DARK = ["Users can switch dark mode on in the app settings", "Dark mode is in a stable release, not a beta or waitlist"];
const CSV = ["Users can export all their notes as a CSV file", "The export is released, not only planned"];
const OFF = ["Users can use the app offline", "Offline mode is released"];
const REL = ["The v3.0 release page lists the new plugin API as released"];
const open = (id, feature, c, url, ship, settleW) => [id, feature, crit(c), url, B, String(ship), String(settleW), "1", "120"];

await send("1 open with the team as its own beneficiary (refused, value credited)", "team", "open_bond", [ "sb-self", "Dark mode", crit(DARK), U.shipped, T, "300", "600", "1", "120"], GEN);
await send("2 open the dark-mode bond (1 GEN, deadline in 300 s)", "team", "open_bond", open("sb-dark-mode", "Dark mode for Acme Notes", DARK, U.shipped, 300, 600), GEN);
await send("3 the team settles before the deadline", "team", "settle", ["sb-dark-mode"]);
await send("4 open the CSV-export bond (1 GEN)", "team", "open_bond", open("sb-csv-export", "CSV export for Acme Notes", CSV, U.notyet, 300, 600), GEN);
await send("5 open a bond whose page lacks the bond code (1 GEN)", "team", "open_bond", open("sb-no-code", "Offline mode for Acme Notes", OFF, U.nocode, 300, 600), GEN);
await send("6 open a bond on a release page that never appears (1 GEN)", "team", "open_bond", open("sb-release-page", "Plugin API in Acme Notes v3.0", REL, U.missing, 300, 1200), GEN);
await send("7 payout before any outcome", "stranger", "payout", ["sb-dark-mode"]);
log({ step: "bonds read", list: J(await read("list_bonds", [0, 10])), credit: await read("get_credit", [T]) });

let b = await getBond("sb-dark-mode");
await waitChainTime("sb-dark-mode", b.deadline + 2, "dark-mode deadline");
await reading("8 settle dark-mode (page shows it shipped)", "sb-dark-mode");
await send("9 settle dark-mode again", "team", "settle", ["sb-dark-mode"]);
await reading("10 settle csv-export (page says coming soon)", "sb-csv-export");
await reading("11 settle no-code (bond code missing)", "sb-no-code");
await reading("12 settle release-page (page cannot be fetched)", "sb-release-page");
await send("13 settle release-page again before the interval", "stranger", "settle", ["sb-release-page"]);
await send("14 expire release-page while the settle window is open", "stranger", "expire", ["sb-release-page"]);
await send("15 pay out dark-mode (to the team)", "stranger", "payout", ["sb-dark-mode"], 0n, true);
await send("16 pay out dark-mode again", "beneficiary", "payout", ["sb-dark-mode"]);
await send("17 pay out csv-export (to the beneficiary)", "stranger", "payout", ["sb-csv-export"], 0n, true);
await send("18 pay out no-code (to the beneficiary)", "beneficiary", "payout", ["sb-no-code"], 0n, true);
b = await getBond("sb-release-page");
await waitChainTime("sb-release-page", b.settle_end + 2, "release-page settle window end");
await send("19 settle release-page after the settle window", "stranger", "settle", ["sb-release-page"]);
await send("20 expire release-page (nobody proved it shipped)", "stranger", "expire", ["sb-release-page"]);
await send("21 pay out release-page (to the beneficiary)", "stranger", "payout", ["sb-release-page"], 0n, true);
await send("22 the team withdraws the credit from step 1", "team", "withdraw_credit", [], 0n, true);

const end = { balance: J(await read("get_balance", [])) };
for (const id of ["sb-dark-mode", "sb-csv-export", "sb-no-code", "sb-release-page"]) {
  end[id] = { bond: await getBond(id), schedule: await sched(id), snapshot: J(await read("get_snapshot", [id])) };
}
log({ step: "end", ...end });
for (const [k, a] of Object.entries(roles)) log({ step: "end balance", role: k, gen: fmt(await bal(a.address)) });
