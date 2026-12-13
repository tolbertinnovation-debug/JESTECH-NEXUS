import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Search, Users } from "lucide-react";
import { Avatar, VerifiedMark } from "@/components/avatar";
import { StartConversation } from "@/components/messages";
import { Input } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { listContacts } from "@/modules/messages/queries";

export const metadata: Metadata = { title: "New message" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function NewMessagePage(props: Props) {
  return (
    <div className="space-y-4">
      <Link href="/dashboard/messages" className="text-sm underline">
        ← Messages
      </Link>
      <h1 className="text-2xl font-bold">New message</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-card bg-paper" aria-busy />}>
        <Contacts {...props} />
      </Suspense>
    </div>
  );
}

async function Contacts({ searchParams }: Props) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const to = typeof sp.to === "string" ? sp.to : "";
  const user = await requireUser(undefined, "/dashboard/messages/new");
  const contacts = await listContacts(user, q);
  const canSearch = can(user.role, "manage_users");

  return (
    <>
      <p className="text-sm text-subtle">
        {user.role === "STUDENT"
          ? "You can message your mentor, the instructors of courses you're taking, and the JesTech team."
          : "You can message your students, learners in your courses and the JesTech team."}
      </p>
      {canSearch && (
        <form action="/dashboard/messages/new" className="flex gap-2" role="search">
          <label htmlFor="contact-q" className="sr-only">
            Find a person
          </label>
          <Input id="contact-q" name="q" defaultValue={q} placeholder="Find anyone by name, email or organisation" />
          <button type="submit" className="inline-flex min-h-11 items-center gap-1 rounded-md bg-ink px-4 text-sm font-semibold text-paper">
            <Search className="size-4" aria-hidden /> Find
          </button>
        </form>
      )}
      {contacts.length === 0 ? (
        <div className="rounded-card border border-line bg-paper p-6 text-center">
          <Users className="mx-auto size-8 text-brand" aria-hidden />
          <p className="mt-2 font-semibold">No one to message yet</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-subtle">
            {user.role === "STUDENT"
              ? "Enrol in a course, or ask the JesTech team to assign you a mentor."
              : "People appear here once learners enrol in your courses or are assigned to you."}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-paper" aria-label="People you can message">
          {contacts.map((c) => (
            <li key={c.id} id={`contact-${c.id}`} className="scroll-mt-24">
              <details className="group p-3" open={c.id === to}>
                <summary className="flex cursor-pointer list-none items-center gap-3">
                  <Avatar name={c.name} avatarId={c.avatarId} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1 font-semibold">
                      <span className="truncate">{c.organisation ?? c.name}</span>
                      <VerifiedMark verified={c.verifiedAt} />
                    </span>
                    <span className="block truncate text-xs text-subtle">{c.reason}</span>
                  </span>
                  <span className="rounded-full border border-ink px-3 py-1 text-xs font-semibold group-open:bg-ink group-open:text-paper">
                    Message
                  </span>
                </summary>
                <div className="mt-3 pl-12">
                  <StartConversation to={c.id} name={c.organisation ?? c.name} back="/dashboard/messages/new" />
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
