import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { Avatar, VerifiedMark } from "@/components/avatar";
import { cx } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { timeAgo } from "@/lib/format";
import { listConversations } from "@/modules/messages/queries";

export async function ConversationList({ activeId }: { activeId?: string }) {
  const user = await requireUser(undefined, "/dashboard/messages");
  const list = await listConversations(user.id);
  if (list.length === 0) {
    return (
      <div className="rounded-card border border-line bg-paper p-6 text-center">
        <MessageCircle className="mx-auto size-8 text-brand" aria-hidden />
        <p className="mt-2 font-semibold">No messages yet</p>
        <p className="mx-auto mt-1 max-w-sm text-sm text-subtle">
          {user.role === "STUDENT"
            ? "Open a course and use “Message the instructor” to ask a question."
            : "When learners message you about your courses, their messages appear here."}
        </p>
      </div>
    );
  }
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-paper">
      {list.map((c) => (
        <li key={c.id}>
          <Link
            href={`/dashboard/messages/${c.id}`}
            aria-current={c.id === activeId ? "page" : undefined}
            className={cx("flex items-center gap-3 p-3 hover:bg-mist", c.id === activeId && "bg-brand-tint", c.unread && "font-semibold")}
          >
            <Avatar name={c.otherName} avatarId={c.otherAvatar} />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1">
                <span className="truncate">{c.otherOrg ?? c.otherName}</span>
                <VerifiedMark verified={c.otherVerified} />
                <span className="ml-auto shrink-0 text-xs font-normal text-subtle">{timeAgo(c.lastMessageAt)}</span>
              </span>
              <span className={cx("block truncate text-sm", c.unread ? "text-ink" : "font-normal text-subtle")}>
                {c.lastSender === user.id ? "You: " : ""}
                {c.last}
              </span>
            </span>
            {c.unread && <span className="size-2.5 shrink-0 rounded-full bg-brand" aria-label="Unread" />}
          </Link>
        </li>
      ))}
    </ul>
  );
}
