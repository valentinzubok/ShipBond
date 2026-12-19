# The on-chain demo script

`run.mjs` produced the run in `STUDIO_DEV_DEPLOY.md` (log: `docs/demo_run.log`); `gen_record.py docs/demo_run.log`
builds the transaction table from that log. Run from a folder with `genlayer-js@2.0.0-rc.1` in `node_modules`:
`GIST_ID=<gist id> ADDR=0xb9cC67E94100E61Ce1fC733AC890511a4710c198 node run.mjs`. `lib.mjs` makes throwaway test keys (`key_*`, never
committed) and funds them from the Studio faucet. The script is resumable (`done.json`) and state-aware: it waits for
chain time and re-sends a reading whose validators did not agree.

Every bond needs two `settle` transactions for a verdict: the first freezes the page and stores the snapshot (no model
call), the next judges the stored snapshot.

**The steward's scenario (`sb-edited`).** The page is a public GitHub gist the script creates with `gh gist create`
(version 1: an undated release with the bond code). After the freeze (step 19) and a `timing_unknown` judgment
(step 20), the script edits the SAME gist file with `gh gist edit` to version 2 (the release dated the day before the
deadline), polls the raw URL until it really serves version 2, logs the served sha-256 next to the stored snapshot
hash, and only then sends the retries (steps 26-27). Both versions are kept in `fixtures/pages/edited_v1.md` and
`edited_v2.md`. Needs `gh` logged in as the account that owns the gist.

**Unreachable, then restored (`sb-down`).** A second file in the same gist (`shipbond-down.md`) is removed with
`gh gist edit --remove` right after the bond opens, so its raw URL returns 404. The script polls until the URL really
returns 404, waits for the deadline, and sends the first settle: it must fail closed (`not_shipped`, in code). Then it
adds the file back dated on time (`gh gist edit --add`), polls until it is served, and sends another settle, which must
be refused as already decided. Versions: `fixtures/pages/down_v1.md`, `down_v2.md`. The run reuses the gist of the
previous run (`GIST_ID=...`); its edited file is reset to version 1 first.

The runs of earlier deploys are kept as `docs/demo_run_v3.log` (0xEE69b5Ab…a7F, unreachable page = retry), `docs/demo_run_v2.log` (0xA8A8871d…0f93,
undated release = revert) and
`docs/demo_run_v1.log` (0xfC833ddF…cBb7, before the release-date check).
