import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Globe, MapPin, MessageCircle, Users } from "lucide-react";
import { Avatar, VerifiedMark } from "@/components/avatar";
import { CourseIcon } from "@/components/brand";
import { StartConversation } from "@/components/messages";
import { ShareButtons } from "@/components/share-buttons";
import { Stars } from "@/components/stars";
import { ButtonLink, Card } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { levelLabel } from "@/lib/format";
import { getInstructorProfile } from "@/modules/accounts/queries";
import { mediaUrl } from "@/modules/media/images";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Instructor" };

export default function InstructorPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="container-page h-96 animate-pulse py-10" aria-busy />}>
      <Profile params={params} />
    </Suspense>
  );
}

async function Profile({ params }: Props) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const p = await getInstructorProfile(id);
  if (!p) notFound();
  const banner = mediaUrl(p.bannerId);
  const display = p.organisation ?? p.name;
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://jestech-nexus.vercel.app";

  return (
    <div className="container-page max-w-5xl py-8">
      <Card className="overflow-hidden">
        <div className="aspect-[4/1] bg-ink">
          {banner ? (
            // eslint-disable-next-line @next/next/no-img-element -- stored banner
            <img src={banner} alt="" className="size-full object-cover" />
          ) : (
            <div className="size-full bg-[radial-gradient(circle_at_80%_20%,var(--color-brand)_0,transparent_45%)]" aria-hidden />
          )}
        </div>
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-end">
          <Avatar name={p.name} avatarId={p.avatarId} size="xl" className="-mt-20 border-4 border-paper sm:-mt-24" />
          <div className="min-w-0 flex-1">
            <h1 className="flex items-center gap-1.5 text-2xl font-bold">
              {display} <VerifiedMark verified={p.verifiedAt} className="[&_svg]:size-6" />
            </h1>
            {p.headline && <p className="text-ink-muted">{p.headline}</p>}
            <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-subtle">
              {p.accountType === "INSTITUTION" && <span>Institution · managed by {p.name}</span>}
              {p.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-4" aria-hidden /> {p.location}
                </span>
              )}
              {p.website && (
                <a href={p.website} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 underline">
                  <Globe className="size-4" aria-hidden /> {p.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                </a>
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <span className="inline-flex items-center gap-1">
              <Users className="size-4 text-brand" aria-hidden /> {p.learners} learners
            </span>
            {p.rating && <Stars value={p.rating} count={p.ratingCount} />}
          </div>
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section>
          {p.bio && (
            <>
              <h2 className="text-lg font-bold">About</h2>
              <p className="mt-2 whitespace-pre-line text-ink-muted">{p.bio}</p>
            </>
          )}
          <h2 className="mt-6 text-lg font-bold">Courses</h2>
          {p.courses.length === 0 ? (
            <p className="mt-2 text-sm text-subtle">No published courses yet.</p>
          ) : (
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {p.courses.map((c) => (
                <li key={c.id}>
                  <Link href={`/courses/${c.slug}`} className="block h-full overflow-hidden rounded-card border border-line hover:border-ink">
                    <div className="flex aspect-video items-center justify-center bg-brand">
                      {c.bannerId ? (
                        // eslint-disable-next-line @next/next/no-img-element -- stored course banner
                        <img src={mediaUrl(c.bannerId)!} alt="" className="size-full object-cover" loading="lazy" />
                      ) : (
                        <CourseIcon name={c.icon} className="size-10 text-ink" />
                      )}
                    </div>
                    <div className="p-4">
                      <p className="text-xs text-subtle">
                        {c.category} · {levelLabel[c.level]}
                      </p>
                      <p className="mt-1 font-semibold">{c.title}</p>
                      <p className="mt-1 line-clamp-2 text-sm text-subtle">{c.summary}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <aside className="space-y-4">
          <Card className="p-5">
            <h2 className="flex items-center gap-2 font-display font-semibold">
              <MessageCircle className="size-5 text-brand" aria-hidden /> Contact
            </h2>
            <Suspense fallback={null}>
              <Contact id={p.id} name={display} />
            </Suspense>
          </Card>
          <Card className="p-5">
            <h2 className="mb-3 font-display font-semibold">Share profile</h2>
            <ShareButtons url={`${site}/instructors/${p.id}`} title={`${display} on JesTech Nexus`} compact />
          </Card>
        </aside>
      </div>
    </div>
  );
}

async function Contact({ id, name }: { id: string; name: string }) {
  const user = await getCurrentUser();
  if (user?.id === id)
    return (
      <ButtonLink href="/dashboard/profile" variant="secondary" size="sm" className="mt-3">
        Edit your profile
      </ButtonLink>
    );
  if (!user)
    return (
      <ButtonLink href={`/login?next=${encodeURIComponent(`/instructors/${id}`)}`} variant="secondary" size="sm" className="mt-3">
        Log in to send a message
      </ButtonLink>
    );
  return (
    <div className="mt-3">
      <StartConversation to={id} name={name} back={`/instructors/${id}`} />
    </div>
  );
}
