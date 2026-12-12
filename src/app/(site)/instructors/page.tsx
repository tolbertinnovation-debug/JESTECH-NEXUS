import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Avatar, VerifiedMark } from "@/components/avatar";
import { ButtonLink, PageHeader } from "@/components/ui";
import { listInstructors } from "@/modules/accounts/queries";

export const metadata: Metadata = {
  title: "Instructors",
  description: "Experts and institutions teaching practical courses on JesTech Nexus.",
};

export default function InstructorsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Who teaches on Nexus"
        title="Instructors"
        intro="Experts and institutions who publish practical courses for learners across Liberia. Every course is reviewed by JesTech before it goes live."
      >
        <ButtonLink href="/register?as=expert">Teach on Nexus</ButtonLink>
      </PageHeader>
      <div className="container-page py-8">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-card bg-mist" aria-busy />}>
          <List />
        </Suspense>
      </div>
    </>
  );
}

async function List() {
  const list = await listInstructors();
  if (list.length === 0)
    return (
      <p className="rounded-card border border-line p-8 text-center text-subtle">
        Our first instructors are preparing their courses. Want to be one of them?{" "}
        <Link href="/register?as=expert" className="font-semibold underline">
          Join as an instructor
        </Link>
        .
      </p>
    );
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {list.map((i) => (
        <li key={i.id}>
          <Link href={`/instructors/${i.id}`} className="flex h-full items-center gap-4 rounded-card border border-line p-4 transition-colors hover:border-ink">
            <Avatar name={i.name} avatarId={i.avatarId} size="md" />
            <span className="min-w-0">
              <span className="flex items-center gap-1 font-semibold">
                <span className="truncate">{i.organisation ?? i.name}</span>
                <VerifiedMark verified={i.verifiedAt} />
              </span>
              {i.headline && <span className="block truncate text-sm text-subtle">{i.headline}</span>}
              <span className="mt-1 block text-xs text-subtle">
                {i.accountType === "INSTITUTION" ? "Institution" : "Expert"} · {i.courseCount} {i.courseCount === 1 ? "course" : "courses"}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
