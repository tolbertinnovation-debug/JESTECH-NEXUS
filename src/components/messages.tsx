"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { sendMessageAction, startConversationAction, type MessageState } from "@/modules/messages/actions";
import { Button, cx, Textarea } from "./ui";

/** Re-fetch the page every few seconds while it's visible, so new messages appear without a reload. */
export function AutoRefresh({ seconds = 8 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine) router.refresh();
    }, seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return null;
}

/** Keep the newest message in view. */
export function ScrollToEnd({ count }: { count: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "end" });
  }, [count]);
  return <div ref={ref} />;
}

function submitOnEnter(e: React.KeyboardEvent<HTMLTextAreaElement>) {
  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
    e.preventDefault();
    e.currentTarget.form?.requestSubmit();
  }
}

export function MessageComposer({ conversationId, name }: { conversationId: string; name: string }) {
  const [state, action, pending] = useActionState<MessageState, FormData>(sendMessageAction, {});
  const [seen, setSeen] = useState(state.ok);
  const [round, setRound] = useState(0);
  if (state.ok !== seen) {
    setSeen(state.ok);
    if (state.ok) setRound(round + 1); // clear the box after a successful send
  }
  return (
    <form action={action} className="border-t border-line p-3">
      <input type="hidden" name="conversationId" value={conversationId} />
      <div className="flex items-end gap-2">
        <label htmlFor="message-body" className="sr-only">
          Message {name}
        </label>
        <Textarea
          key={round}
          id="message-body"
          name="body"
          rows={2}
          maxLength={4000}
          required
          autoFocus
          placeholder={`Message ${name.split(" ")[0]}…`}
          onKeyDown={submitOnEnter}
          className="resize-none"
        />
        <Button type="submit" disabled={pending} aria-label="Send" className="size-11 shrink-0 px-0">
          <Send className="size-4" aria-hidden />
        </Button>
      </div>
      <p className={cx("mt-1 text-xs", state.error ? "font-medium text-red-700" : "text-subtle")} role={state.error ? "alert" : undefined}>
        {state.error ?? "Enter to send · Shift + Enter for a new line"}
      </p>
    </form>
  );
}

/** First message to someone (from a course page or a profile). */
export function StartConversation({ to, name, back, placeholder }: { to: string; name: string; back?: string; placeholder?: string }) {
  const [state, action, pending] = useActionState<MessageState, FormData>(startConversationAction, {});
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="to" value={to} />
      <input type="hidden" name="back" value={back ?? ""} />
      <label htmlFor={`start-${to}`} className="sr-only">
        Message {name}
      </label>
      <Textarea id={`start-${to}`} name="body" rows={3} required maxLength={4000} placeholder={placeholder ?? `Ask ${name.split(" ")[0]} a question…`} />
      {state.error && (
        <p role="alert" className="text-xs font-medium text-red-700">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending} size="sm">
        <Send className="size-4" aria-hidden /> {pending ? "Sending…" : "Send message"}
      </Button>
    </form>
  );
}
