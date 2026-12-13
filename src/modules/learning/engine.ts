import "server-only";
import { randomBytes } from "node:crypto";
import { and, count, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  certificates,
  courseModules,
  enrollments,
  lessonProgress,
  lessons,
  courses,
  pointsLedger,
  quizAttempts,
  quizQuestions,
  submissions,
  userBadges,
} from "@/db/schema";
import { notify } from "@/modules/notifications/notify";
import { BADGES, POINTS, type BadgeKey } from "./levels";

export { BADGES, POINTS, type BadgeKey };

export async function awardPoints(userId: string, amount: number, reason: string, refId: string) {
  // Unique (user, reason, ref) index makes this idempotent.
  await db.insert(pointsLedger).values({ userId, amount, reason, refId }).onConflictDoNothing();
}

/** Award a badge once, and tell the learner the first time. */
export async function awardBadge(userId: string, badgeKey: BadgeKey) {
  const inserted = await db.insert(userBadges).values({ userId, badgeKey }).onConflictDoNothing().returning();
  if (inserted.length)
    await notify(userId, {
      kind: "badge",
      title: `New badge: ${BADGES[badgeKey].name}`,
      body: BADGES[badgeKey].description,
      href: "/dashboard#badges",
    });
}

export async function courseHasQuiz(courseId: string) {
  const [r] = await db.select({ n: count() }).from(quizQuestions).where(eq(quizQuestions.courseId, courseId));
  return (r?.n ?? 0) > 0;
}

export async function hasPassedQuiz(userId: string, courseId: string) {
  const [r] = await db
    .select({ id: quizAttempts.id })
    .from(quizAttempts)
    .where(and(eq(quizAttempts.userId, userId), eq(quizAttempts.courseId, courseId), eq(quizAttempts.passed, true)))
    .limit(1);
  return !!r;
}

export async function lessonCountForCourse(courseId: string) {
  const [row] = await db
    .select({ n: count() })
    .from(lessons)
    .innerJoin(courseModules, eq(courseModules.id, lessons.moduleId))
    .where(eq(courseModules.courseId, courseId));
  return row?.n ?? 0;
}

export async function completedLessonCount(userId: string, courseId: string) {
  const [row] = await db
    .select({ n: count() })
    .from(lessonProgress)
    .innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId))
    .innerJoin(courseModules, eq(courseModules.id, lessons.moduleId))
    .where(and(eq(lessonProgress.userId, userId), eq(courseModules.courseId, courseId)));
  return row?.n ?? 0;
}

function certificateCode() {
  // e.g. JTN-7K3M-Q9XP — unambiguous characters only
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(8);
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  return `JTN-${chars.slice(0, 4)}-${chars.slice(4)}`;
}

/**
 * Completion rule: every lesson finished, the end-of-course quiz passed (if the course has one)
 * AND the course's practical project approved by a mentor.
 * Issues the certificate once (unique user+course index).
 */
export async function maybeIssueCertificate(userId: string, courseId: string) {
  const [total, done] = await Promise.all([lessonCountForCourse(courseId), completedLessonCount(userId, courseId)]);
  if (total === 0 || done < total) return null;

  const [approved] = await db
    .select({ id: submissions.id })
    .from(submissions)
    .where(and(eq(submissions.userId, userId), eq(submissions.courseId, courseId), eq(submissions.status, "APPROVED")))
    .limit(1);
  if (!approved) return null;
  if ((await courseHasQuiz(courseId)) && !(await hasPassedQuiz(userId, courseId))) return null;

  const [cert] = await db
    .insert(certificates)
    .values({ code: certificateCode(), userId, courseId })
    .onConflictDoNothing()
    .returning();
  await db
    .update(enrollments)
    .set({ completedAt: sql`coalesce(${enrollments.completedAt}, now())` })
    .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)));
  if (cert) {
    await awardPoints(userId, POINTS.certificate, "certificate", courseId);
    await awardBadge(userId, "course-complete");
    const [{ n }] = (await db.select({ n: count() }).from(certificates).where(eq(certificates.userId, userId))) as [{ n: number }];
    if (n >= 3) await awardBadge(userId, "three-courses");
    const [c] = await db.select({ title: courses.title }).from(courses).where(eq(courses.id, courseId));
    await notify(userId, {
      kind: "certificate",
      title: `Congratulations! You completed ${c?.title ?? "your course"}`,
      body: "Your certificate is ready to view, print or share.",
      href: `/certificates/${cert.code}`,
    });
  }
  return cert ?? null;
}
