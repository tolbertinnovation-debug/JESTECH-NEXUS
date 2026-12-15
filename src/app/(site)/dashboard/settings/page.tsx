import type { Metadata } from "next";
import { Suspense } from "react";
import { SettingsForm } from "@/components/settings-form";
import { Button, Card, Field, Input, Select } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { becomeInstructorAction, changePasswordAction, updatePhoneAction } from "@/modules/accounts/actions";
import { getAccount } from "@/modules/accounts/queries";

export const metadata: Metadata = { title: "Settings" };

const dialCodes = [
  ["+231", "Liberia +231"],
  ["+232", "Sierra Leone +232"],
  ["+224", "Guinea +224"],
  ["+225", "Côte d'Ivoire +225"],
  ["+233", "Ghana +233"],
  ["+234", "Nigeria +234"],
  ["+1", "USA / Canada +1"],
  ["+44", "United Kingdom +44"],
] as const;

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-card bg-paper" aria-busy />}>
      <Settings />
    </Suspense>
  );
}

function splitPhone(phone: string | null) {
  if (!phone) return { dial: "+231", number: "" };
  const match = dialCodes.map(([d]) => d).find((d) => phone.startsWith(d));
  return match ? { dial: match, number: phone.slice(match.length) } : { dial: "+231", number: phone.replace(/^\+/, "") };
}

async function Settings() {
  const session = await requireUser(undefined, "/dashboard/settings");
  const u = (await getAccount(session.id))!;
  const phone = splitPhone(u.phone);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-subtle">Your contact details and password. Edit your photo and bio on the Profile page.</p>
      </div>

      <Card className="p-5">
        <h2 className="font-display font-semibold">Account</h2>
        <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-subtle">Email</dt>
            <dd className="font-medium">{u.email}</dd>
          </div>
          <div>
            <dt className="text-subtle">Member since</dt>
            <dd className="font-medium">{u.createdAt.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</dd>
          </div>
        </dl>
      </Card>

      <Card className="p-5">
        <h2 className="font-display font-semibold">Phone number</h2>
        <p className="mb-4 text-sm text-subtle">Used by JesTech to contact you about your account. It is never shown publicly.</p>
        <SettingsForm action={updatePhoneAction} submitLabel="Save number">
          <div className="grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)] gap-2">
            <Field label="Country" htmlFor="dial">
              <Select id="dial" name="dial" defaultValue={phone.dial}>
                {dialCodes.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Number" htmlFor="phone">
              <Input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel-national" defaultValue={phone.number} placeholder="77 797 3774" />
            </Field>
          </div>
        </SettingsForm>
      </Card>

      <Card className="p-5">
        <h2 className="font-display font-semibold">Change password</h2>
        <p className="mb-4 text-sm text-subtle">Changing your password signs out your other devices.</p>
        <SettingsForm action={changePasswordAction} submitLabel="Update password" resetOnSuccess>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Current password" htmlFor="current">
              <Input id="current" name="current" type="password" autoComplete="current-password" required />
            </Field>
            <Field label="New password" htmlFor="next" hint="At least 8 characters">
              <Input id="next" name="next" type="password" autoComplete="new-password" minLength={8} required />
            </Field>
            <Field label="Confirm new password" htmlFor="confirm">
              <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
            </Field>
          </div>
        </SettingsForm>
      </Card>

      {u.role === "STUDENT" && (
        <Card className="p-5">
          <h2 className="font-display font-semibold">Teach on Nexus</h2>
          <p className="mb-4 text-sm text-subtle">
            Switch to a teaching account to create courses and upload materials. You keep your learning progress.
          </p>
          <form action={becomeInstructorAction} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="I will teach as" htmlFor="accountType">
                <Select id="accountType" name="accountType" defaultValue="EXPERT">
                  <option value="EXPERT">An individual expert</option>
                  <option value="INSTITUTION">An organisation</option>
                </Select>
              </Field>
              <Field label="Organisation name (if any)" htmlFor="organisation">
                <Input id="organisation" name="organisation" />
              </Field>
            </div>
            <Button type="submit" variant="dark">
              Switch to a teaching account
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
