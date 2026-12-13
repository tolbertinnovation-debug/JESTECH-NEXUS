"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createSession, destroyOtherSessions, destroySession, requireUser } from "@/lib/auth";
import { safeNext } from "@/lib/format";
import { hashPassword, verifyPassword } from "@/lib/password";
import { notifyAdmins } from "@/modules/notifications/notify";

export type AuthState = {
  errors?: Record<string, string>;
  values?: { name?: string; email?: string; accountType?: string; organisation?: string };
};

const email = z.email("Enter a valid email address").trim().toLowerCase().max(200);

const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your name").max(120),
    email,
    password: z.string().min(8, "Use at least 8 characters").max(200),
    accountType: z.enum(["LEARNER", "EXPERT", "INSTITUTION"]).catch("LEARNER"),
    organisation: z.string().trim().max(160).optional(),
  })
  .refine((d) => d.accountType !== "INSTITUTION" || (d.organisation?.length ?? 0) >= 2, {
    path: ["organisation"],
    message: "Enter the name of your institution",
  });

export async function registerAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const raw = Object.fromEntries(formData);
  const parsed = registerSchema.safeParse(raw);
  const values = {
    name: String(raw.name ?? ""),
    email: String(raw.email ?? ""),
    accountType: String(raw.accountType ?? "LEARNER"),
    organisation: String(raw.organisation ?? ""),
  };
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[String(i.path[0])] ??= i.message;
    return { errors, values };
  }
  const d = parsed.data;
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, d.email)).limit(1);
  if (existing) return { errors: { email: "An account with this email already exists. Log in instead." }, values };

  const teaches = d.accountType !== "LEARNER";
  await db
    .insert(users)
    .values({
      name: d.name,
      email: d.email,
      passwordHash: await hashPassword(d.password),
      accountType: d.accountType,
      role: teaches ? "INSTRUCTOR" : "STUDENT",
      organisation: d.accountType === "INSTITUTION" ? d.organisation : null,
    });
  // New accounts log in themselves on the next screen (partner request), then continue where they were going.
  const after = teaches ? "/admin/courses?welcome=1" : safeNext(formData.get("next"));
  const toLogin = `/login?created=1&next=${encodeURIComponent(after)}`;
  if (teaches) {
    await notifyAdmins({
      kind: "new-instructor",
      title: `New ${d.accountType === "INSTITUTION" ? "institution" : "expert"} joined: ${d.accountType === "INSTITUTION" ? d.organisation : d.name}`,
      body: "They can now draft courses and send them to you for approval.",
      href: "/admin/users",
    });
  }
  redirect(toLogin);
}

const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password").max(200) });

export async function loginAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const raw = Object.fromEntries(formData);
  const values = { email: String(raw.email ?? "") };
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[String(i.path[0])] ??= i.message;
    return { errors, values };
  }
  const [user] = await db
    .select({ id: users.id, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.email, parsed.data.email))
    .limit(1);
  // Same message whether the email or password is wrong, so accounts can't be discovered.
  const ok = user ? await verifyPassword(parsed.data.password, user.passwordHash) : await verifyPassword("x", "scrypt$00$00");
  if (!user || !ok) return { errors: { form: "Email or password is incorrect." }, values };

  await createSession(user.id);
  redirect(safeNext(formData.get("next")));
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

/* ------------------------------------------------------- profile & settings */

export type FormState = { ok?: boolean; message?: string; errors?: Record<string, string> };

function fieldErrors(error: z.ZodError): FormState {
  const errors: Record<string, string> = {};
  for (const i of error.issues) errors[String(i.path[0] ?? "form")] ??= i.message;
  return { errors };
}

const optional = (n: number) =>
  z
    .string()
    .trim()
    .max(n, `Keep this under ${n} characters`)
    .optional()
    .transform((v) => v || null);

const profileSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(120),
  headline: optional(120),
  bio: optional(1500),
  location: optional(120),
  organisation: optional(160),
  website: z
    .union([z.literal(""), z.url({ protocol: /^https?$/, message: "Enter a full link starting with https://" }).max(300)])
    .optional()
    .transform((v) => v || null),
});

export async function updateProfileAction(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser(undefined, "/dashboard/profile");
  const parsed = profileSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  await db.update(users).set(parsed.data).where(eq(users.id, user.id));
  revalidatePath("/", "layout");
  return { ok: true, message: "Profile saved." };
}

const phoneSchema = z.object({
  dial: z.string().regex(/^\+\d{1,4}$/, "Choose a country code"),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s().-]/g, "").replace(/^0+/, ""))
    .pipe(z.union([z.literal(""), z.string().regex(/^\d{6,12}$/, "Enter a valid phone number")])),
});

export async function updatePhoneAction(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser(undefined, "/dashboard/settings");
  const parsed = phoneSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  const phone = parsed.data.phone ? `${parsed.data.dial}${parsed.data.phone}` : null;
  await db.update(users).set({ phone }).where(eq(users.id, user.id));
  revalidatePath("/dashboard/settings");
  return { ok: true, message: phone ? "Phone number saved." : "Phone number removed." };
}

const passwordSchema = z
  .object({
    current: z.string().min(1, "Enter your current password").max(200),
    next: z.string().min(8, "Use at least 8 characters").max(200),
    confirm: z.string().max(200),
  })
  .refine((d) => d.next === d.confirm, { path: ["confirm"], message: "The new passwords don't match" });

export async function changePasswordAction(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser(undefined, "/dashboard/settings");
  const parsed = passwordSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  const [row] = await db.select({ hash: users.passwordHash }).from(users).where(eq(users.id, user.id));
  if (!row || !(await verifyPassword(parsed.data.current, row.hash)))
    return { errors: { current: "Your current password is incorrect" } };
  await db
    .update(users)
    .set({ passwordHash: await hashPassword(parsed.data.next) })
    .where(eq(users.id, user.id));
  await destroyOtherSessions(user.id);
  return { ok: true, message: "Password updated. Other devices have been signed out." };
}

/** Learners who decide to teach later can switch their account from Settings. */
export async function becomeInstructorAction(fd: FormData) {
  const user = await requireUser(undefined, "/dashboard/settings");
  const d = z
    .object({ accountType: z.enum(["EXPERT", "INSTITUTION"]), organisation: optional(160) })
    .parse(Object.fromEntries(fd));
  if (user.role !== "STUDENT") redirect("/admin/courses");
  await db
    .update(users)
    .set({ role: "INSTRUCTOR", accountType: d.accountType, organisation: d.organisation })
    .where(eq(users.id, user.id));
  await notifyAdmins({
    kind: "new-instructor",
    title: `${user.name} switched to a teaching account`,
    href: "/admin/users",
  });
  redirect("/admin/courses?welcome=1");
}

/** Payments aren't live yet: an upgrade request goes to the JesTech team, who switch the plan on. */
export async function requestUpgradeAction(fd: FormData) {
  const user = await requireUser(undefined, "/dashboard/billing");
  const plan = z.enum(["PRO", "INSTITUTION"]).parse(fd.get("plan"));
  if (user.plan === "PRO") redirect("/dashboard/billing");
  await db.update(users).set({ planRequestedAt: new Date() }).where(eq(users.id, user.id));
  await notifyAdmins({
    kind: "plan",
    title: `${user.name} asked for the ${plan === "PRO" ? "Pro" : "Institution"} plan`,
    body: "Contact them to arrange payment, then switch their plan in Users and plans.",
    href: "/admin/users?filter=requests",
  });
  revalidatePath("/dashboard/billing");
  redirect("/dashboard/billing?requested=1");
}
