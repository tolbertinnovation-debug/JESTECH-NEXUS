import type { Metadata } from "next";
import { Suspense } from "react";
import { ConversationList } from "./conversation-list";

export const metadata: Metadata = { title: "Messages" };

export default function MessagesPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Messages</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-card bg-paper" aria-busy />}>
        <ConversationList />
      </Suspense>
    </div>
  );
}
