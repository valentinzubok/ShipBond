# ShipBond

<p align="center">
  <img src="assets/logo.png" alt="ShipBond" width="120" />
</p>

<p align="center">
  <strong>A delivery bond for a public roadmap promise: the team escrows GEN behind "feature X ships by date D", and after the deadline validators read the team's own page and must agree whether it shipped.</strong>
</p>

<p align="center">
  <a href="https://github.com/valentinzubok/ShipBond/actions/workflows/ci.yml"><img src="https://github.com/valentinzubok/ShipBond/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://valentinzubok.github.io/ShipBond/"><img src="https://img.shields.io/badge/console-live-4ade80?style=flat-square" alt="Console" /></a>
  <img src="https://img.shields.io/badge/GenLayer-Studio%20Dev%2061997-f472b6?style=flat-square" alt="Studio Dev" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue?style=flat-square" alt="MIT" /></a>
</p>

---

## The trust problem

"Dark mode ships in Q4." Public roadmaps slip all the time and nothing happens: the promise cost the team
nothing, and whether it was kept is argued later by people who each read the changelog their own way. A team
that wants its roadmap to be believed has no cheap way to put something behind it, and a person who wants to
check has nobody neutral to ask.

**ShipBond lets the team escrow money behind one promise and fixes, before anything is shipped, the page that
will prove it, what "shipped" means and the date. After the deadline anyone can ask validators to read that
page; they must agree on one boolean, `shipped`. Shipped: the bond goes back to the team. Not shipped: it goes
to a beneficiary the team named at creation.** Nobody, including the team and the deployer, can change the
page, the brief, the date or the beneficiary afterwards.

This repository holds the contract and a web console: **https://valentinzubok.github.io/ShipBond/**. The same
contract file, byte-identical, is the Intelligent Contract repository [ShipBondCore](https://github.com/valentinzubok/ShipBondCore).

```
open_bond(bond_id, feature, criteria, evidence_url, beneficiary,
          ship_window, settle_window, readings_required, reading_interval)
                 PAYABLE, the team, value >= 1 GEN. Fixes everything for good. No owner, no setters,
                 no cancel. The deadline is ship_window seconds after this transaction.
settle(bond_id)  anyone, AT or after the deadline and BEFORE deadline + settle_window, a full
                 reading_interval after the previous attempt. The first settle that can read the page
                 freezes it (sha-256 of the whole text); every later reading judges that frozen copy.
                 The bond code must be on the page (checked in code). Validators answer per criterion
                 and MUST AGREE ON `shipped`; 1 or 3 readings decide by majority, counted in code
expire(bond_id)  anyone, AT or after deadline + settle_window, if nothing was decided -> beneficiary
payout(bond_id)  anyone, once, after an outcome: shipped -> team; not shipped / expired -> beneficiary
withdraw_credit()            take back what open_bond refused to escrow
get_bond_code(bond_id, team) the code the team shows on the page (known before opening)
get_schedule / get_snapshot / get_reading(bond_id, n) / list_bonds(offset, limit) / get_events
```

## Design decisions (and why)

| Decision | Why |
|---|---|
| **A fixed beneficiary, not a pool of backers.** If the feature is not shipped the whole bond goes to one address the team chose at creation (a user fund, a community treasury, the customer who was promised the feature). | It is the simplest design that is sound. Pro-rata payouts to backers who pledge would need a pledge deadline before the outcome is visible, an uncapped list of backers and dust handling, and a small late pledge would buy a large share of a large bond (a free option on someone else's failure). One beneficiary fixed at creation is exactly what the team knowingly risks, and anyone can read it before trusting the promise. |
| **The page is fixed at creation; the snapshot is taken at the first reading after the deadline.** | The team cannot choose a friendlier page later. Freezing once means three readings judge the same text, so editing the page between readings changes nothing. |
| **The bond code must be on the page** (`shipbond-` + 16 hex of `sha256(bond_id:team)`), checked in code over the whole page. | It shows the publisher of the page took part in this bond, so a page about a similar feature by someone else cannot be used, and a code that is not there cannot be "found" by a model. Missing code = not shipped, no model call. |
| **Unreachable page, unclear answer or a "not shipped" from an incomplete reading decide nothing; if nothing is decided by the end of the settle window the bond goes to the beneficiary.** | Proving the ship is the team's job and the team controls the page. A default refund to the team would let a team that did not ship escape by taking its page down or by blocking validators. |
| **Nobody can settle before the deadline, not even the team.** | One clear time for the question. An early "shipped" path would let the team call for readings again and again until one comes out the way it wants. |
| **`payout` is a separate call anyone can send.** | The verdict transaction moves no money; the payout names its payee from the stored outcome, and a beneficiary that never calls (a treasury contract, a lost key) cannot block the money from leaving. |

### How it differs from the other contracts in this account

| Contract | What decides | Who chooses the evidence | ShipBond instead |
|---|---|---|---|
| ScoreBond | a 0-100 score of deliveries the provider submits during a window | the provider, per delivery | one page fixed at creation, a boolean against acceptance criteria, judged once after a date |
| ReputationStake | an arbiter asks for a slash with an evidence URL inside a policy | the arbiter, at dispute time | nobody chooses anything after creation; anyone can settle |
| TrancheGate | repeated reviews release grant tranches to a grantee | the funder fixes the page | the team bonds its own promise; one outcome, money to the team or a beneficiary |
| OutageCover | a provider status page reports an incident, buyers are paid | a declared provider site | the team's own changelog must show the feature as released |

## Risk table: what a reader can check before believing a bonded promise

| Risk | What stops it | Named tests |
|---|---|---|
| The team does not actually put money behind the promise | The bond (>= 1 GEN) is escrowed at `open_bond`; there is no cancel and no owner | `test_the_bond_is_escrowed_at_open`, `test_no_owner_no_setters_no_cancel`, `test_the_payout_before_an_outcome_is_refused` |
| The team changes the page, the brief, the date or the beneficiary later | All fixed at creation, no setters; `settle`, `expire` and `payout` take a bond id only | `test_the_evidence_url_and_brief_are_stored_as_given_at_creation`, `test_settle_takes_a_bond_id_only`, `test_no_owner_no_setters_no_cancel` |
| The team names itself as beneficiary | Refused at creation (a second wallet is still possible: see the limits) | `test_a_refused_open_never_raises_and_credits_everything` (case `beneficiary`/`TEAM`) |
| The team settles early | Every settle before the deadline is refused, for every caller, before any fetch | `test_settle_before_the_deadline_is_refused_even_for_the_team`, `test_settle_at_the_deadline_is_accepted` |
| Transaction order at the end of the window chooses the outcome | `settle` only `deadline <= now < settle_end`, `expire` only `now >= settle_end`; `get_schedule` derives from the same comparisons | `test_settle_at_the_end_of_the_window_is_refused`, `test_settle_one_second_before_the_window_closes_is_accepted`, `test_expire_one_second_before_the_end_of_the_window_is_refused`, `test_expire_at_the_end_of_the_window_pays_the_beneficiary`, `test_the_schedule_never_offers_settle_and_expire_at_the_same_second` |
| Readings are spammed until one comes out right | A full `reading_interval` (elapsed seconds, stored on chain) after the previous attempt, unreachable attempts included | `test_a_reading_before_the_interval_is_refused`, `test_an_unreachable_attempt_still_waits_a_full_interval`, `test_the_schedule_shows_the_next_reading_time`, `test_deadlines_are_elapsed_seconds_from_creation` |
| Settle is called twice / the bond is paid twice | After an outcome `settle` and `expire` are refused; `payout` works once | `test_settle_after_the_outcome_is_refused`, `test_expire_after_an_outcome_is_refused`, `test_payout_twice_is_refused` |
| The page cannot be fetched | Recorded as an `unreachable` attempt (kept as evidence), nothing frozen, nothing decided; the next attempt may read it | `test_an_unreachable_page_records_an_attempt_and_decides_nothing`, `test_an_empty_page_counts_as_unreachable`, `test_a_page_that_comes_back_is_read_on_the_next_attempt` |
| The page stays down, or nobody settles | `expire` after the settle window sends the bond to the beneficiary; no money is ever stuck | `test_a_page_down_for_the_whole_window_ends_with_the_beneficiary`, `test_nobody_settles_and_expire_moves_the_bond`, `test_a_half_finished_three_reading_bond_expires_to_the_beneficiary` |
| The page changes (edited between readings, or differs between validators) | Frozen once at the first successful reading; later readings judge the frozen copy. Validators must freeze identical text (`strict_eq` on the page only) or the transaction reverts | `test_the_page_is_frozen_at_the_first_reading_and_later_edits_change_nothing`, `test_validators_must_see_the_same_page_or_the_reading_reverts`, `test_the_frozen_entry_has_no_node_specific_error_text` |
| Someone else's page about a similar feature is used | The page must carry this bond's code; another team's or bond's code does not count; decided in code over the whole page | `test_a_page_without_the_bond_code_is_not_shipped_in_code_without_the_model`, `test_another_teams_code_does_not_count`, `test_the_bond_code_differs_per_team_and_per_bond`, `test_the_code_is_found_anywhere_in_a_long_page` |
| Validators agree loosely and still disagree on who is paid | The principle binds `shipped`: one validator saying shipped and another not is a disagreement, the reading reverts. The contract re-checks `shipped == all(criteria)`. No `strict_eq` fallback | `test_the_principle_binds_shipped`, `test_a_consensus_failure_reverts_and_records_nothing`, `test_there_is_no_strict_eq_fallback_for_the_verdict`, `test_a_forged_agreed_answer_with_shipped_not_matching_the_criteria_reverts`, `test_a_malformed_agreed_answer_reverts` |
| A malformed or evasive model answer decides | Only a JSON array of exactly one real boolean per criterion counts; `"true"`, `1`, a wrong length, `unjudgeable` or a model error is an `unclear` reading that counts for nothing (kept) | `test_a_malformed_or_unjudgeable_answer_counts_for_nothing` (11 cases), `test_shipped_is_computed_in_code_from_every_criterion` |
| One odd reading decides | `readings_required = 3` decides by majority of readings a full interval apart; 2 is refused | `test_three_readings_decide_by_majority`, `test_two_agreeing_readings_of_three_are_final` |
| "Not shipped" from a page only partly read | A page within 4000 characters is read whole. A longer one keeps the head, windows around the bond code and the feature's words, then uncovered stretches, and is marked incomplete; from it only "shipped" counts | `test_a_page_within_the_budget_is_read_whole`, `test_a_long_page_keeps_the_head_and_windows_around_the_code_and_feature_words`, `test_a_long_page_fills_the_budget_with_uncovered_stretches`, `test_a_not_shipped_answer_from_a_partial_page_counts_for_nothing`, `test_a_shipped_answer_from_a_partial_page_counts`, `test_the_prompt_says_when_the_page_was_read_only_in_excerpts` |
| The page talks the model into "shipped" | Page, feature and criteria are fenced as untrusted data, fence markers scrubbed; plans, "coming soon", betas and releases dated after the deadline are NOT MET by rule; instruction-like phrasing is flagged and stored with the reading | `test_the_page_and_brief_are_fenced_as_untrusted_data`, `test_fence_markers_inside_the_page_are_scrubbed`, `test_injection_phrasing_is_flagged_and_stored_with_the_reading` |
| Money goes to someone else | Only the team (shipped) or the beneficiary (not shipped / expired) is ever paid, plus credits to their owner; books updated before the external transfer | `test_shipped_returns_the_bond_to_the_team`, `test_not_shipped_sends_the_bond_to_the_beneficiary`, `test_money_leaves_only_to_the_team_the_beneficiary_or_a_credit_holder`, `test_the_payout_updates_the_books_before_the_transfer` |
| A refused payable call swallows the money | `open_bond` never raises once value is attached: the whole amount becomes a credit; `withdraw_credit` pays it back | `test_a_refused_open_never_raises_and_credits_everything` (27 cases), `test_a_bond_below_one_gen_is_refused_with_credit`, `test_a_taken_bond_id_is_refused_with_credit`, `test_open_without_value_raises_and_records_nothing`, `test_withdraw_credit_pays_back_once` |
| The evidence disappears | The frozen page (text, sha-256, total chars, completeness) and every attempt (finding, reason, per-criterion answers, votes, flags, who, when) stay on chain | `test_every_reading_is_kept_with_its_evidence`, `test_events_record_each_step` |
| The registry fills up | No cap: `TreeMap`s with a `DynArray` index, >= 1 GEN per bond, paged views | `test_many_bonds_have_no_cap_and_are_paged`, `test_a_new_bond_works_after_heavy_history`, `test_events_are_paged`, `test_unknown_ids_are_refused_or_reported` |
| The books drift | balance == held + credits after every step of a 300-step random run, and 0 at the end | `test_the_books_balance_through_a_random_run` |

### What you still trust (limits, stated plainly)

* **The page tells the truth.** ShipBond checks what the team's own public page says, not the product. A team
  that writes "released" on its changelog without releasing is exposed by its users, not by the contract. Write
  criteria a page can prove (a settings path, a version number, a documented endpoint).
* **Backdating after the deadline.** The page is frozen at the first successful reading in the settle window,
  not at the deadline itself. A team could add a backdated entry between the deadline and that reading; the prompt
  treats releases dated after the deadline as not met, but a false date is still a false date. A beneficiary who
  cares should call `settle` right at the deadline (it is open to anyone).
* **Second wallets.** The team cannot name its own address as beneficiary, but it can name another wallet it
  controls. Read who the beneficiary is before you believe the bond means anything.
* **Dynamic pages.** Validators must freeze identical text. A page that changes per request (timestamps,
  personalised content) never freezes, every reading reverts, and the bond ends with the beneficiary. Use a
  static changelog, release or docs page.
* **Network liveness.** If the network cannot complete a reading for the whole settle window, the bond goes to
  the beneficiary. Choose a settle window long enough for retries (the demo uses minutes; real bonds should use
  days).
* **Validators read honestly** and must agree on `shipped`; the per-criterion list stored with a reading is the
  leading validator's explanation.
* **Injection resistance is unit-tested only.** No injection page was run against live validators.
* **Ids** are lower-case `a-z 0-9 - _ .`; identify a bond by its team as well as by its id.

## Live

| | |
|---|---|
| Network | GenLayer Studio Dev / Studio Next — chain `61997` |
| Contract | [`0xfC833ddFD61f0593978b19169bECfA4Bbe28cBb7`](https://explorer-studio-dev.genlayer.com/address/0xfC833ddFD61f0593978b19169bECfA4Bbe28cBb7) — CI checks the deployed code equals [`contracts/ShipBond.py`](contracts/ShipBond.py) (sha-256 `35f367c9ab21b76dd4971d70db796f49da6682d9bc641e6533637b5af29a5447`) |
| Runner | `py-genlayer:kzybg95x1gn21dw72m7hyg0maaap04n4nx55j9yt6fkdqxtz6bz0` (GenVM v0.4, current on the [official runners page](https://sdk.genlayer.com/main/executor/v0.4.0/python-sdk/available-runners.html) on 2026-12-13) |
| Deploy record | [`STUDIO_DEV_DEPLOY.md`](STUDIO_DEV_DEPLOY.md) — four 1 GEN bonds, 22 transactions, 8 of them refused calls (the team settling before the deadline, settle twice, a reading before the interval, expire while the window was open, settle after it, payout before an outcome, payout twice, and a team naming itself beneficiary, refused with credit). One bond shipped and returned to the team, one judged not shipped ("coming soon"), one not shipped in code (bond code missing), one page never fetched and expired to the beneficiary; contract balance 0. Raw log: [`docs/demo_run.log`](docs/demo_run.log) |

## Demo pages

The pages read in the on-chain run are in [`fixtures/pages/`](fixtures/pages/). They were served by
`https://httpbin.org/base64/<text>`, a public echo service that returns exactly the text encoded in its URL
(this repository was not public yet, so `raw.githubusercontent.com` could not serve them). So the demo
"changelogs" are fixed texts written for the demo about a made-up app, not a real team's page; the URL itself
commits to the content. The bond whose page "never appears" used `https://httpbin.org/status/404`. A real bond
points at the team's own changelog, release or docs page.

## Console

[`web/`](web/) is a Next.js static export published to GitHub Pages by [`pages.yml`](.github/workflows/pages.yml).
It reads the live contract with `genlayer-js` (no backend) and writes through MetaMask on Studio Dev (chain 61997).

* **Bonds on chain**: every bond, paged with `list_bonds` (10 per page, no cap); open any bond by id.
* **A bond**: team, beneficiary, the fixed evidence page and criteria, the bond code, the deadline and the end of the
  settle window with countdowns, votes, the frozen page (text, sha-256, read whole or excerpts, code present) and
  every attempt with its finding, reason and per-criterion answers.
* **Only the step the contract accepts now** is offered (`actionsFor`, from `get_schedule` and chain time): before
  the deadline it says nobody can settle, not even the team; settle and expire are never offered together.
* **Bond a promise**: the form shows the bond code for your id and address before you send, and a warning that
  the bond goes to the beneficiary unless validators agree it shipped; you must tick it.
* **Success is read from chain state, never from the receipt** ([`web/src/lib/outcome.ts`](web/src/lib/outcome.ts)):
  a refused `open_bond` shows "NOT opened" and the credit with a withdraw button; a settle that recorded nothing,
  an unreachable page or an unclear reading is shown as deciding nothing. Tested in
  [`outcome.test.ts`](web/src/lib/outcome.test.ts) and run in the CI `console` job (tsc, ESLint, vitest, build).

```bash
cd web && npm ci && npm run dev     # http://localhost:3032
npm test && npx tsc --noEmit && npm run lint && npm run build
```

## Lint

`sh scripts/lint_current_sdk.sh` runs the official GenVM linter (`lint`, `check`, `typecheck`); CI runs it on every
push. Every refusal raises `gl.vm.UserError`; every method takes `self`; helpers live at module level.

## Tests

```bash
pip install -r requirements-dev.txt
python3 -m pytest -q      # 105 tests (66 test functions, some parametrized)
cd web && npm test        # 26 console tests (vitest)
```

[`tests/test_shipbond.py`](tests/test_shipbond.py) is grouped like the risk table above; every test it names exists
there.

## License

[MIT](LICENSE) © 2026 Valentyn Zubok
