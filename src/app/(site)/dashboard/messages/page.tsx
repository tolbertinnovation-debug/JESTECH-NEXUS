import type { Metadata } from "next";
import { Suspense } from "react";
import { SquarePen } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { ConversationList } from "./conversation-list";

export const metadata: Metadata = { title: "Messages" };

export default function MessagesPage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Messages</h1>
        <ButtonLink href="/dashboard/messages/new" size="sm">
          <SquarePen className="size-4" aria-hidden /> New message
        </ButtonLink>
      </div>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-card bg-paper" aria-busy />}>
        <ConversationList />
      </Suspense>
    </div>
  );
}
