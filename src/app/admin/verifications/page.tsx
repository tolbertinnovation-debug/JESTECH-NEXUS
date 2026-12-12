import { Suspense } from "react";
import { AdminTitle, Panel, StatusBadge } from "@/components/admin-ui";
import { Button, Input } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { listVerifications } from "@/modules/admin/queries";
import { decideVerificationAction } from "@/modules/verification/actions";

export const metadata = { title: "ID verification" };

export default function VerificationsPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-card bg-paper" aria-busy />}>
      <Verifications />
    </Suspense>
  );
}

async function Verifications() {
  await requireUser("manage_users", "/admin/verifications");
  const list = await listVerifications();
  const pending = list.filter((v) => v.status === "PENDING");
  const done = list.filter((v) => v.status !== "PENDING");
  return (
    <>
      <AdminTitle
        title="ID verification"
        intro="Check the name matches the document and the photo matches the person. Images are deleted as soon as you decide."
      />
      {pending.length === 0 && <p className="mb-6 rounded-card bg-paper p-5 text-sm text-subtle">No requests waiting.</p>}
      <div className="space-y-6">
        {pending.map((v) => (
          <Panel key={v.id} title={`${v.userName} · ${v.email}`}>
            <dl className="grid gap-2 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-subtle">Document</dt>
                <dd className="font-medium">{v.documentType === "PASSPORT" ? "Passport" : "National ID"}</dd>
              </div>
              <div>
                <dt className="text-subtle">Legal name</dt>
                <dd className="font-medium">{v.legalName}</dd>
              </div>
              <div>
                <dt className="text-subtle">Country</dt>
                <dd className="font-medium">{v.country}</dd>
              </div>
              <div>
                <dt className="text-subtle">Sent</dt>
                <dd className="font-medium">{v.createdAt.toLocaleDateString("en-GB")}</dd>
              </div>
            </dl>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                [v.frontId, v.documentType === "PASSPORT" ? "Photo page" : "Front"],
                [v.backId, "Back"],
                [v.selfieId, "Photo of the person"],
              ]
                .filter(([id]) => id)
                .map(([id, label]) => (
                  <figure key={id} className="overflow-hidden rounded-md border border-line">
                    <a href={`/media/${id}`} target="_blank" rel="noopener noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element -- private image served with auth */}
                      <img src={`/media/${id}`} alt={`${label} of ${v.legalName}'s document`} className="aspect-[4/3] w-full bg-mist object-contain" />
                    </a>
                    <figcaption className="p-2 text-xs text-subtle">{label}</figcaption>
                  </figure>
                ))}
            </div>
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <form action={decideVerificationAction}>
                <input type="hidden" name="id" value={v.id} />
                <input type="hidden" name="decision" value="APPROVED" />
                <Button type="submit">Approve</Button>
              </form>
              <form action={decideVerificationAction} className="flex flex-1 flex-wrap items-end gap-2">
                <input type="hidden" name="id" value={v.id} />
                <input type="hidden" name="decision" value="REJECTED" />
                <label className="min-w-48 flex-1 text-sm">
                  <span className="mb-1 block font-semibold">Reason (sent to the person)</span>
                  <Input name="note" placeholder="e.g. The photo is blurry" />
                </label>
                <Button type="submit" variant="secondary">
                  Reject
                </Button>
              </form>
            </div>
          </Panel>
        ))}
      </div>
      {done.length > 0 && (
        <Panel title="Decided" className="mt-6">
          <ul className="divide-y divide-line text-sm">
            {done.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  {v.userName} · {v.legalName}
                  {v.reviewerNote ? <span className="text-subtle"> · {v.reviewerNote}</span> : null}
                </span>
                <span className="flex items-center gap-2 text-xs text-subtle">
                  {v.reviewedAt?.toLocaleDateString("en-GB")} <StatusBadge status={v.status} />
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}
