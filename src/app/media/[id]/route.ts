import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { media } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { can } from "@/lib/rbac";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Serve a stored image. Public images are cached for a year (ids never change content).
 * Private images (ID documents) are only shown to the owner and to admins, and never cached.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });
  const [row] = await db
    .select({ ownerId: media.ownerId, contentType: media.contentType, data: media.data, isPrivate: media.isPrivate })
    .from(media)
    .where(and(eq(media.id, id)))
    .limit(1);
  if (!row) return new Response("Not found", { status: 404 });

  if (row.isPrivate) {
    const user = await getCurrentUser();
    if (!user || (user.id !== row.ownerId && !can(user.role, "manage_users"))) return new Response("Not found", { status: 404 });
  }

  return new Response(new Uint8Array(row.data), {
    headers: {
      "Content-Type": row.contentType,
      "Content-Length": String(row.data.length),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": row.isPrivate ? "private, no-store" : "public, max-age=31536000, immutable",
    },
  });
}
