# ShipBond — Studio Dev (chain 61997) deploy record

| | |
|---|---|
| **Network** | GenLayer Studio Dev / Studio Next — chain `61997` |
| **Contract** | [`0xb9cC67E94100E61Ce1fC733AC890511a4710c198`](https://explorer-studio-dev.genlayer.com/address/0xb9cC67E94100E61Ce1fC733AC890511a4710c198) |
| **Deploy tx** | [`0xd13c73f1…98ce91`](https://explorer-studio-dev.genlayer.com/tx/0xd13c73f1d577a543b7bde530ca52752e7e58cbc496926db81fc4a2228598ce91) from `0xDb36dAF4e5c46a489Ff531eB5dDBdCE3AA32a898`, a throwaway key with no role in the contract (execution `SUCCESS`, 2026-12-19) |
| **Source** | [`contracts/ShipBond.py`](contracts/ShipBond.py) — runner `py-genlayer:kzybg95x1gn21dw72m7hyg0maaap04n4nx55j9yt6fkdqxtz6bz0` |
| **Source sha256** | `ad910ed13406fd91d20572729f97b6500704c30b69f203848b7bd3c0afd94f22` |
| **Replaces** | `0xEE69b5Ab461973B15FFe26F4F871C36096f6ea7F` (sha256 `dbe23707…53b2e3e9`), where an unreachable page decided nothing and the next settle could read it again. See [What changed](#what-changed-in-this-deploy) |

The same file, byte-identical, is in both repositories: [ShipBondCore](https://github.com/valentinzubok/ShipBondCore)
(contract only) and [ShipBond](https://github.com/valentinzubok/ShipBond) (contract + console).

## What changed in this deploy

**1. Unreachable at the first settle fails closed (this deploy).** In the previous deploy an unreachable or empty page
recorded an attempt that froze and decided nothing, and the next settle could fetch again. A late team could make its
page 404 at the deadline, edit it to an on-time date while it was down, and bring it back for the next settle to
freeze: the steward's attack by another route. Now the first settle after the deadline that finds the page unreachable
or empty decides `not_shipped` at once (`_record_unreachable`): in code, no model call, nothing frozen, the reading kept
with the page status. Every later settle is refused as already decided, so a restored page is never fetched, frozen or
judged. There is no grace period: an edit can land inside any grace, so a grace cannot be shown safe. The team
controls its page, so a page that is down at the first settle is the team's risk.

**2. The snapshot is committed before any judgment (previous deploy, unchanged).** Steward rejection: *the first
settlement fetch finds the bond code and a release, but validators agree its date is unknown. Settlement reverts before
saving the snapshot. A retry can accept an edited page with an on-time date and pay the team instead of the
beneficiary.*

* The first `settle` that can read the page is a FREEZE (`_freeze`): it fetches the page once under `strict_eq`,
  stores the snapshot (text, sha-256 of the whole normalized page, length, completeness, bond-code presence, time,
  caller) and records `snapshot_frozen`. No model call, no consensus round, nothing after the fetch that can raise.
  A page without the bond code is `not_shipped` at once, in code.
* Every later settle judges the stored snapshot (`_judge`), checks it against the committed hash and never fetches
  the URL again. The first judgment may follow the freeze at once; later ones wait a full `reading_interval`.
* Unknown timing is recorded, not reverted: finding `untimed`, outcome `timing_unknown`, no vote, snapshot kept; the
  bond stays on its path to `expire` → beneficiary.
* Validators disagreeing, a malformed or forged agreed answer, or a model error revert only the judging transaction;
  the retry reads the same stored snapshot.

## Verify the source yourself

```bash
curl -s -X POST https://studio-dev.genlayer.com/api -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"gen_getContractCode","params":["0xb9cC67E94100E61Ce1fC733AC890511a4710c198"]}' \
  | python3 -c "import sys,json,base64,hashlib; print(hashlib.sha256(base64.b64decode(json.load(sys.stdin)['result'])).hexdigest())"
shasum -a 256 contracts/ShipBond.py
# both print ad910ed13406fd91d20572729f97b6500704c30b69f203848b7bd3c0afd94f22
```

CI runs the same comparison on every push (`scripts/verify_deployment.py`); an RPC outage is reported as
"COULD NOT CHECK", not as a mismatch.

## Runner

`py-genlayer:kzybg95x1gn21dw72m7hyg0maaap04n4nx55j9yt6fkdqxtz6bz0`, the same runner as the previous deploys (GenVM
executor v0.4). Studio Dev accepted this deploy on 2026-12-19 (tx above, execution `SUCCESS`).

## Lint

`sh scripts/lint_current_sdk.sh` — `genvm-lint lint` on the file as deployed, then `check` and `typecheck` on a copy
whose header uses the runner bundled with the public linter (`1jb45aa8…`); the linter cannot download the v0.4 runner.
The contract body is byte-identical. Result on 2026-12-19: `Lint passed (3 checks)`, `Validation passed`
(16 methods: 11 view, 5 write), `No type errors found`. Tests: `python3 -m pytest -q` → 134 passed.

## The run

All of it ran on 2026-12-19 between 21:46:34 and 22:23:42 UTC as one state-aware script
(`scripts/chain/run.mjs` in the [ShipBond](https://github.com/valentinzubok/ShipBond) project repository; raw log
[`docs/demo_run.log`](docs/demo_run.log)). It reads the chain before every step and waits for chain
time. Accounts are throwaway test keys (the same keys as the previous run):

* team `0x779D0A1bfB6a0500C040bBe801185183eCe39bFD` — opens every bond
* beneficiary `0xBBF0d7690d7b8B77A1b6fD248804aaD5F3aa2764` — named in every bond except the refused one
* stranger `0x848ce49D5D38e2fc2F771a6742775404D325E562` — runs settle, expire and most payouts (anyone may)

Eight bonds of 1 GEN each, one reading decides (`readings_required 1`), 120 s between readings. A verdict on a
readable page takes two `settle` transactions: the freeze, then the judgment of the stored snapshot.

| Bond | Feature | Evidence page | Bond code | Deadline / settle window |
|---|---|---|---|---|
| `sb-dark-mode` | Dark mode for Acme Notes | [`shipped.md`](fixtures/pages/shipped.md): released, dated 2026-12-18 (on time), carries the code | `shipbond-c8988d2e074690ba` | 300 s / 1500 s |
| `sb-csv-export` | CSV export for Acme Notes | [`notyet.md`](fixtures/pages/notyet.md): "coming soon", carries the code | `shipbond-7cff4c50fefcf2f6` | 300 s / 1500 s |
| `sb-no-code` | Offline mode for Acme Notes | [`nocode.md`](fixtures/pages/nocode.md): says released, no bond code | `shipbond-bf5862f4e13a173e` | 300 s / 1500 s |
| `sb-release-page` | Plugin API in Acme Notes v3.0 | `https://httpbin.org/status/404`: never returns a page | `shipbond-0647dabef8a58601` | 300 s / 1500 s |
| `sb-undated` | Tags for Acme Notes | [`undated.md`](fixtures/pages/undated.md): **undated** release, carries the code | `shipbond-bbbd8214bd13b8b4` | 300 s / 1500 s |
| `sb-late` | Note templates for Acme Notes | [`late.md`](fixtures/pages/late.md): released "2026-12-19 22:01 UTC", after the deadline 2026-12-19 21:52:09 UTC | `shipbond-e86e23aca2f49e0e` | 300 s / 1500 s |
| `sb-edited` | Pinned notes for Pinboard | gist file `shipbond-edited.md`: [`edited_v1.md`](fixtures/pages/edited_v1.md) undated at the freeze, then [`edited_v2.md`](fixtures/pages/edited_v2.md) dated 2026-12-18 — **the steward's case** | `shipbond-c2b0da03be413ee4` | 300 s / 1800 s |
| `sb-down` | PDF export for Inkwell | gist file `shipbond-down.md`: [`down_v1.md`](fixtures/pages/down_v1.md) before the deadline, **removed (404) at the first settle**, then restored as [`down_v2.md`](fixtures/pages/down_v2.md) dated 2026-12-18 | `shipbond-88a656da2d3f9cab` | 900 s / 1800 s |

**Demo pages.** Five pages are served by `https://httpbin.org/base64/<text>`, a public echo service that returns exactly
the text encoded in its URL (`sb-release-page` uses `https://httpbin.org/status/404`). The two cases that need the
SAME URL to change read files of a public GitHub gist ([gist](https://gist.github.com/valentinzubok/57a82668287c30201457531d5a336c77)) that the script edits with `gh gist edit`; the
gist's revision history shows every version (it was created for the previous run; this run first reset
`shipbond-edited.md` to version 1 and added `shipbond-down.md`). All are demo texts about made-up apps. Files are in
[`fixtures/pages/`](fixtures/pages/). Frozen text and its sha-256 are on chain (`get_snapshot`).

45 transactions: 10 reverted with a `UserError` and 1 was refused in its return value (tx 1). Every call is below,
including the refused ones. Messages and findings are copied from the script's log and chain reads
(`scripts/chain/gen_record.py docs/demo_run.log`). No reading had to be resent.

| # | Call | Sender | Result | What happened | Tx |
|---|------|--------|--------|---------------|----|
| 1 | `open_bond(sb-self) value 1 GEN` | team | SUCCESS | open with the team as its own beneficiary (refused, value credited) | [`0x26085ab4…006171`](https://explorer-studio-dev.genlayer.com/tx/0x26085ab43a750687b68d13a6c78694e9ae835f0188dd14c3ce4a9a4ab7006171) |
| 2 | `open_bond(sb-dark-mode) value 1 GEN` | team | SUCCESS | open the dark-mode bond (page dated the day before, 1 GEN, deadline in 300 s) | [`0x89b6d0ad…891643`](https://explorer-studio-dev.genlayer.com/tx/0x89b6d0adc5d739ce838ebf3fd11a9f51a6fc23b43e574bc51f08cd00b7891643) |
| 3 | `settle(sb-dark-mode)` | team | **ERROR** | the team settles before the deadline: **UserError** `too early: settle opens at the deadline 1797717094 (2026-12-19 21:51:34 UTC)` | [`0x3965d6ef…6d87bf`](https://explorer-studio-dev.genlayer.com/tx/0x3965d6ef77e825120535b9eed1647a0feba691ffb940c8a67659a895a86d87bf) |
| 4 | `open_bond(sb-csv-export) value 1 GEN` | team | SUCCESS | open the CSV-export bond (1 GEN) | [`0x4f71a772…97b050`](https://explorer-studio-dev.genlayer.com/tx/0x4f71a7727ba0a9fab4414a512a240520c97861ee3ba43a7642efa3ed5497b050) |
| 5 | `open_bond(sb-no-code) value 1 GEN` | team | SUCCESS | open a bond whose page lacks the bond code (1 GEN) | [`0x1b5da4b8…b596dc`](https://explorer-studio-dev.genlayer.com/tx/0x1b5da4b8f024f43c600a6ca392660179cc9e56229ce696e5856ab195cbb596dc) |
| 6 | `open_bond(sb-release-page) value 1 GEN` | team | SUCCESS | open a bond on a release page that never appears (1 GEN) | [`0xf4578371…39c409`](https://explorer-studio-dev.genlayer.com/tx/0xf45783712b2fbe0d14644ddebddf996de2edfdb57786697bc9bc0db21b39c409) |
| 7 | `open_bond(sb-undated) value 1 GEN` | team | SUCCESS | open a bond whose page shows an UNDATED release with the code (1 GEN) | [`0x85025e90…209eda`](https://explorer-studio-dev.genlayer.com/tx/0x85025e90cc559c40d530334c322bffcfd2d8cee677bd613ea32e55d942209eda) |
| 8 | `open_bond(sb-late) value 1 GEN` | team | SUCCESS | open a bond whose page dates the release AFTER the deadline (1 GEN) | [`0x2506e2df…4af73f`](https://explorer-studio-dev.genlayer.com/tx/0x2506e2dfff4fd068a38caf9fee83ead2ad38f8fce90c3ce872a00713a84af73f) |
| 9 | `open_bond(sb-edited) value 1 GEN` | team | SUCCESS | open the steward's-case bond on a page we will EDIT (gist, undated now, 1 GEN) | [`0x1331f0f4…e9a1fe`](https://explorer-studio-dev.genlayer.com/tx/0x1331f0f4e88deaa225e3a6af6fd3fe8cf2c4d464e21fe4dcead9b53559e9a1fe) |
| 10 | `open_bond(sb-down) value 1 GEN` | team | SUCCESS | open a bond on a page the team will TAKE DOWN at the deadline and restore edited (gist, 1 GEN, deadline in 900 s) | [`0x1304ec2b…c98fc4`](https://explorer-studio-dev.genlayer.com/tx/0x1304ec2b27d32b9c0b24d8de2b81a89f3497deabe54c598eadd9c6f598c98fc4) |
| 11 | `payout(sb-dark-mode)` | stranger | **ERROR** | payout before any outcome: **UserError** `this bond has no outcome yet` | [`0xbd32cf0a…9272c1`](https://explorer-studio-dev.genlayer.com/tx/0xbd32cf0aaed9e3ca4f26872c5a417cdf9eebb193d1fae2b8f130498f7a9272c1) |
| 12 | `settle(sb-dark-mode)` | stranger | SUCCESS | settle dark-mode: freeze the page → finding `frozen` (snapshot_committed_before_any_judgment), outcome `snapshot_frozen`, status `open`, snapshot `b249c9d94b99…` | [`0xf8e729a4…6fab16`](https://explorer-studio-dev.genlayer.com/tx/0xf8e729a4683b5bbe55f9cccd788d6207770511e07e2ffa480ac96045a66fab16) |
| 13 | `settle(sb-dark-mode)` | stranger | SUCCESS | settle dark-mode: judge the stored snapshot (dated before the deadline) → finding `judged`, criteria [met, met; release dates [2026-12-18 on_time, 2026-12-18 on_time] vs deadline 1797717094], outcome `final_shipped`, status `shipped`, snapshot `b249c9d94b99…` | [`0xc5369352…d22a1c`](https://explorer-studio-dev.genlayer.com/tx/0xc53693525675be7a05320b14ad5684aa854916922101cf90be327bdbaad22a1c) |
| 14 | `settle(sb-dark-mode)` | team | **ERROR** | settle dark-mode again: **UserError** `this bond is already decided: shipped` | [`0x07f6baf3…190185`](https://explorer-studio-dev.genlayer.com/tx/0x07f6baf306167c20271a18c241313161d4493528e9a781e14000a003ed190185) |
| 15 | `settle(sb-csv-export)` | stranger | SUCCESS | settle csv-export: freeze the page → finding `frozen` (snapshot_committed_before_any_judgment), outcome `snapshot_frozen`, status `open`, snapshot `8be08ee28c3c…` | [`0x4226f180…3a8c63`](https://explorer-studio-dev.genlayer.com/tx/0x4226f180d87bfca70764469b03b389b41d590a98467b3b8b894ffa1ce13a8c63) |
| 16 | `settle(sb-csv-export)` | stranger | SUCCESS | settle csv-export: judge the stored snapshot (coming soon) → finding `judged`, criteria [not met, not met; release dates [undated not_released, undated not_released] vs deadline 1797717108], outcome `final_not_shipped`, status `not_shipped`, snapshot `8be08ee28c3c…` | [`0x6cefe4c3…2b7ac6`](https://explorer-studio-dev.genlayer.com/tx/0x6cefe4c326319cb8149250486c49a85e98598067ac5f6a13630614acbb2b7ac6) |
| 17 | `settle(sb-no-code)` | stranger | SUCCESS | settle no-code: freeze the page (bond code missing, decided in code) → finding `code` (bond_code_missing), outcome `final_not_shipped`, status `not_shipped`, snapshot `79e05fbecf6a…` | [`0xf0741b3c…4bed6e`](https://explorer-studio-dev.genlayer.com/tx/0xf0741b3c971be3715388487dcf395bfbb8bf5f9846fa0d13d5c6d9248a4bed6e) |
| 18 | `settle(sb-undated)` | stranger | SUCCESS | settle undated: freeze the page → finding `frozen` (snapshot_committed_before_any_judgment), outcome `snapshot_frozen`, status `open`, snapshot `d85b88a8ae3d…` | [`0x6c738b42…48378d`](https://explorer-studio-dev.genlayer.com/tx/0x6c738b428decd0e4d0a6fc11ce5cd73c319458c63299c8a3554ce39f0448378d) |
| 19 | `settle(sb-undated)` | stranger | SUCCESS | settle undated: judge the stored snapshot (release has no date) → finding `untimed` (release timing unknown: the frozen page does not date the release at or before the deadline 2026-12-19 21:52:04 UTC), criteria [not met, not met; release dates [undated unknown, undated unknown] vs deadline 1797717124], outcome `timing_unknown`, status `open`, snapshot `d85b88a8ae3d…` | [`0x2a0b0f63…8b04b8`](https://explorer-studio-dev.genlayer.com/tx/0x2a0b0f635073e68e49d6c4e6210f65d362300afb112b50415c6cb96a958b04b8) |
| 20 | `settle(sb-edited)` | stranger | SUCCESS | settle edited: freeze the gist page (undated release) → finding `frozen` (snapshot_committed_before_any_judgment), outcome `snapshot_frozen`, status `open`, snapshot `6eb91f581f15…` | [`0xb40da220…7e4980`](https://explorer-studio-dev.genlayer.com/tx/0xb40da220a6bc02399fc82802dfff9d3009871e35258a303ecbda10aae67e4980) |
| 21 | `settle(sb-edited)` | stranger | SUCCESS | settle edited: judge the stored snapshot (release has no date) → finding `untimed` (release timing unknown: the frozen page does not date the release at or before the deadline 2026-12-19 21:52:16 UTC), criteria [not met, not met; release dates [undated unknown, undated unknown] vs deadline 1797717136], outcome `timing_unknown`, status `open`, snapshot `6eb91f581f15…` | [`0x30a282d9…db3fb8`](https://explorer-studio-dev.genlayer.com/tx/0x30a282d9eba7154ad70f3404af327dd9c01fd2037a7a4643b73343d5b8db3fb8) |
| 22 | `settle(sb-edited)` | stranger | **ERROR** | settle edited again before the interval: **UserError** `the next reading opens at 1797717367` | [`0x99567ca3…af482d`](https://explorer-studio-dev.genlayer.com/tx/0x99567ca39b09eea8c85b957ca553cdb87abd59d62b8fded3e524cbade6af482d) |
| 23 | `expire(sb-edited)` | stranger | **ERROR** | expire edited while the settle window is open: **UserError** `the settle window is still open; expire opens at 1797718936` | [`0x54280947…ad98ab`](https://explorer-studio-dev.genlayer.com/tx/0x542809471ab60b77f9ea58f7afc26b96f475839e82b9caaef7b75d0680ad98ab) |
| 24 | `settle(sb-release-page)` | stranger | SUCCESS | settle release-page (page cannot be fetched: fails closed) → finding `unreachable` (page_error_at_first_settle_fails_closed), outcome `final_not_shipped`, status `not_shipped` | [`0x65ddca3a…0edecb`](https://explorer-studio-dev.genlayer.com/tx/0x65ddca3ae055dd72497bcb369242bd1dc23aee685fd3685af7c76b84860edecb) |
| 25 | `settle(sb-release-page)` | stranger | **ERROR** | settle release-page again: **UserError** `this bond is already decided: not_shipped` | [`0x52ec9a89…6647a2`](https://explorer-studio-dev.genlayer.com/tx/0x52ec9a891a965b61a4568ce6b193232a3b4107d0776d41d02fa05004d46647a2) |
| 26 | `payout(sb-release-page)` | stranger | SUCCESS | pay out release-page (to the beneficiary) | [`0x712b3f42…9d8564`](https://explorer-studio-dev.genlayer.com/tx/0x712b3f425e0b499c4e675c32759bfc3aa5f202686b19a66ca6d17bc8ac9d8564) |
| 27 | `settle(sb-late)` | stranger | SUCCESS | settle late: freeze the page → finding `frozen` (snapshot_committed_before_any_judgment), outcome `snapshot_frozen`, status `open`, snapshot `f263666b8eab…` | [`0xb9bcac50…514a3d`](https://explorer-studio-dev.genlayer.com/tx/0xb9bcac50dd2c2aee5a181fafbb90a02c1e6f7223ed63977754a86e24ec514a3d) |
| 28 | `settle(sb-late)` | stranger | SUCCESS | settle late: judge the stored snapshot (release dated after the deadline) → finding `judged`, criteria [not met, not met; release dates [2026-12-19 22:01 late, 2026-12-19 22:01 late] vs deadline 1797717129], outcome `final_not_shipped`, status `not_shipped`, snapshot `f263666b8eab…` | [`0xd4872278…84965b`](https://explorer-studio-dev.genlayer.com/tx/0xd487227899638f960df5e06d84d426cbacc67f380f173652f2ca71b1ba84965b) |
| 29 | `settle(sb-edited)` | stranger | SUCCESS | settle edited AFTER the edit: retry judges the stored snapshot, not the on-time edit → finding `untimed` (release timing unknown: the frozen page does not date the release at or before the deadline 2026-12-19 21:52:16 UTC), criteria [not met, not met; release dates [undated unknown, undated unknown] vs deadline 1797717136], outcome `timing_unknown`, status `open`, snapshot `6eb91f581f15…` | [`0x9c92b206…dad2e2`](https://explorer-studio-dev.genlayer.com/tx/0x9c92b2066571c82f9eeeaf31ac7bcd24ab08136c4e423a07b8e9d215f0dad2e2) |
| 30 | `settle(sb-edited)` | stranger | SUCCESS | settle edited again: the same stored snapshot → finding `untimed` (release timing unknown: the frozen page does not date the release at or before the deadline 2026-12-19 21:52:16 UTC), criteria [not met, not met; release dates [undated unknown, undated unknown] vs deadline 1797717136], outcome `timing_unknown`, status `open`, snapshot `6eb91f581f15…` | [`0x99e20c6a…4864be`](https://explorer-studio-dev.genlayer.com/tx/0x99e20c6a2b24b50aecadd72417424418619c6ddf9ec07497bb26eeb3014864be) |
| 31 | `settle(sb-down)` | stranger | SUCCESS | settle down: the page is unreachable at the first settle (fails closed) → finding `unreachable` (page_error_at_first_settle_fails_closed), outcome `final_not_shipped`, status `not_shipped` | [`0x19fecc86…502f17`](https://explorer-studio-dev.genlayer.com/tx/0x19fecc86aa0286c00932933f5f93ec3bf411e6fd16f489a47439ab6b21502f17) |
| 32 | `settle(sb-down)` | team | **ERROR** | settle down after the edited page is back: **UserError** `this bond is already decided: not_shipped` | [`0x55223a6b…d9079e`](https://explorer-studio-dev.genlayer.com/tx/0x55223a6b7bc1c45abd2005a15dac703fd761e74f1015bf9e3e33e42dc8d9079e) |
| 33 | `payout(sb-down)` | stranger | SUCCESS | pay out down (to the beneficiary, not the team that restored an on-time page) | [`0xa8a93f25…b2fc4d`](https://explorer-studio-dev.genlayer.com/tx/0xa8a93f25b5f7f73cd8af3c6336650c1a24ba58130afc12adfab184438bb2fc4d) |
| 34 | `payout(sb-dark-mode)` | stranger | SUCCESS | pay out dark-mode (to the team) | [`0x51e980c2…54443f`](https://explorer-studio-dev.genlayer.com/tx/0x51e980c2b34b2db0962a7f7ae7197c09f90bf8159072f4cc3a9525cece54443f) |
| 35 | `payout(sb-dark-mode)` | beneficiary | **ERROR** | pay out dark-mode again: **UserError** `this bond was already paid to 0x779D0A1bfB6a0500C040bBe801185183eCe39bFD` | [`0x1d6c75a5…92b7c1`](https://explorer-studio-dev.genlayer.com/tx/0x1d6c75a519ef94ee42f534e27610729e12dc1fb178046f9f4ba886017b92b7c1) |
| 36 | `payout(sb-csv-export)` | stranger | SUCCESS | pay out csv-export (to the beneficiary) | [`0x8045241a…5ab013`](https://explorer-studio-dev.genlayer.com/tx/0x8045241a953aa6d6eb3c451a7bc1c0ad058edd888cf8740bd489ccaab35ab013) |
| 37 | `payout(sb-no-code)` | beneficiary | SUCCESS | pay out no-code (to the beneficiary) | [`0x2d90ee42…b3eab0`](https://explorer-studio-dev.genlayer.com/tx/0x2d90ee42cee93e638e4b36820f417ed1b71d284dd5c8eaa8666a5e8c8bb3eab0) |
| 38 | `payout(sb-late)` | stranger | SUCCESS | pay out late (to the beneficiary) | [`0xbdac2cd6…8d4f21`](https://explorer-studio-dev.genlayer.com/tx/0xbdac2cd6e1eb1ff6c0ce4dbf41707b93987c37ed274ad50f9ec2a59db38d4f21) |
| 39 | `payout(sb-edited)` | team | **ERROR** | the team pays out its edited bond before any outcome: **UserError** `this bond has no outcome yet` | [`0x1ce8d5f3…c7e592`](https://explorer-studio-dev.genlayer.com/tx/0x1ce8d5f311f5201d8218e118cd07b5a86c0214d32d9f5b9389423cc513c7e592) |
| 40 | `settle(sb-undated)` | stranger | **ERROR** | settle undated after the settle window: **UserError** `the settle window closed at 1797718624; call expire` | [`0x6e977ca1…4844a5`](https://explorer-studio-dev.genlayer.com/tx/0x6e977ca1d44e7a631a919e43b960c53ed24965da57ff7e4d37422c45d04844a5) |
| 41 | `expire(sb-undated)` | stranger | SUCCESS | expire undated (the release was never dated on time) | [`0x7c7e8be9…a1ec26`](https://explorer-studio-dev.genlayer.com/tx/0x7c7e8be99f879954fa6df89487ded7f16d65f29b81b8f1981176fdc805a1ec26) |
| 42 | `payout(sb-undated)` | stranger | SUCCESS | pay out undated (to the beneficiary, not the team) | [`0x9cfce699…3cc78b`](https://explorer-studio-dev.genlayer.com/tx/0x9cfce6990f1820248e7264a71442d4f637108082e87ff4e20d9301164e3cc78b) |
| 43 | `expire(sb-edited)` | stranger | SUCCESS | expire edited (the stored snapshot never showed an on-time release) | [`0x9ccd63cf…968dcd`](https://explorer-studio-dev.genlayer.com/tx/0x9ccd63cf4e87a2859d7b59d63379a423c2d8161dd90a0e3d01932b93eb968dcd) |
| 44 | `payout(sb-edited)` | stranger | SUCCESS | pay out edited (to the beneficiary, not the team that edited its page) | [`0x66df0218…c75e4e`](https://explorer-studio-dev.genlayer.com/tx/0x66df021827d4b17233b66503b8201b864f64b2da1a4555899427e25c41c75e4e) |
| 45 | `withdraw_credit()` | team | SUCCESS | the team withdraws the credit from step 1 | [`0x905bba20…551587`](https://explorer-studio-dev.genlayer.com/tx/0x905bba206d5bee1d3175ac51382721d8b4abab62a57e8988234708c4ec551587) |

### Unreachable, then restored edited, on chain (`sb-down`) — this deploy's fix

| Step | What | Tx / evidence |
|---|---|---|
| open | 1 GEN bond on `https://gist.githubusercontent.com/valentinzubok/57a82668287c30201457531d5a336c77/raw/shipbond-down.md`, deadline 2026-12-19 22:02:27 UTC; the page then said "Coming next: export to PDF is planned" | tx 10 [`0x1304ec2b…c98fc4`](https://explorer-studio-dev.genlayer.com/tx/0x1304ec2b27d32b9c0b24d8de2b81a89f3497deabe54c598eadd9c6f598c98fc4) |
| take down | right after opening, the script removed the gist file (`gh gist edit --remove`, 21:47:35 UTC) | `docs/demo_run.log` (`take down`) |
| 404 | the script polled the URL until it returned **HTTP 404** (22:05:49 UTC) and checked again just before the settle (22:05:51 UTC, 404) | `served before first settle`, `served at first settle` |
| first settle | validators could not fetch the page → finding `unreachable`, reason `page_error_at_first_settle_fails_closed`, **outcome `final_not_shipped`**, decided by `code`, nothing frozen, no model call | tx 31 [`0x19fecc86…502f17`](https://explorer-studio-dev.genlayer.com/tx/0x19fecc86aa0286c00932933f5f93ec3bf411e6fd16f489a47439ab6b21502f17) |
| restore | the script added the file back dated on time ("2026-12-18 - v2.0 released. Export to PDF is now available…", 22:06:02 UTC) and polled until the URL served it: HTTP 200, sha-256 `3c489e1a5d2537b214feeacf2c264a1fdb1ee112660563019fd7835fd07a0f5c` (22:07:03 UTC) | `restore`, `served after restore` |
| settle again | the team's settle after the restore: **UserError** `this bond is already decided: not_shipped`; the restored page was never fetched (`get_snapshot` → `no snapshot yet`, `has_snapshot` false) | tx 32 [`0x55223a6b…d9079e`](https://explorer-studio-dev.genlayer.com/tx/0x55223a6b7bc1c45abd2005a15dac703fd761e74f1015bf9e3e33e42dc8d9079e) |
| payout | 1 GEN to the beneficiary `0xBBF0d7690d7b8B77A1b6fD248804aaD5F3aa2764`, not the team | tx 33 [`0xa8a93f25…b2fc4d`](https://explorer-studio-dev.genlayer.com/tx/0xa8a93f25b5f7f73cd8af3c6336650c1a24ba58130afc12adfab184438bb2fc4d) |

### The steward's scenario on chain (`sb-edited`) — previous fix, re-run

| Step | What | Tx / evidence |
|---|---|---|
| open | 1 GEN bond on `https://gist.githubusercontent.com/valentinzubok/57a82668287c30201457531d5a336c77/raw/shipbond-edited.md` (version 1, **no date**, bond code present); deadline 2026-12-19 21:52:16 UTC | tx 9 [`0x1331f0f4…e9a1fe`](https://explorer-studio-dev.genlayer.com/tx/0x1331f0f4e88deaa225e3a6af6fd3fe8cf2c4d464e21fe4dcead9b53559e9a1fe) |
| freeze | the first settle **committed** the snapshot: `snapshot_frozen`, sha-256 `6eb91f581f150169201d3ee10d6453641f45c4a9e46cec0f8fd8bf5ecc63c19a` (= `edited_v1.md`), frozen 21:53:54 UTC; no model call | tx 20 [`0xb40da220…7e4980`](https://explorer-studio-dev.genlayer.com/tx/0xb40da220a6bc02399fc82802dfff9d3009871e35258a303ecbda10aae67e4980) |
| judge | validators read the stored snapshot: release dates [null, null] → **`timing_unknown`**, no vote, recorded | tx 21 [`0x30a282d9…db3fb8`](https://explorer-studio-dev.genlayer.com/tx/0x30a282d9eba7154ad70f3404af327dd9c01fd2037a7a4643b73343d5b8db3fb8) |
| edit | the script edited the **same gist file** to version 2 (dated 2026-12-18) at 21:54:24 UTC and polled until it was served: sha-256 `d02fd6fb21e16c8a00280e98af34d5a0b8e3637515ec283f66e6ec1a75953d99` ≠ stored (22:03:18 UTC) | `edit`, `served after edit` |
| refusals | a settle before the interval and an expire inside the window were refused | tx 22 [`0x99567ca3…af482d`](https://explorer-studio-dev.genlayer.com/tx/0x99567ca39b09eea8c85b957ca553cdb87abd59d62b8fded3e524cbade6af482d), tx 23 [`0x54280947…ad98ab`](https://explorer-studio-dev.genlayer.com/tx/0x542809471ab60b77f9ea58f7afc26b96f475839e82b9caaef7b75d0680ad98ab) |
| retry | settle after the edit judged the **stored undated snapshot** → `timing_unknown`, snapshot `6eb91f581f15…` | tx 29 [`0x9c92b206…dad2e2`](https://explorer-studio-dev.genlayer.com/tx/0x9c92b2066571c82f9eeeaf31ac7bcd24ab08136c4e423a07b8e9d215f0dad2e2) |
| retry | settle again, same stored snapshot, `timing_unknown` | tx 30 [`0x99e20c6a…4864be`](https://explorer-studio-dev.genlayer.com/tx/0x99e20c6a2b24b50aecadd72417424418619c6ddf9ec07497bb26eeb3014864be) |
| hash | `get_snapshot` after the retries: `6eb91f581f15…`, **unchanged: true**, while the URL served `d02fd6fb21e1…` | `snapshot after retries` |
| team | the team's payout before any outcome: **UserError** `this bond has no outcome yet` | tx 39 [`0x1ce8d5f3…c7e592`](https://explorer-studio-dev.genlayer.com/tx/0x1ce8d5f311f5201d8218e118cd07b5a86c0214d32d9f5b9389423cc513c7e592) |
| expire + payout | after the window: `expired`, 1 GEN to the beneficiary, not the team | tx 43 [`0x9ccd63cf…968dcd`](https://explorer-studio-dev.genlayer.com/tx/0x9ccd63cf4e87a2859d7b59d63379a423c2d8161dd90a0e3d01932b93eb968dcd), tx 44 [`0x66df0218…c75e4e`](https://explorer-studio-dev.genlayer.com/tx/0x66df021827d4b17233b66503b8201b864f64b2da1a4555899427e25c41c75e4e) |

### What the run shows

* **Unreachable fails closed (this fix).** `sb-down`: 404 at the first settle → `not_shipped` in code (tx 31); the page
  restored with an on-time date was never read; a settle after it was refused (tx 32); 1 GEN to the beneficiary
  (tx 33). `sb-release-page` (httpbin 404) the same: `final_not_shipped` (tx 24), settle again refused (tx 25), paid to
  the beneficiary (tx 26).
* **The snapshot is committed before judgment, and edits after it change nothing** (`sb-edited`, table above).
* **Undated release.** `sb-undated`: freeze (tx 18), `timing_unknown` (tx 19); a settle after the window was refused
  (tx 40); `expire` (tx 41) and 1 GEN to the beneficiary (tx 42).
* **A dated late release is not met.** `sb-late`: dates `2026-12-19 22:01` vs deadline `1797717129` (21:52:09 UTC) →
  `late`, `final_not_shipped` (tx 28); beneficiary (tx 38).
* **A dated on-time release is met.** `sb-dark-mode`: freeze (tx 12), `2026-12-18` → `on_time`, `final_shipped`
  (tx 13); 1 GEN to the team (tx 34); a second settle (tx 14) and a second payout (tx 35) were refused.
* **Nobody settles early** (tx 3). **Not shipped → beneficiary** (`sb-csv-export`, tx 16, tx 36). **Whose page**:
  no bond code → not shipped in code in the freeze transaction (`sb-no-code`, tx 17, tx 37).
* **Payout needs an outcome** (tx 11, tx 39). **A refused payable call keeps the money:** tx 1 returned
  `opened: false` and booked 1 GEN as a credit (`get_credit` read 1000000000000000000), withdrawn in tx 45.

### End state (read from chain after the last transaction)

`get_balance` → `{"balance":"0","credits":"0","held":"0"}`

| Bond | Status | Decided by | Readings / attempts | Paid to |
|---|---|---|---|---|
| `sb-dark-mode` | `shipped` | validators | 1 / 2 | team (`0x779D0A1bfB6a0500C040bBe801185183eCe39bFD`) |
| `sb-csv-export` | `not_shipped` | validators | 1 / 2 | beneficiary (`0xBBF0d7690d7b8B77A1b6fD248804aaD5F3aa2764`) |
| `sb-no-code` | `not_shipped` | code | 1 / 1 | beneficiary (`0xBBF0d7690d7b8B77A1b6fD248804aaD5F3aa2764`) |
| `sb-release-page` | `not_shipped` | code | 0 / 1 | beneficiary (`0xBBF0d7690d7b8B77A1b6fD248804aaD5F3aa2764`) |
| `sb-undated` | `expired` | default | 1 / 2 | beneficiary (`0xBBF0d7690d7b8B77A1b6fD248804aaD5F3aa2764`) |
| `sb-late` | `not_shipped` | validators | 1 / 2 | beneficiary (`0xBBF0d7690d7b8B77A1b6fD248804aaD5F3aa2764`) |
| `sb-edited` | `expired` | default | 3 / 4 | beneficiary (`0xBBF0d7690d7b8B77A1b6fD248804aaD5F3aa2764`) |
| `sb-down` | `not_shipped` | code | 0 / 1 | beneficiary (`0xBBF0d7690d7b8B77A1b6fD248804aaD5F3aa2764`) |

"Attempts" counts the freeze entry and the unreachable entry; "readings" counts judgments.

Frozen pages (`get_snapshot`):

* `sb-dark-mode`: sha-256 `b249c9d94b99b1af8d89fa7f283ba6e9ed71f567d82d1ead2c4bd00d2d163433`, 259 chars, read whole, bond code present, frozen 2026-12-19 21:51:41 UTC
* `sb-csv-export`: sha-256 `8be08ee28c3c4efab1ed2778b9378b2adec4f7b577cdf0be345b76e7b31ea1ca`, 187 chars, read whole, bond code present, frozen 2026-12-19 21:52:19 UTC
* `sb-no-code`: sha-256 `79e05fbecf6a1630e7271f109a1e0ec9d8dcfabee002760cd9940570fce1a8e5`, 116 chars, read whole, bond code absent, frozen 2026-12-19 21:53:11 UTC
* `sb-undated`: sha-256 `d85b88a8ae3d1b21f994cd02ae722a0764e366ba02e1dd8459f43ceaa083276a`, 164 chars, read whole, bond code present, frozen 2026-12-19 21:53:24 UTC
* `sb-late`: sha-256 `f263666b8eabf51c13055dd2d0263a525ec82474a82f7d73235979381b6aa52d`, 165 chars, read whole, bond code present, frozen 2026-12-19 22:02:27 UTC
* `sb-edited`: sha-256 `6eb91f581f150169201d3ee10d6453641f45c4a9e46cec0f8fd8bf5ecc63c19a`, 175 chars, read whole, bond code present, frozen 2026-12-19 21:53:54 UTC (gist version 1)
* `sb-release-page`, `sb-down`: `no snapshot yet` (the page could not be fetched at the first settle; nothing was ever frozen)

Every attempt is readable with `get_reading(bond_id, n)`. Final wallet balances of the throwaway accounts (test GEN,
after fees, cumulative over this and the previous run): team 86.9979, beneficiary 112.9996, stranger 99.9948.

### What this run did not show

* **A page that is down by accident at the first settle.** It fails closed exactly like `sb-down`; that is the
  intended cost (README, design decisions).
* **A judging transaction that reverts after the freeze** (validators disagree, malformed or forged agreed answer).
  Every reading landed on the first try. Covered by `test_no_path_after_the_freeze_lets_a_retry_see_a_fresh_page`
  (4 cases), `test_a_consensus_failure_reverts_the_judgment_but_keeps_the_snapshot`,
  `test_the_stored_snapshot_hash_is_unchanged_after_a_retry`, `test_a_malformed_agreed_answer_reverts`.
* **Validators fetching different text during the freeze.** Nothing is stored and the next settle fetches again
  (`test_validators_must_see_the_same_page_or_the_reading_reverts`); see the README limits.
* **A date-only release on the deadline day, mixed dated/undated criteria, three readings, a page over 4000
  characters, an `unclear` answer, injection.** Unit-tested only.

## Previous deploys

* `0xEE69b5Ab461973B15FFe26F4F871C36096f6ea7F` (2026-12-19, 41 transactions): snapshot committed before judgment, but an
  unreachable page decided nothing and could be read again later. Raw log: [`docs/demo_run_v3.log`](docs/demo_run_v3.log).
* `0xA8A8871d3Fa0c62EE7108BeDfdFf0B269a620f93` (2026-12-15, 29 transactions): an undated release made `settle` revert
  before the snapshot was saved. Raw log: [`docs/demo_run_v2.log`](docs/demo_run_v2.log).
* `0xfC833ddFD61f0593978b19169bECfA4Bbe28cBb7` (2026-12-13, 22 transactions): before the release-date check. Raw log:
  [`docs/demo_run_v1.log`](docs/demo_run_v1.log).

All are superseded: every doc, the console and CI now point at `0xb9cC67E94100E61Ce1fC733AC890511a4710c198`.
