# The on-chain demo script

`run.mjs` produced the run in `STUDIO_DEV_DEPLOY.md` (log: `docs/demo_run.log`); `gen_record.py docs/demo_run.log`
builds the transaction table from that log. Run from a folder with `genlayer-js@2.0.0-rc.1` in `node_modules`:
`ADDR=0xA8A8871d3Fa0c62EE7108BeDfdFf0B269a620f93 node run.mjs`. `lib.mjs` makes throwaway test keys (`key_*`, never
committed) and funds them from the Studio faucet. The script is resumable (`done.json`) and state-aware: it waits for
chain time and re-sends a reading whose validators did not agree.

Step 14 (`abstain`) sends `settle` on the bond whose page shows an undated release and accepts only a revert whose
message says "release timing unknown"; it checks the bond stayed open with no attempt and no snapshot. The run of the
previous deploy (0xfC833ddF…cBb7, before the release-date check) is kept as `docs/demo_run_v1.log`.
