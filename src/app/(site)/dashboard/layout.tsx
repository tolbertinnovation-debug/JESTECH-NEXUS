import { Suspense } from "react";
import { LogOut } from "lucide-react";
import Link from "next/link";
import { Avatar, VerifiedMark } from "@/components/avatar";
import { SideNav, type SideLink } from "@/components/side-nav";
import { getCurrentUser } from "@/lib/auth";
import { roleLabels } from "@/lib/rbac";
import { logoutAction } from "@/modules/accounts/actions";

const links: SideLink[] = [
  { href: "/dashboard", label: "Overview", icon: "LayoutDashboard", exact: true },
  { href: "/dashboard/messages", label: "Messages", icon: "MessageCircle" },
  { href: "/dashboard/notifications", label: "Notifications", icon: "Bell" },
  { href: "/dashboard/submissions", label: "My projects", icon: "PenLine" },
  { href: "/dashboard/certificates", label: "Certificates", icon: "Award" },
  { href: "/dashboard/saved", label: "Saved items", icon: "Download" },
  { href: "/dashboard/profile", label: "Profile", icon: "UserRound" },
  { href: "/dashboard/verification", label: "Verify my ID", icon: "BadgeCheck" },
  { href: "/dashboard/billing", label: "Plans & payment", icon: "CreditCard" },
  { href: "/dashboard/settings", label: "Settings", icon: "Settings" },
];

async function Profile() {
  const user = await getCurrentUser();
  if (!user) return null;
  return (
    <div className="flex items-center gap-3 lg:flex-col lg:text-center">
      <Link href="/dashboard/profile" className="shrink-0" aria-label="Edit profile photo">
        <Avatar name={user.name} avatarId={user.avatarId} size="sm" className="lg:size-16 lg:text-lg" />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="flex items-center justify-center gap-1 font-semibold max-lg:justify-start">
          <span className="truncate">{user.name}</span>
          <VerifiedMark verified={user.verifiedAt} />
        </p>
        <p className="text-xs text-subtle">
          {user.accountType === "INSTITUTION" ? "Institution" : roleLabels[user.role]} account
          {user.plan === "PRO" ? " · Pro" : ""}
        </p>
      </div>
      <form action={logoutAction} className="lg:hidden">
        <button type="submit" className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm text-subtle hover:bg-mist">
          <LogOut className="size-4" aria-hidden /> Log out
        </button>
      </form>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-mist/50">
      <div className="container-page grid grid-cols-1 gap-5 py-5 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-8 lg:py-10">
        {/* min-w-0 lets the tab row scroll sideways on phones instead of widening the page */}
        <aside className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-card border border-line bg-paper p-4 lg:p-5">
            <Suspense fallback={<div className="h-11" />}>
              <Profile />
            </Suspense>
          </div>
          <SideNav links={links} />
          <form action={logoutAction} className="hidden lg:block">
            <button type="submit" className="inline-flex min-h-11 items-center gap-2 px-3 text-sm text-subtle hover:text-ink">
              <LogOut className="size-4" aria-hidden /> Log out
            </button>
          </form>
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
