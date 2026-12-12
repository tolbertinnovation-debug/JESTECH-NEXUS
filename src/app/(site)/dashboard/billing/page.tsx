import type { Metadata } from "next";
import { Suspense } from "react";
import { Check, Rocket } from "lucide-react";
import { Badge, Button, Card, cx } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { INSTITUTION_PLAN, PLANS } from "@/lib/plans";
import { requestUpgradeAction } from "@/modules/accounts/actions";
import { getAccount } from "@/modules/accounts/queries";

export const metadata: Metadata = { title: "Billing" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function BillingPage(props: Props) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-card bg-paper" aria-busy />}>
      <Billing {...props} />
    </Suspense>
  );
}

async function Billing({ searchParams }: Props) {
  const session = await requireUser(undefined, "/dashboard/billing");
  const sp = await searchParams;
  const u = (await getAccount(session.id))!;
  const current = PLANS[u.plan];
  const teaches = u.role !== "STUDENT";

  const cards = [
    { key: "FREE", ...PLANS.FREE, action: null },
    { key: "PRO", ...PLANS.PRO, action: "PRO" as const },
    { key: "INSTITUTION", ...INSTITUTION_PLAN, period: "", action: "INSTITUTION" as const },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Billing</h1>
        <p className="text-sm text-subtle">Your plan and payments. Learning on Nexus is always free; plans are for people who teach.</p>
      </div>
      <p className="flex items-start gap-2 rounded-md border border-brand bg-brand-tint p-3 text-sm">
        <Rocket className="mt-0.5 size-4 shrink-0 text-brand-ink" aria-hidden />
        Online payment is coming soon. Until then you won&apos;t be charged here: ask to upgrade and the JesTech team will contact you
        to arrange payment by mobile money or bank transfer.
      </p>
      {(sp.requested || u.planRequestedAt) && u.plan === "FREE" && (
        <p role="status" className="rounded-md bg-ink p-3 text-sm text-paper">
          Thanks! Your upgrade request was sent{u.planRequestedAt ? ` on ${u.planRequestedAt.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}` : ""}.
          We&apos;ll reach you by message or on your phone number.
        </p>
      )}

      <Card className="p-5">
        <p className="text-sm text-subtle">Current plan</p>
        <p className="mt-1 font-display text-2xl font-bold">
          {current.name} <span className="text-base font-normal text-subtle">· {current.price}{current.period}</span>
        </p>
        <p className="mt-1 text-sm text-ink-muted">{current.features.join(" · ")}</p>
      </Card>

      <div>
        <h2 className="font-display font-semibold">Plans</h2>
        <p className="mb-3 text-sm text-subtle">{teaches ? "Upgrade when you're ready to publish more courses." : "Switch to a teaching account in Settings to publish courses."}</p>
        <div className="grid gap-4 md:grid-cols-3">
          {cards.map((p) => {
            const isCurrent = p.key === u.plan;
            return (
              <Card key={p.key} className={cx("flex flex-col p-5", isCurrent && "border-ink ring-1 ring-ink")}>
                <div className="flex items-center justify-between">
                  <p className="font-display font-semibold">{p.name}</p>
                  {isCurrent && <Badge>Current</Badge>}
                </div>
                <p className="text-xs text-subtle">{p.blurb}</p>
                <p className="mt-3 font-display text-3xl font-bold">
                  {p.price}
                  <span className="text-sm font-normal text-subtle">{p.period}</span>
                </p>
                <ul className="mt-4 flex-1 space-y-2 text-sm">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-brand-ink" aria-hidden /> {f}
                    </li>
                  ))}
                </ul>
                {p.action && !isCurrent && teaches && (
                  <form action={requestUpgradeAction} className="mt-5">
                    <input type="hidden" name="plan" value={p.action} />
                    <Button type="submit" variant={p.action === "PRO" ? "primary" : "secondary"} className="w-full">
                      {p.action === "PRO" ? "Upgrade to Pro" : "Talk to us"}
                    </Button>
                  </form>
                )}
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
