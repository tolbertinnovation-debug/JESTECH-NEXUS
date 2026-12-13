"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useState } from "react";
import { Building2, GraduationCap, Presentation } from "lucide-react";
import { loginAction, registerAction, type AuthState } from "@/modules/accounts/actions";
import { keepValuesOnSubmit } from "./use-keep-values";
import { Button, cx, Field, Input } from "./ui";

const accountTypes = [
  { value: "LEARNER", label: "Student", text: "Take courses, earn badges and certificates", Icon: GraduationCap },
  { value: "EXPERT", label: "Expert", text: "Teach your own courses as an individual", Icon: Presentation },
  { value: "INSTITUTION", label: "Institution", text: "A school, NGO or company publishing courses", Icon: Building2 },
] as const;

/** Where to return after auth, read in the browser so the form works before any server streaming. */
function useNext() {
  const v = useSearchParams().get("next");
  return v && v.startsWith("/") && !v.startsWith("//") ? v : undefined;
}

export function LoginForm() {
  const next = useNext();
  const created = useSearchParams().get("created") === "1";
  const [state, action, pending] = useActionState<AuthState, FormData>(loginAction, {});
  const e = state.errors ?? {};
  return (
    <form action={action} onSubmit={keepValuesOnSubmit(action)} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next ?? ""} />
      {created && !e.form && (
        <p role="status" className="rounded-md bg-brand-tint p-3 text-sm font-medium">
          Your account is ready! Log in with the email and password you just chose.
        </p>
      )}
      {e.form && (
        <p role="alert" className="rounded-md bg-red-50 p-3 text-sm font-medium text-red-800">
          {e.form}
        </p>
      )}
      <Field label="Email" htmlFor="email" error={e.email}>
        <Input id="email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} required />
      </Field>
      <Field label="Password" htmlFor="password" error={e.password}>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </Field>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Logging in…" : "Log in"}
      </Button>
      <p className="text-center text-sm">
        New to Nexus?{" "}
        <Link href={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold underline">
          Create a free account
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm() {
  const next = useNext();
  const preset = useSearchParams().get("as");
  const [state, action, pending] = useActionState<AuthState, FormData>(registerAction, {});
  const [type, setType] = useState<string>(
    state.values?.accountType ?? (preset === "expert" ? "EXPERT" : preset === "institution" ? "INSTITUTION" : "LEARNER"),
  );
  const e = state.errors ?? {};
  const isOrg = type === "INSTITUTION";
  return (
    <form action={action} onSubmit={keepValuesOnSubmit(action)} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next ?? ""} />
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">I am joining as</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {accountTypes.map(({ value, label, text, Icon }) => (
            <label
              key={value}
              className={cx(
                "flex cursor-pointer gap-3 rounded-card border p-3 transition-colors sm:flex-col sm:gap-1.5",
                type === value ? "border-ink bg-brand-tint ring-1 ring-ink" : "border-line hover:border-ink",
              )}
            >
              <input
                type="radio"
                name="accountType"
                value={value}
                checked={type === value}
                onChange={() => setType(value)}
                className="sr-only"
              />
              <Icon className="size-5 shrink-0 text-brand-ink" aria-hidden />
              <span>
                <span className="block text-sm font-semibold">{label}</span>
                <span className="block text-xs text-subtle">{text}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {isOrg && (
        <Field label="Institution name" htmlFor="organisation" error={e.organisation}>
          <Input id="organisation" name="organisation" autoComplete="organization" defaultValue={state.values?.organisation} required />
        </Field>
      )}
      <Field label={isOrg ? "Your name (account manager)" : "Full name"} htmlFor="name" error={e.name}>
        <Input id="name" name="name" autoComplete="name" defaultValue={state.values?.name} required />
      </Field>
      <Field label="Email" htmlFor="email" error={e.email}>
        <Input id="email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} required />
      </Field>
      <Field label="Password" htmlFor="password" error={e.password} hint="At least 8 characters">
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
      </Field>
      {type !== "LEARNER" && (
        <p className="rounded-md bg-mist p-3 text-xs text-ink-muted">
          You can draft courses and upload materials right away. JesTech reviews each course before it goes live.
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Creating account…" : "Create free account"}
      </Button>
      <p className="text-center text-xs text-subtle">
        Your account lets you track progress, save items and submit projects. See our{" "}
        <Link href="/privacy" className="underline">
          privacy summary
        </Link>
        .
      </p>
      <p className="text-center text-sm">
        Already have an account?{" "}
        <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold underline">
          Log in
        </Link>
      </p>
    </form>
  );
}
