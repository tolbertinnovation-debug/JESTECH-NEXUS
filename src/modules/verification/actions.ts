"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { auditLog, media, users, verificationRequests } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { notify, notifyAdmins } from "@/modules/notifications/notify";

export type VerifyState = { errors?: string[] };

const schema = z
  .object({
    documentType: z.enum(["NATIONAL_ID", "PASSPORT"], { message: "Choose a document type" }),
    legalName: z.string().trim().min(3, "Enter your full legal name").max(160),
    country: z.string().trim().min(2, "Enter the issuing country").max(80),
    frontId: z.uuid({ message: "Upload a photo of the document" }),
    backId: z.uuid().optional().or(z.literal("")).transform((v) => v || null),
    selfieId: z.uuid({ message: "Upload a passport-size photo of yourself" }),
    consent: z.literal("on", { message: "Please confirm the documents are yours" }),
  })
  .refine((d) => d.documentType === "PASSPORT" || d.backId, { path: ["backId"], message: "Upload the back of your National ID" });

/** Submit ID documents. Images were uploaded as private media; we check they're yours and the right kind. */
export async function submitVerificationAction(_p: VerifyState, fd: FormData): Promise<VerifyState> {
  const user = await requireUser(undefined, "/dashboard/verification");
  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { errors: [...new Set(parsed.error.issues.map((i) => i.message))] };
  const d = parsed.data;
  if (user.verifiedAt) redirect("/dashboard/verification");

  const [pending] = await db
    .select({ id: verificationRequests.id })
    .from(verificationRequests)
    .where(and(eq(verificationRequests.userId, user.id), eq(verificationRequests.status, "PENDING")));
  if (pending) return { errors: ["You already have a request waiting for review."] };

  const wanted = [
    [d.frontId, "id-front"],
    [d.backId, "id-back"],
    [d.selfieId, "id-selfie"],
  ].filter(([id]) => id) as Array<[string, string]>;
  const rows = await db
    .select({ id: media.id, kind: media.kind })
    .from(media)
    .where(and(eq(media.ownerId, user.id), inArray(media.id, wanted.map(([id]) => id))));
  const ok = wanted.every(([id, kind]) => rows.some((r) => r.id === id && r.kind === kind));
  if (!ok) return { errors: ["Please upload your photos again."] };

  await db.insert(verificationRequests).values({
    userId: user.id,
    documentType: d.documentType,
    legalName: d.legalName,
    country: d.country,
    frontId: d.frontId,
    backId: d.documentType === "PASSPORT" ? null : d.backId,
    selfieId: d.selfieId,
  });
  await notifyAdmins({ kind: "verification", title: `ID verification request from ${user.name}`, href: "/admin/verifications" });
  revalidatePath("/dashboard/verification");
  redirect("/dashboard/verification?sent=1");
}

/**
 * Approve or reject. Either way the ID images are deleted straight after the decision:
 * we keep only the outcome, not copies of people's documents.
 */
export async function decideVerificationAction(fd: FormData) {
  const admin = await requireUser("manage_users");
  const d = z
    .object({ id: z.uuid(), decision: z.enum(["APPROVED", "REJECTED"]), note: z.string().trim().max(500).optional() })
    .parse(Object.fromEntries(fd));
  const [req] = await db.select().from(verificationRequests).where(eq(verificationRequests.id, d.id));
  if (!req || req.status !== "PENDING") redirect("/admin/verifications");

  await db
    .update(verificationRequests)
    .set({ status: d.decision, reviewerNote: d.note || null, reviewedAt: new Date(), frontId: null, backId: null, selfieId: null })
    .where(eq(verificationRequests.id, d.id));
  const files = [req.frontId, req.backId, req.selfieId].filter((x): x is string => !!x);
  if (files.length) await db.delete(media).where(inArray(media.id, files));
  if (d.decision === "APPROVED") await db.update(users).set({ verifiedAt: new Date() }).where(eq(users.id, req.userId));
  await db.insert(auditLog).values({ actorId: admin.id, action: `verification.${d.decision.toLowerCase()}`, entity: "user", entityId: req.userId });
  await notify(req.userId, {
    kind: "verification",
    title: d.decision === "APPROVED" ? "You're verified! Your badge now shows on your profile." : "We couldn't verify your ID",
    body: d.decision === "REJECTED" ? (d.note || "Please check the photos are clear and try again.") : null,
    href: "/dashboard/verification",
  });
  revalidatePath("/admin/verifications");
}
