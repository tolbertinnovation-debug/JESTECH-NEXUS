import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Check, CheckCircle2, Download, FileText, ListChecks, MessageCircle, PlayCircle, ShieldCheck, Trophy } from "lucide-react";
import { AskGrandpa } from "@/components/ask-grandpa";
import { Avatar, VerifiedMark } from "@/components/avatar";
import { StartConversation } from "@/components/messages";
import { RateCourseForm } from "@/components/rate-course";
import { ShareButtons } from "@/components/share-buttons";
import { Stars } from "@/components/stars";
import { mediaUrl } from "@/modules/media/images";
import { Badge, Button, ButtonLink, Card, ProgressBar } from "@/components/ui";
import { assistantConfigured } from "@/lib/assistant/provider";
import { getCurrentUser } from "@/lib/auth";
import { formatBytes, formatDuration, formatLabel, levelLabel, percent, atLeastOne, PLACEHOLDER_SLUG } from "@/lib/format";
import { flattenLessons, getCourse, getPublishedCourseSlugs, type CourseWithModules } from "@/modules/courses/queries";
import { enrolAction } from "@/modules/learning/actions";
import { getCourseProgress } from "@/modules/learning/queries";
import { downloadHref } from "@/lib/storage";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return atLeastOne(await getPublishedCourseSlugs(), { slug: PLACEHOLDER_SLUG });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const course = await getCourse((await params).slug);
  return course ? { title: course.title, description: course.summary } : {};
}

export default async function CoursePage({ params }: Props) {
  const course = await getCourse((await params).slug);
  if (!course) notFound();
  const lessons = flattenLessons(course);
  const first = lessons[0];
  const lessonCount = lessons.length;
  const videoCount = lessons.filter((l) => l.videoDurationSec).length;
  const banner = mediaUrl(course.bannerId);
  const instructor = course.owner && (course.owner.role === "INSTRUCTOR" || course.owner.role === "MENTOR") ? course.owner : null;
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://jestech-nexus.vercel.app";

  return (
    <>
      <section className="relative overflow-hidden bg-ink text-paper">
        {banner && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- stored course banner */}
            <img src={banner} alt="" className="absolute inset-0 size-full object-cover opacity-35" />
            <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/85 to-ink/40" aria-hidden />
          </>
        )}
        <div className="container-page relative grid grid-cols-1 gap-6 py-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
          <div>
            <div className="flex flex-wrap gap-2">
              <Badge tone="tint">
                {course.category === "Agriculture" ? "Agriculture and livelihoods" : course.category}
              </Badge>
              {course.isPilot && <Badge tone="brand">Trial course</Badge>}
            </div>
            <h1 className="mt-3 text-3xl font-bold sm:text-4xl">{course.title}</h1>
            <p className="mt-3 max-w-2xl text-paper/80">{course.audience}</p>
            <p className="mt-3 text-sm text-paper/60">
              {levelLabel[course.level]} · {formatLabel[course.format]} · {course.modules.length} {course.modules.length === 1 ? "module" : "modules"}
              {course.quizCount > 0 ? " · Final quiz" : ""}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              {course.rating ? (
                <a href="#reviews" className="hover:underline">
                  <Stars value={course.rating} count={course.ratingCount} dark />
                </a>
              ) : (
                <span className="text-paper/60">New course, not rated yet</span>
              )}
              <span className="inline-flex items-center gap-1.5 text-paper/80">
                By{" "}
                {instructor ? (
                  <Link href={`/instructors/${instructor.id}`} className="inline-flex items-center gap-1 font-semibold text-paper underline">
                    {instructor.organisation ?? instructor.name} <VerifiedMark verified={instructor.verifiedAt} />
                  </Link>
                ) : (
                  <span className="font-semibold text-paper">JesTech Nexus</span>
                )}
              </span>
            </div>
          </div>
          <Card className="p-5 text-ink">
            <h2 className="font-display font-semibold">Start learning</h2>
            <Suspense fallback={<EnrolBox course={course} firstLessonSlug={first?.slug} state={null} />}>
              <EnrolState course={course} firstLessonSlug={first?.slug} />
            </Suspense>
            {course.guide?.fileUrl && (
              <a
                href={downloadHref(course.guide.fileUrl)}
                download
                className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-ink px-4 text-sm font-semibold hover:bg-mist"
              >
                <Download className="size-4" aria-hidden /> Download guide ({course.guide.format},{" "}
                {formatBytes(course.guide.sizeBytes)})
              </a>
            )}
          </Card>
        </div>
      </section>

      <div className="container-page grid grid-cols-1 gap-8 py-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="modules-heading">
          <h2 id="modules-heading" className="text-xl font-bold">
            Course modules
          </h2>
          <Suspense fallback={<ModuleList course={course} done={new Set()} />}>
            <ModuleListWithProgress course={course} />
          </Suspense>

          {course.activities[0] && (
            <Card className="mt-6 p-5">
              <p className="eyebrow">Hands-on task</p>
              <h3 className="mt-1 text-lg font-bold">{course.activities[0].title}</h3>
              <p className="mt-2 text-ink-muted">{course.activities[0].prompt}</p>
              <ButtonLink href={`/dashboard/submissions?course=${course.id}`} variant="secondary" className="mt-4">
                Submit your project
              </ButtonLink>
            </Card>
          )}

          <section id="reviews" aria-labelledby="reviews-heading" className="mt-10 scroll-mt-24">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 id="reviews-heading" className="text-xl font-bold">
                Learner reviews
              </h2>
              {course.rating && <Stars value={course.rating} count={course.ratingCount} size="md" />}
            </div>
            <Suspense fallback={null}>
              <YourRating courseId={course.id} />
            </Suspense>
            {course.reviews.length === 0 ? (
              <p className="mt-3 text-sm text-subtle">No written reviews yet. Learners can rate the course after their first lesson.</p>
            ) : (
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {course.reviews.map((r, i) => (
                  <li key={i} className="rounded-card border border-line p-4">
                    <div className="flex items-center gap-2">
                      <Avatar name={r.name} avatarId={r.avatarId} size="xs" />
                      <span className="text-sm font-semibold">{r.name.split(" ")[0]}</span>
                      <Stars value={r.stars} className="ml-auto" />
                    </div>
                    <p className="mt-2 text-sm text-ink-muted">{r.comment}</p>
                    {/* A fixed date, not "2d ago": this page is prerendered, so it can't depend on the current time. */}
                    <p className="mt-1 text-xs text-subtle">
                      {new Date(r.at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </section>

        <aside className="space-y-4">
          <Card className="p-5">
            <h2 className="font-display font-semibold">You will be able to</h2>
            <p className="mt-2 text-sm text-ink-muted">{course.outcomes}</p>
          </Card>
          <Card className="p-5">
            <h2 className="font-display font-semibold">Files for this course</h2>
            <ul className="mt-2 space-y-2 text-sm">
              {course.guide && (
                <li className="flex items-center gap-2">
                  <FileText className="size-4 text-brand" aria-hidden />
                  <Link href={`/library/${course.guide.slug}`} className="underline">
                    {course.guide.title}
                  </Link>
                  <span className="text-subtle">({course.guide.format}, {formatBytes(course.guide.sizeBytes)})</span>
                </li>
              )}
              {course.materials.map((f) => (
                <li key={f.id} className="flex items-center gap-2">
                  <FileText className="size-4 shrink-0 text-brand" aria-hidden />
                  <a href={downloadHref(f.fileUrl)} download className="min-w-0 truncate underline">
                    {f.title}
                  </a>
                  <span className="shrink-0 text-subtle">
                    ({f.format}
                    {f.sizeBytes ? `, ${formatBytes(f.sizeBytes)}` : ""})
                  </span>
                </li>
              ))}
              <li className="flex items-center gap-2">
                <ListChecks className="size-4 text-brand" aria-hidden /> Practical checklists in every lesson
              </li>
              {course.quizCount > 0 && (
                <li className="flex items-center gap-2">
                  <Trophy className="size-4 text-brand" aria-hidden /> A {course.quizCount}-question quiz at the end
                </li>
              )}
              {videoCount > 0 && (
                <li className="flex items-center gap-2">
                  <PlayCircle className="size-4 text-brand" aria-hidden />
                  {videoCount === lessonCount ? "A short narrated video in every lesson" : `${videoCount} narrated lesson videos`}
                </li>
              )}
            </ul>
          </Card>
          {instructor && (
            <Card className="p-5">
              <h2 className="font-display font-semibold">Your instructor</h2>
              <Link href={`/instructors/${instructor.id}`} className="mt-3 flex items-center gap-3 hover:underline">
                <Avatar name={instructor.name} avatarId={instructor.avatarId} size="md" />
                <span className="min-w-0">
                  <span className="flex items-center gap-1 font-semibold">
                    {instructor.organisation ?? instructor.name} <VerifiedMark verified={instructor.verifiedAt} />
                  </span>
                  {instructor.headline && <span className="block text-sm text-subtle">{instructor.headline}</span>}
                </span>
              </Link>
              <Suspense fallback={null}>
                <MessageInstructor instructorId={instructor.id} name={instructor.name} back={`/courses/${course.slug}`} />
              </Suspense>
            </Card>
          )}
          <Card className="p-5">
            <h2 className="mb-3 font-display font-semibold">Share this course</h2>
            <ShareButtons url={`${site}/courses/${course.slug}`} title={course.title} text={course.summary} compact />
          </Card>
          {course.reviewNote && (
            <div className="rounded-card border border-brand bg-brand-tint p-5">
              <h2 className="flex items-center gap-2 font-display font-semibold">
                <ShieldCheck className="size-5 text-brand-ink" aria-hidden /> Reviewed by experts
              </h2>
              <p className="mt-2 text-sm text-ink-muted">{course.reviewNote}</p>
              {course.reviewedBy && <p className="mt-1 text-xs text-subtle">Reviewer: {course.reviewedBy}</p>}
            </div>
          )}
        </aside>
      </div>
      {assistantConfigured() && (
        <AskGrandpa
          courseSlug={course.slug}
          topic={course.title}
          suggestions={["What will I learn in this course?", "Which lesson should I start with?", "Is this course right for me?"]}
        />
      )}
    </>
  );
}

type EnrolState = Awaited<ReturnType<typeof getCourseProgress>> | null;

async function EnrolState({ course, firstLessonSlug }: { course: CourseWithModules; firstLessonSlug?: string }) {
  const user = await getCurrentUser();
  const state = user ? await getCourseProgress(user.id, course.id) : null;
  return <EnrolBox course={course} firstLessonSlug={firstLessonSlug} state={state} />;
}

function EnrolBox({
  course,
  firstLessonSlug,
  state,
}: {
  course: CourseWithModules;
  firstLessonSlug?: string;
  state: EnrolState;
}) {
  const lessons = flattenLessons(course);
  if (state?.enrolled) {
    const pct = percent(state.completedLessonIds.size, lessons.length);
    const next = lessons.find((l) => !state.completedLessonIds.has(l.id)) ?? lessons[0];
    return (
      <div className="mt-3 space-y-3">
        <div className="flex justify-between text-sm">
          <span>Your progress</span>
          <span className="font-semibold">{pct}%</span>
        </div>
        <ProgressBar value={pct} label="Course progress" />
        {state.certificateCode ? (
          <ButtonLink href={`/certificates/${state.certificateCode}`} className="w-full">
            <CheckCircle2 className="size-4" aria-hidden /> View certificate
          </ButtonLink>
        ) : pct === 100 && course.quizCount > 0 && !state.quiz?.passed ? (
          <ButtonLink href={`/courses/${course.slug}/quiz`} className="w-full">
            <Trophy className="size-4" aria-hidden /> Take the final quiz
          </ButtonLink>
        ) : pct === 100 && course.activities[0] ? (
          <ButtonLink href={`/dashboard/submissions?course=${course.id}`} className="w-full">
            {state.submission === "SUBMITTED" ? "Project sent: a mentor will check it soon" : "Submit your final project"}
          </ButtonLink>
        ) : (
          next && (
            <ButtonLink href={`/courses/${course.slug}/lessons/${next.slug}`} className="w-full">
              Continue: {next.title}
            </ButtonLink>
          )
        )}
        <CompletionSteps
          lessons={pct === 100}
          quiz={course.quizCount === 0 ? null : !!state.quiz?.passed}
          project={state.submission === "APPROVED"}
          certificate={!!state.certificateCode}
        />
      </div>
    );
  }
  return (
    <form action={enrolAction} className="mt-3 space-y-2">
      <input type="hidden" name="courseId" value={course.id} />
      <Button type="submit" className="w-full">
        Enrol free
      </Button>
      {firstLessonSlug && (
        <p className="text-center text-xs text-subtle">
          or{" "}
          <Link href={`/courses/${course.slug}/lessons/${firstLessonSlug}`} className="underline">
            preview the first lesson
          </Link>{" "}
          without an account
        </p>
      )}
    </form>
  );
}

async function ModuleListWithProgress({ course }: { course: CourseWithModules }) {
  const user = await getCurrentUser();
  const done = user ? (await getCourseProgress(user.id, course.id)).completedLessonIds : new Set<string>();
  return <ModuleList course={course} done={done} />;
}

function ModuleList({ course, done }: { course: CourseWithModules; done: Set<string> }) {
  return (
    <ol className="mt-4 space-y-2">
      {course.modules.map((m) => {
        const lesson = m.lessons[0];
        const complete = m.lessons.length > 0 && m.lessons.every((l) => done.has(l.id));
        return (
          <li key={m.id}>
            <Link
              href={lesson ? `/courses/${course.slug}/lessons/${lesson.slug}` : "#"}
              className="flex min-h-12 items-center gap-3 rounded-lg border border-line px-3 py-2 transition-colors hover:border-ink"
            >
              <span
                className={
                  "inline-flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold " +
                  (complete ? "bg-ink text-paper" : "bg-brand text-ink")
                }
                aria-hidden
              >
                {complete ? <Check className="size-4" /> : m.position}
              </span>
              <span className="flex-1 font-medium">
                {m.title}
                {complete && <span className="sr-only"> (completed)</span>}
              </span>
              <span className="flex shrink-0 items-center gap-1 text-xs text-subtle">
                {lesson?.videoDurationSec ? (
                  <>
                    <PlayCircle className="size-4 text-brand" aria-hidden />
                    <span className="sr-only">Video, </span>
                    {formatDuration(lesson.videoDurationSec)}
                  </>
                ) : (
                  <span className="hidden sm:inline">Lesson + checklist</span>
                )}
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

function CompletionSteps(p: { lessons: boolean; quiz: boolean | null; project: boolean; certificate: boolean }) {
  const steps = [
    ["Finish every lesson", p.lessons],
    ...(p.quiz === null ? [] : [["Pass the final quiz (70%)", p.quiz] as const]),
    ["Project approved by a mentor", p.project],
    ["Certificate issued", p.certificate],
  ] as const;
  return (
    <ol className="space-y-1.5 border-t border-line pt-3 text-xs" aria-label="Steps to your certificate">
      {steps.map(([label, done]) => (
        <li key={label} className={done ? "flex items-center gap-2 font-semibold" : "flex items-center gap-2 text-subtle"}>
          <span className={"inline-flex size-4 items-center justify-center rounded-full " + (done ? "bg-brand text-ink" : "border border-line")} aria-hidden>
            {done && <Check className="size-3" />}
          </span>
          {label}
          <span className="sr-only">{done ? " (done)" : " (to do)"}</span>
        </li>
      ))}
    </ol>
  );
}

async function MessageInstructor({ instructorId, name, back }: { instructorId: string; name: string; back: string }) {
  const user = await getCurrentUser();
  if (user?.id === instructorId) return null;
  if (!user)
    return (
      <ButtonLink href={`/login?next=${encodeURIComponent(back)}`} variant="secondary" size="sm" className="mt-4 w-full">
        <MessageCircle className="size-4" aria-hidden /> Log in to message the instructor
      </ButtonLink>
    );
  return (
    <details className="mt-4 group">
      <summary className="flex min-h-10 cursor-pointer list-none items-center justify-center gap-2 rounded-md border border-ink text-sm font-semibold hover:bg-mist">
        <MessageCircle className="size-4" aria-hidden /> Message the instructor
      </summary>
      <div className="mt-3">
        <StartConversation to={instructorId} name={name} back={back} />
      </div>
    </details>
  );
}

async function YourRating({ courseId }: { courseId: string }) {
  const user = await getCurrentUser();
  if (!user) return null;
  const p = await getCourseProgress(user.id, courseId);
  if (p.completedLessonIds.size === 0) return null;
  return (
    <div className="mt-4 rounded-card border border-brand bg-brand-tint p-4">
      <h3 className="mb-2 font-display font-semibold">{p.rating ? "Your rating" : "Rate this course"}</h3>
      <RateCourseForm courseId={courseId} initial={p.rating} />
    </div>
  );
}
