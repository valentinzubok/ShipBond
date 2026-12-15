# ShipBond — Studio Dev (chain 61997) deploy record

| | |
|---|---|
| **Network** | GenLayer Studio Dev / Studio Next — chain `61997` |
| **Contract** | [`0xA8A8871d3Fa0c62EE7108BeDfdFf0B269a620f93`](https://explorer-studio-dev.genlayer.com/address/0xA8A8871d3Fa0c62EE7108BeDfdFf0B269a620f93) |
| **Deploy tx** | [`0x83e71ada…92dd20`](https://explorer-studio-dev.genlayer.com/tx/0x83e71adabfd06d099dc0de3616c3810faf9c184a423c77992e3138e7de92dd20) from `0xe6b08De40348B8BaeA7F3ef59812294f97Ace4AE`, a throwaway key with no role in the contract |
| **Source** | [`contracts/ShipBond.py`](contracts/ShipBond.py) — runner `py-genlayer:kzybg95x1gn21dw72m7hyg0maaap04n4nx55j9yt6fkdqxtz6bz0` |
| **Source sha256** | `8c960e49ef85e2ca7eceb1b692495f2cd54f01df6de01a5aebd5f0f04c3117e8` |
| **Replaces** | `0xfC833ddFD61f0593978b19169bECfA4Bbe28cBb7` (sha256 `35f367c9…29a5447`), which let a model verdict decide timing. See [What changed](#what-changed-in-this-deploy) |

The same file, byte-identical, is in both repositories: [ShipBondCore](https://github.com/valentinzubok/ShipBondCore)
(contract only) and [ShipBond](https://github.com/valentinzubok/ShipBond) (contract + console).

## What changed in this deploy

Steward request: *a team ships late and posts an undated release with the bond code before the first successful
settlement; validators could count it as shipped and pay the team despite the missed deadline.*

* For every criterion the model now reports two things only: whether the page shows it released, and the date the page
  gives for that release (`released_on`, or `null`). It no longer judges timing.
* The contract compares that date with the deadline stored at `open_bond`, in code (`release_span`, `release_timing`,
  `timed_verdict`). A date-only entry spans the whole UTC day, `HH:MM` a minute, `HH:MM:SS` a second; a criterion is
  met only if that whole span ends at or before the deadline. A span starting after the deadline is late (not met).
* Undated, unparseable, or a date-only release on the deadline day = timing unknown. When the outcome depends on it
  (no criterion is clearly unmet), validators abstain: `settle` reverts with `UserError` "release timing unknown",
  nothing is recorded or frozen, and the bond can only end with the beneficiary (via `expire`).
* The deadline is pinned in the prompt (UTC text and unix seconds) and in the consensus principle; after consensus the
  contract re-derives the finding from the agreed dates and the stored deadline, and reverts on any mismatch.
* Every reading stores `released_on`, `timing` and the `deadline` it was compared against.

## Verify the source yourself

```bash
curl -s -X POST https://studio-dev.genlayer.com/api -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"gen_getContractCode","params":["0xA8A8871d3Fa0c62EE7108BeDfdFf0B269a620f93"]}' \
  | python3 -c "import sys,json,base64,hashlib; print(hashlib.sha256(base64.b64decode(json.load(sys.stdin)['result'])).hexdigest())"
shasum -a 256 contracts/ShipBond.py
# both print 8c960e49ef85e2ca7eceb1b692495f2cd54f01df6de01a5aebd5f0f04c3117e8
```

CI runs the same comparison on every push (`scripts/verify_deployment.py`); an RPC outage is reported as
"COULD NOT CHECK", not as a mismatch.

## Runner

`py-genlayer:kzybg95x1gn21dw72m7hyg0maaap04n4nx55j9yt6fkdqxtz6bz0`, the same runner as the previous deploy (GenVM
executor v0.4, listed as `latest` on the [official runners page](https://sdk.genlayer.com/main/executor/v0.4.0/python-sdk/available-runners.html)
on 2026-12-13). Studio Dev accepted the deploy on 2026-12-15 (tx above, execution `SUCCESS`).

## Lint

`sh scripts/lint_current_sdk.sh` — `genvm-lint lint` on the file as deployed, then `check` and `typecheck` on a copy
whose header uses the runner bundled with the public linter (`1jb45aa8…`); the linter cannot download the v0.4 runner.
The contract body is byte-identical. Result on 2026-12-15: `Lint passed (3 checks)`, `Validation passed`
(16 methods: 11 view, 5 write), `No type errors found`. Tests: `python3 -m pytest -q` → 126 passed.

## The run

All of it ran on 2026-12-15 between 17:18:04 and 17:45:14 UTC as one state-aware script
(`scripts/chain/run.mjs` in the [ShipBond](https://github.com/valentinzubok/ShipBond) project repository; raw log
[`docs/demo_run.log`](docs/demo_run.log)). It reads the chain before every step and waits for chain
time. Accounts are throwaway test keys:

* team `0x6720F8ff944325F36b9253654378FeF0ba16Ce3f` — opens every bond
* beneficiary `0xb22486C043faD2C7da93511AE7d49619e8A188a1` — named in every bond except the refused one
* stranger `0x4DBC803e089f7A8622dA66caEebD8C06632614C3` — runs settle, expire and most payouts (anyone may)

Six bonds of 1 GEN each, one reading decides (`readings_required 1`), 120 s between attempts, deadline 300 s after
opening:

| Bond | Feature | Evidence page | Bond code | Settle window |
|---|---|---|---|---|
| `sb-dark-mode` | Dark mode for Acme Notes | [`shipped.md`](fixtures/pages/shipped.md): released, dated 2026-12-14 (on time), carries the code | `shipbond-7ef3e48f9671913a` | 600 s |
| `sb-csv-export` | CSV export for Acme Notes | [`notyet.md`](fixtures/pages/notyet.md): "coming soon", carries the code | `shipbond-66b84e999404a038` | 600 s |
| `sb-no-code` | Offline mode for Acme Notes | [`nocode.md`](fixtures/pages/nocode.md): says released, no bond code | `shipbond-7c46fe433d4dab8a` | 600 s |
| `sb-release-page` | Plugin API in Acme Notes v3.0 | `https://httpbin.org/status/404`: never returns a page | `shipbond-ed63db402dbb64e7` | 1200 s |
| `sb-undated` | Tags for Acme Notes | [`undated.md`](fixtures/pages/undated.md): **undated** release, carries the code (the steward's case) | `shipbond-c5938faeabf51fdd` | 600 s |
| `sb-late` | Note templates for Acme Notes | [`late.md`](fixtures/pages/late.md): released "2026-12-15 17:32 UTC", after the deadline 2026-12-15 17:23:54 UTC | `shipbond-c76cbfc247ba757c` | 1200 s |

**Demo pages.** Served by `https://httpbin.org/base64/<text>`, a public echo service that returns exactly the text
encoded in its URL; demo texts about a made-up app, not a real team's changelog. URLs and files are in
[`fixtures/pages/`](fixtures/pages/). The frozen text and its sha-256 are on chain (`get_snapshot`).

29 transactions: 8 reverted with a `UserError` and 1 refused in its return value (tx 1). Every call is below, including
the refused ones. Messages and findings are copied from the script's log and chain reads (`scripts/chain/gen_record.py
docs/demo_run.log`).

| # | Call | Sender | Result | What happened | Tx |
|---|------|--------|--------|---------------|----|
| 1 | `open_bond(sb-self) value 1 GEN` | team | SUCCESS | open with the team as its own beneficiary (refused, value credited) | [`0x6c0f46c9…beb17e`](https://explorer-studio-dev.genlayer.com/tx/0x6c0f46c9e8003f0f855250bec649b4d44f22ccef1fc802041d234c21e8beb17e) |
| 2 | `open_bond(sb-dark-mode) value 1 GEN` | team | SUCCESS | open the dark-mode bond (page dated the day before, 1 GEN, deadline in 300 s) | [`0x4c144009…ddca1f`](https://explorer-studio-dev.genlayer.com/tx/0x4c144009ea36c73cd60d1aac6355b59d04819945e0368fa254c9f98fa8ddca1f) |
| 3 | `settle(sb-dark-mode)` | team | **ERROR** | the team settles before the deadline: **UserError** `too early: settle opens at the deadline 1797355385 (2026-12-15 17:23:05 UTC)` | [`0x62af2e74…27b5f5`](https://explorer-studio-dev.genlayer.com/tx/0x62af2e747391dd731fbca8d928d8a398470f172a5659940f32254c392a27b5f5) |
| 4 | `open_bond(sb-csv-export) value 1 GEN` | team | SUCCESS | open the CSV-export bond (1 GEN) | [`0xa05c31c1…c75983`](https://explorer-studio-dev.genlayer.com/tx/0xa05c31c1d33a730a3ac9af0499a6e198e54d62fc0f283e03f798221c57c75983) |
| 5 | `open_bond(sb-no-code) value 1 GEN` | team | SUCCESS | open a bond whose page lacks the bond code (1 GEN) | [`0xee249987…458a43`](https://explorer-studio-dev.genlayer.com/tx/0xee2499870175085e09ea3d67e89de59b43dd5ae394a279f35d6512766c458a43) |
| 6 | `open_bond(sb-release-page) value 1 GEN` | team | SUCCESS | open a bond on a release page that never appears (1 GEN) | [`0x4252c440…6ce270`](https://explorer-studio-dev.genlayer.com/tx/0x4252c440ad2ef11afe489d0c57f9bee39ba4370c27d8e8c66bd0ef98a66ce270) |
| 7 | `open_bond(sb-undated) value 1 GEN` | team | SUCCESS | open a bond whose page shows an UNDATED release with the code (1 GEN) | [`0x3c4446d6…d5af72`](https://explorer-studio-dev.genlayer.com/tx/0x3c4446d6acc4838db3ac85ff076d80600337134c24819d0c75dc6b99eed5af72) |
| 8 | `open_bond(sb-late) value 1 GEN` | team | SUCCESS | open a bond whose page dates the release AFTER the deadline (1 GEN) | [`0xbd9d1c08…f7a21f`](https://explorer-studio-dev.genlayer.com/tx/0xbd9d1c082bbd7fc467223c0ee2d62980bfffc60d2dcacfb028de392992f7a21f) |
| 9 | `payout(sb-dark-mode)` | stranger | **ERROR** | payout before any outcome: **UserError** `this bond has no outcome yet` | [`0xbcaebf26…c8bc2a`](https://explorer-studio-dev.genlayer.com/tx/0xbcaebf266760bcb1a574463b36245c5822cd5db74e3d0bc78d7ac1b0adc8bc2a) |
| 10 | `settle(sb-dark-mode)` | stranger | SUCCESS | settle dark-mode (page dated before the deadline) → finding `judged`, criteria [met, met; release dates [2026-12-14 on_time, 2026-12-14 on_time] vs deadline 1797355385], outcome `final_shipped`, status `shipped` | [`0xf66b24c7…1ec475`](https://explorer-studio-dev.genlayer.com/tx/0xf66b24c7994d461411ef40c78ce74722ba297a980e7170a329ac8a4dc81ec475) |
| 11 | `settle(sb-dark-mode)` | team | **ERROR** | settle dark-mode again: **UserError** `this bond is already decided: shipped` | [`0xa6b1959c…390fb9`](https://explorer-studio-dev.genlayer.com/tx/0xa6b1959c64886021e9b095507148f20ade3a1b018bc22f9633b7988065390fb9) |
| 12 | `settle(sb-csv-export)` | stranger | SUCCESS | settle csv-export (page says coming soon) → finding `judged`, criteria [not met, not met; release dates [undated not_released, undated not_released] vs deadline 1797355401], outcome `final_not_shipped`, status `not_shipped` | [`0xa3b7da8d…1e0ac4`](https://explorer-studio-dev.genlayer.com/tx/0xa3b7da8d9aa5d72c847a7a8725e411e14c6b2d7154704b4e11840985ce1e0ac4) |
| 13 | `settle(sb-no-code)` | stranger | SUCCESS | settle no-code (bond code missing) → finding `code` (bond_code_missing), outcome `final_not_shipped`, status `not_shipped` | [`0xe87ce191…f59d74`](https://explorer-studio-dev.genlayer.com/tx/0xe87ce19154a2e023b3157d9a04838e26aef519ac86bbdaed4b10dbb0c2f59d74) |
| 14 | `settle(sb-undated)` | stranger | **ERROR** | settle undated (release has no date: validators abstain): **UserError** `release timing unknown: the page does not date the release at or before the deadline 2026-12-15 17:23:46 UTC; validators abstain and nothing is recorded` | [`0xb2b6f6d0…e206c9`](https://explorer-studio-dev.genlayer.com/tx/0xb2b6f6d0077555ead5c2fde26ce4229e1aad03ecd53860dce358289d4de206c9) |
| 15 | `settle(sb-release-page)` | stranger | SUCCESS | settle release-page (page cannot be fetched) → finding `unreachable` (page_error), outcome `no_vote`, status `open` | [`0xf884378e…e3b913`](https://explorer-studio-dev.genlayer.com/tx/0xf884378ebfae1e89b108c8694fbfc09eb2ef3184500142abd18e4a8622e3b913) |
| 16 | `settle(sb-release-page)` | stranger | **ERROR** | settle release-page again before the interval: **UserError** `the next reading opens at 1797355614` | [`0xf0424bc7…d9700c`](https://explorer-studio-dev.genlayer.com/tx/0xf0424bc70e8d707afb1e260f956f0b70b1ad51dd3d8abbc241ad294eecd9700c) |
| 17 | `expire(sb-release-page)` | stranger | **ERROR** | expire release-page while the settle window is open: **UserError** `the settle window is still open; expire opens at 1797356618` | [`0xce5f684d…f0a5f1`](https://explorer-studio-dev.genlayer.com/tx/0xce5f684d308de59ae42d82416041a694e9a80a8afae51ac080011f78b6f0a5f1) |
| 18 | `settle(sb-late)` | stranger | SUCCESS | settle late (release dated after the deadline) → finding `judged`, criteria [not met, not met; release dates [2026-12-15 17:32 late, 2026-12-15 17:32 late] vs deadline 1797355434], outcome `final_not_shipped`, status `not_shipped` | [`0xd1d3e418…b19d2e`](https://explorer-studio-dev.genlayer.com/tx/0xd1d3e418932390c1b2c4201116fd28098f5375418872e7027ebe0b83c2b19d2e) |
| 19 | `payout(sb-dark-mode)` | stranger | SUCCESS | pay out dark-mode (to the team) | [`0xefa4f8fa…9e8905`](https://explorer-studio-dev.genlayer.com/tx/0xefa4f8fa8c029546843747935dae958cc9daa857c91f13d858475f7e4a9e8905) |
| 20 | `payout(sb-dark-mode)` | beneficiary | **ERROR** | pay out dark-mode again: **UserError** `this bond was already paid to 0x6720F8ff944325F36b9253654378FeF0ba16Ce3f` | [`0xf9c17ead…026186`](https://explorer-studio-dev.genlayer.com/tx/0xf9c17eadee2d80e04f4ceb70a4378e779ebcf5904999973aafd0757453026186) |
| 21 | `payout(sb-csv-export)` | stranger | SUCCESS | pay out csv-export (to the beneficiary) | [`0xf11695f3…b22925`](https://explorer-studio-dev.genlayer.com/tx/0xf11695f3de2f955e6ecaf81809413026d42fd9e163399eb582a8efb823b22925) |
| 22 | `payout(sb-no-code)` | beneficiary | SUCCESS | pay out no-code (to the beneficiary) | [`0x9d77e128…e95a7a`](https://explorer-studio-dev.genlayer.com/tx/0x9d77e12866553027218df3f6b0dc0782091ff05bbe88bc333558c1423ae95a7a) |
| 23 | `payout(sb-late)` | stranger | SUCCESS | pay out late (to the beneficiary) | [`0x7c7f9aa7…1147a6`](https://explorer-studio-dev.genlayer.com/tx/0x7c7f9aa782273b22b2898713f513fa5b0b7bad30850e6720e01c8f95a71147a6) |
| 24 | `expire(sb-undated)` | stranger | SUCCESS | expire undated (the release was never dated on time) | [`0x331ef625…055e1a`](https://explorer-studio-dev.genlayer.com/tx/0x331ef62510a4dc352a6705d14341899b389b4129169da461d892d057ce055e1a) |
| 25 | `payout(sb-undated)` | stranger | SUCCESS | pay out undated (to the beneficiary, not the team) | [`0x8eb20147…f35e9a`](https://explorer-studio-dev.genlayer.com/tx/0x8eb201473b1ce7a98f5fa3f87de0b96d24b97e3adedf89ebaae18cc9d6f35e9a) |
| 26 | `settle(sb-release-page)` | stranger | **ERROR** | settle release-page after the settle window: **UserError** `the settle window closed at 1797356618; call expire` | [`0x7ffde525…db2a6c`](https://explorer-studio-dev.genlayer.com/tx/0x7ffde52589623bfb219fae9482a96baff7eeba37e5cef2b89d4967df7adb2a6c) |
| 27 | `expire(sb-release-page)` | stranger | SUCCESS | expire release-page (nobody proved it shipped) | [`0x2c1795c4…92aad5`](https://explorer-studio-dev.genlayer.com/tx/0x2c1795c499b48a5700a772fc71a35be256a45968b8281b1b18c9699d7692aad5) |
| 28 | `payout(sb-release-page)` | stranger | SUCCESS | pay out release-page (to the beneficiary) | [`0x5cac9ad9…90d844`](https://explorer-studio-dev.genlayer.com/tx/0x5cac9ad939cf37f6da75bc722bb8cc142b8fa06c68a2e02412ef8eaa5190d844) |
| 29 | `withdraw_credit()` | team | SUCCESS | the team withdraws the credit from step 1 | [`0x813bb789…466091`](https://explorer-studio-dev.genlayer.com/tx/0x813bb78904ef208016f67eb70e8d849a45fea0fd9b0cbd0ae38c6ce97b466091) |

### What the run shows

* **An undated release does not pay the team (the steward's case).** `sb-undated`: the page shows the release with the
  bond code but no date. `settle` reverted: **UserError** `release timing unknown: the page does not date the release at
  or before the deadline 2026-12-15 17:23:46 UTC; validators abstain and nothing is recorded` (tx 14,
  [`0xb2b6f6d0…e206c9`](https://explorer-studio-dev.genlayer.com/tx/0xb2b6f6d0077555ead5c2fde26ce4229e1aad03ecd53860dce358289d4de206c9)).
  Read right after: status `open`, 0 attempts, no snapshot. After the settle window `expire` closed it (tx 24) and the
  payout sent 1 GEN to the beneficiary, not the team (tx 25).
* **A dated late release is not met.** `sb-late`: validators copied `2026-12-15 17:32` for both criteria; the contract
  compared it with the stored deadline `1797355434` (17:23:54 UTC) → timing `late`, criteria [not met, not met],
  `final_not_shipped` (tx 18); 1 GEN to the beneficiary (tx 23).
* **A dated on-time release is met.** `sb-dark-mode`: dates `2026-12-14` → `on_time` vs deadline `1797355385`,
  `final_shipped` (tx 10); 1 GEN to the team (tx 19); a second settle (tx 11) and a second payout (tx 20) were refused.
* **Nobody settles early.** The team's own settle before the deadline was refused before any fetch (tx 3).
* **Not shipped → beneficiary.** `sb-csv-export`: "coming soon" → `not_released` ×2, `final_not_shipped`; tx 21.
* **Whose page.** `sb-no-code`: no bond code → not shipped in code, no model call (`finding: code`); tx 22.
* **The page cannot be fetched.** `sb-release-page`: `unreachable` (`page_error`), nothing frozen or decided (tx 15); a
  second attempt inside the interval (tx 16) and an expire while the window was open (tx 17) were refused; after the
  window a settle was refused (tx 26), `expire` closed it (tx 27) and the payout went to the beneficiary (tx 28).
* **Payout needs an outcome** (tx 9). **A refused payable call keeps the money:** tx 1 named the team as its own
  beneficiary, `open_bond` returned `opened: false` without reverting and booked 1 GEN as a credit (`get_credit` read
  1000000000000000000 right after), which the team withdrew (tx 29).

### End state (read from chain after the last transaction)

`get_balance` → `{"balance":"0","credits":"0","held":"0"}`

| Bond | Status | Decided by | Readings / attempts | Paid to |
|---|---|---|---|---|
| `sb-dark-mode` | `shipped` | validators | 1 / 1 | team (`0x6720F8ff944325F36b9253654378FeF0ba16Ce3f`) |
| `sb-csv-export` | `not_shipped` | validators | 1 / 1 | beneficiary (`0xb22486C043faD2C7da93511AE7d49619e8A188a1`) |
| `sb-no-code` | `not_shipped` | code | 1 / 1 | beneficiary (`0xb22486C043faD2C7da93511AE7d49619e8A188a1`) |
| `sb-release-page` | `expired` | default | 0 / 1 | beneficiary (`0xb22486C043faD2C7da93511AE7d49619e8A188a1`) |
| `sb-undated` | `expired` | default | 0 / 0 | beneficiary (`0xb22486C043faD2C7da93511AE7d49619e8A188a1`) |
| `sb-late` | `not_shipped` | validators | 1 / 1 | beneficiary (`0xb22486C043faD2C7da93511AE7d49619e8A188a1`) |

Frozen pages (`get_snapshot`):

* `sb-dark-mode`: sha-256 `81d422575d412f39dec9776c0c7d8f8b3f3f4fc427f0a32e8f391d5f4ca798c3`, 259 chars, read whole: true, bond code present: true, frozen 2026-12-15 17:23:10 UTC
* `sb-csv-export`: sha-256 `a9aac07a5cb8e045b0439c4e0dbb1cd3d8eecd756a7bf5adb135fe5ebf83a332`, 187 chars, read whole: true, bond code present: true, frozen 2026-12-15 17:23:44 UTC
* `sb-no-code`: sha-256 `9cc51da6a60c281956f81a46eced956f21bb5fa64f90f10e3cad2e367c4a1b14`, 116 chars, read whole: true, bond code present: false, frozen 2026-12-15 17:24:09 UTC
* `sb-late`: sha-256 `8dd0434c88875da3bccd102a65341fefed53ee2ff787fb3f639f2e0506a6aeae`, 165 chars, read whole: true, bond code present: true, frozen 2026-12-15 17:34:05 UTC
* `sb-release-page`: `no snapshot yet` (the page was never fetched)
* `sb-undated`: `no snapshot yet` (the abstaining settle reverted, so nothing was frozen)

Every attempt is readable with `get_reading(bond_id, n)`. Final wallet balances of the throwaway accounts (test GEN,
after fees): team 94.9992, beneficiary 104.9998, stranger 99.9983.

### What this run did not show

* **A reading on which validators disagree.** Every reading landed on the first try (no resend in the log). Covered by
  `test_a_consensus_failure_reverts_and_records_nothing`, `test_validators_must_see_the_same_page_or_the_reading_reverts`,
  `test_a_forged_agreed_answer_with_shipped_not_matching_the_criteria_reverts`,
  `test_a_forged_agreed_answer_whose_timing_does_not_follow_from_its_dates_reverts`.
* **A date-only release on the deadline day, mixed dated/undated criteria.** Unit-tested:
  `test_a_date_only_release_on_the_deadline_day_is_unknown_and_abstains`,
  `test_one_late_criterion_decides_not_shipped_even_if_another_is_undated`,
  `test_an_unreleased_criterion_decides_not_shipped_even_if_another_is_undated`.
* **Three readings by majority, a page edited between readings, a page longer than 4000 characters, an `unclear`
  answer.** Covered by `test_three_readings_decide_by_majority`,
  `test_the_page_is_frozen_at_the_first_reading_and_later_edits_change_nothing`,
  `test_a_not_shipped_answer_from_a_partial_page_counts_for_nothing`,
  `test_a_malformed_or_unjudgeable_answer_counts_for_nothing`.
* **A false date.** A date is the team's own claim on its own page; see the README limits ("Backdating").
* **Injection.** No injection page was run against live validators; unit-tested only.

## Previous deploy

`0xfC833ddFD61f0593978b19169bECfA4Bbe28cBb7` (2026-12-13, 22 transactions) ran the same lifecycle before the release-date
check; its raw log is kept as [`docs/demo_run_v1.log`](docs/demo_run_v1.log). It is superseded: every doc, the console and
CI now point at `0xA8A8871d3Fa0c62EE7108BeDfdFf0B269a620f93`.
