# ShipBond — Studio Dev (chain 61997) deploy record

| | |
|---|---|
| **Network** | GenLayer Studio Dev / Studio Next — chain `61997` |
| **Contract** | [`0xfC833ddFD61f0593978b19169bECfA4Bbe28cBb7`](https://explorer-studio-dev.genlayer.com/address/0xfC833ddFD61f0593978b19169bECfA4Bbe28cBb7) |
| **Deploy tx** | [`0x49a82adc…e97a86`](https://explorer-studio-dev.genlayer.com/tx/0x49a82adccd53242c329d1f5f3e3cd4b3a6768009ffd617bf4279da876ce97a86) from `0x37974183192EeF6A6e9B554faEeF76b150aE27B3`, a throwaway key with no role in the contract |
| **Source** | [`contracts/ShipBond.py`](contracts/ShipBond.py) — runner `py-genlayer:kzybg95x1gn21dw72m7hyg0maaap04n4nx55j9yt6fkdqxtz6bz0` |
| **Source sha256** | `35f367c9ab21b76dd4971d70db796f49da6682d9bc641e6533637b5af29a5447` |

The same file, byte-identical, is in both repositories: [ShipBondCore](https://github.com/valentinzubok/ShipBondCore)
(contract only) and [ShipBond](https://github.com/valentinzubok/ShipBond) (contract + console).

## Verify the source yourself

```bash
curl -s -X POST https://studio-dev.genlayer.com/api -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"gen_getContractCode","params":["0xfC833ddFD61f0593978b19169bECfA4Bbe28cBb7"]}' \
  | python3 -c "import sys,json,base64,hashlib; print(hashlib.sha256(base64.b64decode(json.load(sys.stdin)['result'])).hexdigest())"
shasum -a 256 contracts/ShipBond.py
# both print 35f367c9ab21b76dd4971d70db796f49da6682d9bc641e6533637b5af29a5447
```

CI runs the same comparison on every push (`scripts/verify_deployment.py`); an RPC outage is reported as
"COULD NOT CHECK", not as a mismatch.

## Runner

`py-genlayer:kzybg95x1gn21dw72m7hyg0maaap04n4nx55j9yt6fkdqxtz6bz0` is the runner listed as `latest` for `py-genlayer`
(GenVM executor v0.4) on the [official runners page](https://sdk.genlayer.com/main/executor/v0.4.0/python-sdk/available-runners.html),
read on 2026-12-13. Before this deploy a throwaway probe contract with the same header was deployed and read back on
Studio Dev (probe `0xBE04b9C6B9124e040dd19063b1ad8f04467E15c6`, tx
[`0x8069b459…69ee03`](https://explorer-studio-dev.genlayer.com/tx/0x8069b4599a6ff7ed01fb0f979537a238f0c115d874ec93b6a726a94a6f69ee03)); the `# v0.3.0`
header line is accepted.

## Lint

`sh scripts/lint_current_sdk.sh` — `genvm-lint lint` on the file as deployed, then `check` and `typecheck` on a copy
whose header uses the runner bundled with the public linter (`1jb45aa8…`); the linter cannot download the v0.4 runner.
The contract body is byte-identical. Result on 2026-12-13: `Lint passed (3 checks)`, `Validation passed`
(16 methods: 11 view, 5 write), `No type errors found`.

## The run

All of it ran on 2026-12-13 between 18:11:53 and 18:39:16 UTC as one state-aware script
(`scripts/chain/run.mjs` in the [ShipBond](https://github.com/valentinzubok/ShipBond) project repository; raw log
[`docs/demo_run.log`](docs/demo_run.log)). It reads the chain before every step and waits for chain
time, not for a guess. Accounts are throwaway test keys:

* team `0xb7422Ab534dD1C7D04F06e1205b1a1891c80e9DF` — opens every bond
* beneficiary `0x778D453EAd9f35A40fDa34020b1EC1487CccE90A` — named in every bond except the refused one
* stranger `0xfdD294E8c34f20676b8828bAbAb620362e7B6d07` — runs settle, expire and most payouts (anyone may)

Four bonds of 1 GEN each, one reading decides (`readings_required 1`), 120 s between attempts, deadline 300 s after
opening:

| Bond | Feature | Evidence page | Bond code | Settle window |
|---|---|---|---|---|
| `sb-dark-mode` | Dark mode for Acme Notes | [`shipped.md`](fixtures/pages/shipped.md): released, carries the code | `shipbond-7ffd448e97ba16b1` | 600 s |
| `sb-csv-export` | CSV export for Acme Notes | [`notyet.md`](fixtures/pages/notyet.md): "coming soon", carries the code | `shipbond-3f2df2692a4ad579` | 600 s |
| `sb-no-code` | Offline mode for Acme Notes | [`nocode.md`](fixtures/pages/nocode.md): says released, no bond code | `shipbond-18bfada421dd44a9` | 600 s |
| `sb-release-page` | Plugin API in Acme Notes v3.0 | `https://httpbin.org/status/404`: never returns a page | `shipbond-890fedb42bddf79f` | 1200 s |

**Demo pages.** The repositories were not public during the run, so the pages were served by
`https://httpbin.org/base64/<text>`, a public echo service that returns exactly the text encoded in its URL. They are
demo texts about a made-up app, not a real team's changelog; the URLs and files are in
[`fixtures/pages/`](fixtures/pages/). The frozen text and its sha-256 are on chain (`get_snapshot`).

22 transactions: 7 reverted with a `UserError` and 1 refused in its return value (tx 1). Every call is below, including
the refused ones. Messages and findings are copied from the script's log and chain reads.

| # | Call | Sender | Result | What happened | Tx |
|---|------|--------|--------|---------------|----|
| 1 | `open_bond(sb-self) value 1 GEN` | team | SUCCESS | open with the team as its own beneficiary (refused, value credited) | [`0x6e2ba30e…b3940c`](https://explorer-studio-dev.genlayer.com/tx/0x6e2ba30ef03356b01e4a1d208a7941ed5ad0c815ef41257c1dad888567b3940c) |
| 2 | `open_bond(sb-dark-mode) value 1 GEN` | team | SUCCESS | open the dark-mode bond (1 GEN, deadline in 300 s) | [`0x0c988280…b90d45`](https://explorer-studio-dev.genlayer.com/tx/0x0c98828056516fdb1fbe54db6f91dd51535a69d80c562c8a1444f1a9b6b90d45) |
| 3 | `settle(sb-dark-mode)` | team | **ERROR** | the team settles before the deadline: **UserError** `too early: settle opens at the deadline 1797185815 (2026-12-13 18:16:55 UTC)` | [`0x248b2bb0…b97777`](https://explorer-studio-dev.genlayer.com/tx/0x248b2bb0399c55eadf83da158d6ea3d76e72ff121bed96df305beb56d6b97777) |
| 4 | `open_bond(sb-csv-export) value 1 GEN` | team | SUCCESS | open the CSV-export bond (1 GEN) | [`0xa872cc24…ae49d9`](https://explorer-studio-dev.genlayer.com/tx/0xa872cc24e27fe5e4952022faed7e9c25ffbcf06cb89eb0e88d4ac1d328ae49d9) |
| 5 | `open_bond(sb-no-code) value 1 GEN` | team | SUCCESS | open a bond whose page lacks the bond code (1 GEN) | [`0x6167ed4d…c43b5c`](https://explorer-studio-dev.genlayer.com/tx/0x6167ed4d790db559e9b49d5d6a942dc597fc87f721bcded75b074e5dfbc43b5c) |
| 6 | `open_bond(sb-release-page) value 1 GEN` | team | SUCCESS | open a bond on a release page that never appears (1 GEN) | [`0xe8b2baa7…b582b8`](https://explorer-studio-dev.genlayer.com/tx/0xe8b2baa751a7e0294d3eae102d9cdbfbf9e0cc017ffd5f810e9c31f411b582b8) |
| 7 | `payout(sb-dark-mode)` | stranger | **ERROR** | payout before any outcome: **UserError** `this bond has no outcome yet` | [`0x29bec29c…340686`](https://explorer-studio-dev.genlayer.com/tx/0x29bec29ce6a86ced0b834a5f1ae565e47f587d3cef4e84562cefb4189a340686) |
| 8 | `settle(sb-dark-mode)` | stranger | SUCCESS | settle dark-mode (page shows it shipped) → finding `judged`, criteria [met, met], outcome `final_shipped`, status `shipped` | [`0xe9349511…14f972`](https://explorer-studio-dev.genlayer.com/tx/0xe93495116df3ce181072991e1a881e978a49332ed0a0ca7dfd690c032014f972) |
| 9 | `settle(sb-dark-mode)` | team | **ERROR** | settle dark-mode again: **UserError** `this bond is already decided: shipped` | [`0x6e2dfcec…f2a751`](https://explorer-studio-dev.genlayer.com/tx/0x6e2dfceceafb6bdeb64794463fd9fb3c66a70dbc71091d255149bffe19f2a751) |
| 10 | `settle(sb-csv-export)` | stranger | SUCCESS | settle csv-export (page says coming soon) → finding `judged`, criteria [not met, not met], outcome `final_not_shipped`, status `not_shipped` | [`0xee7016ef…12eb4e`](https://explorer-studio-dev.genlayer.com/tx/0xee7016ef360c7f9a8cb48c0c1319611e5dbfcd760fa5ead607755385e812eb4e) |
| 11 | `settle(sb-no-code)` | stranger | SUCCESS | settle no-code (bond code missing) → finding `code` (bond_code_missing), outcome `final_not_shipped`, status `not_shipped` | [`0xf4ef27dc…33715b`](https://explorer-studio-dev.genlayer.com/tx/0xf4ef27dc8a90e97bcfb2752964cb8176224f4952aae47569a7c8238c0533715b) |
| 12 | `settle(sb-release-page)` | stranger | SUCCESS | settle release-page (page cannot be fetched) → finding `unreachable` (page_error), outcome `no_vote`, status `open` | [`0x40d8eeb7…edd8df`](https://explorer-studio-dev.genlayer.com/tx/0x40d8eeb7e519062d396169c1d3652eef5f15b9b9436dd1141ee23694abedd8df) |
| 13 | `settle(sb-release-page)` | stranger | **ERROR** | settle release-page again before the interval: **UserError** `the next reading opens at 1797186018` | [`0x681b6688…08f3b7`](https://explorer-studio-dev.genlayer.com/tx/0x681b66880c1aa590d3f4853df9b8e77ec37d7d9c5006e103aea911174408f3b7) |
| 14 | `expire(sb-release-page)` | stranger | **ERROR** | expire release-page while the settle window is open: **UserError** `the settle window is still open; expire opens at 1797187049` | [`0x1a47e648…ce223c`](https://explorer-studio-dev.genlayer.com/tx/0x1a47e6481f4cde00295f8941f76f3aa965c5070ff413373ce8d5874a06ce223c) |
| 15 | `payout(sb-dark-mode)` | stranger | SUCCESS | pay out dark-mode (to the team) | [`0x9b7bc608…d5a3b5`](https://explorer-studio-dev.genlayer.com/tx/0x9b7bc608b4520cb6f4887ef90c24988b3c1b908d948e1f4e87eb5aeeecd5a3b5) |
| 16 | `payout(sb-dark-mode)` | beneficiary | **ERROR** | pay out dark-mode again: **UserError** `this bond was already paid to 0xb7422Ab534dD1C7D04F06e1205b1a1891c80e9DF` | [`0x17ae6114…c01283`](https://explorer-studio-dev.genlayer.com/tx/0x17ae61140c8565633f85ca5870ab7c6c172d30664483c9f916e5b4a37cc01283) |
| 17 | `payout(sb-csv-export)` | stranger | SUCCESS | pay out csv-export (to the beneficiary) | [`0x869d5139…66aab5`](https://explorer-studio-dev.genlayer.com/tx/0x869d5139a20434d53c2bb04196cff5853f3c8bc810f3da16a80db6d2e466aab5) |
| 18 | `payout(sb-no-code)` | beneficiary | SUCCESS | pay out no-code (to the beneficiary) | [`0x344be098…32fa3a`](https://explorer-studio-dev.genlayer.com/tx/0x344be0981ca78bc5cbf28130f61ad1cdc6fa65e4d04e5a660e7f86f21132fa3a) |
| 19 | `settle(sb-release-page)` | stranger | **ERROR** | settle release-page after the settle window: **UserError** `the settle window closed at 1797187049; call expire` | [`0x41e2af8e…47c61b`](https://explorer-studio-dev.genlayer.com/tx/0x41e2af8e926cb46a4955bec037285f777f2d4dd9171e3ce07610b99c5047c61b) |
| 20 | `expire(sb-release-page)` | stranger | SUCCESS | expire release-page (nobody proved it shipped) | [`0xcafc0e1c…994c83`](https://explorer-studio-dev.genlayer.com/tx/0xcafc0e1c4bc0b78e279cb1d8c685e07cce09c65dcde880324627915e4d994c83) |
| 21 | `payout(sb-release-page)` | stranger | SUCCESS | pay out release-page (to the beneficiary) | [`0xbe551d18…cd8f93`](https://explorer-studio-dev.genlayer.com/tx/0xbe551d18fc012d25efe7a9cb1de932d57edce3f37dcbc90f4c0460b767cd8f93) |
| 22 | `withdraw_credit()` | team | SUCCESS | the team withdraws the credit from step 1 | [`0xe1bdb900…eb7b61`](https://explorer-studio-dev.genlayer.com/tx/0xe1bdb90083bf040d5fe1194b2bb7a6fdc2c0b30de1808ef2d7038d70a7eb7b61) |

### What the run shows

* **Nobody settles early.** The team's own settle before the deadline was refused before any fetch (tx 3).
* **Shipped → team.** `sb-dark-mode`: validators read the frozen page and agreed every criterion is met →
  `final_shipped`; the payout sent 1 GEN to the team (tx 15); a second settle (tx 9) and a second payout (tx 16) were refused.
* **Not shipped → beneficiary.** `sb-csv-export`: the page says "coming soon" → criteria [not met, not met],
  `final_not_shipped`; 1 GEN to the beneficiary (tx 17).
* **Whose page.** `sb-no-code`: the page claims the feature is released but does not carry the bond code → not shipped,
  decided in code with no model call (`finding: code`, `bond_code_missing`); 1 GEN to the beneficiary (tx 18).
* **The page cannot be fetched.** `sb-release-page`: the attempt was recorded as `unreachable` (`page_error`), nothing
  frozen, nothing decided (tx 12); a second attempt inside the interval (tx 13) and an expire while the window was open
  (tx 14) were refused; after the window a settle was refused (tx 19), `expire` closed it (tx 20) and the payout sent
  1 GEN to the beneficiary (tx 21).
* **Payout needs an outcome.** A payout before any outcome was refused (tx 7).
* **A refused payable call keeps the money.** Tx 1 named the team as its own beneficiary: `open_bond` returned
  `opened: false` without reverting and booked the 1 GEN as a credit (`get_credit` read 1000000000000000000 right after), which the team withdrew (tx 22).

### End state (read from chain after the last transaction)

`get_balance` → `{"balance":"0","credits":"0","held":"0"}`

| Bond | Status | Decided by | Readings / attempts | Paid to |
|---|---|---|---|---|
| `sb-dark-mode` | `shipped` | validators | 1 / 1 | team (`0xb7422Ab534dD1C7D04F06e1205b1a1891c80e9DF`) |
| `sb-csv-export` | `not_shipped` | validators | 1 / 1 | beneficiary (`0x778D453EAd9f35A40fDa34020b1EC1487CccE90A`) |
| `sb-no-code` | `not_shipped` | code | 1 / 1 | beneficiary (`0x778D453EAd9f35A40fDa34020b1EC1487CccE90A`) |
| `sb-release-page` | `expired` | default | 0 / 1 | beneficiary (`0x778D453EAd9f35A40fDa34020b1EC1487CccE90A`) |

Frozen pages (`get_snapshot`):

* `sb-dark-mode`: sha-256 `0cfcfc335605434e951c0d2b1fbe97175ef75b65916195a79423fd1b74ca7c7d`, 259 chars, read whole: true, bond code present: true, frozen 2026-12-13 18:17:05 UTC
* `sb-csv-export`: sha-256 `29e67c331936dc7bc6e5902769d495e28c6b686766e6efb8e0a39fe005f26ad5`, 187 chars, read whole: true, bond code present: true, frozen 2026-12-13 18:17:29 UTC
* `sb-no-code`: sha-256 `4730787b1b121fdae0905f3067fe79d90466930d0874349695e4cd041fa19c85`, 116 chars, read whole: true, bond code present: false, frozen 2026-12-13 18:17:57 UTC
* `sb-release-page`: `no snapshot yet` (the page was never fetched)

Every attempt is readable with `get_reading(bond_id, n)`. Final wallet balances of the throwaway accounts (test GEN,
after fees): team 96.9993, beneficiary 102.9998, stranger 99.9989.

### What this run did not show

* **A reading on which validators disagree.** Every reading landed on the first try, so the "disagreement reverts,
  nothing is recorded, the reading is sent again" path was not exercised on chain (the script checks the attempt count
  after every reading and would have resent it). Covered by `test_a_consensus_failure_reverts_and_records_nothing`,
  `test_validators_must_see_the_same_page_or_the_reading_reverts`,
  `test_a_forged_agreed_answer_with_shipped_not_matching_the_criteria_reverts`.
* **Three readings by majority, a page edited between readings, a page longer than 4000 characters, an `unclear`
  answer.** Not run on chain (they need a page that changes or a model that fails on demand); covered by
  `test_three_readings_decide_by_majority`, `test_the_page_is_frozen_at_the_first_reading_and_later_edits_change_nothing`,
  `test_a_not_shipped_answer_from_a_partial_page_counts_for_nothing`,
  `test_a_malformed_or_unjudgeable_answer_counts_for_nothing`.
* **A real team's page.** The demo pages are fixed texts served by httpbin (see above), not a live changelog.
* **Injection.** No injection page was run against live validators; unit-tested only.
