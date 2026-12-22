import { and, asc, desc, eq, gte, inArray, isNotNull, lte, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { Problem, Settings } from "@/db/schema";
import { CONCEPT_BY_ID } from "@/lib/concepts";
import { scheduleCard, urgency, type CardGrade } from "@/lib/engine/scheduler";
import { addDays, diffDays, startOfDayMs } from "@/lib/time";
import { conceptsOf, getProblem } from "./problems";
import { getSettings, today } from "./settings";

const db = () => getDb();

/** While focusing on NeetCode, reviews from other platforms wait in the database untouched. */
export function inFocus(p: Pick<Problem, "platform">, s: Settings = getSettings()): boolean {
  return !s.neetcodeOnly || p.platform === "leetcode";
}

// ---------------------------------------------------------------- what you wrote down

export type Note = { keyIdea: string | null; complexity: string | null; notes: string | null; code: string | null; images: string[] };

/** Your latest key idea, complexity, notes, code and images for a problem (each may come from a different attempt). */
export function noteFor(problemId: number, exceptAttempt?: number): Note {
  const rows = db().select().from(schema.attempts)
    .where(and(eq(schema.attempts.problemId, problemId), eq(schema.attempts.status, "done"))).orderBy(desc(schema.attempts.startedAt)).all()
    .filter((a) => a.id !== exceptAttempt);
  const recall = db().select().from(schema.recalls).where(and(eq(schema.recalls.problemId, problemId), isNotNull(schema.recalls.keyIdea))).orderBy(desc(schema.recalls.at)).get();
  const first = <K extends "keyIdea" | "complexity" | "notes" | "code">(k: K) => rows.find((a) => a[k])?.[k] ?? null;
  let images: string[] = [];
  if (rows.length) {
    const imgs = db().select().from(schema.attemptImages).where(inArray(schema.attemptImages.attemptId, rows.map((r) => r.id))).orderBy(desc(schema.attemptImages.attemptId)).all();
    images = imgs.filter((i) => i.attemptId === imgs[0].attemptId).map((i) => `/api/uploads/${i.storageKey}`);
  }
  return { keyIdea: first("keyIdea") ?? recall?.keyIdea ?? null, complexity: first("complexity"), notes: first("notes"), code: first("code"), images };
}

// ---------------------------------------------------------------- recall cards

function dueCards(date: string) {
  const s = getSettings();
  return db().select({ r: schema.reviews, p: schema.problems }).from(schema.reviews)
    .innerJoin(schema.problems, eq(schema.problems.id, schema.reviews.problemId))
    .where(and(eq(schema.reviews.status, "queued"), eq(schema.reviews.mode, "card"), lte(schema.reviews.dueDate, date))).all()
    .filter((x) => inFocus(x.p, s))
    .sort((a, b) => urgency(diffDays(date, b.r.dueDate), b.r.gapDays) - urgency(diffDays(date, a.r.dueDate), a.r.gapDays) || a.p.id - b.p.id);
}

function answeredToday(date: string): number {
  return db().select({ n: sql<number>`count(*)` }).from(schema.recalls).where(gte(schema.recalls.at, startOfDayMs(date, getSettings().timezone))).get()!.n;
}

export function cardsLeft(date = today()): number {
  return Math.min(dueCards(date).length, Math.max(0, getSettings().cardCap - answeredToday(date)));
}

export type Card = { id: number; title: string; url: string; difficulty: string | null; topic: string; videoUrl: string | null; note: Note };
export type CardsView = { card: Card | null; left: number; waiting: number; doneToday: number };

export function cardsView(date = today()): CardsView {
  const due = dueCards(date);
  const left = cardsLeft(date);
  const p = left > 0 ? due[0].p : null;
  return { card: p && cardFor(p), left, waiting: due.length - left, doneToday: answeredToday(date) };
}

function cardFor(p: Problem): Card {
  const names = (conceptsOf([p.id]).get(p.id) ?? []).map((c) => CONCEPT_BY_ID.get(c)?.name ?? c);
  return { id: p.id, title: p.title, url: p.url, difficulty: p.platform === "leetcode" ? p.rawDifficulty : null, topic: names.join(", ") || "?", videoUrl: p.videoUrl, note: noteFor(p.id) };
}

export function gradeCard(problemId: number, grade: CardGrade, keyIdea: string | undefined, sec: number) {
  const s = getSettings();
  const date = today(s);
  const rev = db().select().from(schema.reviews).where(eq(schema.reviews.problemId, problemId)).get();
  if (!rev || rev.status !== "queued" || rev.mode !== "card" || rev.dueDate > date) throw new Error("This card isn't due");
  const concepts = conceptsOf([problemId]).get(problemId) ?? [];
  const weak = concepts.length > 0 && !!db().select().from(schema.conceptMastery).where(and(eq(schema.conceptMastery.weak, true), inArray(schema.conceptMastery.conceptId, concepts))).get();
  const n = scheduleCard(rev, grade, { weak, rng: Math.random });
  db().transaction(() => {
    db().insert(schema.recalls).values({ problemId, at: Date.now(), grade, keyIdea: keyIdea?.trim() || null, sec: Math.min(600, Math.max(0, Math.round(sec))) }).run();
    db().update(schema.reviews).set({ gapDays: n.gapDays, reps: n.reps, mode: n.mode, dueDate: addDays(date, n.dueInDays), updatedAt: Date.now() }).where(eq(schema.reviews.problemId, problemId)).run();
  });
}

// ---------------------------------------------------------------- problems solved before (or outside) the app

const ENROLL_PER_DAY = 5;

/**
 * Solved list problems with no review yet (synced from your account or ticked by hand) get
 * recall cards, spread over the coming days. Only the NeetCode / CSES lists, so a long
 * Codeforces history doesn't flood the schedule.
 */
export function enrollOldSolves(): number {
  const rows = db().select({ id: schema.problems.id, platform: schema.problems.platform }).from(schema.trackItems)
    .innerJoin(schema.problems, eq(schema.problems.id, schema.trackItems.problemId))
    .where(and(eq(schema.problems.solved, true), sql`${schema.problems.id} not in (select problem_id from reviews)`, sql`${schema.problems.id} not in (select problem_id from attempts)`))
    .orderBy(asc(schema.problems.id)).all();
  // Shuffled, so topics come back mixed instead of in list order.
  for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
  const date = today();
  // Continue after days that already have enough waiting from an earlier import.
  const load = new Map(db().select({ d: schema.reviews.dueDate, n: sql<number>`count(*)` }).from(schema.reviews).where(and(eq(schema.reviews.status, "queued"), eq(schema.reviews.mode, "card"))).groupBy(schema.reviews.dueDate).all().map((x) => [x.d, x.n]));
  let day = 1;
  db().transaction(() => {
    for (const p of rows) {
      while ((load.get(addDays(date, day)) ?? 0) >= ENROLL_PER_DAY) day++;
      const dueDate = addDays(date, day);
      load.set(dueDate, (load.get(dueDate) ?? 0) + 1);
      db().insert(schema.reviews).values({ problemId: p.id, dueDate, gapDays: 7, mode: "card", updatedAt: Date.now() }).onConflictDoNothing().run();
    }
  });
  return rows.length;
}

/** Unticking a problem you never attempted here also drops the card it got from being ticked. */
export function dropUnattemptedReview(problemId: number) {
  const tried = db().select({ id: schema.attempts.id }).from(schema.attempts).where(eq(schema.attempts.problemId, problemId)).get();
  if (!tried && getProblem(problemId)) db().delete(schema.reviews).where(eq(schema.reviews.problemId, problemId)).run();
}
