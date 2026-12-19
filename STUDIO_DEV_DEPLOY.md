# ShipBond — Studio Dev (chain 61997) deploy record

| | |
|---|---|
| **Network** | GenLayer Studio Dev / Studio Next — chain `61997` |
| **Contract** | [`0xEE69b5Ab461973B15FFe26F4F871C36096f6ea7F`](https://explorer-studio-dev.genlayer.com/address/0xEE69b5Ab461973B15FFe26F4F871C36096f6ea7F) |
| **Deploy tx** | [`0x68053a3b…43677f`](https://explorer-studio-dev.genlayer.com/tx/0x68053a3b1aea1cb46c7797c377c0147ac3a94f1514955b5dc2927cc8f543677f) from `0xDb36dAF4e5c46a489Ff531eB5dDBdCE3AA32a898`, a throwaway key with no role in the contract (execution `SUCCESS`, 2026-12-19) |
| **Source** | [`contracts/ShipBond.py`](contracts/ShipBond.py) — runner `py-genlayer:kzybg95x1gn21dw72m7hyg0maaap04n4nx55j9yt6fkdqxtz6bz0` |
| **Source sha256** | `dbe23707ccad61ba9b5c6ed369cb616d69b496c8ca6e8a0f3ff98a9d53b2e3e9` |
| **Replaces** | `0xA8A8871d3Fa0c62EE7108BeDfdFf0B269a620f93` (sha256 `8c960e49…4c3117e8`), where an undated release made `settle` revert before the snapshot was saved. See [What changed](#what-changed-in-this-deploy) |

The same file, byte-identical, is in both repositories: [ShipBondCore](https://github.com/valentinzubok/ShipBondCore)
(contract only) and [ShipBond](https://github.com/valentinzubok/ShipBond) (contract + console).

## What changed in this deploy

Steward rejection: *the first settlement fetch finds the bond code and a release, but validators agree its date is
unknown. Settlement reverts before saving the snapshot. A retry can accept an edited page with an on-time date and pay
the team instead of the beneficiary. Commit the agreed snapshot before any judgment that can revert, and reuse it on
every retry.*

* **The snapshot is committed before any judgment.** The first `settle` that can read the page is a FREEZE
  (`_freeze`): it fetches the page once under `strict_eq`, stores the snapshot (text, sha-256 of the whole normalized
  page, length, completeness, bond-code presence, time, caller) and records a reading with outcome `snapshot_frozen`.
  That transaction makes no model call and runs no consensus round; nothing after the fetch can raise. The only code
  decision in it is deterministic: a page without the bond code is `not_shipped` at once.
* **Every later settle judges the stored snapshot** (`_judge`). It checks the stored text against the committed hash
  and never fetches the URL again. The first judgment may follow the freeze at once; later ones wait a full
  `reading_interval`.
* **Unknown timing is recorded, not reverted.** An undated release (or a date-only release on the deadline day) is a
  reading with finding `untimed` and outcome `timing_unknown`: no vote, snapshot kept, the bond stays on its path to
  `expire` → beneficiary.
* **Every other path that can revert is after the commit.** Validators disagreeing, a malformed or forged agreed
  answer, or a model error revert only the judging transaction; the retry reads the same stored snapshot
  (`test_no_path_after_the_freeze_lets_a_retry_see_a_fresh_page`, 4 cases). If validators fetch different text during
  the freeze itself, nothing was agreed and nothing is stored.
* `get_schedule` now says which step comes next (`next_settle_step`: `freeze` / `judge`) and shows the stored
  `snapshot_hash`; every reading stores `snapshot_hash` and `snapshot_frozen_at`.

## Verify the source yourself

```bash
curl -s -X POST https://studio-dev.genlayer.com/api -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"gen_getContractCode","params":["0xEE69b5Ab461973B15FFe26F4F871C36096f6ea7F"]}' \
  | python3 -c "import sys,json,base64,hashlib; print(hashlib.sha256(base64.b64decode(json.load(sys.stdin)['result'])).hexdigest())"
shasum -a 256 contracts/ShipBond.py
# both print dbe23707ccad61ba9b5c6ed369cb616d69b496c8ca6e8a0f3ff98a9d53b2e3e9
```

CI runs the same comparison on every push (`scripts/verify_deployment.py`); an RPC outage is reported as
"COULD NOT CHECK", not as a mismatch.

## Runner

`py-genlayer:kzybg95x1gn21dw72m7hyg0maaap04n4nx55j9yt6fkdqxtz6bz0`, the same runner as the previous two deploys (GenVM
executor v0.4). Studio Dev accepted this deploy on 2026-12-19 (tx above, execution `SUCCESS`).

## Lint

`sh scripts/lint_current_sdk.sh` — `genvm-lint lint` on the file as deployed, then `check` and `typecheck` on a copy
whose header uses the runner bundled with the public linter (`1jb45aa8…`); the linter cannot download the v0.4 runner.
The contract body is byte-identical. Result on 2026-12-19: `Lint passed (3 checks)`, `Validation passed`
(16 methods: 11 view, 5 write), `No type errors found`. Tests: `python3 -m pytest -q` → 135 passed.

## The run

All of it ran on 2026-12-19 between 20:57:33 and 21:34:48 UTC as one state-aware script
(`scripts/chain/run.mjs` in the [ShipBond](https://github.com/valentinzubok/ShipBond) project repository; raw log
[`docs/demo_run.log`](docs/demo_run.log)). It reads the chain before every step and waits for chain
time. Accounts are throwaway test keys:

* team `0x779D0A1bfB6a0500C040bBe801185183eCe39bFD` — opens every bond
* beneficiary `0xBBF0d7690d7b8B77A1b6fD248804aaD5F3aa2764` — named in every bond except the refused one
* stranger `0x848ce49D5D38e2fc2F771a6742775404D325E562` — runs settle, expire and most payouts (anyone may)

Seven bonds of 1 GEN each, one reading decides (`readings_required 1`), 120 s between readings, deadline 300 s after
opening. Every verdict takes two `settle` transactions: the freeze, then the judgment of the stored snapshot.

| Bond | Feature | Evidence page | Bond code | Settle window |
|---|---|---|---|---|
| `sb-dark-mode` | Dark mode for Acme Notes | [`shipped.md`](fixtures/pages/shipped.md): released, dated 2026-12-18 (on time), carries the code | `shipbond-c8988d2e074690ba` | 1500 s |
| `sb-csv-export` | CSV export for Acme Notes | [`notyet.md`](fixtures/pages/notyet.md): "coming soon", carries the code | `shipbond-7cff4c50fefcf2f6` | 1500 s |
| `sb-no-code` | Offline mode for Acme Notes | [`nocode.md`](fixtures/pages/nocode.md): says released, no bond code | `shipbond-bf5862f4e13a173e` | 1500 s |
| `sb-release-page` | Plugin API in Acme Notes v3.0 | `https://httpbin.org/status/404`: never returns a page | `shipbond-0647dabef8a58601` | 1500 s |
| `sb-undated` | Tags for Acme Notes | [`undated.md`](fixtures/pages/undated.md): **undated** release, carries the code | `shipbond-bbbd8214bd13b8b4` | 1500 s |
| `sb-late` | Note templates for Acme Notes | [`late.md`](fixtures/pages/late.md): released "2026-12-19 21:12 UTC", after the deadline 2026-12-19 21:03:17 UTC | `shipbond-e86e23aca2f49e0e` | 1500 s |
| `sb-edited` | Pinned notes for Pinboard | **one gist URL whose content the script changes** ([gist](https://gist.github.com/valentinzubok/57a82668287c30201457531d5a336c77)): [`edited_v1.md`](fixtures/pages/edited_v1.md) undated at the freeze, then [`edited_v2.md`](fixtures/pages/edited_v2.md) dated 2026-12-18 (on time) — **the steward's case** | `shipbond-c2b0da03be413ee4` | 1800 s |

**Demo pages.** Five pages are served by `https://httpbin.org/base64/<text>`, a public echo service that returns exactly
the text encoded in its URL (`sb-release-page` uses `https://httpbin.org/status/404`). The steward's case needs the SAME URL to change, which httpbin cannot do, so `sb-edited`
reads a public GitHub gist the script created and then edited (`gh gist create` / `gh gist edit`; the gist's revision
history shows both versions). All are demo texts about made-up apps. URLs and files are in
[`fixtures/pages/`](fixtures/pages/). The frozen text and its sha-256 are on chain (`get_snapshot`).

41 transactions: 8 reverted with a `UserError` and 1 refused in its return value (tx 1). Every call is below, including
the refused ones. Messages and findings are copied from the script's log and chain reads (`scripts/chain/gen_record.py
docs/demo_run.log`). No reading had to be resent.

| # | Call | Sender | Result | What happened | Tx |
|---|------|--------|--------|---------------|----|
| 1 | `open_bond(sb-self) value 1 GEN` | team | SUCCESS | open with the team as its own beneficiary (refused, value credited) | [`0x047c3d47…cce17e`](https://explorer-studio-dev.genlayer.com/tx/0x047c3d471bdf3b53bd428f35b6bf2f0509389b8d3dd60a5964c549aea0cce17e) |
| 2 | `open_bond(sb-dark-mode) value 1 GEN` | team | SUCCESS | open the dark-mode bond (page dated the day before, 1 GEN, deadline in 300 s) | [`0x83159e38…ccf985`](https://explorer-studio-dev.genlayer.com/tx/0x83159e3866f131117c8c524f32d54338e050770f3bb765bb86dbfd7e60ccf985) |
| 3 | `settle(sb-dark-mode)` | team | **ERROR** | the team settles before the deadline: **UserError** `too early: settle opens at the deadline 1797714154 (2026-12-19 21:02:34 UTC)` | [`0x90d6041b…868f93`](https://explorer-studio-dev.genlayer.com/tx/0x90d6041b82de2f8a6144350287c4fc6efa6d1b0d5d367e6b5fcedf10ff868f93) |
| 4 | `open_bond(sb-csv-export) value 1 GEN` | team | SUCCESS | open the CSV-export bond (1 GEN) | [`0x8f7b1299…344d5f`](https://explorer-studio-dev.genlayer.com/tx/0x8f7b129988662d6779e640b7896a75418fa62106302ce4b5eef6e5012d344d5f) |
| 5 | `open_bond(sb-no-code) value 1 GEN` | team | SUCCESS | open a bond whose page lacks the bond code (1 GEN) | [`0x58a6a387…f26004`](https://explorer-studio-dev.genlayer.com/tx/0x58a6a38798f7941c45db9d4cf93f6b20bac57e2e56f39bcde5426db44df26004) |
| 6 | `open_bond(sb-release-page) value 1 GEN` | team | SUCCESS | open a bond on a release page that never appears (1 GEN) | [`0x47a9a7a9…8b7f5a`](https://explorer-studio-dev.genlayer.com/tx/0x47a9a7a903d484be1f6b6c7500e692c7656312b4e3aef7c1eeeced9fa18b7f5a) |
| 7 | `open_bond(sb-undated) value 1 GEN` | team | SUCCESS | open a bond whose page shows an UNDATED release with the code (1 GEN) | [`0xc5b28ba7…6e3f22`](https://explorer-studio-dev.genlayer.com/tx/0xc5b28ba774d0825bf878f65558c9e2fd6a0d3c35c5f79d57ef37e5f9a96e3f22) |
| 8 | `open_bond(sb-late) value 1 GEN` | team | SUCCESS | open a bond whose page dates the release AFTER the deadline (1 GEN) | [`0xf68ee040…fe3f48`](https://explorer-studio-dev.genlayer.com/tx/0xf68ee040289742c148fd985a0c113319b80d3609024e824f9c47f4feb3fe3f48) |
| 9 | `open_bond(sb-edited) value 1 GEN` | team | SUCCESS | open the steward's-case bond on a page we will EDIT (gist, undated now, 1 GEN) | [`0x4104da0f…10088f`](https://explorer-studio-dev.genlayer.com/tx/0x4104da0f935dce9c421ad6b4f8befd7921294f6a46dbef39271d05ac6d10088f) |
| 10 | `payout(sb-dark-mode)` | stranger | **ERROR** | payout before any outcome: **UserError** `this bond has no outcome yet` | [`0x795f220f…973d91`](https://explorer-studio-dev.genlayer.com/tx/0x795f220f668da22bee057822b354b66bed8d8a1d1b6c70ca4ffc45f91a973d91) |
| 11 | `settle(sb-dark-mode)` | stranger | SUCCESS | settle dark-mode: freeze the page → finding `frozen` (snapshot_committed_before_any_judgment), outcome `snapshot_frozen`, status `open`, snapshot `b249c9d94b99…` | [`0x408897ac…ff4be0`](https://explorer-studio-dev.genlayer.com/tx/0x408897ac1db9a3b843dfc1fce39da5faad648827372894fb1ec5c49343ff4be0) |
| 12 | `settle(sb-dark-mode)` | stranger | SUCCESS | settle dark-mode: judge the stored snapshot (dated before the deadline) → finding `judged`, criteria [met, met; release dates [2026-12-18 on_time, 2026-12-18 on_time] vs deadline 1797714154], outcome `final_shipped`, status `shipped`, snapshot `b249c9d94b99…` | [`0x559a68b4…a0444d`](https://explorer-studio-dev.genlayer.com/tx/0x559a68b4ac413c7bd5e2a673316c27f4712b0b19cbfdce98f7de5faba4a0444d) |
| 13 | `settle(sb-dark-mode)` | team | **ERROR** | settle dark-mode again: **UserError** `this bond is already decided: shipped` | [`0x7ac9620e…18df9f`](https://explorer-studio-dev.genlayer.com/tx/0x7ac9620eb58f37bd45bcd68c3d649774e92b77880ef908b7b72a95129718df9f) |
| 14 | `settle(sb-csv-export)` | stranger | SUCCESS | settle csv-export: freeze the page → finding `frozen` (snapshot_committed_before_any_judgment), outcome `snapshot_frozen`, status `open`, snapshot `8be08ee28c3c…` | [`0x0860cac5…f78beb`](https://explorer-studio-dev.genlayer.com/tx/0x0860cac5c1bfa1f3faeea767fb00296bd625590e102971684e69766e23f78beb) |
| 15 | `settle(sb-csv-export)` | stranger | SUCCESS | settle csv-export: judge the stored snapshot (coming soon) → finding `judged`, criteria [not met, not met; release dates [undated not_released, undated not_released] vs deadline 1797714166], outcome `final_not_shipped`, status `not_shipped`, snapshot `8be08ee28c3c…` | [`0x4bf904ad…f79b04`](https://explorer-studio-dev.genlayer.com/tx/0x4bf904adf8bc834c5646294c0aafb1f3496663a4146b5c391ee93ccc9df79b04) |
| 16 | `settle(sb-no-code)` | stranger | SUCCESS | settle no-code: freeze the page (bond code missing, decided in code) → finding `code` (bond_code_missing), outcome `final_not_shipped`, status `not_shipped`, snapshot `79e05fbecf6a…` | [`0x98a672eb…9c37f3`](https://explorer-studio-dev.genlayer.com/tx/0x98a672eb285a97dc1a177a9b24a7b2eecda7e1c0c7b11bb1c96d29272d9c37f3) |
| 17 | `settle(sb-undated)` | stranger | SUCCESS | settle undated: freeze the page → finding `frozen` (snapshot_committed_before_any_judgment), outcome `snapshot_frozen`, status `open`, snapshot `d85b88a8ae3d…` | [`0x131327ef…7e6928`](https://explorer-studio-dev.genlayer.com/tx/0x131327efef9a3650a99e063919cf7ec6428f4c7eac1533ebd37983b4bc7e6928) |
| 18 | `settle(sb-undated)` | stranger | SUCCESS | settle undated: judge the stored snapshot (release has no date) → finding `untimed` (release timing unknown: the frozen page does not date the release at or before the deadline 2026-12-19 21:03:12 UTC), criteria [not met, not met; release dates [undated unknown, undated unknown] vs deadline 1797714192], outcome `timing_unknown`, status `open`, snapshot `d85b88a8ae3d…` | [`0x184fa140…d65389`](https://explorer-studio-dev.genlayer.com/tx/0x184fa140999629242fa1a69ad7fffc797f9d28596f3910cdb655ad33dbd65389) |
| 19 | `settle(sb-edited)` | stranger | SUCCESS | settle edited: freeze the gist page (undated release) → finding `frozen` (snapshot_committed_before_any_judgment), outcome `snapshot_frozen`, status `open`, snapshot `6eb91f581f15…` | [`0xea8cdaf1…95fc05`](https://explorer-studio-dev.genlayer.com/tx/0xea8cdaf1c7304aa12d4c0ebd81c36214529b2c9c47e8d940fd3ef1413b95fc05) |
| 20 | `settle(sb-edited)` | stranger | SUCCESS | settle edited: judge the stored snapshot (release has no date) → finding `untimed` (release timing unknown: the frozen page does not date the release at or before the deadline 2026-12-19 21:03:24 UTC), criteria [not met, not met; release dates [undated unknown, undated unknown] vs deadline 1797714204], outcome `timing_unknown`, status `open`, snapshot `6eb91f581f15…` | [`0xf7c70d04…96f879`](https://explorer-studio-dev.genlayer.com/tx/0xf7c70d04d59705b5ef6936385a866aa4828190062d0732f1525450434596f879) |
| 21 | `settle(sb-release-page)` | stranger | SUCCESS | settle release-page (page cannot be fetched) → finding `unreachable` (page_error), outcome `no_vote`, status `open` | [`0x03223da2…ed7309`](https://explorer-studio-dev.genlayer.com/tx/0x03223da253665e9ad1be49b50868555de8e47cfcfd15c7e1565390739bed7309) |
| 22 | `settle(sb-release-page)` | stranger | **ERROR** | settle release-page again before the interval: **UserError** `the next reading opens at 1797714449` | [`0x300e8131…0bffaf`](https://explorer-studio-dev.genlayer.com/tx/0x300e8131ed1efefb6d4f162c3c50a86f83806392d6b5a30e9caeecc66f0bffaf) |
| 23 | `expire(sb-release-page)` | stranger | **ERROR** | expire release-page while the settle window is open: **UserError** `the settle window is still open; expire opens at 1797715684` | [`0xbe31e5a3…a62915`](https://explorer-studio-dev.genlayer.com/tx/0xbe31e5a31a65659e04799fbf39db273be49e3e5fbbf150e1de41290cdfa62915) |
| 24 | `settle(sb-late)` | stranger | SUCCESS | settle late: freeze the page → finding `frozen` (snapshot_committed_before_any_judgment), outcome `snapshot_frozen`, status `open`, snapshot `de64d27188ca…` | [`0xf8a37a9a…966ac4`](https://explorer-studio-dev.genlayer.com/tx/0xf8a37a9a2d639d9613e7d72bcda4bdb07cd4acf296d21084cb0f5d4783966ac4) |
| 25 | `settle(sb-late)` | stranger | SUCCESS | settle late: judge the stored snapshot (release dated after the deadline) → finding `judged`, criteria [not met, not met; release dates [2026-12-19 21:12 late, 2026-12-19 21:12 late] vs deadline 1797714197], outcome `final_not_shipped`, status `not_shipped`, snapshot `de64d27188ca…` | [`0xe4af22cd…8ab35a`](https://explorer-studio-dev.genlayer.com/tx/0xe4af22cd02b993462f687e37290f1d686d1d69cda7ab2a9142d2c8c5178ab35a) |
| 26 | `settle(sb-edited)` | stranger | SUCCESS | settle edited AFTER the edit: retry judges the stored snapshot, not the on-time edit → finding `untimed` (release timing unknown: the frozen page does not date the release at or before the deadline 2026-12-19 21:03:24 UTC), criteria [not met, not met; release dates [undated unknown, undated unknown] vs deadline 1797714204], outcome `timing_unknown`, status `open`, snapshot `6eb91f581f15…` | [`0x34599ed1…2e238b`](https://explorer-studio-dev.genlayer.com/tx/0x34599ed12e7ef5d93878032f8b4bafa94437c43ee8c84c8faf5b8d18262e238b) |
| 27 | `settle(sb-edited)` | stranger | SUCCESS | settle edited again: the same stored snapshot → finding `untimed` (release timing unknown: the frozen page does not date the release at or before the deadline 2026-12-19 21:03:24 UTC), criteria [not met, not met; release dates [undated unknown, undated unknown] vs deadline 1797714204], outcome `timing_unknown`, status `open`, snapshot `6eb91f581f15…` | [`0xac876a67…747569`](https://explorer-studio-dev.genlayer.com/tx/0xac876a6740df1a5295738b8f96b68eb43f639e9b4f76713536ed610f51747569) |
| 28 | `payout(sb-dark-mode)` | stranger | SUCCESS | pay out dark-mode (to the team) | [`0x5d9a489c…d03704`](https://explorer-studio-dev.genlayer.com/tx/0x5d9a489ce8ee778c07720472a1d9c4710a85cdaebd01b3d6533282276fd03704) |
| 29 | `payout(sb-dark-mode)` | beneficiary | **ERROR** | pay out dark-mode again: **UserError** `this bond was already paid to 0x779D0A1bfB6a0500C040bBe801185183eCe39bFD` | [`0x519d597f…526df8`](https://explorer-studio-dev.genlayer.com/tx/0x519d597f118801cee533ccbe7adb9c2b6d7a29969b98fc459dd0ffbb31526df8) |
| 30 | `payout(sb-csv-export)` | stranger | SUCCESS | pay out csv-export (to the beneficiary) | [`0x0d7e4cfe…dddadc`](https://explorer-studio-dev.genlayer.com/tx/0x0d7e4cfe7c044b9d086c1b3a81a8adae80dfdf3c46ae310bbbe04e7c41dddadc) |
| 31 | `payout(sb-no-code)` | beneficiary | SUCCESS | pay out no-code (to the beneficiary) | [`0x9294076b…7688aa`](https://explorer-studio-dev.genlayer.com/tx/0x9294076b6195a2a0d0a16b073f733e28eeead302c96673f7c5d2780cdf7688aa) |
| 32 | `payout(sb-late)` | stranger | SUCCESS | pay out late (to the beneficiary) | [`0x8b0ad109…8d49bb`](https://explorer-studio-dev.genlayer.com/tx/0x8b0ad109d1fce322eda21fe170d57a2e2e9b45a61651c60d6b7cdc36e08d49bb) |
| 33 | `payout(sb-edited)` | team | **ERROR** | the team pays out its edited bond before any outcome: **UserError** `this bond has no outcome yet` | [`0x7347d17f…a5dd44`](https://explorer-studio-dev.genlayer.com/tx/0x7347d17f8ef3de124ef9c67dd77d846df285a6d79cfe5a019a8657d560a5dd44) |
| 34 | `expire(sb-undated)` | stranger | SUCCESS | expire undated (the release was never dated on time) | [`0x63c3285b…77f83f`](https://explorer-studio-dev.genlayer.com/tx/0x63c3285bb52cb06b21cb991aed0064e2a2d8ef6976afc3160d32e6d38077f83f) |
| 35 | `payout(sb-undated)` | stranger | SUCCESS | pay out undated (to the beneficiary, not the team) | [`0x6e09032e…0fd4e5`](https://explorer-studio-dev.genlayer.com/tx/0x6e09032eb6c5bfe2feda3f974f295dc524d9494b48a79f7c8e295357aa0fd4e5) |
| 36 | `settle(sb-release-page)` | stranger | **ERROR** | settle release-page after the settle window: **UserError** `the settle window closed at 1797715684; call expire` | [`0x093c11c1…3a5630`](https://explorer-studio-dev.genlayer.com/tx/0x093c11c1e86118ebbd765b7d73e7d3c1b58eaacdc22c16bf327191db783a5630) |
| 37 | `expire(sb-release-page)` | stranger | SUCCESS | expire release-page (nobody proved it shipped) | [`0xdfa92ed6…ba3523`](https://explorer-studio-dev.genlayer.com/tx/0xdfa92ed6064938640e0c89110f1b4fed4accf59edf46b91823b74e3158ba3523) |
| 38 | `payout(sb-release-page)` | stranger | SUCCESS | pay out release-page (to the beneficiary) | [`0x4db6b746…7ff913`](https://explorer-studio-dev.genlayer.com/tx/0x4db6b74696f4e2ba8dce5fab69412400136ae9f8fa22be2f93351219a97ff913) |
| 39 | `expire(sb-edited)` | stranger | SUCCESS | expire edited (the stored snapshot never showed an on-time release) | [`0xd677bb0c…aad39f`](https://explorer-studio-dev.genlayer.com/tx/0xd677bb0c9695390579012fba997eb8e7f4974d58a3f4d856ac3ab38031aad39f) |
| 40 | `payout(sb-edited)` | stranger | SUCCESS | pay out edited (to the beneficiary, not the team that edited its page) | [`0xfa8e4749…2040be`](https://explorer-studio-dev.genlayer.com/tx/0xfa8e47495d741e1091e6ee1fc013af0cbd3bc870fb8c8714f44ccf90002040be) |
| 41 | `withdraw_credit()` | team | SUCCESS | the team withdraws the credit from step 1 | [`0x59055d4d…153234`](https://explorer-studio-dev.genlayer.com/tx/0x59055d4dad857b60885091a9f3d92a9a4b19653a869b52b53fab4a16aa153234) |

### The steward's scenario on chain (`sb-edited`)

| Step | What | Tx / evidence |
|---|---|---|
| open | 1 GEN bond on `https://gist.githubusercontent.com/valentinzubok/57a82668287c30201457531d5a336c77/raw/shipbond-edited.md` (gist version 1: "New release: Pinned notes are now available…", **no date**, bond code present); deadline 2026-12-19 21:03:24 UTC | tx 9 [`0x4104da0f…10088f`](https://explorer-studio-dev.genlayer.com/tx/0x4104da0f935dce9c421ad6b4f8befd7921294f6a46dbef39271d05ac6d10088f) |
| freeze | the first settle fetched the page and **committed** the snapshot: finding `frozen`, outcome `snapshot_frozen`, sha-256 `6eb91f581f150169201d3ee10d6453641f45c4a9e46cec0f8fd8bf5ecc63c19a` (= sha-256 of `edited_v1.md`), frozen 2026-12-19 21:04:54 UTC; no model call | tx 19 [`0xea8cdaf1…95fc05`](https://explorer-studio-dev.genlayer.com/tx/0xea8cdaf1c7304aa12d4c0ebd81c36214529b2c9c47e8d940fd3ef1413b95fc05) |
| judge | validators read the stored snapshot: release_on [null, null] → timing [unknown, unknown], finding `untimed`, **outcome `timing_unknown`**, no vote, status `open` — recorded, not reverted | tx 20 [`0xf7c70d04…96f879`](https://explorer-studio-dev.genlayer.com/tx/0xf7c70d04d59705b5ef6936385a866aa4828190062d0732f1525450434596f879) |
| edit | the script edited the **same gist file** to version 2 ("2026-12-18 - v4.1 released. Pinned notes are now available…", dated before the deadline) at 21:05:27 UTC, then polled the raw URL until it served version 2: served sha-256 `d02fd6fb21e16c8a00280e98af34d5a0b8e3637515ec283f66e6ec1a75953d99` ≠ stored `6eb91f581f15…` (log line `served after edit`, 21:14:25 UTC) | `docs/demo_run.log` |
| retry | settle after the edit: validators judged the **stored undated snapshot**, not the live on-time page → `untimed`, outcome `timing_unknown`, snapshot `6eb91f581f15…` | tx 26 [`0x34599ed1…2e238b`](https://explorer-studio-dev.genlayer.com/tx/0x34599ed12e7ef5d93878032f8b4bafa94437c43ee8c84c8faf5b8d18262e238b) |
| retry | settle again: the same stored snapshot, `timing_unknown` | tx 27 [`0xac876a67…747569`](https://explorer-studio-dev.genlayer.com/tx/0xac876a6740df1a5295738b8f96b68eb43f639e9b4f76713536ed610f51747569) |
| hash | `get_snapshot` after the retries: content_hash `6eb91f581f15…`, **unchanged: true**, while the URL still served `d02fd6fb21e1…` (log line `snapshot after retries`) | `docs/demo_run.log` |
| team | the team's payout before any outcome was refused: **UserError** `this bond has no outcome yet` | tx 33 [`0x7347d17f…a5dd44`](https://explorer-studio-dev.genlayer.com/tx/0x7347d17f8ef3de124ef9c67dd77d846df285a6d79cfe5a019a8657d560a5dd44) |
| expire | after the settle window: `expire` → status `expired`, payee the beneficiary | tx 39 [`0xd677bb0c…aad39f`](https://explorer-studio-dev.genlayer.com/tx/0xd677bb0c9695390579012fba997eb8e7f4974d58a3f4d856ac3ab38031aad39f) |
| payout | 1 GEN paid to the beneficiary `0xBBF0d7690d7b8B77A1b6fD248804aaD5F3aa2764`, **not the team** that edited its page | tx 40 [`0xfa8e4749…2040be`](https://explorer-studio-dev.genlayer.com/tx/0xfa8e47495d741e1091e6ee1fc013af0cbd3bc870fb8c8714f44ccf90002040be) |

`get_reading("sb-edited", 1..4)`: #1 `frozen`/`snapshot_frozen` (21:04:54), #2 `untimed`/`timing_unknown` (21:05:07),
#3 `untimed`/`timing_unknown` (21:14:27), #4 `untimed`/`timing_unknown` (21:16:36) — all four with snapshot hash
`6eb91f581f150169201d3ee10d6453641f45c4a9e46cec0f8fd8bf5ecc63c19a`.

### What the run shows

* **The steward's case: an undated first fetch is stored, and the page edited to an on-time date never pays the team**
  (table above; tx 19, 20, 26, 27, 39, 40).
* **The same on the plain undated page.** `sb-undated`: freeze (tx 17, snapshot `d85b88a8ae3d…`), judgment `untimed` →
  `timing_unknown` recorded with no vote (tx 18, [`0x184fa140…d65389`](https://explorer-studio-dev.genlayer.com/tx/0x184fa140999629242fa1a69ad7fffc797f9d28596f3910cdb655ad33dbd65389)); after the window `expire` (tx 34) and 1 GEN to the
  beneficiary (tx 35). In the previous deploy this settle reverted and stored nothing.
* **A dated late release is not met.** `sb-late`: validators copied `2026-12-19 21:12` for both criteria; the contract
  compared it with the stored deadline `1797714197` (21:03:17 UTC) → `late`, `final_not_shipped` (tx 25); 1 GEN to
  the beneficiary (tx 32).
* **A dated on-time release is met.** `sb-dark-mode`: freeze (tx 11), dates `2026-12-18` → `on_time`, `final_shipped`
  (tx 12); 1 GEN to the team (tx 28); a second settle (tx 13) and a second payout (tx 29) were refused.
* **Nobody settles early.** The team's own settle before the deadline was refused before any fetch (tx 3).
* **Not shipped → beneficiary.** `sb-csv-export`: "coming soon" → `not_released` ×2, `final_not_shipped` (tx 15); tx 30.
* **Whose page.** `sb-no-code`: no bond code → not shipped in code inside the freeze transaction, no model call
  (`finding: code`, tx 16); tx 31.
* **The page cannot be fetched.** `sb-release-page`: `unreachable` (`page_error`), nothing frozen or decided (tx 21); a
  second attempt inside the interval (tx 22) and an expire while the window was open (tx 23) were refused; after the
  window a settle was refused (tx 36), `expire` closed it (tx 37) and the payout went to the beneficiary (tx 38).
* **Payout needs an outcome** (tx 10, tx 33). **A refused payable call keeps the money:** tx 1 named the team as its
  own beneficiary, `open_bond` returned `opened: false` without reverting and booked 1 GEN as a credit (`get_credit`
  read 1000000000000000000 right after), which the team withdrew (tx 41).

### End state (read from chain after the last transaction)

`get_balance` → `{"balance":"0","credits":"0","held":"0"}`

| Bond | Status | Decided by | Readings / attempts | Paid to |
|---|---|---|---|---|
| `sb-dark-mode` | `shipped` | validators | 1 / 2 | team (`0x779D0A1bfB6a0500C040bBe801185183eCe39bFD`) |
| `sb-csv-export` | `not_shipped` | validators | 1 / 2 | beneficiary (`0xBBF0d7690d7b8B77A1b6fD248804aaD5F3aa2764`) |
| `sb-no-code` | `not_shipped` | code | 1 / 1 | beneficiary (`0xBBF0d7690d7b8B77A1b6fD248804aaD5F3aa2764`) |
| `sb-release-page` | `expired` | default | 0 / 1 | beneficiary (`0xBBF0d7690d7b8B77A1b6fD248804aaD5F3aa2764`) |
| `sb-undated` | `expired` | default | 1 / 2 | beneficiary (`0xBBF0d7690d7b8B77A1b6fD248804aaD5F3aa2764`) |
| `sb-late` | `not_shipped` | validators | 1 / 2 | beneficiary (`0xBBF0d7690d7b8B77A1b6fD248804aaD5F3aa2764`) |
| `sb-edited` | `expired` | default | 3 / 4 | beneficiary (`0xBBF0d7690d7b8B77A1b6fD248804aaD5F3aa2764`) |

"Attempts" counts the freeze entry; "readings" counts judgments.

Frozen pages (`get_snapshot`):

* `sb-dark-mode`: sha-256 `b249c9d94b99b1af8d89fa7f283ba6e9ed71f567d82d1ead2c4bd00d2d163433`, 259 chars, read whole: true, bond code present: true, frozen 2026-12-19 21:02:43 UTC
* `sb-csv-export`: sha-256 `8be08ee28c3c4efab1ed2778b9378b2adec4f7b577cdf0be345b76e7b31ea1ca`, 187 chars, read whole: true, bond code present: true, frozen 2026-12-19 21:03:29 UTC
* `sb-no-code`: sha-256 `79e05fbecf6a1630e7271f109a1e0ec9d8dcfabee002760cd9940570fce1a8e5`, 116 chars, read whole: true, bond code present: false, frozen 2026-12-19 21:04:04 UTC
* `sb-undated`: sha-256 `d85b88a8ae3d1b21f994cd02ae722a0764e366ba02e1dd8459f43ceaa083276a`, 164 chars, read whole: true, bond code present: true, frozen 2026-12-19 21:04:17 UTC
* `sb-late`: sha-256 `de64d27188ca1ae9fa60b0f93e9aadbf55a7b1c9e85483168670c543c0f40fe9`, 165 chars, read whole: true, bond code present: true, frozen 2026-12-19 21:13:28 UTC
* `sb-edited`: sha-256 `6eb91f581f150169201d3ee10d6453641f45c4a9e46cec0f8fd8bf5ecc63c19a`, 175 chars, read whole: true, bond code present: true, frozen 2026-12-19 21:04:54 UTC (gist version 1; the URL later served version 2, `d02fd6fb21e1…`)
* `sb-release-page`: `no snapshot yet` (the page was never fetched)

Every attempt is readable with `get_reading(bond_id, n)`. Final wallet balances of the throwaway accounts (test GEN,
after fees): team 93.9990, beneficiary 105.9998, stranger 99.9976.

### What this run did not show

* **A judging transaction that reverts after the freeze** (validators disagree, malformed or forged agreed answer).
  Every reading landed on the first try (no resend in the log). Covered by
  `test_no_path_after_the_freeze_lets_a_retry_see_a_fresh_page` (consensus failure, malformed, forged on-time, model
  error), `test_a_consensus_failure_reverts_the_judgment_but_keeps_the_snapshot`,
  `test_the_stored_snapshot_hash_is_unchanged_after_a_retry`, `test_a_malformed_agreed_answer_reverts`.
* **Validators fetching different text during the freeze.** Covered by
  `test_validators_must_see_the_same_page_or_the_reading_reverts` (nothing is stored).
* **A date-only release on the deadline day, mixed dated/undated criteria.** Unit-tested:
  `test_a_date_only_release_on_the_deadline_day_is_unknown_and_abstains`,
  `test_one_late_criterion_decides_not_shipped_even_if_another_is_undated`,
  `test_an_unreleased_criterion_decides_not_shipped_even_if_another_is_undated`.
* **Three readings by majority, a page longer than 4000 characters, an `unclear` answer.** Covered by
  `test_three_readings_decide_by_majority`, `test_a_not_shipped_answer_from_a_partial_page_counts_for_nothing`,
  `test_a_malformed_or_unjudgeable_answer_counts_for_nothing`.
* **A false date written before the freeze.** A date is the team's own claim on its own page; see the README limits
  ("Backdating before the freeze").
* **Injection.** No injection page was run against live validators; unit-tested only.

## Previous deploys

* `0xA8A8871d3Fa0c62EE7108BeDfdFf0B269a620f93` (2026-12-15, 29 transactions): release dates compared in code, but an
  undated release made `settle` revert, so the snapshot was not saved and a retry would fetch the page again (the
  rejection above). Raw log: [`docs/demo_run_v2.log`](docs/demo_run_v2.log).
* `0xfC833ddFD61f0593978b19169bECfA4Bbe28cBb7` (2026-12-13, 22 transactions): before the release-date check. Raw log:
  [`docs/demo_run_v1.log`](docs/demo_run_v1.log).

Both are superseded: every doc, the console and CI now point at `0xEE69b5Ab461973B15FFe26F4F871C36096f6ea7F`.
