import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FileText, MessageSquareWarning, Trash2 } from "lucide-react";
import { AdminForm } from "@/components/admin-form";
import { CourseFields } from "@/components/admin-fields";
import { AdminTitle, InlineAction, Panel, StatusBadge } from "@/components/admin-ui";
import { FileUpload } from "@/components/file-upload";
import { ShareButtons } from "@/components/share-buttons";
import { Button, Field, Input, Textarea } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { formatBytes } from "@/lib/format";
import { can } from "@/lib/rbac";
import { maxUploadBytes, storageMode } from "@/lib/storage";
import {
  addMaterialAction,
  addModuleAction,
  deleteMaterialAction,
  deleteModuleAction,
  deleteQuestionAction,
  requestCourseChangesAction,
  saveCourseAction,
  saveQuestionAction,
  setCourseStatusAction,
} from "@/modules/admin/actions";
import { getCourseForEdit, resourceOptions } from "@/modules/admin/queries";

export const metadata = { title: "Edit course" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function EditCoursePage(props: Props) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-card bg-paper" aria-busy />}>
      <EditCourse {...props} />
    </Suspense>
  );
}

async function EditCourse({ params, searchParams }: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser("author_courses", `/admin/courses/${id}`);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const isEditor = can(user.role, "edit_content");
  const [course, resources] = await Promise.all([getCourseForEdit(id, user), isEditor ? resourceOptions() : []]);
  if (!course) notFound();
  const canPublish = can(user.role, "publish_content");
  const lessonCount = course.modules.reduce((n, m) => n + m.lessons.length, 0);
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://jestech-nexus.vercel.app";

  return (
    <>
      <Link href="/admin/courses" className="text-sm underline">
        ← {isEditor ? "All courses" : "My courses"}
      </Link>
      <AdminTitle title={course.title} intro={course.owner ? `By ${course.owner.organisation ?? course.owner.name}` : undefined}>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={course.status} />
          {course.status !== "DRAFT" && (isEditor || course.status === "IN_REVIEW") && (
            <InlineAction action={setCourseStatusAction} fields={{ id, status: "DRAFT" }} label="Back to draft" />
          )}
          {course.status === "DRAFT" && (
            <InlineAction action={setCourseStatusAction} fields={{ id, status: "IN_REVIEW" }} label="Send for review" variant={canPublish ? "secondary" : "primary"} />
          )}
          {canPublish && course.status !== "PUBLISHED" && (
            <InlineAction action={setCourseStatusAction} fields={{ id, status: "PUBLISHED" }} label="Publish" variant="primary" />
          )}
          {canPublish && course.status === "PUBLISHED" && <InlineAction action={setCourseStatusAction} fields={{ id, status: "ARCHIVED" }} label="Archive" />}
          {course.status === "PUBLISHED" && (
            <Link href={`/courses/${course.slug}`} className="text-xs underline">
              View live
            </Link>
          )}
        </div>
      </AdminTitle>

      {(sp.error === "no-lessons" || sp.error === "no-module") && (
        <p role="alert" className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-800">
          {sp.error === "no-module"
            ? "Add a module first (a group of lessons), then add lessons to it."
            : "Add at least one lesson before sending the course for review."}
        </p>
      )}
      {course.status === "IN_REVIEW" && !canPublish && (
        <p className="mb-4 rounded-md bg-brand-tint p-3 text-sm">
          JesTech is reviewing this course. You will get a notification when it is published or if changes are needed.
        </p>
      )}
      {course.reviewFeedback && (
        <div className="mb-4 flex gap-3 rounded-card border border-brand bg-brand-tint p-4 text-sm">
          <MessageSquareWarning className="mt-0.5 size-5 shrink-0 text-brand-ink" aria-hidden />
          <div>
            <p className="font-semibold">Changes requested by the reviewer</p>
            <p className="mt-1 whitespace-pre-line">{course.reviewFeedback}</p>
            <p className="mt-2 text-xs text-subtle">Make the changes, then press “Send for review” again.</p>
          </div>
        </div>
      )}
      {canPublish && course.status === "IN_REVIEW" && (
        <Panel title="Review decision" className="mb-6">
          <p className="mb-3 text-sm text-subtle">
            Check the lessons, files and quiz below. Publish from the top of the page, or send it back with notes.
          </p>
          <form action={requestCourseChangesAction} className="space-y-3">
            <input type="hidden" name="id" value={id} />
            <Field label="Notes for the author" htmlFor="feedback">
              <Textarea id="feedback" name="feedback" rows={3} required minLength={5} />
            </Field>
            <Button type="submit" variant="secondary">
              Request changes
            </Button>
          </form>
        </Panel>
      )}
      {course.status === "PUBLISHED" && (
        <Panel title="Share this course" className="mb-6">
          <ShareButtons url={`${site}/courses/${course.slug}`} title={course.title} text={course.summary} />
        </Panel>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Panel title="Details">
          <AdminForm action={saveCourseAction}>
            <CourseFields c={course} resources={resources} full={isEditor} />
          </AdminForm>
        </Panel>

        <div className="space-y-6">
          <Panel title="Modules and lessons">
            {course.modules.length === 0 && (
              <p className="mb-3 text-sm text-subtle">Start with a module (a group of lessons), for example “Getting started”.</p>
            )}
            <ol className="space-y-4">
              {course.modules.map((m) => (
                <li key={m.id} className="rounded-md border border-line p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold">
                      {m.position}. {m.title}
                    </p>
                    {m.lessons.length === 0 && <InlineAction action={deleteModuleAction} fields={{ id: m.id, courseId: id }} label="Remove" />}
                  </div>
                  <ul className="mt-2 space-y-1 text-sm">
                    {m.lessons.map((l) => (
                      <li key={l.id}>
                        <Link href={`/admin/courses/${id}/lessons/${l.id}`} className="underline">
                          {l.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <Link href={`/admin/courses/${id}/lessons/new?module=${m.id}`} className="mt-2 inline-block text-xs font-semibold text-brand-ink underline">
                    + Add lesson
                  </Link>
                </li>
              ))}
            </ol>
            <form action={addModuleAction} className="mt-4 flex gap-2">
              <input type="hidden" name="courseId" value={id} />
              <label htmlFor="new-module" className="sr-only">
                New module title
              </label>
              <Input id="new-module" name="title" placeholder="New module title" required minLength={2} />
              <Button type="submit" variant="secondary">
                Add
              </Button>
            </form>
            <p className="mt-3 text-xs text-subtle">{lessonCount} lessons in total.</p>
          </Panel>

          <Panel title="Course files">
            <p className="mb-3 text-sm text-subtle">Upload slides, handouts or recordings. Learners can download them from the course page.</p>
            {course.materials.length > 0 && (
              <ul className="mb-4 space-y-2 text-sm">
                {course.materials.map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-2 rounded-md border border-line p-2">
                    <a href={f.fileUrl} className="flex min-w-0 items-center gap-2 underline">
                      <FileText className="size-4 shrink-0" aria-hidden />
                      <span className="truncate">{f.title}</span>
                    </a>
                    <span className="flex shrink-0 items-center gap-2 text-xs text-subtle">
                      {f.format} {f.sizeBytes ? `· ${formatBytes(f.sizeBytes)}` : ""}
                      <form action={deleteMaterialAction}>
                        <input type="hidden" name="id" value={f.id} />
                        <input type="hidden" name="courseId" value={id} />
                        <button type="submit" aria-label={`Remove ${f.title}`} className="rounded p-1 hover:bg-mist">
                          <Trash2 className="size-4" aria-hidden />
                        </button>
                      </form>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <AdminForm action={addMaterialAction} submitLabel="Add file" resetOnSuccess>
              <input type="hidden" name="courseId" value={id} />
              <FileUpload mode={storageMode()} maxBytes={maxUploadBytes()} />
              <input type="hidden" id="fileUrl" name="fileUrl" />
              <input type="hidden" id="sizeBytes" name="sizeBytes" />
              <input type="hidden" id="format" name="format" />
              <Field label="File title" htmlFor="material-title">
                <Input id="material-title" name="title" placeholder="e.g. Week 1 slides" required />
              </Field>
            </AdminForm>
          </Panel>
        </div>
      </div>

      <Panel title={`End-of-course quiz (${course.quiz.length} questions)`} className="mt-6" id="quiz">
        <p className="mb-4 text-sm text-subtle">
          Learners take this quiz after the last lesson and must score 70% or more before they submit their final project.
          Aim for 5 to 10 questions. Learners earn bonus points for a perfect score.
        </p>
        {course.quiz.length > 0 && (
          <ol className="mb-6 space-y-3">
            {course.quiz.map((q, i) => (
              <li key={q.id} className="rounded-md border border-line p-3 text-sm">
                <details>
                  <summary className="cursor-pointer font-semibold">
                    {i + 1}. {q.prompt}
                  </summary>
                  <ul className="mt-2 space-y-0.5 pl-4">
                    {q.options.map((o, j) => (
                      <li key={j} className={j === q.answer ? "font-semibold text-brand-ink" : "text-ink-muted"}>
                        {j === q.answer ? "✓ " : "· "}
                        {o}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 border-t border-line pt-3">
                    <AdminForm action={saveQuestionAction} submitLabel="Save question">
                      <QuestionFields courseId={id} q={q} />
                    </AdminForm>
                    <div className="mt-2">
                      <InlineAction action={deleteQuestionAction} fields={{ id: q.id, courseId: id }} label="Delete question" />
                    </div>
                  </div>
                </details>
              </li>
            ))}
          </ol>
        )}
        <h3 className="mb-3 text-sm font-semibold">Add a question</h3>
        <AdminForm action={saveQuestionAction} submitLabel="Add question" resetOnSuccess>
          <QuestionFields courseId={id} />
        </AdminForm>
      </Panel>
    </>
  );
}

function QuestionFields({
  courseId,
  q,
}: {
  courseId: string;
  q?: { id: string; prompt: string; options: string[]; answer: number; explanation: string };
}) {
  const key = q?.id ?? "new";
  return (
    <>
      <input type="hidden" name="id" value={q?.id ?? ""} />
      <input type="hidden" name="courseId" value={courseId} />
      <Field label="Question" htmlFor={`prompt-${key}`}>
        <Input id={`prompt-${key}`} name="prompt" defaultValue={q?.prompt} required />
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
        <Field label="Answers" htmlFor={`options-${key}`} hint="One answer per line (2 to 6)">
          <Textarea id={`options-${key}`} name="options" rows={4} defaultValue={q?.options.join("\n")} required />
        </Field>
        <Field label="Correct answer" htmlFor={`answer-${key}`} hint="Line number, e.g. 2">
          <Input id={`answer-${key}`} name="answer" type="number" min={1} max={6} defaultValue={q ? q.answer + 1 : ""} required />
        </Field>
      </div>
      <Field label="Why it's right (shown after the quiz)" htmlFor={`explanation-${key}`}>
        <Input id={`explanation-${key}`} name="explanation" defaultValue={q?.explanation} />
      </Field>
    </>
  );
}
