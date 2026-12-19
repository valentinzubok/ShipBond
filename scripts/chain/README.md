# The on-chain demo script

`run.mjs` produced the run in `STUDIO_DEV_DEPLOY.md` (log: `docs/demo_run.log`); `gen_record.py docs/demo_run.log`
builds the transaction table from that log. Run from a folder with `genlayer-js@2.0.0-rc.1` in `node_modules`:
`ADDR=0xEE69b5Ab461973B15FFe26F4F871C36096f6ea7F node run.mjs`. `lib.mjs` makes throwaway test keys (`key_*`, never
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

The runs of earlier deploys are kept as `docs/demo_run_v2.log` (0xA8A8871d…0f93, undated release = revert) and
`docs/demo_run_v1.log` (0xfC833ddF…cBb7, before the release-date check).
