import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { and, eq, inArray } from "drizzle-orm";

// Real services on a throwaway database.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cp-test-"));
process.env.CP_DATA_DIR = dir;
const { getDb, schema } = await import("@/db");
const T = await import("./training");
const C = await import("./cards");
const { ensureSeeded } = await import("./seed");
const { updateSettings, today } = await import("./settings");
const { trainView } = await import("./trainView");
const { addDays } = await import("@/lib/time");
const { markSolved } = await import("./problems");

const NOW = Date.parse("2026-03-10T09:00:00Z");
const db = () => getDb();
const review = (id: number) => db().select().from(schema.reviews).where(eq(schema.reviews.problemId, id)).get();
const bySlug = (slug: string) => db().select().from(schema.problems).where(and(eq(schema.problems.platform, "leetcode"), eq(schema.problems.externalId, slug))).get()!;
const nextDay = (n = 1) => vi.setSystemTime(Date.now() + n * 86400e3);

function finish(id: number, min: number, result: "solved" | "solved_help" | "gave_up", o: { felt?: number; help?: "hint" | "editorial"; guess?: string; code?: string; source?: "plan" | "mix" } = {}) {
  const a = T.startAttempt(id, "neetcode250", o.source ?? "plan");
  if (o.guess) T.setGuess(a.id, o.guess);
  vi.setSystemTime(Date.now() + min * 60e3);
  T.finishAttempt(a.id, result, o.help);
  T.submitFeedback(a.id, { felt: o.felt ?? 3, keyIdea: `idea ${a.id}`, slowedBy: [], code: o.code });
  return T.getAttempt(a.id)!;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  ensureSeeded();
  T.resetProgress();
  db().delete(schema.reviews).run();
  db().update(schema.problems).set({ solved: false, solvedSource: null }).run();
  updateSettings({ timezone: "UTC", neetcodeOnly: true, leetcodePremium: false, upsolveEnabled: false, mixEvery: 4, weakEvery: 3, dailyGoalMin: 120 });
});
afterAll(() => { vi.useRealTimers(); fs.rmSync(dir, { recursive: true, force: true }); });

describe("NeetCode only", () => {
  it("plans nothing but NeetCode, without premium problems", () => {
    updateSettings({ dailyGoalMin: 960 });
    for (let i = 0; i < 12; i++) T.extendPlan(600);
    const ids = T.getPlan().queue.map((i) => i.problemId);
    const probs = db().select().from(schema.problems).where(inArray(schema.problems.id, ids)).all();
    expect(ids.length).toBeGreaterThan(200);
    expect(new Set(probs.map((p) => p.platform))).toEqual(new Set(["leetcode"]));
    expect(probs.some((p) => p.paidOnly)).toBe(false);
  });
  it("brings the other platforms back when switched off", () => {
    updateSettings({ neetcodeOnly: false });
    expect(T.getPlan().queue.some((i) => i.trackId === "cses")).toBe(true);
  });
  it("hides the topic until the problem is finished", () => {
    const id = trainView().problem!.id;
    expect(trainView().problem!.tags).toBeNull();
    const a = T.startAttempt(id, "neetcode250");
    expect(trainView().problem!.tags).toBeNull();
    T.finishAttempt(a.id, "gave_up");
    expect(trainView().problem!.tags).toEqual(["Arrays & Hashing"]);
  });
});

describe("queue", () => {
  it("skips a problem for today only", () => {
    const first = T.nextPlanItem()!.problemId;
    T.skipProblem(first);
    expect(T.nextPlanItem()!.problemId).not.toBe(first);
    T.rebuildPlan();
    expect(T.nextPlanItem()!.problemId).not.toBe(first);
    nextDay();
    expect(T.nextPlanItem()!.problemId).toBe(first);
  });
  it("mixes in a problem from a finished topic, once it has rested", () => {
    const trie = db().select().from(schema.problems).where(and(eq(schema.problems.platform, "leetcode"), eq(schema.problems.section, "Tries"))).all();
    markSolved("leetcode", trie.map((p) => p.externalId), "sync");
    T.rebuildPlan();
    const mix = T.getPlan().queue.filter((i) => i.kind === "mix");
    expect(mix.length).toBeGreaterThan(0);
    expect(trie.map((p) => p.id)).toContain(mix[0].problemId);
    finish(mix[0].problemId, 20, "solved", { source: "mix" });
    expect(T.getPlan().queue.filter((i) => i.kind === "mix" && !i.done).map((i) => i.problemId)).not.toContain(mix[0].problemId);
  });
});

describe("timer", () => {
  it("stops counting an attempt left running", () => {
    const a = T.startAttempt(bySlug("two-sum").id, "neetcode250"); // Easy, 20 min → 90 min limit
    vi.setSystemTime(Date.now() + 10 * 3600e3);
    const v = trainView();
    expect(v.attempt!.phase).toBe("paused");
    expect(v.attempt!.thinkSec).toBe(90 * 60);
    T.resume(a.id);
    vi.setSystemTime(Date.now() + 10 * 60e3);
    expect(T.attemptSeconds(T.getAttempt(a.id)!).total).toBe(100 * 60);
  });
});

describe("reviews", () => {
  it("reading the solution counts as a failure: again today, as a full solve", () => {
    const id = bySlug("two-sum").id;
    finish(id, 20, "solved_help", { help: "editorial" });
    expect(review(id)).toMatchObject({ mode: "solve", dueDate: today(), gapDays: 1 });
    const id2 = bySlug("valid-anagram").id;
    finish(id2, 20, "solved_help", { help: "hint" });
    expect(review(id2)!.mode).toBe("card");
  });
  it("a solved problem comes back as a card; forgetting it brings back the full solve", () => {
    const id = bySlug("two-sum").id;
    finish(id, 15, "solved", { code: "return seen" });
    expect(C.cardsLeft()).toBe(0);
    nextDay(12);
    const v = C.cardsView();
    expect(v.card).toMatchObject({ id, topic: "Arrays & Hashing", note: { code: "return seen" } });
    expect(T.getPlan().queue.map((i) => i.problemId)).not.toContain(id);
    C.gradeCard(id, "forgot", undefined, 120);
    expect(T.minutesOn(today())).toBeCloseTo(2);
    expect(() => C.gradeCard(id, "good", undefined, 1)).toThrow();
    nextDay();
    expect(T.getPlan().queue.find((i) => i.problemId === id)?.kind).toBe("review");
  });
  it("re-solve reveals the earlier idea and code", () => {
    const id = bySlug("two-sum").id;
    const first = finish(id, 15, "gave_up", { code: "v1" });
    nextDay(2);
    const a = T.startAttempt(id, "neetcode250");
    expect(trainView().reveal).toBeNull();
    T.finishAttempt(a.id, "solved");
    expect(trainView().reveal).toMatchObject({ code: "v1", keyIdea: `idea ${first.id}` });
  });
  it("same-day retries don't use up the daily re-solve cap", () => {
    const old = ["two-sum", "valid-anagram", "contains-duplicate"].map((s) => bySlug(s).id);
    for (const id of old) finish(id, 10, "gave_up");
    nextDay(1);
    updateSettings({ resolveCap: 3 });
    finish(bySlug("group-anagrams").id, 10, "gave_up");
    finish(bySlug("group-anagrams").id, 10, "solved");
    expect(T.getPlan().queue.filter((i) => i.kind === "review" && !i.done && old.includes(i.problemId)).length).toBe(3);
  });
});

describe("old solves", () => {
  it("get cards, at most 5 a day, once", () => {
    const rows = db().select({ p: schema.problems }).from(schema.trackItems).innerJoin(schema.problems, eq(schema.problems.id, schema.trackItems.problemId)).where(eq(schema.trackItems.trackId, "neetcode250")).limit(23).all();
    markSolved("leetcode", rows.map((r) => r.p.externalId), "sync");
    expect(C.enrollOldSolves()).toBe(23);
    expect(C.enrollOldSolves()).toBe(0);
    const perDay = new Map<string, number>();
    for (const r of db().select().from(schema.reviews).all()) perDay.set(r.dueDate, (perDay.get(r.dueDate) ?? 0) + 1);
    expect([...perDay.keys()].sort()[0]).toBe(addDays(today(), 1));
    expect([...perDay.values()].sort()).toEqual([3, 5, 5, 5, 5]);
    // Typing the idea on an empty card saves it.
    nextDay();
    const id = C.cardsView().card!.id;
    C.gradeCard(id, "good", "my idea", 60);
    expect(C.noteFor(id).keyIdea).toBe("my idea");
    // A first real attempt replaces the card's schedule.
    finish(id, 10, "gave_up");
    expect(review(id)).toMatchObject({ mode: "solve", reps: 0 });
    // Unticking something never attempted drops its card, but not one with history.
    const other = C.cardsView().card!.id;
    C.dropUnattemptedReview(other);
    C.dropUnattemptedReview(id);
    expect(review(other)).toBeUndefined();
    expect(review(id)).toBeDefined();
  });
});

describe("pattern guess", () => {
  it("is scored at the end and locked once coding starts", () => {
    finish(bySlug("two-sum").id, 10, "solved", { guess: "hashing" });
    finish(bySlug("valid-anagram").id, 10, "solved", { guess: "two-pointers" });
    expect(T.patternStats()).toEqual({ right: 1, total: 2, mixups: [{ guess: "two-pointers", actual: "hashing", n: 1 }] });
    const a = T.startAttempt(bySlug("group-anagrams").id, "neetcode250");
    T.setGuess(a.id, "stack");
    T.setPhase(a.id, "code");
    expect(() => T.setGuess(a.id, "hashing")).toThrow(/locked/);
    expect(() => T.setGuess(a.id, "nope")).toThrow();
  });
});

describe("contest upsolving", () => {
  it("only when turned on and not in NeetCode-only mode", () => {
    const p = db().select().from(schema.problems).where(eq(schema.problems.platform, "cses")).all().at(-1)!;
    db().insert(schema.upsolves).values({ problemId: p.id, addedAt: Date.now(), until: addDays(today(), 4) }).run();
    const has = () => { T.rebuildPlan(); return T.getPlan().queue.some((i) => i.kind === "upsolve"); };
    expect(has()).toBe(false);
    updateSettings({ upsolveEnabled: true });
    expect(has()).toBe(false);
    updateSettings({ neetcodeOnly: false });
    expect(has()).toBe(true);
  });
});
