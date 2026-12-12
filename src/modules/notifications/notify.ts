import "server-only";
import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { notifications, users } from "@/db/schema";

export type Notice = { kind: string; title: string; body?: string | null; href?: string | null };

/** Store an in-app notification. Never throws: a failed notice must not break the action that caused it. */
export async function notify(userId: string | string[], n: Notice) {
  const ids = Array.isArray(userId) ? [...new Set(userId)] : [userId];
  if (ids.length === 0) return;
  try {
    await db.insert(notifications).values(
      ids.map((id) => ({ userId: id, kind: n.kind, title: n.title.slice(0, 200), body: n.body?.slice(0, 500) ?? null, href: n.href ?? null })),
    );
  } catch (e) {
    console.error("notify failed", e);
  }
}

/** Notify every admin (for review queues). */
export async function notifyAdmins(n: Notice) {
  const admins = await db.select({ id: users.id }).from(users).where(inArray(users.role, ["ADMIN"]));
  await notify(
    admins.map((a) => a.id),
    n,
  );
}
