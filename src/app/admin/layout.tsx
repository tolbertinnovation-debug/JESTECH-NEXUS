import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ExternalLink } from "lucide-react";
import { LogoMark } from "@/components/logo-mark";
import { SideNav, type SideLink } from "@/components/side-nav";
import { getCurrentUser } from "@/lib/auth";
import { can } from "@/lib/rbac";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Studio · JesTech Nexus" }, robots: { index: false } };

const adminLinks: Array<SideLink & { need: Parameters<typeof can>[1] }> = [
  { href: "/admin", label: "Overview", icon: "LayoutDashboard", exact: true, need: "edit_content" },
  { href: "/admin/courses", label: "Courses & lessons", icon: "BookOpen", need: "author_courses" },
  { href: "/admin/library", label: "Library", icon: "Library", need: "edit_content" },
  { href: "/admin/experts", label: "Experts", icon: "Users", need: "manage_listings" },
  { href: "/admin/partners", label: "Partners", icon: "Globe", need: "manage_listings" },
  { href: "/admin/innovation", label: "Innovation", icon: "Lightbulb", need: "manage_listings" },
  { href: "/admin/inquiries", label: "Inquiries", icon: "Inbox", need: "manage_inquiries" },
  { href: "/admin/reports", label: "Issue reports", icon: "Flag", need: "manage_inquiries" },
  { href: "/admin/verifications", label: "ID verification", icon: "BadgeCheck", need: "manage_users" },
  { href: "/admin/users", label: "Users and plans", icon: "UserCog", need: "manage_users" },
];

/** Instructors get a smaller "teaching studio" menu that links back to their own account pages. */
const instructorExtras: SideLink[] = [
  { href: "/mentor", label: "Learner projects", icon: "PenLine" },
  { href: "/dashboard/messages", label: "Messages", icon: "MessageCircle" },
  { href: "/dashboard/profile", label: "My profile", icon: "UserRound" },
  { href: "/dashboard/billing", label: "Plan and billing", icon: "CreditCard" },
];

async function Nav() {
  const user = await getCurrentUser();
  const isEditor = can(user?.role, "edit_content");
  const links: SideLink[] = adminLinks.filter((l) => can(user?.role, l.need)).map((l) => ({ href: l.href, label: l.label, icon: l.icon, exact: l.exact }));
  // Instructors get their own short menu. Anyone else here is about to be redirected away.
  if (!isEditor) {
    const courses = links.find((l) => l.href === "/admin/courses");
    links.splice(0, links.length, ...(courses ? [{ ...courses, label: "My courses" }, ...instructorExtras] : []));
  }
  return (
    <>
      <div className="mb-3 flex items-center justify-between lg:mb-6">
        <Link href={isEditor ? "/admin" : "/admin/courses"} className="inline-flex items-center gap-2 font-display text-lg font-bold">
          <LogoMark className="h-7 w-auto" />
          {isEditor ? "Nexus Admin" : "Teaching studio"}
        </Link>
        <Link href="/" className="inline-flex min-h-10 items-center gap-1 rounded-full px-3 text-xs text-paper/75 hover:bg-paper/10 lg:hidden">
          View site <ExternalLink className="size-3.5" aria-hidden />
        </Link>
      </div>
      <SideNav links={links} dark />
    </>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <aside className="z-20 min-w-0 bg-ink px-4 pt-3 pb-3 text-paper lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:p-5">
        <Suspense fallback={<div className="h-24" />}>
          <Nav />
        </Suspense>
        <Link href="/" className="mt-auto hidden items-center gap-2 pt-6 text-sm text-paper/70 hover:text-paper lg:inline-flex">
          <ExternalLink className="size-4" aria-hidden /> View site
        </Link>
      </aside>
      <main id="main" className="min-w-0 flex-1 bg-mist/60 p-4 sm:p-6 lg:p-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
