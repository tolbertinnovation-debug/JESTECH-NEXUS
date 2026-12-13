import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { media, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { IMAGE_KINDS, isImageKind, MAX_IMAGE_BYTES, sniffImage } from "@/modules/media/images";

/**
 * Upload one image (already resized in the browser). Avatars and banners are attached to the
 * uploader's profile straight away; other kinds return an id the form then saves.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please log in first." }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const kind = form?.get("kind");
  const file = form?.get("file");
  if (!isImageKind(kind) || !(file instanceof File)) return NextResponse.json({ error: "Choose an image." }, { status: 400 });
  if ((kind === "course-banner" && !can(user.role, "author_courses")) || (["logo", "photo", "cover"].includes(kind) && !can(user.role, "manage_listings")))
    return NextResponse.json({ error: "You don't have permission to upload this." }, { status: 403 });
  if (file.size > MAX_IMAGE_BYTES) return NextResponse.json({ error: "That image is too large (2 MB max)." }, { status: 413 });

  const data = Buffer.from(await file.arrayBuffer());
  const contentType = sniffImage(data.subarray(0, 16));
  if (!contentType) return NextResponse.json({ error: "Use a JPG, PNG or WebP image." }, { status: 415 });

  // Keep at most a handful of unattached uploads per person per kind (ID photos are replaced, not piled up).
  const [row] = await db
    .insert(media)
    .values({ ownerId: user.id, kind, contentType, data, sizeBytes: data.length, isPrivate: IMAGE_KINDS[kind].private })
    .returning({ id: media.id });
  const id = row!.id;

  if (kind === "avatar" || kind === "banner") {
    const column = kind === "avatar" ? "avatarId" : "bannerId";
    const [prev] = await db.select({ old: users[column] }).from(users).where(eq(users.id, user.id));
    await db.update(users).set({ [column]: id }).where(eq(users.id, user.id));
    if (prev?.old) await db.delete(media).where(and(eq(media.id, prev.old), eq(media.ownerId, user.id)));
  }

  return NextResponse.json({ id, url: IMAGE_KINDS[kind].private ? null : `/media/${id}` });
}

/** Remove your profile photo or banner. */
export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  const kind = new URL(request.url).searchParams.get("kind");
  if (kind !== "avatar" && kind !== "banner") return NextResponse.json({ error: "Unknown image." }, { status: 400 });
  const column = kind === "avatar" ? "avatarId" : "bannerId";
  const [prev] = await db.select({ old: users[column] }).from(users).where(eq(users.id, user.id));
  await db.update(users).set({ [column]: null }).where(eq(users.id, user.id));
  if (prev?.old) await db.delete(media).where(and(eq(media.id, prev.old), eq(media.ownerId, user.id)));
  return NextResponse.json({ ok: true });
}
