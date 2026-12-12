import { Suspense } from "react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { unreadMessageCount } from "@/modules/messages/queries";
import { unreadNotificationCount } from "@/modules/notifications/queries";
import { Bell, MessageCircle } from "lucide-react";
import { Avatar } from "./avatar";
import { Logo } from "./brand";
import { SiteNav } from "./site-nav";
import { ButtonLink } from "./ui";

async function AccountArea() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <>
        <Link href="/login" className="rounded-md px-3 py-2 text-sm text-paper/90 hover:text-paper">
          Log in
        </Link>
        <ButtonLink href="/register" size="sm">
          Join free
        </ButtonLink>
      </>
    );
  }
  const [alerts, unreadMessages] = await Promise.all([unreadNotificationCount(user.id), unreadMessageCount(user.id)]);
  const iconLink =
    "relative inline-flex size-10 items-center justify-center rounded-full text-paper/90 hover:bg-paper/10 hover:text-paper";
  return (
    <>
      {can(user.role, "author_courses") && (
        <Link href="/admin" className="rounded-md px-3 py-2 text-sm text-paper/90 hover:text-paper">
          {can(user.role, "edit_content") ? "Admin" : "Studio"}
        </Link>
      )}
      {can(user.role, "review_submissions") && (
        <Link href="/mentor" className="rounded-md px-3 py-2 text-sm text-paper/90 hover:text-paper">
          Mentor
        </Link>
      )}
      <Link
        href="/dashboard/messages"
        className={iconLink}
        aria-label={`Messages${unreadMessages ? `, ${unreadMessages} unread` : ""}`}
      >
        <MessageCircle className="size-5" aria-hidden />
        <Count n={unreadMessages} />
      </Link>
      <Link
        href="/dashboard/notifications"
        className={iconLink}
        aria-label={`Notifications${alerts ? `, ${alerts} unread` : ""}`}
      >
        <Bell className="size-5" aria-hidden />
        <Count n={alerts} />
      </Link>
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 rounded-full py-1 pr-3 pl-1 hover:bg-paper/10"
        aria-label="My dashboard"
      >
        <Avatar name={user.name} avatarId={user.avatarId} size="xs" className="ring-2 ring-brand" />
        <span className="text-sm font-semibold lg:max-xl:sr-only">Dashboard</span>
      </Link>
    </>
  );
}

function Count({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="absolute -top-0.5 -right-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[0.65rem] font-bold text-ink">
      {n > 99 ? "99+" : n}
    </span>
  );
}

function AccountFallback() {
  return (
    <ButtonLink href="/register" size="sm">
      Join free
    </ButtonLink>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-paper/10 bg-ink text-paper print:hidden">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo />
        <SiteNav
          account={
            <Suspense fallback={<AccountFallback />}>
              <AccountArea />
            </Suspense>
          }
        />
      </div>
    </header>
  );
}

const footerColumns = [
  {
    title: "Learn",
    links: [
      ["/courses", "Courses"],
      ["/library", "Digital library"],
      ["/offline", "Saved on this device"],
      ["/leaderboard", "Leaderboard"],
      ["/register?as=expert", "Teach on Nexus"],
    ],
  },
  {
    title: "Connect",
    links: [
      ["/experts", "Experts"],
      ["/instructors", "Instructors"],
      ["/partners", "Partners"],
      ["/innovation", "Innovation"],
    ],
  },
  {
    title: "JesTech",
    links: [
      ["/about", "About"],
      ["/contact", "Contact"],
      ["/report", "Report an issue"],
      ["/privacy", "Privacy"],
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="bg-ink text-paper/75 print:hidden">
      <div className="container-page grid grid-cols-2 gap-8 py-12 sm:grid-cols-4">
        <div className="col-span-2 sm:col-span-1">
          <Logo className="text-paper" />
          <p className="mt-3 max-w-xs text-sm leading-relaxed">
            Journey Empowering Solutions Through Technology. Practical skills, local knowledge and expertise for
            Liberia.
          </p>
        </div>
        {footerColumns.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <p className="font-display text-sm font-semibold text-paper">{col.title}</p>
            <ul className="mt-3 space-y-2 text-sm">
              {col.links.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="inline-block py-0.5 hover:text-brand">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-paper/10">
        <p className="container-page py-5 text-xs text-paper/55">
          JesTech Nexus · Built mobile-first for low-bandwidth connections. Lessons and files can be saved for offline
          use.
        </p>
      </div>
    </footer>
  );
}
