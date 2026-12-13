"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { conversations, messages, notifications, users } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { notify } from "@/modules/notifications/notify";
import { canStartConversation, findConversation, pair, recentSentCount } from "./queries";

export type MessageState = { error?: string; ok?: number };

const body = z.string().trim().min(1, "Write a message").max(4000, "Keep messages under 4,000 characters");
const HOURLY_LIMIT = 60;

async function deliver(conversationId: string, senderId: string, senderName: string, recipientId: string, text: string) {
  const now = new Date();
  await db.insert(messages).values({ conversationId, senderId, body: text });
  const [c] = await db.select({ userA: conversations.userA }).from(conversations).where(eq(conversations.id, conversationId));
  await db
    .update(conversations)
    .set({ lastMessageAt: now, ...(c?.userA === senderId ? { aReadAt: now } : { bReadAt: now }) })
    .where(eq(conversations.id, conversationId));
  // One unread notification per conversation is enough; don't stack one per message.
  const href = `/dashboard/messages/${conversationId}`;
  const [pending] = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(and(eq(notifications.userId, recipientId), eq(notifications.href, href), isNull(notifications.readAt)))
    .limit(1);
  if (!pending) await notify(recipientId, { kind: "message", title: `New message from ${senderName}`, body: text.slice(0, 140), href });
}

/** Start (or continue) a conversation with someone from their profile or a course page. */
export async function startConversationAction(_p: MessageState, fd: FormData): Promise<MessageState> {
  const to = z.uuid().safeParse(fd.get("to"));
  const text = body.safeParse(fd.get("body"));
  const user = await requireUser(undefined, typeof fd.get("back") === "string" ? String(fd.get("back")) : "/dashboard/messages");
  if (!to.success) return { error: "This person can't be found." };
  if (!text.success) return { error: text.error.issues[0]!.message };
  if (to.data === user.id) return { error: "You can't message yourself." };
  const [target] = await db.select({ id: users.id, role: users.role }).from(users).where(eq(users.id, to.data));
  if (!target) return { error: "This person can't be found." };

  let id = await findConversation(user.id, target.id);
  if (!id) {
    if (!canStartConversation(user.role, target.role)) return { error: "You can message instructors, mentors and the JesTech team." };
    const [a, b] = pair(user.id, target.id);
    const [row] = await db.insert(conversations).values({ userA: a, userB: b }).onConflictDoNothing().returning({ id: conversations.id });
    id = row?.id ?? (await findConversation(user.id, target.id));
  }
  if (!id) return { error: "Could not start the conversation. Please try again." };
  if ((await recentSentCount(user.id, new Date(Date.now() - 3600_000))) >= HOURLY_LIMIT)
    return { error: "You've sent a lot of messages in the last hour. Please wait a little." };
  await deliver(id, user.id, user.name, target.id, text.data);
  redirect(`/dashboard/messages/${id}`);
}

export async function sendMessageAction(_p: MessageState, fd: FormData): Promise<MessageState> {
  const user = await requireUser(undefined, "/dashboard/messages");
  const cid = z.uuid().safeParse(fd.get("conversationId"));
  const text = body.safeParse(fd.get("body"));
  if (!cid.success) return { error: "Conversation not found." };
  if (!text.success) return { error: text.error.issues[0]!.message };
  const [c] = await db.select().from(conversations).where(eq(conversations.id, cid.data));
  if (!c || (c.userA !== user.id && c.userB !== user.id)) return { error: "Conversation not found." };
  if ((await recentSentCount(user.id, new Date(Date.now() - 3600_000))) >= HOURLY_LIMIT)
    return { error: "You've sent a lot of messages in the last hour. Please wait a little." };
  await deliver(c.id, user.id, user.name, c.userA === user.id ? c.userB : c.userA, text.data);
  revalidatePath(`/dashboard/messages/${c.id}`);
  revalidatePath("/dashboard/messages");
  return { ok: Date.now() };
}
