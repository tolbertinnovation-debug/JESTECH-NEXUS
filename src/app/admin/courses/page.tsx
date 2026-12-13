import Link from "next/link";
import { Suspense } from "react";
import { PlayCircle, Sparkles } from "lucide-react";
import { AdminForm } from "@/components/admin-form";
import { CourseFields } from "@/components/admin-fields";
import { AdminTitle, NewButton, Panel, StatusBadge, Table, Td } from "@/components/admin-ui";
import { ButtonLink } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { courseLimit, PLANS } from "@/lib/plans";
import { can } from "@/lib/rbac";
import { saveCourseAction } from "@/modules/admin/actions";
import { listCourses, resourceOptions } from "@/modules/admin/queries";

export const metadata = { title: "Courses" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function AdminCourses(props: Props) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-card bg-paper" aria-busy />}>
      <Courses {...props} />
    </Suspense>
  );
}

async function Courses({ searchParams }: Props) {
  const user = await requireUser("author_courses", "/admin/courses");
  const sp = await searchParams;
  const isEditor = can(user.role, "edit_content");
  const [list, resources] = await Promise.all([listCourses(user), isEditor ? resourceOptions() : []]);
  const limit = courseLimit(user.plan);
  const atLimit = !isEditor && list.length >= limit;

  return (
    <>
      {sp.welcome && (
        <div className="mb-6 rounded-card bg-ink p-5 text-paper">
          <p className="flex items-center gap-2 font-display text-lg font-bold">
            <Sparkles className="size-5 text-brand" aria-hidden /> Welcome to your teaching studio
          </p>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-paper/85">
            <li>Create a course below: add a banner, a short summary and who it is for.</li>
            <li>Add modules and lessons, or simply upload your slides and PDFs as course files.</li>
            <li>Add a short quiz, then press “Send for review”. JesTech checks it and publishes it.</li>
          </ol>
          <div className="mt-4 flex flex-wrap gap-2">
            <ButtonLink href="/dashboard/profile" size="sm">
              Add your photo and bio
            </ButtonLink>
            <ButtonLink href="/dashboard/verification" size="sm" variant="inverse">
              Get verified
            </ButtonLink>
          </div>
        </div>
      )}
      <details className="group mb-6 rounded-card border border-line bg-paper p-4" open={!!sp.welcome}>
        <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold">
          <PlayCircle className="size-5 text-brand" aria-hidden /> Watch: how to create a course (2 minutes)
          <span className="ml-auto text-xs font-normal text-subtle group-open:hidden">Show</span>
        </summary>
        <video
          className="mt-3 aspect-video w-full max-w-3xl rounded-md bg-ink"
          controls
          playsInline
          preload="none"
          poster="/help/create-a-course.jpg"
          aria-label="How to create a course on JesTech Nexus"
        >
          <source src="/help/create-a-course.mp4" type="video/mp4" />
        </video>
        <p className="mt-2 text-xs text-subtle">Sign up, add 2 modules with lessons and a video, add files and a quiz, then send it for review. 1.8 MB.</p>
      </details>
      <AdminTitle
        title={isEditor ? "Courses & lessons" : "My courses"}
        intro={
          isEditor
            ? "Instructors and editors draft courses and send them for review. Admins publish."
            : "Draft your courses here and send them for review. JesTech publishes them once checked."
        }
      >
        {!atLimit && <NewButton label="New course" />}
      </AdminTitle>
      {list.length === 0 ? (
        <p className="rounded-card border border-dashed border-line bg-paper p-6 text-center text-sm text-subtle">
          You have no courses yet. Create your first one below.
        </p>
      ) : (
        <Table head={isEditor ? ["Course", "Author", "Modules", "Status"] : ["Course", "Category", "Modules", "Status"]}>
          {list.map((c) => (
            <tr key={c.id}>
              <Td>
                <Link href={`/admin/courses/${c.id}`} className="font-semibold underline">
                  {c.title}
                </Link>
                <span className="block text-xs text-subtle">/courses/{c.slug}</span>
              </Td>
              <Td>{isEditor ? (c.ownerName ?? "JesTech") : c.category}</Td>
              <Td>{c.modules}</Td>
              <Td>
                <StatusBadge status={c.status} />
              </Td>
            </tr>
          ))}
        </Table>
      )}
      {atLimit ? (
        <Panel className="mt-6" id="new">
          <p className="font-semibold">
            You have used the {limit} courses included in the {PLANS[user.plan].name} plan.
          </p>
          <p className="mt-1 text-sm text-subtle">Upgrade to Pro to publish as many courses as you like.</p>
          <ButtonLink href="/dashboard/billing" className="mt-3">
            See plans
          </ButtonLink>
        </Panel>
      ) : (
        <Panel title="New course" className="mt-6" id="new">
          {!isEditor && Number.isFinite(limit) && (
            <p className="mb-4 text-xs text-subtle">
              {PLANS[user.plan].name} plan: {list.length} of {limit} courses used.
            </p>
          )}
          <AdminForm action={saveCourseAction} submitLabel="Create course">
            <CourseFields resources={resources} full={isEditor} />
          </AdminForm>
        </Panel>
      )}
    </>
  );
}
