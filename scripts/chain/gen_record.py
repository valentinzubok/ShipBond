"""Build the transaction table of STUDIO_DEV_DEPLOY.md from run.log (never from memory)."""

import json
import sys

EXP = "https://explorer-studio-dev.genlayer.com"
rows = [json.loads(line) for line in open(sys.argv[1] if len(sys.argv) > 1 else "run.log")]
txs = [r for r in rows if r.get("hash") and r.get("fn")]
readings = {r["tx"]: r for r in rows if r.get("tx") and "finding" in r}

out = []
out.append("| # | Call | Sender | Result | What happened | Tx |")
out.append("|---|------|--------|--------|---------------|----|")
for n, r in enumerate(txs, 1):
    step = r["step"]
    label = step.split(" ", 1)[1] if step[0].isdigit() else step
    shown = r["fn"] + "(" + ", ".join(a if len(a) < 30 else a[:22] + "…" for a in r["args"][:1]) + ")"
    if r.get("value") and r["value"] != "0.0000":
        shown += " value " + r["value"].rstrip("0").rstrip(".") + " GEN"
    result = "SUCCESS" if r["exec"] == "SUCCESS" else "**ERROR**"
    what = label
    if r["exec"] == "ERROR":
        what += ": **UserError** `" + r.get("msg", "").split(" | ")[0] + "`"
    rd = readings.get(r["hash"])
    if rd:
        cr = ", ".join("met" if c is True else "not met" if c is False else "-" for c in rd["criteria"])
        if rd.get("timing"):
            cr += "; release dates [%s] vs deadline %s" % (
                ", ".join(
                    "%s %s" % (d if d else "undated", t)
                    for d, t in zip(rd.get("released_on") or [], rd["timing"])
                ),
                rd.get("deadline"),
            )
        what += " → finding `%s`%s%s, outcome `%s`, status `%s`%s" % (
            rd["finding"],
            (" (" + rd["reason"] + ")") if rd["reason"] else "",
            (", criteria [" + cr + "]") if cr else "",
            rd["outcome"],
            rd["status"],
            (", snapshot `%s…`" % rd["snapshot_hash"][:12]) if rd.get("snapshot_hash") else "",
        )
    h = r["hash"]
    out.append(
        "| %d | `%s` | %s | %s | %s | [`%s…%s`](%s/tx/%s) |"
        % (n, shown, r["role"], result, what, h[:10], h[-6:], EXP, h)
    )
print("\n".join(out))
sys.stderr.write("%d txs, %d refused\n" % (len(txs), sum(1 for r in txs if r["exec"] == "ERROR")))
