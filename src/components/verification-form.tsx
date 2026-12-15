"use client";

import { useActionState, useState } from "react";
import { CreditCard, IdCard } from "lucide-react";
import { submitVerificationAction, type VerifyState } from "@/modules/verification/actions";
import { ImageUpload } from "./image-upload";
import { Button, cx, Field, Input } from "./ui";

export function VerificationForm({ defaultName }: { defaultName: string }) {
  const [state, action, pending] = useActionState<VerifyState, FormData>(submitVerificationAction, {});
  const [doc, setDoc] = useState<"NATIONAL_ID" | "PASSPORT">("NATIONAL_ID");
  const isId = doc === "NATIONAL_ID";
  return (
    <form action={action} className="space-y-5">
      {state.errors && (
        <ul role="alert" className="list-disc rounded-md bg-red-50 p-3 pl-8 text-sm text-red-800">
          {state.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Document type</legend>
        <div className="grid grid-cols-2 gap-2">
          {[
            { v: "NATIONAL_ID" as const, label: "National ID", Icon: IdCard },
            { v: "PASSPORT" as const, label: "Passport", Icon: CreditCard },
          ].map(({ v, label, Icon }) => (
            <label
              key={v}
              className={cx(
                "flex min-h-12 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm font-semibold",
                doc === v ? "border-ink bg-brand-tint ring-1 ring-ink" : "border-line hover:border-ink",
              )}
            >
              <input type="radio" name="documentType" value={v} checked={doc === v} onChange={() => setDoc(v)} className="sr-only" />
              <Icon className="size-4" aria-hidden /> {label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" htmlFor="legalName" hint="Write it exactly as it is on your ID">
          <Input id="legalName" name="legalName" defaultValue={defaultName} required />
        </Field>
        <Field label="Country that gave you the ID" htmlFor="country">
          <Input id="country" name="country" defaultValue="Liberia" required />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <ImageUpload key={`front-${doc}`} kind="id-front" name="frontId" label={isId ? "National ID (front)" : "Passport photo page"} />
        {isId && <ImageUpload kind="id-back" name="backId" label="National ID (back)" />}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <ImageUpload kind="id-selfie" name="selfieId" label="Passport-size photo of you" />
        <div className="rounded-card bg-mist p-4 text-sm">
          <p className="font-semibold">Photo guidelines</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-muted">
            <li>A recent photo of your face only, looking straight at the camera</li>
            <li>Good light, no hat or sunglasses</li>
            <li>Document photos must be sharp, with all four corners visible</li>
          </ul>
        </div>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="consent" required className="mt-1 size-4 accent-brand" />
        <span>
          These documents are mine. I agree that JesTech may check them to verify my identity. The images are deleted as soon as
          the check is done.
        </span>
      </label>
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Submit for verification"}
      </Button>
    </form>
  );
}
