import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BadgeCheck } from "lucide-react";
import { getCertificate } from "@/modules/learning/queries";
import { LogoMark } from "@/components/logo-mark";
import { PrintButton } from "@/components/print-button";
import { ShareButtons } from "@/components/share-buttons";

type Props = { params: Promise<{ code: string }> };

export const metadata: Metadata = { title: "Certificate of completion", robots: { index: false } };

export default function CertificatePage({ params }: Props) {
  return (
    <div className="container-page py-10 print:p-0">
      <Suspense fallback={<div className="mx-auto h-96 max-w-4xl animate-pulse rounded-card bg-mist" aria-busy />}>
        <Certificate params={params} />
      </Suspense>
    </div>
  );
}

async function Certificate({ params }: Props) {
  const code = (await params).code;
  if (!/^JTN-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) notFound();
  const c = await getCertificate(code);
  if (!c) notFound();
  const date = c.issuedAt.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://jestech-nexus.vercel.app";

  return (
    <>
      {/* One landscape page, no browser margins to cut the border, colours kept when printing. */}
      <style>{`@media print { @page { size: A4 landscape; margin: 10mm; } html, body { background: #fff !important; } }`}</style>
      <p className="mx-auto mb-4 flex max-w-4xl items-center gap-2 text-sm font-semibold text-ink-muted print:hidden">
        <BadgeCheck className="size-5 text-brand" aria-hidden /> Verified: this certificate was issued by JesTech Nexus.
      </p>
      <article
        className="certificate mx-auto max-w-4xl border-4 border-ink bg-paper p-2 print:flex print:h-[186mm] print:max-w-none print:break-inside-avoid"
        aria-label={`Certificate of completion for ${c.name}`}
      >
        <div className="grid h-full w-full grid-cols-1 items-center gap-6 border border-brand px-6 py-10 sm:grid-cols-[11rem_minmax(0,1fr)] sm:px-10 print:grid-cols-[13rem_minmax(0,1fr)] print:py-8">
          {/* eslint-disable-next-line @next/next/no-img-element -- static brand medal, needed in print */}
          <img
            src="/certificate-medal.png"
            alt="JesTech Nexus medal of achievement"
            width={335}
            height={480}
            className="mx-auto h-40 w-auto sm:h-56 print:h-64"
          />
          <div className="text-center sm:text-left">
            <p className="inline-flex items-center gap-2 font-display text-lg font-bold">
              <LogoMark className="h-9 w-auto" />
              JesTech Nexus
            </p>
            <p className="eyebrow mt-6">Certificate of completion</p>
            <p className="mt-3 text-sm text-ink-muted">This certifies that</p>
            <h1 className="mt-1 text-3xl font-bold sm:text-4xl">{c.name}</h1>
            <p className="mt-3 text-ink-muted">has successfully completed</p>
            <p className="mt-1 font-display text-xl font-bold">{c.courseTitle}</p>
            {c.instructor && <p className="mt-1 text-sm text-ink-muted">Taught by {c.instructor}</p>}
            <div className="mt-8 grid gap-4 border-t border-line pt-4 text-xs text-subtle sm:grid-cols-3">
              <span>
                <span className="block font-semibold text-ink">{date}</span>
                Date issued
              </span>
              <span>
                <span className="block font-semibold text-ink">{c.code}</span>
                Verification code
              </span>
              <span>
                <span className="block font-semibold text-ink">{site.replace(/^https?:\/\//, "")}/certificates</span>
                Check it online
              </span>
            </div>
          </div>
        </div>
      </article>
      <div className="mx-auto mt-4 flex max-w-4xl flex-wrap items-center gap-3 print:hidden">
        <PrintButton />
        <ShareButtons
          url={`${site}/certificates/${c.code}`}
          title={`I completed ${c.courseTitle} on JesTech Nexus`}
          compact
        />
      </div>
      <p className="mx-auto mt-2 max-w-4xl text-xs text-subtle print:hidden">
        Tip: in the print window choose “Landscape” and turn on “Background graphics” for the orange border.
      </p>
    </>
  );
}
