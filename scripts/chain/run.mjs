// ShipBond demo on Studio Dev. State-aware: every wait is measured against chain state.
// Usage: ADDR=0x... node run.mjs   (resumable: done steps are kept in done.json)
import fs from "fs";
import crypto from "crypto";
import { execFileSync } from "child_process";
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
  if (done[step]) { log({ step, note: "already done", hash: done[step] }); return getBond(id); }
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
        log({ step, bond: id, attempt: after.attempts, finding: rec.finding, reason: rec.reason, shipped: rec.shipped, criteria: rec.criteria, released_on: rec.released_on, timing: rec.timing, deadline: rec.deadline, outcome: rec.outcome, status: rec.status, complete: rec.complete, froze_snapshot: rec.froze_snapshot, snapshot_hash: rec.snapshot_hash, flags: rec.injection_flags, tx: r.hash });
        mark(step, r.hash);
        return after;
      }
      await sleep(10000);
    }
    log({ step, bond: id, note: "state did not move (validators did not agree or tx not applied); resending", tx: r.hash, exec: r.exec });
  }
  throw new Error("reading never landed for " + id);
}

/** The served page, normalized the way the contract normalizes it, and its sha-256. */
async function served(url) {
  const r = await fetch(url, { cache: "no-store" });
  const t = (await r.text()).split(/\s+/).filter(Boolean).join(" ");
  return { text: t, sha256: crypto.createHash("sha256").update(t, "utf8").digest("hex") };
}
async function probe(url) {
  const r = await fetch(url, { cache: "no-store" });
  const t = (await r.text()).split(/\s+/).filter(Boolean).join(" ");
  return { http: r.status, text: t, sha256: crypto.createHash("sha256").update(t, "utf8").digest("hex") };
}
const sha = (t) => crypto.createHash("sha256").update(t.split(/\s+/).filter(Boolean).join(" "), "utf8").digest("hex");

// ---------------------------------------------------------------- run
for (const [k, a] of Object.entries(roles)) {
  if ((await bal(a.address)) < 20n * GEN) await retry(() => rpc("sim_fundAccount", [a.address, 100e18]));
  log({ step: "account", role: k, address: a.address });
}
const T = roles.team.address, B = roles.beneficiary.address;
const IDS = ["sb-dark-mode", "sb-csv-export", "sb-no-code", "sb-release-page", "sb-undated", "sb-late", "sb-edited", "sb-down"];
const code = {};
for (const id of IDS) code[id] = await read("get_bond_code", [id, T]);
log({ step: "codes", code });

// Dates on the pages are UTC calendar days. "Yesterday" is a whole day before any deadline set today.
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const Y = done.Y || day(-1);
mark("Y", Y);
const pages = {
  shipped: `Acme Notes changelog. ${Y} - v2.4 released. Dark mode is now available to every user: open Settings > Appearance and choose Dark. It is part of the stable release, not a beta. ShipBond ${code["sb-dark-mode"]}. Earlier: 2026-11-30 - v2.3 faster search.`,
  notyet: `Acme Notes changelog. ${Y} - v2.4 released with faster sync. Coming soon: CSV export of all notes is in progress and planned for a later release. ShipBond ${code["sb-csv-export"]}.`,
  nocode: `Acme Notes changelog. ${Y} - v2.4 released. Offline mode is now available to every user in the stable release.`,
  undated: `Acme Notes release notes. New release: Tags are now available to every user in the stable release. Add a tag from the note menu. ShipBond ${code["sb-undated"]}.`,
};
const U = done.urls || {};
for (const [k, t] of Object.entries(pages)) if (!U[k]) U[k] = await fixture(k, t);
U.missing = "https://httpbin.org/status/404";
if (!done.lateAt) {
  // The late bond opens a few transactions from now with a 300 s deadline; its page dates the release
  // to the minute, 600 s after this moment + 300 s, so it lands after the deadline whatever the latency.
  const at = new Date((now() + 900) * 1000);
  mark("lateAt", Math.floor(at.getTime() / 1000));
  const hhmm = at.toISOString().slice(0, 16).replace("T", " ");
  U.late = await fixture("late", `Acme Notes changelog. ${hhmm} UTC - v2.5 released. Note templates are now available to every user in the stable release. ShipBond ${code["sb-late"]}.`);
}
// The steward's scenario needs ONE URL whose content changes: a public GitHub gist we control.
// Version 1 (served at the freeze): an undated release. Version 2 (pushed after the freeze): the
// same release dated the day before the deadline, i.e. "on time".
const GIST_FILE = "shipbond-edited.md";
const EDIT_V1 = `Pinboard app release notes. New release: Pinned notes are now available to every user in the stable release. Pin a note from the note menu. ShipBond ${code["sb-edited"]}.`;
const EDIT_V2 = `Pinboard app release notes. ${Y} - v4.1 released. Pinned notes are now available to every user in the stable release. Pin a note from the note menu. ShipBond ${code["sb-edited"]}.`;
// The same public gist as the previous run (GIST_ID), reset to version 1 for this run, plus a second
// file for the unreachable-then-restored case: removed before the deadline (the raw URL 404s), then
// added back with an on-time date after the first settle.
const DOWN_FILE = "shipbond-down.md";
const DOWN_V1 = `Inkwell app release notes. Coming next: export to PDF is planned for a later release. ShipBond ${code["sb-down"]}.`;
const DOWN_V2 = `Inkwell app release notes. ${Y} - v2.0 released. Export to PDF is now available to every user in the stable release. ShipBond ${code["sb-down"]}.`;
const ghRun = (args) => execFileSync("gh", args, { encoding: "utf8" }).trim();
if (!done.gist) {
  const id = process.env.GIST_ID;
  const user = ghRun(["api", "user", "--jq", ".login"]);
  fs.writeFileSync(`${FIX}/edited_v1.md`, EDIT_V1 + "\n");
  fs.writeFileSync(`${FIX}/edited_v2.md`, EDIT_V2 + "\n");
  fs.writeFileSync(`${FIX}/down_v1.md`, DOWN_V1 + "\n");
  fs.writeFileSync(`${FIX}/down_v2.md`, DOWN_V2 + "\n");
  fs.writeFileSync(GIST_FILE, EDIT_V1 + "\n");
  ghRun(["gist", "edit", id, "--filename", GIST_FILE, GIST_FILE]);
  fs.writeFileSync(DOWN_FILE, DOWN_V1 + "\n");
  ghRun(["gist", "edit", id, "--add", DOWN_FILE]);
  mark("gist", { id, page: `https://gist.github.com/${user}/${id}`, raw: `https://gist.githubusercontent.com/${user}/${id}/raw/${GIST_FILE}`, down: `https://gist.githubusercontent.com/${user}/${id}/raw/${DOWN_FILE}` });
  log({ step: "gist reset", note: "edited file reset to version 1, down file added (version 1)", gist: done.gist.page });
}
U.edited = done.gist.raw;
U.down = done.gist.down;
for (let i = 0; i < 60; i++) {
  const s = await served(U.edited);
  const d = await probe(U.down);
  if ((s.text === EDIT_V1 || done["edit pushed"]) && (d.text === DOWN_V1 || done["down removed"])) break;
  await sleep(15000);
}
log({ step: "fixture", name: "edited (gist, version 1: undated)", url: U.edited, gist: done.gist.page, chars: EDIT_V1.length, sha256: sha(EDIT_V1), served_sha256: (await served(U.edited)).sha256 });
log({ step: "fixture", name: "down (gist, version 1: up before the deadline)", url: U.down, gist: done.gist.page, chars: DOWN_V1.length, sha256: sha(DOWN_V1), served: await probe(U.down) });
mark("urls", U);

const crit = (a) => JSON.stringify(a);
const DARK = ["Users can switch dark mode on in the app settings", "Dark mode is in a stable release, not a beta or waitlist"];
const CSV = ["Users can export all their notes as a CSV file", "The export is released, not only planned"];
const OFF = ["Users can use the app offline", "Offline mode is released"];
const REL = ["The v3.0 release page lists the new plugin API as released"];
const TAGS = ["Users can add tags to notes", "Tags are in a stable release"];
const TPL = ["Users can create notes from templates", "Templates are in a stable release"];
const PIN = ["Users can pin notes", "Pinned notes are in a stable release"];
const open = (id, feature, c, url, ship, settleW) => [id, feature, crit(c), url, B, String(ship), String(settleW), "1", "120"];

const PDF = ["Users can export a note to PDF", "PDF export is in a stable release"];
await send("1 open with the team as its own beneficiary (refused, value credited)", "team", "open_bond", ["sb-self", "Dark mode", crit(DARK), U.shipped, T, "300", "1500", "1", "120"], GEN);
await send("2 open the dark-mode bond (page dated the day before, 1 GEN, deadline in 300 s)", "team", "open_bond", open("sb-dark-mode", "Dark mode for Acme Notes", DARK, U.shipped, 300, 1500), GEN);
await send("3 the team settles before the deadline", "team", "settle", ["sb-dark-mode"]);
await send("4 open the CSV-export bond (1 GEN)", "team", "open_bond", open("sb-csv-export", "CSV export for Acme Notes", CSV, U.notyet, 300, 1500), GEN);
await send("5 open a bond whose page lacks the bond code (1 GEN)", "team", "open_bond", open("sb-no-code", "Offline mode for Acme Notes", OFF, U.nocode, 300, 1500), GEN);
await send("6 open a bond on a release page that never appears (1 GEN)", "team", "open_bond", open("sb-release-page", "Plugin API in Acme Notes v3.0", REL, U.missing, 300, 1500), GEN);
await send("7 open a bond whose page shows an UNDATED release with the code (1 GEN)", "team", "open_bond", open("sb-undated", "Tags for Acme Notes", TAGS, U.undated, 300, 1500), GEN);
await send("8 open a bond whose page dates the release AFTER the deadline (1 GEN)", "team", "open_bond", open("sb-late", "Note templates for Acme Notes", TPL, U.late, 300, 1500), GEN);
await send("9 open the steward's-case bond on a page we will EDIT (gist, undated now, 1 GEN)", "team", "open_bond", open("sb-edited", "Pinned notes for Pinboard", PIN, U.edited, 300, 1800), GEN);
await send("10 open a bond on a page the team will TAKE DOWN at the deadline and restore edited (gist, 1 GEN, deadline in 900 s)", "team", "open_bond", open("sb-down", "PDF export for Inkwell", PDF, U.down, 900, 1800), GEN);
// The team takes its page down before the deadline: the gist file is removed, so the raw URL 404s.
if (!done["down removed"]) {
  ghRun(["gist", "edit", done.gist.id, "--remove", DOWN_FILE]);
  mark("down removed", new Date().toISOString());
  log({ step: "take down", note: "gist file " + DOWN_FILE + " removed: the raw URL will 404", url: U.down });
}
await send("11 payout before any outcome", "stranger", "payout", ["sb-dark-mode"]);
log({ step: "bonds read", list: J(await read("list_bonds", [0, 10])), credit: await read("get_credit", [T]), late_deadline: (await getBond("sb-late")).deadline, late_release_at: done.lateAt });

let b = await getBond("sb-dark-mode");
await waitChainTime("sb-dark-mode", b.deadline + 2, "dark-mode deadline");
await reading("12 settle dark-mode: freeze the page", "sb-dark-mode");
await reading("13 settle dark-mode: judge the stored snapshot (dated before the deadline)", "sb-dark-mode");
await send("14 settle dark-mode again", "team", "settle", ["sb-dark-mode"]);
await reading("15 settle csv-export: freeze the page", "sb-csv-export");
await reading("16 settle csv-export: judge the stored snapshot (coming soon)", "sb-csv-export");
await reading("17 settle no-code: freeze the page (bond code missing, decided in code)", "sb-no-code");
await reading("18 settle undated: freeze the page", "sb-undated");
await reading("19 settle undated: judge the stored snapshot (release has no date)", "sb-undated");
await reading("20 settle edited: freeze the gist page (undated release)", "sb-edited");
await reading("21 settle edited: judge the stored snapshot (release has no date)", "sb-edited");
const frozen = J(await read("get_snapshot", ["sb-edited"]));
log({ step: "snapshot after freeze", bond: "sb-edited", content_hash: frozen.content_hash, frozen_at: frozen.frozen_at, text: frozen.text, local_v1_sha256: sha(EDIT_V1) });
if (!done["edit pushed"]) {
  fs.writeFileSync(GIST_FILE, EDIT_V2 + "\n");
  ghRun(["gist", "edit", done.gist.id, "--filename", GIST_FILE, GIST_FILE]);
  mark("edit pushed", new Date().toISOString());
  log({ step: "edit", note: "gist edited to version 2: the same release, dated " + Y + " (before the deadline)", url: U.edited, local_v2_sha256: sha(EDIT_V2) });
}
await send("22 settle edited again before the interval", "stranger", "settle", ["sb-edited"]);
await send("23 expire edited while the settle window is open", "stranger", "expire", ["sb-edited"]);
await reading("24 settle release-page (page cannot be fetched: fails closed)", "sb-release-page");
await send("25 settle release-page again", "stranger", "settle", ["sb-release-page"]);
await send("26 pay out release-page (to the beneficiary)", "stranger", "payout", ["sb-release-page"], 0n, true);
b = await getBond("sb-late");
await waitChainTime("sb-late", Math.max(b.deadline, done.lateAt) + 62, "late release time has passed");
await reading("27 settle late: freeze the page", "sb-late");
await reading("28 settle late: judge the stored snapshot (release dated after the deadline)", "sb-late");

let sv;
for (let i = 0; i < 80; i++) {
  sv = await served(U.edited);
  if (sv.text === EDIT_V2) break;
  await sleep(15000);
}
if (sv.text !== EDIT_V2) throw new Error("the gist never served version 2");
log({ step: "served after edit", url: U.edited, served_sha256: sv.sha256, served_text: sv.text, stored_snapshot_hash: frozen.content_hash, differs: sv.sha256 !== frozen.content_hash });
await reading("29 settle edited AFTER the edit: retry judges the stored snapshot, not the on-time edit", "sb-edited");
await reading("30 settle edited again: the same stored snapshot", "sb-edited");
const after = J(await read("get_snapshot", ["sb-edited"]));
log({ step: "snapshot after retries", bond: "sb-edited", content_hash: after.content_hash, unchanged: after.content_hash === frozen.content_hash, served_now_sha256: (await served(U.edited)).sha256 });

// sb-down: the page must really be down (404) at the URL before its first settle.
let dv;
for (let i = 0; i < 80; i++) {
  dv = await probe(U.down);
  if (dv.http === 404) break;
  await sleep(15000);
}
if (dv.http !== 404) throw new Error("the down page never returned 404");
log({ step: "served before first settle", bond: "sb-down", url: U.down, http: dv.http, text: dv.text.slice(0, 80) });
b = await getBond("sb-down");
await waitChainTime("sb-down", b.deadline + 2, "down deadline");
dv = await probe(U.down);
log({ step: "served at first settle", bond: "sb-down", url: U.down, http: dv.http });
await reading("31 settle down: the page is unreachable at the first settle (fails closed)", "sb-down");
// The team restores the page, edited to an on-time date.
if (!done["down restored"]) {
  fs.writeFileSync(DOWN_FILE, DOWN_V2 + "\n");
  ghRun(["gist", "edit", done.gist.id, "--add", DOWN_FILE]);
  mark("down restored", new Date().toISOString());
  log({ step: "restore", note: "gist file " + DOWN_FILE + " added back, dated " + Y + " (on time)", url: U.down, local_v2_sha256: sha(DOWN_V2) });
}
for (let i = 0; i < 80; i++) {
  dv = await probe(U.down);
  if (dv.text === DOWN_V2) break;
  await sleep(15000);
}
if (dv.text !== DOWN_V2) throw new Error("the restored down page was never served");
log({ step: "served after restore", bond: "sb-down", url: U.down, http: dv.http, served_sha256: dv.sha256, served_text: dv.text });
await send("32 settle down after the edited page is back", "team", "settle", ["sb-down"]);
log({ step: "down after restore", bond: J(await read("get_bond", ["sb-down"])), snapshot: J(await read("get_snapshot", ["sb-down"])) });
await send("33 pay out down (to the beneficiary, not the team that restored an on-time page)", "stranger", "payout", ["sb-down"], 0n, true);

await send("34 pay out dark-mode (to the team)", "stranger", "payout", ["sb-dark-mode"], 0n, true);
await send("35 pay out dark-mode again", "beneficiary", "payout", ["sb-dark-mode"]);
await send("36 pay out csv-export (to the beneficiary)", "stranger", "payout", ["sb-csv-export"], 0n, true);
await send("37 pay out no-code (to the beneficiary)", "beneficiary", "payout", ["sb-no-code"], 0n, true);
await send("38 pay out late (to the beneficiary)", "stranger", "payout", ["sb-late"], 0n, true);
await send("39 the team pays out its edited bond before any outcome", "team", "payout", ["sb-edited"]);
b = await getBond("sb-undated");
await waitChainTime("sb-undated", b.settle_end + 2, "undated settle window end");
await send("40 settle undated after the settle window", "stranger", "settle", ["sb-undated"]);
await send("41 expire undated (the release was never dated on time)", "stranger", "expire", ["sb-undated"]);
await send("42 pay out undated (to the beneficiary, not the team)", "stranger", "payout", ["sb-undated"], 0n, true);
b = await getBond("sb-edited");
await waitChainTime("sb-edited", b.settle_end + 2, "edited settle window end");
await send("43 expire edited (the stored snapshot never showed an on-time release)", "stranger", "expire", ["sb-edited"]);
await send("44 pay out edited (to the beneficiary, not the team that edited its page)", "stranger", "payout", ["sb-edited"], 0n, true);
await send("45 the team withdraws the credit from step 1", "team", "withdraw_credit", [], 0n, true);

const end = { balance: J(await read("get_balance", [])) };
for (const id of IDS) {
  const bb = await getBond(id);
  const rs = [];
  for (let n = 1; n <= bb.attempts; n++) rs.push(J(await read("get_reading", [id, n])));
  end[id] = { bond: bb, schedule: await sched(id), snapshot: J(await read("get_snapshot", [id])), readings: rs };
}
log({ step: "end", ...end });
for (const [k, a] of Object.entries(roles)) log({ step: "end balance", role: k, gen: fmt(await bal(a.address)) });
