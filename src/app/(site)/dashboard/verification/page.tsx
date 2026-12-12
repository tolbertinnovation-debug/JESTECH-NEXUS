import type { Metadata } from "next";
import { Suspense } from "react";
import { BadgeCheck, Clock, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui";
import { VerificationForm } from "@/components/verification-form";
import { requireUser } from "@/lib/auth";
import { latestVerification } from "@/modules/accounts/queries";

export const metadata: Metadata = { title: "Identity verification" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function VerificationPage(props: Props) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-card bg-paper" aria-busy />}>
      <Verification {...props} />
    </Suspense>
  );
}

async function Verification({ searchParams }: Props) {
  const user = await requireUser(undefined, "/dashboard/verification");
  const sp = await searchParams;
  const last = await latestVerification(user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Identity verification</h1>
        <p className="max-w-2xl text-sm text-subtle">
          Verified instructors and learners get a badge on their profile, so learners and partners know who they&apos;re working
          with. Verification is optional for learners and recommended for anyone who teaches.
        </p>
      </div>
      {user.verifiedAt ? (
        <Card className="flex items-center gap-4 p-5">
          <BadgeCheck className="size-10 text-brand" aria-hidden />
          <div>
            <p className="font-semibold">You&apos;re verified</p>
            <p className="text-sm text-subtle">
              Since {user.verifiedAt.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}. Your
              ID images were deleted after the check.
            </p>
          </div>
        </Card>
      ) : last?.status === "PENDING" ? (
        <Card className="flex items-center gap-4 p-5">
          <Clock className="size-10 text-brand" aria-hidden />
          <div>
            <p className="font-semibold">{sp.sent ? "Thanks, your documents were sent." : "Your request is being reviewed."}</p>
            <p className="text-sm text-subtle">We usually check requests within 2 working days. You&apos;ll get a notification.</p>
          </div>
        </Card>
      ) : (
        <Card className="p-5">
          {last?.status === "REJECTED" && (
            <p role="alert" className="mb-5 rounded-md bg-red-50 p-3 text-sm text-red-800">
              Your last request was not approved{last.reviewerNote ? `: ${last.reviewerNote}` : "."} Please try again.
            </p>
          )}
          <h2 className="mb-1 font-display font-semibold">Submit your documents</h2>
          <p className="mb-5 flex items-center gap-1.5 text-xs text-subtle">
            <ShieldCheck className="size-4" aria-hidden /> Private: only JesTech reviewers can see these images.
          </p>
          <VerificationForm defaultName={user.name} />
        </Card>
      )}
    </div>
  );
}
