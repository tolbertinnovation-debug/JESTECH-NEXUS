import "server-only";
import { and, count, desc, eq, gt, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { conversations, messages, notifications, users } from "@/db/schema";

/** Students can message instructors, mentors and staff; staff can message anyone. Students can't cold-message each other. */
export { canStartConversation } from "@/lib/rbac";

export const pair = (x: string, y: string) => (x < y ? ([x, y] as const) : ([y, x] as const));

export async function findConversation(x: string, y: string) {
  const [a, b] = pair(x, y);
  const [c] = await db.select({ id: conversations.id }).from(conversations).where(and(eq(conversations.userA, a), eq(conversations.userB, b)));
  return c?.id ?? null;
}

export async function listConversations(userId: string) {
  const rows = await db
    .select({
      id: conversations.id,
      userA: conversations.userA,
      lastMessageAt: conversations.lastMessageAt,
      aReadAt: conversations.aReadAt,
      bReadAt: conversations.bReadAt,
      otherId: users.id,
      otherName: users.name,
      otherOrg: users.organisation,
      otherAvatar: users.avatarId,
      otherVerified: users.verifiedAt,
      otherRole: users.role,
      last: sql<string | null>`(select m.body from messages m where m.conversation_id = ${conversations.id} order by m.created_at desc limit 1)`,
      lastSender: sql<string | null>`(select m.sender_id from messages m where m.conversation_id = ${conversations.id} order by m.created_at desc limit 1)`,
    })
    .from(conversations)
    .innerJoin(users, sql`${users.id} = case when ${conversations.userA} = ${userId} then ${conversations.userB} else ${conversations.userA} end`)
    .where(or(eq(conversations.userA, userId), eq(conversations.userB, userId)))
    .orderBy(desc(conversations.lastMessageAt))
    .limit(100);
  return rows.map((r) => {
    const readAt = r.userA === userId ? r.aReadAt : r.bReadAt;
    return { ...r, unread: r.lastSender !== null && r.lastSender !== userId && (!readAt || readAt < r.lastMessageAt) };
  });
}

/** A conversation you're part of, with its latest messages (oldest first). Marks it read. */
export async function getConversation(id: string, userId: string) {
  const [c] = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.id, id), or(eq(conversations.userA, userId), eq(conversations.userB, userId))));
  if (!c) return null;
  const otherId = c.userA === userId ? c.userB : c.userA;
  const [other] = await db
    .select({
      id: users.id,
      name: users.name,
      organisation: users.organisation,
      headline: users.headline,
      avatarId: users.avatarId,
      verifiedAt: users.verifiedAt,
      role: users.role,
    })
    .from(users)
    .where(eq(users.id, otherId));
  const recent = await db
    .select({ id: messages.id, senderId: messages.senderId, body: messages.body, createdAt: messages.createdAt })
    .from(messages)
    .where(eq(messages.conversationId, id))
    .orderBy(desc(messages.createdAt))
    .limit(200);
  await db
    .update(conversations)
    .set(c.userA === userId ? { aReadAt: new Date() } : { bReadAt: new Date() })
    .where(eq(conversations.id, id));
  // Reading the thread also clears its message notifications.
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, userId), eq(notifications.href, `/dashboard/messages/${id}`), isNull(notifications.readAt)));
  return { id, other: other!, messages: recent.reverse() };
}

export async function unreadMessageCount(userId: string) {
  const [r] = await db
    .select({ n: count() })
    .from(conversations)
    .where(
      or(
        and(eq(conversations.userA, userId), sql`(${conversations.aReadAt} is null or ${conversations.aReadAt} < ${conversations.lastMessageAt})`),
        and(eq(conversations.userB, userId), sql`(${conversations.bReadAt} is null or ${conversations.bReadAt} < ${conversations.lastMessageAt})`),
      ),
    );
  return r?.n ?? 0;
}

export async function recentSentCount(userId: string, since: Date) {
  const [r] = await db
    .select({ n: count() })
    .from(messages)
    .where(and(eq(messages.senderId, userId), gt(messages.createdAt, since)));
  return r?.n ?? 0;
}

