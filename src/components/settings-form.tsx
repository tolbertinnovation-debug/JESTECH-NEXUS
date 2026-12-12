"use client";

import { useActionState, useState, type ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";
import type { FormState } from "@/modules/accounts/actions";
import { Button } from "./ui";

/** Small form wrapper for account settings: shows field errors, a saved note and a pending state. */
export function SettingsForm({
  action,
  children,
  submitLabel = "Save",
  resetOnSuccess,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  children: ReactNode;
  submitLabel?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [seen, setSeen] = useState(state);
  const [round, setRound] = useState(0);
  if (state !== seen) {
    setSeen(state);
    if (state.ok && resetOnSuccess) setRound(round + 1);
  }
  const errors = Object.values(state.errors ?? {});
  return (
    <form action={formAction} className="space-y-4" key={round}>
      {errors.length > 0 && (
        <ul role="alert" className="list-disc rounded-md bg-red-50 p-3 pl-8 text-sm text-red-800">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      {state.ok && state.message && (
        <p role="status" className="flex items-center gap-2 rounded-md bg-brand-tint p-3 text-sm font-medium">
          <CheckCircle2 className="size-4 text-brand-ink" aria-hidden /> {state.message}
        </p>
      )}
      {children}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}
