"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { and, asc, count, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  courseModules,
  courseRatings,
  courses,
  enrollments,
  lessonProgress,
  lessons,
  mentorAssignments,
  quizAttempts,
  quizQuestions,
  submissions,
  users,
} from "@/db/schema";
import { getCurrentUser, requireUser } from "@/lib/auth";
import { notify } from "@/modules/notifications/notify";
import {
  awardBadge,
  awardPoints,
  completedLessonCount,
  courseHasQuiz,
  hasPassedQuiz,
  lessonCountForCourse,
  maybeIssueCertificate,
  POINTS,
} from "./engine";
import { currentStreak, quizPassed } from "./levels";

async function publishedCourse(courseId: string) {
  const [c] = await db
    .select({ id: courses.id, slug: courses.slug })
    .from(courses)
    .where(and(eq(courses.id, courseId), eq(courses.status, "PUBLISHED")))
    .limit(1);
  return c ?? null;
}

export async function enrolAction(formData: FormData) {
  const courseId = z.uuid().parse(formData.get("courseId"));
  const course = await publishedCourse(courseId);
  if (!course) redirect("/courses");

  const user = await getCurrentUser();
  if (!user) redirect(`/register?next=${encodeURIComponent(`/courses/${course.slug}`)}`);

  await db.insert(enrollments).values({ userId: user.id, courseId }).onConflictDoNothing();
  revalidatePath(`/courses/${course.slug}`);
  revalidatePath("/dashboard");
}

export async function completeLessonAction(formData: FormData) {
  const lessonId = z.uuid().parse(formData.get("lessonId"));
  const user = await requireUser("learn");

  const [row] = await db
    .select({ courseId: courseModules.courseId, slug: courses.slug })
    .from(lessons)
    .innerJoin(courseModules, eq(courseModules.id, lessons.moduleId))
    .innerJoin(courses, eq(courses.id, courseModules.courseId))
    .where(and(eq(lessons.id, lessonId), eq(courses.status, "PUBLISHED")))
    .limit(1);
  if (!row) redirect("/courses");

  // Completing a lesson enrols you automatically.
  await db.insert(enrollments).values({ userId: user.id, courseId: row.courseId }).onConflictDoNothing();
  await db.insert(lessonProgress).values({ userId: user.id, lessonId }).onConflictDoNothing();
  await awardPoints(user.id, POINTS.lesson, "lesson", lessonId);

  const [{ n }] = (await db.select({ n: count() }).from(lessonProgress).where(eq(lessonProgress.userId, user.id))) as [
    { n: number },
  ];
  if (n >= 1) await awardBadge(user.id, "first-lesson");
  if (n >= 3) await awardBadge(user.id, "quick-starter");
  const days = await db
    .selectDistinct({ d: sql<string>`to_char(${lessonProgress.completedAt} at time zone 'UTC', 'YYYY-MM-DD')` })
    .from(lessonProgress)
    .where(and(eq(lessonProgress.userId, user.id), sql`${lessonProgress.completedAt} > now() - interval '30 days'`));
  if (currentStreak(days.map((r) => r.d)) >= 3) await awardBadge(user.id, "streak-3");

  await maybeIssueCertificate(user.id, row.courseId);

  revalidatePath(`/courses/${row.slug}`, "layout");
  revalidatePath("/dashboard", "layout");
  const next = formData.get("next");
  if (typeof next === "string" && next.startsWith(`/courses/${row.slug}`)) redirect(next);
}

const submissionSchema = z.object({
  courseId: z.uuid(),
  type: z.enum(["LIVE_LINK", "GITHUB", "DRIVE", "DESIGN", "SCREENSHOT", "FILE"]),
  url: z
    .url({ protocol: /^https?$/, message: "Enter a full link starting with https://" })
    .max(500),
  description: z.string().trim().min(10, "Tell us a little more (at least 10 characters)").max(2000),
});

export type SubmitState = { ok?: boolean; errors?: Partial<Record<"url" | "description" | "form", string>> };

export async function submitProjectAction(_prev: SubmitState, formData: FormData): Promise<SubmitState> {
  const user = await requireUser("learn", "/dashboard/submissions");
  const parsed = submissionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const errors: SubmitState["errors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as "url" | "description";
      errors[key === "url" || key === "description" ? key : "form"] ??= issue.message;
    }
    return { errors };
  }
  const { courseId, type, url, description } = parsed.data;

  const [enrolled] = await db
    .select({ c: enrollments.courseId })
    .from(enrollments)
    .where(and(eq(enrollments.userId, user.id), eq(enrollments.courseId, courseId)))
    .limit(1);
  if (!enrolled) return { errors: { form: "Enrol in this course before submitting a project." } };
  if ((await courseHasQuiz(courseId)) && !(await hasPassedQuiz(user.id, courseId))) {
    const [c] = await db.select({ slug: courses.slug }).from(courses).where(eq(courses.id, courseId));
    return { errors: { form: `Pass the end-of-course quiz first (/courses/${c?.slug}/quiz), then submit your project.` } };
  }

  const [sub] = await db
    .insert(submissions)
    .values({ userId: user.id, courseId, type, url, description })
    .returning({ id: submissions.id });
  await awardPoints(user.id, POINTS.submission, "submission", courseId);
  await awardBadge(user.id, "project-submitted");
  // Tell whoever reviews it: the course's instructor and the learner's assigned mentor.
  const [course] = await db.select({ ownerId: courses.ownerId, title: courses.title }).from(courses).where(eq(courses.id, courseId));
  const mentors = await db.select({ id: mentorAssignments.mentorId }).from(mentorAssignments).where(eq(mentorAssignments.studentId, user.id));
  const reviewers = [course?.ownerId, ...mentors.map((m) => m.id)].filter((x): x is string => !!x && x !== user.id);
  if (sub && reviewers.length)
    await notify(reviewers, {
      kind: "submission",
      title: `New project to review: ${user.name}`,
      body: course?.title ?? null,
      href: `/mentor/submissions/${sub.id}`,
    });

  revalidatePath("/dashboard", "layout");
  revalidatePath("/mentor", "layout");
  return { ok: !!sub };
}

export async function togglePrivateProgressAction() {
  const user = await requireUser();
  await db.update(users).set({ privateProgress: !user.privateProgress }).where(eq(users.id, user.id));
  revalidatePath("/dashboard", "layout");
}

/* ------------------------------------------------------------------ quiz */

export type QuizState = { error?: string };

/** Grade the end-of-course quiz. Learners can retry; points are awarded once. */
export async function submitQuizAction(_p: QuizState, fd: FormData): Promise<QuizState> {
  const courseId = z.uuid().parse(fd.get("courseId"));
  const [course] = await db
    .select({ id: courses.id, slug: courses.slug })
    .from(courses)
    .where(and(eq(courses.id, courseId), eq(courses.status, "PUBLISHED")));
  if (!course) redirect("/courses");
  const user = await requireUser("learn", `/courses/${course.slug}/quiz`);

  const [total, done] = await Promise.all([lessonCountForCourse(courseId), completedLessonCount(user.id, courseId)]);
  if (done < total) return { error: "Finish all the lessons first, then take the quiz." };

  const questions = await db
    .select({ id: quizQuestions.id, answer: quizQuestions.answer, options: quizQuestions.options })
    .from(quizQuestions)
    .where(eq(quizQuestions.courseId, courseId))
    .orderBy(asc(quizQuestions.position));
  if (questions.length === 0) redirect(`/courses/${course.slug}`);

  const answers = questions.map((q) => {
    const v = Number(fd.get(`q-${q.id}`));
    return Number.isInteger(v) && v >= 0 && v < q.options.length ? v : -1;
  });
  if (answers.some((a) => a < 0)) return { error: "Answer every question before you submit." };
  const score = answers.filter((a, i) => a === questions[i]!.answer).length;
  const passed = quizPassed(score, questions.length);

  const hadPassed = await hasPassedQuiz(user.id, courseId);
  const [attempt] = await db
    .insert(quizAttempts)
    .values({ userId: user.id, courseId, answers, score, total: questions.length, passed })
    .returning({ id: quizAttempts.id });
  if (passed) {
    await awardPoints(user.id, POINTS.quizPass, "quiz", courseId);
    if (score === questions.length) {
      // The perfect-score bonus only counts on your first passing attempt (no farming by retrying).
      if (!hadPassed) await awardPoints(user.id, POINTS.quizPerfect, "quiz-perfect", courseId);
      await awardBadge(user.id, "quiz-ace");
    }
    await maybeIssueCertificate(user.id, courseId);
  }
  revalidatePath("/dashboard", "layout");
  redirect(`/courses/${course.slug}/quiz?attempt=${attempt!.id}`);
}

/* --------------------------------------------------------------- ratings */

export type RateState = { ok?: boolean; error?: string };

const rateSchema = z.object({
  courseId: z.uuid(),
  stars: z.coerce.number().int().min(1, "Choose 1 to 5 stars").max(5),
  comment: z
    .string()
    .trim()
    .max(1000, "Keep your review under 1,000 characters")
    .optional()
    .transform((v) => v || null),
});

/** Learners rate a course once they've done at least one lesson. Re-rating updates the same row. */
export async function rateCourseAction(_p: RateState, fd: FormData): Promise<RateState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Log in to rate this course." };
  const parsed = rateSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0]!.message };
  const { courseId, stars, comment } = parsed.data;
  if ((await completedLessonCount(user.id, courseId)) === 0) return { error: "Complete a lesson before rating the course." };
  await db
    .insert(courseRatings)
    .values({ userId: user.id, courseId, stars, comment })
    .onConflictDoUpdate({ target: [courseRatings.userId, courseRatings.courseId], set: { stars, comment, updatedAt: new Date() } });
  await awardPoints(user.id, POINTS.rating, "rating", courseId);
  await awardBadge(user.id, "course-critic");
  updateTag("ratings");
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}
