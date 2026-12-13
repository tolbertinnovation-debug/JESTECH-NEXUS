import "server-only";
import { and, count, desc, eq, gt, ilike, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { conversations, courses, enrollments, mentorAssignments, messages, notifications, users } from "@/db/schema";
import type { SessionUser } from "@/lib/auth";
import { can } from "@/lib/rbac";

/** Students can message instructors, mentors and staff; staff can message anyone. Students can't cold-message each other. */
import { canStartConversation } from "@/lib/rbac";

export { canStartConversation };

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


export type Contact = {
  id: string;
  name: string;
  organisation: string | null;
  avatarId: string | null;
  verifiedAt: Date | null;
  role: string;
  reason: string;
};

const contactCols = {
  id: users.id,
  name: users.name,
  organisation: users.organisation,
  avatarId: users.avatarId,
  verifiedAt: users.verifiedAt,
  role: users.role,
};

/**
 * People this user can start a conversation with, and why:
 * students see their mentors, their course instructors and the JesTech team;
 * mentors see their students; instructors see learners in their courses; admins can search everyone.
 */
export async function listContacts(user: SessionUser, q?: string): Promise<Contact[]> {
  const found = new Map<string, Contact>();
  const add = (rows: Array<Omit<Contact, "reason">>, reason: (r: Omit<Contact, "reason">) => string) => {
    for (const r of rows) if (r.id !== user.id && !found.has(r.id)) found.set(r.id, { ...r, reason: reason(r) });
  };

  // Mentors assigned to me, and students assigned to me.
  const [myMentors, myStudents] = await Promise.all([
    db
      .select(contactCols)
      .from(mentorAssignments)
      .innerJoin(users, eq(users.id, mentorAssignments.mentorId))
      .where(eq(mentorAssignments.studentId, user.id)),
    db
      .select(contactCols)
      .from(mentorAssignments)
      .innerJoin(users, eq(users.id, mentorAssignments.studentId))
      .where(eq(mentorAssignments.mentorId, user.id)),
  ]);
  add(myMentors, () => "Your mentor");
  add(myStudents, () => "Your student");

  // Instructors of courses I'm enrolled in (not staff-owned courses, which are run by the JesTech team).
  const teachers = await db
    .selectDistinctOn([users.id], { ...contactCols, course: courses.title })
    .from(enrollments)
    .innerJoin(courses, eq(courses.id, enrollments.courseId))
    .innerJoin(users, eq(users.id, courses.ownerId))
    .where(and(eq(enrollments.userId, user.id), inArray(users.role, ["INSTRUCTOR", "MENTOR"])));
  add(teachers, (r) => `Instructor · ${(r as typeof r & { course: string }).course}`);

  // Learners in courses I own.
  if (can(user.role, "author_courses")) {
    const learners = await db
      .selectDistinctOn([users.id], { ...contactCols, course: courses.title })
      .from(courses)
      .innerJoin(enrollments, eq(enrollments.courseId, courses.id))
      .innerJoin(users, eq(users.id, enrollments.userId))
      .where(eq(courses.ownerId, user.id))
      .limit(200);
    add(learners, (r) => `Learner · ${(r as typeof r & { course: string }).course}`);
  }

  // Everyone can reach the JesTech team.
  const team = await db.select(contactCols).from(users).where(eq(users.role, "ADMIN")).limit(3);
  add(team, () => "JesTech team");

  // Admins can find anyone by name or email.
  if (can(user.role, "manage_users") && q && q.trim().length >= 2) {
    const term = `%${q.trim().replace(/[%_]/g, "")}%`;
    const rows = await db
      .select(contactCols)
      .from(users)
      .where(and(ne(users.id, user.id), or(ilike(users.name, term), ilike(users.email, term), ilike(users.organisation, term))))
      .limit(30);
    add(rows, (r) => (r.role === "STUDENT" ? "Student" : r.role === "INSTRUCTOR" ? "Instructor" : "Staff"));
  }

  return [...found.values()].filter((c) => canStartConversation(user.role, c.role));
}
