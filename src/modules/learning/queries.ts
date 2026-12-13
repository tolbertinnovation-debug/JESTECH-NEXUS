import "server-only";
import { and, asc, desc, eq, inArray, sql, sum } from "drizzle-orm";
import { db } from "@/db";
import {
  certificates,
  courseModules,
  courseRatings,
  courses,
  enrollments,
  lessonProgress,
  lessons,
  pointsLedger,
  quizAttempts,
  quizQuestions,
  submissions,
  userBadges,
  users,
} from "@/db/schema";

/** Per-user state for one course page. Never cached across users. */
export async function getCourseProgress(userId: string, courseId: string) {
  const [enrolment] = await db
    .select()
    .from(enrollments)
    .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)))
    .limit(1);
  const done = await db
    .select({ lessonId: lessonProgress.lessonId })
    .from(lessonProgress)
    .innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId))
    .innerJoin(courseModules, eq(courseModules.id, lessons.moduleId))
    .where(and(eq(lessonProgress.userId, userId), eq(courseModules.courseId, courseId)));
  const [cert] = await db
    .select({ code: certificates.code })
    .from(certificates)
    .where(and(eq(certificates.userId, userId), eq(certificates.courseId, courseId)))
    .limit(1);
  const [[best], [rating], [approved]] = await Promise.all([
    db
      .select({ score: quizAttempts.score, total: quizAttempts.total, passed: quizAttempts.passed })
      .from(quizAttempts)
      .where(and(eq(quizAttempts.userId, userId), eq(quizAttempts.courseId, courseId)))
      .orderBy(desc(quizAttempts.passed), desc(quizAttempts.score))
      .limit(1),
    db
      .select({ stars: courseRatings.stars, comment: courseRatings.comment })
      .from(courseRatings)
      .where(and(eq(courseRatings.userId, userId), eq(courseRatings.courseId, courseId))),
    db
      .select({ status: submissions.status })
      .from(submissions)
      .where(and(eq(submissions.userId, userId), eq(submissions.courseId, courseId)))
      .orderBy(desc(submissions.createdAt))
      .limit(1),
  ]);
  return {
    enrolled: !!enrolment,
    completedLessonIds: new Set(done.map((d) => d.lessonId)),
    certificateCode: cert?.code,
    quiz: best ?? null,
    rating: rating ?? null,
    submission: approved?.status ?? null,
  };
}

/** Quiz questions for learners (correct answers included only for grading on the results view). */
export async function getQuiz(courseId: string) {
  return db
    .select()
    .from(quizQuestions)
    .where(eq(quizQuestions.courseId, courseId))
    .orderBy(asc(quizQuestions.position));
}

export async function getQuizAttempt(userId: string, attemptId: string) {
  const [a] = await db
    .select()
    .from(quizAttempts)
    .where(and(eq(quizAttempts.id, attemptId), eq(quizAttempts.userId, userId)));
  return a ?? null;
}

export async function getDashboard(userId: string) {
  const myCourses = await db
    .select({
      id: courses.id,
      slug: courses.slug,
      title: courses.title,
      icon: courses.icon,
      category: courses.category,
      completedAt: enrollments.completedAt,
      total: sql<number>`(select count(*)::int from lessons l join course_modules m on m.id = l.module_id where m.course_id = "courses"."id")`,
      done: sql<number>`(select count(*)::int from lesson_progress p join lessons l on l.id = p.lesson_id join course_modules m on m.id = l.module_id where m.course_id = "courses"."id" and p.user_id = ${userId})`,
    })
    .from(enrollments)
    .innerJoin(courses, eq(courses.id, enrollments.courseId))
    .where(eq(enrollments.userId, userId))
    .orderBy(desc(enrollments.enrolledAt));

  // Next lesson for each course: first lesson in order not yet completed.
  const nextLessons = new Map<string, { slug: string; title: string; modulePosition: number }>();
  if (myCourses.length) {
    const rows = await db
      .select({
        courseId: courseModules.courseId,
        slug: lessons.slug,
        title: lessons.title,
        modulePosition: courseModules.position,
        done: sql<boolean>`exists (select 1 from lesson_progress p where p.lesson_id = "lessons"."id" and p.user_id = ${userId})`,
      })
      .from(lessons)
      .innerJoin(courseModules, eq(courseModules.id, lessons.moduleId))
      .where(inArray(courseModules.courseId, myCourses.map((c) => c.id)))
      .orderBy(asc(courseModules.position), asc(lessons.position));
    for (const r of rows) if (!r.done && !nextLessons.has(r.courseId)) nextLessons.set(r.courseId, r);
  }

  const [pointsRow] = await db
    .select({ total: sum(pointsLedger.amount) })
    .from(pointsLedger)
    .where(eq(pointsLedger.userId, userId));
  const badges = await db.select().from(userBadges).where(eq(userBadges.userId, userId)).orderBy(asc(userBadges.awardedAt));

  return {
    courses: myCourses.map((c) => ({ ...c, next: nextLessons.get(c.id) ?? null })),
    points: Number(pointsRow?.total ?? 0),
    badges,
  };
}

/** Leaderboard — excludes learners who chose private progress mode. `days` limits it to recent XP. */
export async function getLeaderboard(limit = 5, days?: number) {
  const since = days ? sql`and ${pointsLedger.createdAt} > now() - make_interval(days => ${days})` : sql``;
  return db
    .select({
      id: users.id,
      name: users.name,
      avatarId: users.avatarId,
      verifiedAt: users.verifiedAt,
      points: sql<number>`coalesce(sum(${pointsLedger.amount}), 0)::int`,
    })
    .from(users)
    .innerJoin(pointsLedger, sql`${pointsLedger.userId} = ${users.id} ${since}`)
    .where(eq(users.privateProgress, false))
    .groupBy(users.id)
    .orderBy(desc(sql`coalesce(sum(${pointsLedger.amount}), 0)`), asc(users.name))
    .limit(limit);
}

/** Days (UTC, YYYY-MM-DD) with any learning activity in the last 60 days, for the streak counter. */
export async function getActiveDays(userId: string) {
  const rows = await db
    .selectDistinct({ d: sql<string>`to_char(${pointsLedger.createdAt} at time zone 'UTC', 'YYYY-MM-DD')` })
    .from(pointsLedger)
    .where(and(eq(pointsLedger.userId, userId), sql`${pointsLedger.createdAt} > now() - interval '60 days'`));
  return rows.map((r) => r.d);
}

export async function getMySubmissions(userId: string) {
  return db
    .select({
      id: submissions.id,
      courseTitle: courses.title,
      type: submissions.type,
      url: submissions.url,
      description: submissions.description,
      status: submissions.status,
      feedback: submissions.feedback,
      createdAt: submissions.createdAt,
    })
    .from(submissions)
    .innerJoin(courses, eq(courses.id, submissions.courseId))
    .where(eq(submissions.userId, userId))
    .orderBy(desc(submissions.createdAt));
}

export async function getEnrolledCourses(userId: string) {
  return db
    .select({ id: courses.id, title: courses.title })
    .from(enrollments)
    .innerJoin(courses, eq(courses.id, enrollments.courseId))
    .where(eq(enrollments.userId, userId))
    .orderBy(asc(courses.title));
}

export async function getMyCertificates(userId: string) {
  return db
    .select({ code: certificates.code, issuedAt: certificates.issuedAt, courseTitle: courses.title })
    .from(certificates)
    .innerJoin(courses, eq(courses.id, certificates.courseId))
    .where(eq(certificates.userId, userId))
    .orderBy(desc(certificates.issuedAt));
}

export async function getCertificate(code: string) {
  const [c] = await db
    .select({
      code: certificates.code,
      issuedAt: certificates.issuedAt,
      name: users.name,
      courseTitle: courses.title,
      courseSlug: courses.slug,
      instructor: sql<
        string | null
      >`(select coalesce(o.organisation, o.name) from users o where o.id = ${courses.ownerId} and o.role in ('INSTRUCTOR', 'MENTOR'))`,
    })
    .from(certificates)
    .innerJoin(users, eq(users.id, certificates.userId))
    .innerJoin(courses, eq(courses.id, certificates.courseId))
    .where(eq(certificates.code, code))
    .limit(1);
  return c ?? null;
}
