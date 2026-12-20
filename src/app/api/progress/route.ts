import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { learnerPreferences, savedWords, studyAttempts } from "@/db/schema";

function validLearner(value: string | null) {
  return value && /^[a-zA-Z0-9_-]{8,64}$/.test(value) ? value : null;
}

function dayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function buildStats(rows: (typeof studyAttempts.$inferSelect)[]) {
  const answered = rows.filter((row) => !row.skipped);
  const correct = rows.filter((row) => row.correct).length;
  const byKind = Object.fromEntries(
    [...new Set(rows.map((row) => row.kind))].map((kind) => {
      const own = rows.filter((row) => row.kind === kind);
      return [kind, { total: own.length, correct: own.filter((row) => row.correct).length }];
    }),
  );
  const days = [...new Set(rows.map((row) => dayKey(row.createdAt)))].sort().reverse();
  let streak = 0;
  const cursor = new Date();
  if (!days.includes(dayKey(cursor))) cursor.setUTCDate(cursor.getUTCDate() - 1);
  while (days.includes(dayKey(cursor))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  const today = rows.filter((row) => dayKey(row.createdAt) === dayKey(new Date())).length;
  return { total: rows.length, answered: answered.length, correct, accuracy: answered.length ? Math.round((correct / answered.length) * 100) : 0, streak, today, byKind };
}

export async function GET(request: NextRequest) {
  const learnerId = validLearner(request.headers.get("x-learner-id"));
  if (!learnerId) return NextResponse.json({ error: "Mã học viên không hợp lệ." }, { status: 400 });
  const [rows, words, preferences] = await Promise.all([
    db.select().from(studyAttempts).where(eq(studyAttempts.learnerId, learnerId)).orderBy(desc(studyAttempts.createdAt)).limit(1000),
    db.select().from(savedWords).where(eq(savedWords.learnerId, learnerId)).orderBy(desc(savedWords.createdAt)),
    db.select().from(learnerPreferences).where(eq(learnerPreferences.learnerId, learnerId)).limit(1),
  ]);
  return NextResponse.json({
    stats: buildStats(rows),
    savedWordIds: words.map((word) => word.wordId),
    recent: rows.slice(0, 16),
    dailyGoal: preferences[0]?.dailyGoal ?? 10,
  });
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as Record<string, unknown>;
  const learnerId = validLearner(typeof body.learnerId === "string" ? body.learnerId : null);
  if (!learnerId) return NextResponse.json({ error: "Mã học viên không hợp lệ." }, { status: 400 });

  if (body.action === "attempt") {
    const itemId = typeof body.itemId === "string" ? body.itemId.slice(0, 100) : "";
    const kind = typeof body.kind === "string" ? body.kind.slice(0, 30) : "";
    if (!itemId || !kind) return NextResponse.json({ error: "Thiếu câu hỏi." }, { status: 400 });
    await db.insert(studyAttempts).values({
      learnerId,
      itemId,
      kind,
      correct: body.correct === true,
      skipped: body.skipped === true,
      seconds: Math.min(3600, Math.max(0, Number(body.seconds) || 0)),
    });
  } else if (body.action === "toggleWord") {
    const wordId = typeof body.wordId === "string" ? body.wordId.slice(0, 100) : "";
    if (!wordId) return NextResponse.json({ error: "Thiếu từ vựng." }, { status: 400 });
    const existing = await db.select().from(savedWords).where(and(eq(savedWords.learnerId, learnerId), eq(savedWords.wordId, wordId))).limit(1);
    if (existing.length) await db.delete(savedWords).where(and(eq(savedWords.learnerId, learnerId), eq(savedWords.wordId, wordId)));
    else await db.insert(savedWords).values({ learnerId, wordId }).onConflictDoNothing();
    return NextResponse.json({ saved: !existing.length });
  } else if (body.action === "reset") {
    await db.delete(studyAttempts).where(eq(studyAttempts.learnerId, learnerId));
  } else if (body.action === "goal") {
    const dailyGoal = Math.min(100, Math.max(5, Number(body.dailyGoal) || 10));
    await db.insert(learnerPreferences).values({ learnerId, dailyGoal, updatedAt: new Date() }).onConflictDoUpdate({
      target: learnerPreferences.learnerId,
      set: { dailyGoal, updatedAt: new Date() },
    });
    return NextResponse.json({ dailyGoal });
  } else {
    return NextResponse.json({ error: "Hành động không hợp lệ." }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
