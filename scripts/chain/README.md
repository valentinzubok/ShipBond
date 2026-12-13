# The on-chain demo script

`run.mjs` produced the run in `STUDIO_DEV_DEPLOY.md` (log: `docs/demo_run.log`); `gen_record.py docs/demo_run.log`
builds the transaction table from that log. Run from a folder with `genlayer-js@2.0.0-rc.1` in `node_modules`:
`ADDR=0xfC833ddFD61f0593978b19169bECfA4Bbe28cBb7 node run.mjs`. `lib.mjs` makes throwaway test keys (`key_*`, never
committed) and funds them from the Studio faucet. The script is resumable (`done.json`) and state-aware: it waits for
chain time and re-sends a reading whose validators did not agree.
