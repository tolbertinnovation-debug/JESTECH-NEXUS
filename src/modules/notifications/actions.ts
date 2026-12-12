"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { safeNext } from "@/lib/format";

export async function markAllReadAction() {
  const user = await requireUser();
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
  revalidatePath("/", "layout");
}

/** Mark one notification read, then go where it points. */
export async function openNotificationAction(fd: FormData) {
  const user = await requireUser();
  const id = z.uuid().parse(fd.get("id"));
  const [n] = await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.id, id), eq(notifications.userId, user.id)))
    .returning({ href: notifications.href });
  revalidatePath("/", "layout");
  redirect(safeNext(n?.href, "/dashboard/notifications"));
}
