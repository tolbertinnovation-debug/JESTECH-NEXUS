import type { Metadata } from "next";
import { Suspense } from "react";
import { Award, Bell, BookOpen, CheckCheck, CreditCard, MessageCircle, PenLine, ShieldCheck, UserPlus } from "lucide-react";
import { Button, cx } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { timeAgo } from "@/lib/format";
import { markAllReadAction, openNotificationAction } from "@/modules/notifications/actions";
import { listNotifications } from "@/modules/notifications/queries";

export const metadata: Metadata = { title: "Notifications" };

const icons: Record<string, typeof Bell> = {
  message: MessageCircle,
  "course-status": BookOpen,
  "course-review": BookOpen,
  "course-updated": BookOpen,
  submission: PenLine,
  "submission-reviewed": PenLine,
  verification: ShieldCheck,
  certificate: Award,
  badge: Award,
  plan: CreditCard,
  "new-instructor": UserPlus,
};

export default function NotificationsPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-card bg-paper" aria-busy />}>
      <Notifications />
    </Suspense>
  );
}

async function Notifications() {
  const user = await requireUser(undefined, "/dashboard/notifications");
  const list = await listNotifications(user.id);
  const unread = list.filter((n) => !n.readAt).length;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Notifications</h1>
          <p className="text-sm text-subtle">{unread ? `${unread} unread` : "You're all caught up."}</p>
        </div>
        {unread > 0 && (
          <form action={markAllReadAction}>
            <Button type="submit" variant="secondary" size="sm">
              <CheckCheck className="size-4" aria-hidden /> Mark all as read
            </Button>
          </form>
        )}
      </div>
      {list.length === 0 ? (
        <div className="rounded-card border border-line bg-paper p-10 text-center">
          <span className="mx-auto inline-flex size-14 items-center justify-center rounded-2xl bg-brand text-ink">
            <Bell className="size-7" aria-hidden />
          </span>
          <p className="mt-3 font-semibold">No notifications yet</p>
          <p className="mt-1 text-sm text-subtle">Messages, project feedback, badges and course updates will show up here.</p>
        </div>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-paper">
          {list.map((n) => {
            const Icon = icons[n.kind] ?? Bell;
            return (
              <li key={n.id}>
                <form action={openNotificationAction}>
                  <input type="hidden" name="id" value={n.id} />
                  <button type="submit" className={cx("flex w-full items-start gap-3 p-4 text-left hover:bg-mist", !n.readAt && "bg-brand-tint/60")}>
                    <span className={cx("inline-flex size-9 shrink-0 items-center justify-center rounded-full", n.readAt ? "bg-mist" : "bg-brand")}>
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cx("block text-sm", !n.readAt && "font-semibold")}>{n.title}</span>
                      {n.body && <span className="mt-0.5 line-clamp-2 block text-sm text-subtle">{n.body}</span>}
                      <span className="mt-1 block text-xs text-subtle">{timeAgo(n.createdAt)}</span>
                    </span>
                    {!n.readAt && <span className="mt-2 size-2.5 shrink-0 rounded-full bg-brand" aria-label="Unread" />}
                  </button>
                </form>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
