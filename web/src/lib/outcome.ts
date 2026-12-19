/**
 * A transaction can be accepted by consensus and still not do what the user asked: open_bond
 * refuses in its return value and books the money as a credit (a refused payable call must not
 * revert, or the value would be lost), and a settle may record an attempt that decides nothing.
 * The console never reports success from the receipt alone. It reads the chain after the call
 * and decides with these functions, which are pure so they can be tested.
 */

export type Verdict = "done" | "refused" | "pending";

export type Outcome = {
  verdict: Verdict;
  title: string;
  detail: string;
  /** Wei the user can take back with withdraw_credit, when the call was refused. */
  credit?: string;
};

const ONE = BigInt(10) ** BigInt(18);
export const fmtGen = (wei: bigint) => {
  const whole = wei / ONE;
  const frac = (wei % ONE).toString().padStart(18, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac.slice(0, 6)}` : `${whole}`;
};

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export type BondSeen = { team: string; amount: string; created_at?: number } | null;

/**
 * After open_bond. `before` is the bond under this id read BEFORE the call, `after` the one read
 * after it. A bond that is there afterwards is not proof that this call opened it: the id may
 * have been taken already (even by the same team), and then the contract refuses and credits.
 */
export function openOutcome(
  before: BondSeen,
  after: BondSeen,
  me: string,
  creditBefore: bigint,
  creditAfter: bigint,
  sent: bigint,
): Outcome {
  const gained = creditAfter - creditBefore;
  const existed = !!before;
  const why = !existed
    ? "The contract refused it"
    : same(before.team, me)
      ? "A bond with this id already exists and is yours; the contract did not open a new one"
      : "A bond with this id already belongs to another team; the contract did not open it";
  if (sent > BigInt(0) && gained >= sent) {
    return {
      verdict: "refused",
      title: "The bond was NOT opened",
      detail: `${why}. Your ${fmtGen(gained)} GEN was credited to you, not escrowed. Take it back with "withdraw credit".`,
      credit: gained.toString(),
    };
  }
  if (existed) {
    return {
      verdict: "refused",
      title: "The bond was NOT opened",
      detail: `${why}. ${sent > BigInt(0) ? `The ${fmtGen(sent)} GEN you sent is booked as a credit; it shows here once the chain reflects it.` : ""}`.trim(),
    };
  }
  if (after && same(after.team, me)) {
    return {
      verdict: "done",
      title: "Bond opened",
      detail: `${fmtGen(BigInt(after.amount))} GEN is escrowed. It goes back to you only if validators agree the page shows the feature shipped; otherwise to the beneficiary.`,
    };
  }
  if (after) return { verdict: "refused", title: "The bond was NOT opened", detail: "A bond with this id was opened by another account first." };
  return { verdict: "pending", title: "Waiting for the chain", detail: "The transaction is accepted but the bond is not visible yet. Refresh after finalization." };
}

export type ReadingSeen = {
  attempt: number;
  finding: string;
  outcome: string;
  reason: string;
  status: string;
} | null;

/** After settle: did an attempt land, and what did it do? */
export function settleOutcome(attemptsBefore: number, reading: ReadingSeen): Outcome {
  if (!reading || reading.attempt <= attemptsBefore) {
    return {
      verdict: "pending",
      title: "No reading recorded",
      detail: "The chain shows no new attempt. Validators that disagree on the page text freeze nothing; validators that disagree on `shipped` record nothing, and the snapshot already stored stays as it is for the next reading.",
    };
  }
  if (reading.outcome === "snapshot_frozen") {
    return {
      verdict: "done",
      title: "Page frozen",
      detail: "The page was fetched once and its snapshot is now stored on chain, before any judgment. Nothing is decided yet: the next settle asks validators to judge this stored snapshot, never the live page, so later edits change nothing.",
    };
  }
  if (reading.outcome === "timing_unknown") {
    return {
      verdict: "refused",
      title: "NOT shipped on time: release undated",
      detail: "Validators read the stored snapshot and the release has no date at or before the deadline. The reading is recorded and casts no vote; the snapshot is kept. The bond cannot go to the team on it and, unless a reading of the same snapshot proves an on-time release, it expires to the beneficiary.",
    };
  }
  if (reading.outcome === "final_shipped") {
    return { verdict: "done", title: "SHIPPED", detail: "Validators agreed the page shows every criterion released, each dated at or before the deadline (compared in code). The bond can be paid out to the team." };
  }
  if (reading.outcome === "final_not_shipped") {
    return {
      verdict: "done",
      title: "NOT shipped",
      detail: reading.finding === "code"
        ? "The bond code is not on the frozen page; decided in code, no model involved. The bond can be paid out to the beneficiary."
        : reading.finding === "unreachable"
          ? "The page could not be read (error, 404 or empty) at the first settle after the deadline. The team controls its page, so this fails closed: not shipped, decided in code, nothing frozen, no retry. A page restored later is never read. The bond can be paid out to the beneficiary."
          : "Validators agreed at least one criterion is not shown as released, or its release is dated after the deadline. The bond can be paid out to the beneficiary.",
    };
  }
  if (reading.outcome === "vote_shipped" || reading.outcome === "vote_not_shipped") {
    return { verdict: "done", title: "Reading counted", detail: `This reading voted ${reading.outcome === "vote_shipped" ? "shipped" : "not shipped"}; more readings are needed for a majority.` };
  }
  const why: Record<string, string> = {
    unclear: "Validators could not judge the page. The reading is kept and counts for nothing.",
  };
  return {
    verdict: "refused",
    title: "The reading decided nothing",
    detail:
      reading.outcome === "partial_page_no_vote"
        ? "The page is longer than validators read whole, and a 'not shipped' from part of a page does not count."
        : why[reading.finding] || `No vote${reading.reason ? ` (${reading.reason})` : ""}.`,
  };
}

/** After expire. */
export function expireOutcome(status: string): Outcome {
  return status === "expired"
    ? { verdict: "done", title: "Expired", detail: "Nothing was decided in the settle window. The bond goes to the beneficiary." }
    : { verdict: "pending", title: "NOT expired", detail: "The bond is not marked expired. Expire opens only at the end of the settle window, if nothing was decided." };
}

/** After payout: is the bond marked paid, and to whom? */
export function payoutOutcome(paid: boolean, paidTo: string, amount: string): Outcome {
  return paid
    ? { verdict: "done", title: "Paid out", detail: `${fmtGen(BigInt(amount || "0"))} GEN is on its way to ${paidTo}; it lands when the transaction is finalized.` }
    : { verdict: "pending", title: "NOT paid", detail: "The bond is not marked paid. A payout needs an outcome first." };
}

/** After withdraw_credit: did the credit go to zero? */
export function creditOutcome(creditBefore: bigint, creditAfter: bigint): Outcome {
  if (creditBefore > BigInt(0) && creditAfter === BigInt(0)) {
    return { verdict: "done", title: "Credit withdrawn", detail: `${fmtGen(creditBefore)} GEN is on its way to your wallet; it lands when the transaction is finalized.` };
  }
  return { verdict: "pending", title: "Waiting for the chain", detail: "The credit is still shown. Refresh after finalization." };
}

export type Schedule = {
  now: number;
  deadline: number;
  settle_end: number;
  status: string;
  next_reading_at: number;
  can_payout: boolean;
};

/** Which buttons may show for a bond at chain time `s.now`. Settle and expire never both. */
export function actionsFor(s: Schedule) {
  const open = s.status === "open";
  const inWindow = s.deadline <= s.now && s.now < s.settle_end;
  return {
    settle: open && inWindow && s.now >= s.next_reading_at,
    expire: open && s.now >= s.settle_end,
    payout: s.can_payout,
  };
}

/** Who gets the money for a status. */
export function payeeOf(status: string, team: string, beneficiary: string): string {
  if (status === "shipped") return team;
  if (status === "not_shipped" || status === "expired") return beneficiary;
  return "";
}

export const STATUS_WORDS: Record<string, string> = {
  open: "open · not decided",
  shipped: "SHIPPED · bond back to the team",
  not_shipped: "NOT shipped · bond to the beneficiary",
  expired: "expired · nothing decided in time · bond to the beneficiary",
};

/** Seconds as "2d 3h", "4m 10s". */
export function span(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${s % 60}s`;
  return `${s}s`;
}

/** A unix time as "YYYY-MM-DD HH:MM:SS UTC", like the contract writes it. */
export const utc = (t: number) => new Date(t * 1000).toISOString().replace("T", " ").slice(0, 19) + " UTC";
