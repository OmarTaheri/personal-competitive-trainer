/**
 * Re-solve scheduling (spaced repetition).
 *
 * First gap after a new problem:
 *   gave up / read the full solution ......... 1 day
 *   solved with help ......................... 3 days
 *   alone, felt 4–5 or > 1.5× expected time .. 5 days
 *   alone, felt 3 ............................ 10 days
 *   alone, felt 1–2 and under expected time .. 30 days
 *
 * After each re-solve:
 *   alone, and within expected time or faster than last time → gap × 2.5
 *   alone but slow ........................................... gap × 1.5
 *   with a hint .............................................. gap × 1.2
 *   failed ................................................... back to 1 day
 *
 * Between full re-solves, problems you know are checked with quick recall cards:
 *   got it → × 2.5, partly → × 1.2, forgot → 1 day and a full re-solve.
 * A problem goes back to a full re-solve after a failure, or once its gap reaches ~30 days.
 *
 * Weak concept → first gap × 0.7, and later gaps grow more slowly (they never shrink after
 * a success). ±10% jitter so re-solves spread out. Retired after 2 clean re-solves done
 * after a 30+ day gap.
 */

export type Outcome = {
  result: "solved" | "solved_help" | "gave_up";
  helpUsed: "none" | "hint" | "editorial";
  felt: number; // 1..5
  timeRatio: number; // total time / expected time
  totalSec: number;
};

export type ReviewState = {
  gapDays: number;
  cleanStreak: number;
  lastTimeSec: number | null;
  reps: number;
};

export type ReviewMode = "solve" | "card";
export type CardGrade = "forgot" | "partly" | "good";

/** `early`: the problem wasn't due yet (mixed practice), so a success keeps the gap instead of growing it. */
export type ScheduleOpts = { weak?: boolean; rng?: () => number; early?: boolean };

export const WEAK_FACTOR = 0.7;
export const JITTER = 0.1;
export const RETIRE_GAP = 30;
export const RETIRE_STREAK = 2;

export function isClean(o: Outcome): boolean {
  return o.result === "solved" && o.helpUsed === "none";
}

export function failed(o: Outcome): boolean {
  return o.result === "gave_up" || o.helpUsed === "editorial";
}

export function firstGap(o: Outcome): number {
  if (failed(o)) return 1;
  if (o.result === "solved_help" || o.helpUsed === "hint") return 3;
  if (o.felt >= 4 || o.timeRatio > 1.5) return 5;
  if (o.felt === 3) return 10;
  if (o.timeRatio <= 1) return 30;
  return 10; // felt 1–2 but a bit slower than expected
}

/** Weak topics grow more slowly, but a success never shrinks the gap. */
function grow(mult: number, opts: ScheduleOpts): number {
  if (opts.early) return 1;
  return opts.weak ? 1 + (mult - 1) * WEAK_FACTOR : mult;
}

/** What the next check should be: cards for things you know, full re-solves after a failure or a long gap. */
export function modeFor(gapDays: number, didFail: boolean): ReviewMode {
  return didFail || gapDays >= RETIRE_GAP * (1 - JITTER) ? "solve" : "card";
}

function finalize(gap: number, opts: ScheduleOpts, base: number): number {
  let g = gap;
  if (opts.rng && g > 2) g *= 1 + (opts.rng() * 2 - 1) * JITTER;
  return Math.max(1, Math.round(g * 10) / 10 || base);
}

export function scheduleNew(o: Outcome, opts: ScheduleOpts = {}): ReviewState & { dueInDays: number } {
  const first = firstGap(o);
  const gap = finalize(opts.weak ? Math.max(1, first * WEAK_FACTOR) : first, opts, 1);
  return { gapDays: gap, cleanStreak: 0, lastTimeSec: o.totalSec, reps: 0, dueInDays: Math.max(1, Math.round(gap)) };
}

/**
 * Called when a re-solve finishes. `elapsedGap` is the gap that was scheduled before this
 * re-solve (used for the retire rule).
 */
export function scheduleResolve(prev: ReviewState, o: Outcome, opts: ScheduleOpts = {}): ReviewState & { dueInDays: number; retired: boolean } {
  let gap: number;
  let clean = prev.cleanStreak;
  if (failed(o)) {
    gap = 1;
    clean = 0;
  } else if (isClean(o)) {
    const quick = o.timeRatio <= 1 || prev.lastTimeSec == null || o.totalSec < prev.lastTimeSec;
    gap = prev.gapDays * grow(quick ? 2.5 : 1.5, opts);
  } else {
    gap = prev.gapDays * grow(1.2, opts);
  }
  if (isClean(o)) {
    if (!opts.early && prev.gapDays >= RETIRE_GAP * (1 - JITTER)) clean += 1; // jitter-tolerant
  } else {
    clean = 0;
  }
  const retired = clean >= RETIRE_STREAK;
  const g = failed(o) ? 1 : finalize(gap, opts, 1);
  return { gapDays: g, cleanStreak: clean, lastTimeSec: o.totalSec, reps: prev.reps + 1, dueInDays: Math.max(1, Math.round(g)), retired };
}

/** A recall card was graded. Forgetting sends the problem back to a full re-solve tomorrow. */
export function scheduleCard(prev: ReviewState, grade: CardGrade, opts: ScheduleOpts = {}): { gapDays: number; reps: number; dueInDays: number; mode: ReviewMode } {
  const gapDays = grade === "forgot" ? 1 : finalize(prev.gapDays * grow(grade === "good" ? 2.5 : 1.2, opts), opts, 1);
  return { gapDays, reps: prev.reps + 1, dueInDays: Math.max(1, Math.round(gapDays)), mode: modeFor(gapDays, grade === "forgot") };
}

/** How overdue something is relative to its gap. Short gaps (recent failures) come first when there's a backlog. */
export function urgency(daysLate: number, gapDays: number): number {
  return (daysLate + 1) / Math.max(1, gapDays);
}
