"use client";

import { useCallback, useEffect, useState } from "react";
import { useWallet } from "@/components/WalletProvider";
import { CONTRACT_ADDRESS, DEMO_BONDS, EXPLORER, GITHUB, PAGE_SIZE, txUrl } from "@/lib/config";
import { fundWithTestGen, parseJson, readContract, writeAndWait, type Address, type TxStage } from "@/lib/genlayer";
import { toWei } from "@/lib/amount";
import {
  actionsFor,
  creditOutcome,
  expireOutcome,
  fmtGen,
  openOutcome,
  payeeOf,
  payoutOutcome,
  settleOutcome,
  span,
  STATUS_WORDS,
  utc,
  type BondSeen,
  type Outcome,
  type ReadingSeen,
  type Schedule,
} from "@/lib/outcome";

type Bond = {
  bond_id: string;
  team: string;
  beneficiary: string;
  feature: string;
  criteria: string[];
  evidence_url: string;
  bond_code: string;
  amount: string;
  created_at: number;
  deadline: number;
  settle_end: number;
  readings_required: number;
  reading_interval: number;
  attempts: number;
  readings: number;
  shipped_votes: number;
  not_shipped_votes: number;
  has_snapshot: boolean;
  status: string;
  decided_by: string;
  paid: boolean;
  paid_to: string;
};

type Reading = {
  attempt: number;
  at: number;
  by: string;
  finding: string;
  reason: string;
  outcome: string;
  criteria: (boolean | null)[];
  released_on?: (string | null)[];
  timing?: string[];
  shipped: boolean;
  complete: boolean;
  snapshot_hash: string;
  status: string;
  injection_flags: string[];
};

type Snapshot = {
  text: string;
  content_hash: string;
  total_chars: number;
  read_chars: number;
  complete: boolean;
  code_present: boolean;
  frozen_at: number;
  frozen_by: string;
};

type ListItem = { bond_id: string; team: string; feature: string; amount: string; deadline: number; status: string; paid: boolean };

const C = CONTRACT_ADDRESS;
const read = <T,>(fn: string, args: (string | number)[] = []) => readContract<T>(C, fn, args);
const short = (a: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "");

function OutcomeBox({ o, hash, stage }: { o: Outcome | null; hash?: string; stage?: TxStage | "" }) {
  if (!o) return null;
  return (
    <div className={`outcome ${o.verdict}`} role="status">
      <strong>{o.title}</strong>
      <p>{o.detail}</p>
      {hash ? (
        <p className="muted">
          tx <a href={txUrl(hash)} target="_blank" rel="noreferrer">{short(hash)}</a>
          {stage ? ` · ${stage}` : ""}
        </p>
      ) : null}
    </div>
  );
}

export function ShipBondApp() {
  const { address, provider, ready, error: walletError, connect } = useWallet();
  const [list, setList] = useState<{ total: number; items: ListItem[] }>({ total: 0, items: [] });
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState(DEMO_BONDS[0]);
  const [bond, setBond] = useState<Bond | null>(null);
  const [sched, setSched] = useState<Schedule | null>(null);
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [readings, setReadings] = useState<Reading[]>([]);
  const [credit, setCredit] = useState(BigInt(0));
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState("");
  const [result, setResult] = useState<{ o: Outcome; hash?: string; stage?: TxStage | "" } | null>(null);

  // open form
  const [fId, setFId] = useState("");
  const [fFeature, setFFeature] = useState("");
  const [fCriteria, setFCriteria] = useState("");
  const [fUrl, setFUrl] = useState("https://");
  const [fBenef, setFBenef] = useState("");
  const [fShip, setFShip] = useState("604800");
  const [fSettle, setFSettle] = useState("259200");
  const [fReadings, setFReadings] = useState("3");
  const [fInterval, setFInterval] = useState("3600");
  const [fAmount, setFAmount] = useState("1");
  const [code, setCode] = useState("");
  const [agree, setAgree] = useState(false);

  const loadList = useCallback(async (from: number) => {
    const page = parseJson(await read<string>("list_bonds", [from, PAGE_SIZE]), { total: 0, items: [] as ListItem[] });
    setList(page);
  }, []);

  const loadBond = useCallback(async (id: string) => {
    const b = parseJson<Bond | { error: string }>(await read<string>("get_bond", [id]), { error: "unreadable" });
    if ("error" in b) {
      setBond(null);
      setSched(null);
      setSnap(null);
      setReadings([]);
      setLoadError(`No bond "${id}" on chain.`);
      return null;
    }
    setLoadError("");
    setBond(b);
    setSched(parseJson<Schedule>(await read<string>("get_schedule", [id]), null as unknown as Schedule));
    const s = parseJson<Snapshot | { error: string }>(await read<string>("get_snapshot", [id]), { error: "" });
    setSnap("error" in s ? null : s);
    const rs: Reading[] = [];
    for (let n = 1; n <= b.attempts; n += 1) rs.push(parseJson<Reading>(await read<string>("get_reading", [id, n]), null as unknown as Reading));
    setReadings(rs.filter(Boolean));
    return b;
  }, []);

  const loadCredit = useCallback(async () => {
    if (!address) return BigInt(0);
    const c = BigInt(await read<string>("get_credit", [address]));
    setCredit(c);
    return c;
  }, [address]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads from the chain on mount or on input
    loadList(offset).catch((e) => setLoadError(`Could not read the bond list: ${e instanceof Error ? e.message : e}`));
  }, [offset, loadList]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads from the chain on mount or on input
    loadBond(selected).catch((e) => setLoadError(`Could not read the bond: ${e instanceof Error ? e.message : e}`));
  }, [selected, loadBond]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads from the chain on mount or on input
    loadCredit().catch(() => undefined);
  }, [loadCredit]);
  useEffect(() => {
    if (!address || !fId.trim()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- loads from the chain on mount or on input
      setCode("");
      return;
    }
    const t = setTimeout(() => {
      read<string>("get_bond_code", [fId.trim(), address]).then(setCode).catch(() => setCode(""));
    }, 400);
    return () => clearTimeout(t);
  }, [address, fId]);

  async function send(label: string, fn: string, args: (string | number)[], value: bigint, after: (hash: string) => Promise<Outcome>) {
    if (!address || !provider) return;
    setBusy(label);
    setResult(null);
    try {
      let hash = "";
      hash = await writeAndWait(address as Address, provider, C, fn, args, (stage, h) => {
        setResult((r) => (r && r.hash === h ? { ...r, stage } : r));
        if (stage === "finalized") {
          void loadBond(selected);
          void loadCredit();
        }
      }, value);
      const o = await after(hash);
      setResult({ o, hash, stage: "accepted" });
    } catch (e) {
      setResult({ o: { verdict: "refused", title: `${label}: refused or failed`, detail: e instanceof Error ? e.message : String(e) } });
    } finally {
      setBusy("");
      void loadList(offset);
    }
  }

  const seen = (raw: string): BondSeen => {
    const b = parseJson<{ team?: string; amount?: string; error?: string }>(raw, { error: "x" });
    return b.error || !b.team ? null : { team: b.team, amount: b.amount || "0" };
  };

  async function onOpen() {
    const id = fId.trim();
    const wei = toWei(fAmount);
    const lines = fCriteria.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!wei) return setResult({ o: { verdict: "refused", title: "Not sent", detail: "The bond amount is not a number of GEN." } });
    const before = seen(await read<string>("get_bond", [id]));
    const creditBefore = await loadCredit();
    await send("Open bond", "open_bond", [id, fFeature, JSON.stringify(lines), fUrl.trim(), fBenef.trim(), fShip, fSettle, fReadings, fInterval], BigInt(wei), async () => {
      const after = seen(await read<string>("get_bond", [id]));
      const creditAfter = await loadCredit();
      if (after && !before) setSelected(id);
      return openOutcome(before, after, address || "", creditBefore, creditAfter, BigInt(wei));
    });
  }

  async function onSettle() {
    if (!bond) return;
    const before = bond.attempts;
    await send("Settle", "settle", [bond.bond_id], BigInt(0), async () => {
      const b = await loadBond(bond.bond_id);
      const n = b ? b.attempts : before;
      const r = n > before ? parseJson<ReadingSeen>(await read<string>("get_reading", [bond.bond_id, n]), null) : null;
      return settleOutcome(before, r);
    });
  }

  async function onExpire() {
    if (!bond) return;
    await send("Expire", "expire", [bond.bond_id], BigInt(0), async () => expireOutcome((await loadBond(bond.bond_id))?.status || ""));
  }

  async function onPayout() {
    if (!bond) return;
    await send("Pay out", "payout", [bond.bond_id], BigInt(0), async () => {
      const b = await loadBond(bond.bond_id);
      return payoutOutcome(!!b?.paid, b?.paid_to || "", b?.amount || "0");
    });
  }

  async function onWithdraw() {
    const before = credit;
    await send("Withdraw credit", "withdraw_credit", [], BigInt(0), async () => creditOutcome(before, await loadCredit()));
  }

  const actions = sched ? actionsFor(sched) : { settle: false, expire: false, payout: false };
  const payee = bond ? payeeOf(bond.status, bond.team, bond.beneficiary) : "";
  const canSend = !!address && ready && !busy;

  return (
    <main className="wrap">
      <header className="hero">
        <p className="eyebrow">GenLayer · Studio Dev 61997</p>
        <h1>ShipBond</h1>
        <p className="lede">
          A delivery bond for a public roadmap promise. The team escrows GEN behind &ldquo;feature X ships by date D&rdquo; and fixes the
          page that will prove it. After the deadline anyone asks validators to read that page; they must agree on one boolean,
          <code> shipped</code>. Shipped: the bond returns to the team. Not shipped, or nothing decided in time: it goes to the
          beneficiary the team named.
        </p>
        <p className="muted">
          Contract <a href={EXPLORER} target="_blank" rel="noreferrer"><code>{short(C)}</code></a> · <a href={GITHUB} target="_blank" rel="noreferrer">source</a> ·
          no owner, no setters, no cancel
        </p>
        <div className="row">
          {address ? (
            <span className="pill">{short(address)}{ready ? "" : " · wrong chain"}</span>
          ) : (
            <button onClick={() => void connect()}>Connect MetaMask</button>
          )}
          {address ? (
            <button className="ghost" onClick={() => void fundWithTestGen(address as Address).then(() => setResult({ o: { verdict: "done", title: "Test GEN requested", detail: "The Studio faucet sends 100 test GEN for fees." } }))}>
              Get test GEN
            </button>
          ) : null}
          {credit > BigInt(0) ? (
            <button disabled={!canSend} onClick={() => void onWithdraw()}>Withdraw credit {fmtGen(credit)} GEN</button>
          ) : null}
        </div>
        {walletError ? <p className="warn">{walletError}</p> : null}
      </header>

      {busy ? <div className="working" role="status">{busy}: waiting for validators… a reading fetches a page and asks several models, which takes a minute or two.</div> : null}
      {result ? <OutcomeBox o={result.o} hash={result.hash} stage={result.stage} /> : null}

      <section className="grid">
        <div className="card">
          <h2>Bonds on chain</h2>
          <p className="muted">{list.total} in all · page {Math.floor(offset / PAGE_SIZE) + 1} of {Math.max(1, Math.ceil(list.total / PAGE_SIZE))}</p>
          <ul className="list">
            {list.items.map((it) => (
              <li key={it.bond_id}>
                <button className={`link ${it.bond_id === selected ? "on" : ""}`} onClick={() => setSelected(it.bond_id)}>
                  <code>{it.bond_id}</code> · {it.feature}
                </button>
                <span className={`tag ${it.status}`}>{it.status}{it.paid ? " · paid" : ""}</span>
              </li>
            ))}
          </ul>
          <div className="row">
            <button className="ghost" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>Previous</button>
            <button className="ghost" disabled={offset + PAGE_SIZE >= list.total} onClick={() => setOffset(offset + PAGE_SIZE)}>Next</button>
          </div>
          <label>
            Open by id
            <input value={selected} onChange={(e) => setSelected(e.target.value.trim())} />
          </label>
        </div>

        <div className="card wide">
          {loadError ? <p className="warn">{loadError}</p> : null}
          {bond && sched ? (
            <>
              <h2>{bond.feature}</h2>
              <p className={`verdict ${bond.status}`}>{STATUS_WORDS[bond.status] || bond.status}{bond.paid ? ` · paid to ${short(bond.paid_to)}` : ""}</p>
              <dl className="facts">
                <dt>Bond</dt><dd>{fmtGen(BigInt(bond.amount))} GEN · <code>{bond.bond_id}</code></dd>
                <dt>Team</dt><dd><code>{bond.team}</code></dd>
                <dt>Beneficiary if not shipped</dt><dd><code>{bond.beneficiary}</code></dd>
                <dt>Evidence page (fixed)</dt><dd><a href={bond.evidence_url} target="_blank" rel="noreferrer">{bond.evidence_url.length > 70 ? bond.evidence_url.slice(0, 70) + "…" : bond.evidence_url}</a></dd>
                <dt>Bond code the page must show</dt><dd><code>{bond.bond_code}</code></dd>
                <dt>Deadline</dt><dd>{utc(bond.deadline)}{sched.now < bond.deadline ? ` · in ${span(bond.deadline - sched.now)}` : ""}</dd>
                <dt>Settle window ends</dt><dd>{utc(bond.settle_end)}{sched.now < bond.settle_end ? ` · in ${span(bond.settle_end - sched.now)}` : ""}</dd>
                <dt>Readings</dt><dd>{bond.readings_required === 1 ? "one reading decides" : "majority of 3"}, {span(bond.reading_interval)} apart · shipped {bond.shipped_votes} / not shipped {bond.not_shipped_votes}</dd>
              </dl>
              <h3>Acceptance criteria (fixed at creation)</h3>
              <ol>{bond.criteria.map((c) => <li key={c}>{c}</li>)}</ol>

              <div className="row">
                {actions.settle ? <button disabled={!canSend} onClick={() => void onSettle()}>{bond.has_snapshot ? "Settle: validators judge the stored snapshot" : "Settle: freeze the page (step 1 of 2)"}</button> : null}
                {actions.expire ? <button disabled={!canSend} onClick={() => void onExpire()}>Expire: nothing decided in time</button> : null}
                {actions.payout ? <button disabled={!canSend} onClick={() => void onPayout()}>Pay out {fmtGen(BigInt(bond.amount))} GEN to {short(payee)}</button> : null}
                {!actions.settle && !actions.expire && !actions.payout ? (
                  <p className="muted">
                    {bond.status === "open" && sched.now < bond.deadline
                      ? "Nobody can settle before the deadline, not even the team."
                      : bond.status === "open" && sched.now < sched.next_reading_at
                        ? `Next reading opens at ${utc(sched.next_reading_at)}.`
                        : bond.paid
                          ? "Finished: the bond has been paid out."
                          : "No action is open right now."}
                  </p>
                ) : null}
              </div>
              {!address ? <p className="muted">Connect a wallet to send a call. Reading needs no wallet.</p> : null}

              <h3>Frozen page</h3>
              {snap ? (
                <div className="snap">
                  <p className="muted">
                    frozen {utc(snap.frozen_at)} by {short(snap.frozen_by)} · {snap.total_chars} chars, {snap.complete ? "read whole" : `${snap.read_chars} read (excerpts)`} · bond code {snap.code_present ? "present" : "MISSING"}
                  </p>
                  <p className="mono hash">sha-256 {snap.content_hash}</p>
                  <blockquote>{snap.text}</blockquote>
                </div>
              ) : (
                <p className="muted">Not frozen yet. The first settle that can fetch the page freezes it and stores the snapshot on chain, with no judgment in that transaction; every later settle judges the stored snapshot, so later edits change nothing.</p>
              )}

              <h3>Every attempt ({readings.length})</h3>
              <ol className="readings">
                {readings.map((r) => (
                  <li key={r.attempt}>
                    <strong>#{r.attempt}</strong> {utc(r.at)} · <code>{r.finding}</code>{r.reason ? ` (${r.reason})` : ""} → <code>{r.outcome}</code>
                    {r.criteria.length ? ` · criteria [${r.criteria.map((c) => (c === true ? "met" : c === false ? "not met" : "-")).join(", ")}]` : ""}
                    {r.timing && r.timing.length ? ` · release dates [${r.timing.map((t, i) => `${r.released_on?.[i] ?? "undated"} ${t}`).join(", ")}]` : ""}
                    {r.injection_flags.length ? <span className="warn"> · injection phrasing flagged: {r.injection_flags.join(", ")}</span> : null}
                  </li>
                ))}
              </ol>
            </>
          ) : null}
        </div>
      </section>

      <section className="card">
        <h2>Bond a promise</h2>
        <div className="confirm">
          <strong>Read before you send.</strong> Everything below is fixed for good: no owner, no setters, no cancel. Your GEN comes back only if,
          after the deadline, validators agree the page shows every criterion as released, the page dates each release at or before the deadline
          (checked in code against the stored deadline) and the page carries your bond code. An undated release does not count: the reading of the stored snapshot is recorded as
          timing unknown and casts no vote. The page is frozen by the first settle before any judgment, so editing it later changes nothing. If the page cannot be read at the first settle after the deadline (error, 404, empty), the bond is decided not shipped at once: keep your page up. If the answer is unclear, the release is undated, or nobody settles before the settle window ends, the bond goes to the beneficiary. A refused
          bond is credited to you, not lost.
        </div>
        <div className="form">
          <label>Bond id (a-z 0-9 - _ .)<input value={fId} onChange={(e) => setFId(e.target.value.toLowerCase())} placeholder="acme-dark-mode" /></label>
          <label>Feature<input value={fFeature} maxLength={100} onChange={(e) => setFFeature(e.target.value)} placeholder="Dark mode for Acme Notes" /></label>
          <label>Acceptance criteria, one per line (1-5)<textarea rows={3} value={fCriteria} onChange={(e) => setFCriteria(e.target.value)} placeholder={"Users can switch dark mode on in settings\nIt is in a stable release, not a beta"} /></label>
          <label>Evidence page (changelog, release or docs page)<input value={fUrl} onChange={(e) => setFUrl(e.target.value)} /></label>
          <label>Beneficiary if not shipped<input value={fBenef} onChange={(e) => setFBenef(e.target.value)} placeholder="0x…" /></label>
          <label>Deadline: seconds from now<input value={fShip} onChange={(e) => setFShip(e.target.value)} /></label>
          <label>Settle window after the deadline (seconds)<input value={fSettle} onChange={(e) => setFSettle(e.target.value)} /></label>
          <label>
            Readings
            <select value={fReadings} onChange={(e) => setFReadings(e.target.value)}>
              <option value="1">1 (one reading decides)</option>
              <option value="3">3 (majority)</option>
            </select>
          </label>
          <label>Seconds between readings<input value={fInterval} onChange={(e) => setFInterval(e.target.value)} /></label>
          <label>Bond (GEN, at least 1)<input value={fAmount} onChange={(e) => setFAmount(e.target.value)} /></label>
        </div>
        {code ? (
          <p>
            Put this code on the evidence page when you ship: <code className="code">{code}</code>
            <span className="muted"> (from <code>get_bond_code</code> for this id and your address)</span>
          </p>
        ) : null}
        <label className="check">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> I understand the bond goes to the beneficiary unless validators agree the page shows it shipped.
        </label>
        <button disabled={!canSend || !agree || !fId.trim()} onClick={() => void onOpen()}>Escrow {fAmount || "?"} GEN and open the bond</button>
      </section>

      <footer className="muted foot">
        Every success shown here is read back from chain state after the call, never taken from the receipt. Studio Dev is a test network; GEN here has no value.
      </footer>
    </main>
  );
}
