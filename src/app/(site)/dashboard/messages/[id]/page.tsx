import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { Avatar, VerifiedMark } from "@/components/avatar";
import { AutoRefresh, MessageComposer, ScrollToEnd } from "@/components/messages";
import { cx } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { roleLabels } from "@/lib/rbac";
import { getConversation } from "@/modules/messages/queries";

export const metadata: Metadata = { title: "Conversation" };

type Props = { params: Promise<{ id: string }> };

export default function ConversationPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-card bg-paper" aria-busy />}>
      <Conversation params={params} />
    </Suspense>
  );
}

const dayLabel = (d: Date) => {
  const today = new Date();
  const y = new Date(today);
  y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
};

async function Conversation({ params }: Props) {
  const { id } = await params;
  const user = await requireUser(undefined, `/dashboard/messages/${id}`);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const c = await getConversation(id, user.id);
  if (!c) notFound();
  const showProfile = c.other.role !== "STUDENT";

  return (
    <div className="flex h-[calc(100dvh-10rem)] min-h-[28rem] flex-col overflow-hidden rounded-card border border-line bg-paper">
      <AutoRefresh />
      <header className="flex items-center gap-3 border-b border-line p-3">
        <Link href="/dashboard/messages" className="rounded-full p-2 hover:bg-mist" aria-label="All messages">
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <Avatar name={c.other.name} avatarId={c.other.avatarId} />
        <div className="min-w-0">
          <p className="flex items-center gap-1 font-semibold">
            {showProfile ? (
              <Link href={`/instructors/${c.other.id}`} className="truncate hover:underline">
                {c.other.organisation ?? c.other.name}
              </Link>
            ) : (
              <span className="truncate">{c.other.name}</span>
            )}
            <VerifiedMark verified={c.other.verifiedAt} />
          </p>
          <p className="truncate text-xs text-subtle">{c.other.headline ?? roleLabels[c.other.role]}</p>
        </div>
      </header>
      <ol className="flex-1 space-y-2 overflow-y-auto bg-mist/40 p-4" aria-label="Messages" aria-live="polite">
        {c.messages.map((m, i) => {
          const day = dayLabel(m.createdAt);
          const showDay = i === 0 || day !== dayLabel(c.messages[i - 1]!.createdAt);
          const mine = m.senderId === user.id;
          return (
            <li key={m.id}>
              {showDay && <p className="my-3 text-center text-xs font-semibold text-subtle">{day}</p>}
              <div className={cx("flex", mine ? "justify-end" : "justify-start")}>
                <div
                  className={cx(
                    "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm whitespace-pre-wrap break-words sm:max-w-[70%]",
                    mine ? "rounded-br-sm bg-ink text-paper" : "rounded-bl-sm border border-line bg-paper",
                  )}
                >
                  {m.body}
                  <span className={cx("mt-1 block text-right text-[0.65rem]", mine ? "text-paper/60" : "text-subtle")}>
                    {m.createdAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
              </div>
            </li>
          );
        })}
        <ScrollToEnd count={c.messages.length} />
      </ol>
      <MessageComposer conversationId={c.id} name={c.other.name} />
    </div>
  );
}
