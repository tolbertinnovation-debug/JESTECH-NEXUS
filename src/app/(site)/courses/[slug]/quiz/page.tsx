import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, CheckCircle2, PartyPopper, RotateCcw, XCircle } from "lucide-react";
import { QuizForm } from "@/components/quiz-form";
import { ButtonLink, Card, cx } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { flattenLessons, getCourse } from "@/modules/courses/queries";
import { POINTS, QUIZ_PASS_PERCENT } from "@/modules/learning/levels";
import { getCourseProgress, getQuiz, getQuizAttempt } from "@/modules/learning/queries";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Final quiz", robots: { index: false } };

export default function QuizPage(props: Props) {
  return (
    <div className="container-page max-w-3xl py-8">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-card bg-mist" aria-busy />}>
        <Quiz {...props} />
      </Suspense>
    </div>
  );
}

async function Quiz({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  const course = await getCourse(slug);
  if (!course) notFound();
  const user = await requireUser("learn", `/courses/${slug}/quiz`);
  const [questions, progress] = await Promise.all([getQuiz(course.id), getCourseProgress(user.id, course.id)]);
  if (questions.length === 0) redirect(`/courses/${slug}`);
  const total = flattenLessons(course).length;
  const remaining = total - progress.completedLessonIds.size;
  const attempt = typeof sp.attempt === "string" && /^[0-9a-f-]{36}$/.test(sp.attempt) ? await getQuizAttempt(user.id, sp.attempt) : null;

  const header = (
    <>
      <Link href={`/courses/${slug}`} className="inline-flex items-center gap-1 text-sm hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> {course.title}
      </Link>
      <p className="eyebrow mt-4">Final quiz · {questions.length} questions</p>
      <h1 className="mt-1 text-3xl font-bold">Check what you learned</h1>
    </>
  );

  if (attempt) {
    const perfect = attempt.score === attempt.total;
    return (
      <div className="space-y-6">
        {header}
        <Card className={cx("p-6 text-center", attempt.passed ? "border-brand bg-brand-tint" : "")}>
          {attempt.passed ? (
            <PartyPopper className="mx-auto size-10 text-brand-ink" aria-hidden />
          ) : (
            <RotateCcw className="mx-auto size-10 text-subtle" aria-hidden />
          )}
          <p className="mt-2 font-display text-4xl font-bold">
            {attempt.score}/{attempt.total}
          </p>
          <p className="mt-1 font-semibold">
            {perfect ? "Perfect score!" : attempt.passed ? "You passed!" : `Not yet: you need ${QUIZ_PASS_PERCENT}% to pass.`}
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            {attempt.passed
              ? `+${POINTS.quizPass} XP${perfect ? ` and the Quiz ace badge` : ""}. Next: submit your final project.`
              : "Review the explanations below, revisit the lessons, then try again."}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {attempt.passed ? (
              <ButtonLink href={`/dashboard/submissions?course=${course.id}`}>Submit your final project</ButtonLink>
            ) : (
              <ButtonLink href={`/courses/${slug}/quiz`}>Try again</ButtonLink>
            )}
            <ButtonLink href={`/courses/${slug}`} variant="secondary">
              Back to the course
            </ButtonLink>
          </div>
        </Card>
        <ol className="space-y-3">
          {questions.map((q, i) => {
            const chosen = attempt.answers[i];
            const right = chosen === q.answer;
            return (
              <li key={q.id} className="rounded-card border border-line bg-paper p-4 text-sm">
                <p className="flex items-start gap-2 font-semibold">
                  {right ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand" aria-label="Correct" />
                  ) : (
                    <XCircle className="mt-0.5 size-4 shrink-0 text-red-700" aria-label="Incorrect" />
                  )}
                  {i + 1}. {q.prompt}
                </p>
                <p className="mt-1 pl-6 text-ink-muted">
                  Your answer: {q.options[chosen ?? -1] ?? "—"}
                  {!right && attempt.passed && (
                    <>
                      <br />
                      Correct answer: <strong>{q.options[q.answer]}</strong>
                    </>
                  )}
                </p>
                {q.explanation && (right || attempt.passed) && <p className="mt-1 pl-6 text-subtle">{q.explanation}</p>}
              </li>
            );
          })}
        </ol>
        {!attempt.passed && (
          <p className="text-xs text-subtle">Correct answers are shown once you pass, so the quiz still checks what you know.</p>
        )}
      </div>
    );
  }

  if (remaining > 0)
    return (
      <div className="space-y-6">
        {header}
        <Card className="p-6">
          <p className="font-semibold">
            Finish the {remaining} remaining {remaining === 1 ? "lesson" : "lessons"} first.
          </p>
          <p className="mt-1 text-sm text-subtle">The quiz covers the whole course, so it opens once every lesson is complete.</p>
          <ButtonLink href={`/courses/${slug}`} className="mt-4">
            Back to the course
          </ButtonLink>
        </Card>
      </div>
    );

  return (
    <div className="space-y-6">
      {header}
      <p className="text-ink-muted">
        Score {QUIZ_PASS_PERCENT}% or more to unlock your final project. You can retry as many times as you need. Get every
        answer right on your first pass for a bonus {POINTS.quizPerfect} XP.
        {progress.quiz?.passed ? " You've already passed; this is a practice round." : ""}
      </p>
      <QuizForm courseId={course.id} questions={questions.map(({ id, prompt, options }) => ({ id, prompt, options }))} />
    </div>
  );
}
