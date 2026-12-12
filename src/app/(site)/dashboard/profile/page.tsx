import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ExternalLink } from "lucide-react";
import { VerifiedMark } from "@/components/avatar";
import { ImageUpload } from "@/components/image-upload";
import { SettingsForm } from "@/components/settings-form";
import { Card, Field, Input, Textarea } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { updateProfileAction } from "@/modules/accounts/actions";
import { getAccount } from "@/modules/accounts/queries";
import { mediaUrl } from "@/modules/media/images";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-card bg-paper" aria-busy />}>
      <Profile />
    </Suspense>
  );
}

async function Profile() {
  const session = await requireUser(undefined, "/dashboard/profile");
  const u = (await getAccount(session.id))!;
  const teaches = u.role !== "STUDENT";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Profile</h1>
          <p className="text-sm text-subtle">
            {teaches ? "This is your public instructor page. Learners see it on your courses." : "Your photo appears on your dashboard and messages."}
          </p>
        </div>
        {teaches && (
          <Link href={`/instructors/${u.id}`} className="inline-flex items-center gap-1.5 text-sm font-semibold underline">
            View public profile <ExternalLink className="size-4" aria-hidden />
          </Link>
        )}
      </div>

      <Card className="overflow-hidden">
        <div className="p-4 pb-0">
          <ImageUpload kind="banner" url={mediaUrl(u.bannerId)} label="Banner" hint="Best size: 1584 × 396 px (4:1)." removable />
        </div>
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
          <ImageUpload kind="avatar" url={mediaUrl(u.avatarId)} removable hint="JPG, PNG or WebP. Large photos are resized." />
          <div>
            <p className="flex items-center gap-1 text-lg font-bold">
              {u.organisation ?? u.name} <VerifiedMark verified={u.verifiedAt} />
            </p>
            <p className="text-sm text-subtle">{u.email}</p>
            {!u.verifiedAt && (
              <Link href="/dashboard/verification" className="mt-1 inline-block text-sm font-semibold text-brand-ink underline">
                Get a verified badge
              </Link>
            )}
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="mb-4 font-display font-semibold">About you</h2>
        <SettingsForm action={updateProfileAction} submitLabel="Save profile">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" htmlFor="name">
              <Input id="name" name="name" defaultValue={u.name} required autoComplete="name" />
            </Field>
            {u.accountType === "INSTITUTION" ? (
              <Field label="Institution name" htmlFor="organisation">
                <Input id="organisation" name="organisation" defaultValue={u.organisation ?? ""} />
              </Field>
            ) : (
              <Field label="Professional title" htmlFor="headline" hint="e.g. Agronomist, Software developer, Teacher">
                <Input id="headline" name="headline" defaultValue={u.headline ?? ""} maxLength={120} />
              </Field>
            )}
          </div>
          {u.accountType === "INSTITUTION" && (
            <Field label="Tagline" htmlFor="headline" hint="One line about your institution">
              <Input id="headline" name="headline" defaultValue={u.headline ?? ""} maxLength={120} />
            </Field>
          )}
          <Field label="Bio" htmlFor="bio" hint={teaches ? "Your experience and what you teach. Shown on your public page." : undefined}>
            <Textarea id="bio" name="bio" rows={5} defaultValue={u.bio ?? ""} maxLength={1500} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Location" htmlFor="location" hint="e.g. Monrovia, Montserrado">
              <Input id="location" name="location" defaultValue={u.location ?? ""} />
            </Field>
            <Field label="Website" htmlFor="website">
              <Input id="website" name="website" type="url" defaultValue={u.website ?? ""} placeholder="https://" />
            </Field>
          </div>
        </SettingsForm>
      </Card>
    </div>
  );
}
