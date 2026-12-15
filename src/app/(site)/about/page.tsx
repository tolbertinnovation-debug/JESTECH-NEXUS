import type { Metadata } from "next";
import { BookOpen, Download, Globe, Layers, Lightbulb, Users } from "lucide-react";
import { ButtonLink, Card, IconTile, PageHeader } from "@/components/ui";

export const metadata: Metadata = {
  title: "About",
  description: "JesTech Nexus: learn useful skills, get expert help and solve real problems in Liberia.",
};

const pillars = [
  { icon: BookOpen, title: "Learn skills", text: "Step-by-step courses in farming, business, AI, websites, online safety, data and design. Each one ends with a hands-on task." },
  { icon: Download, title: "Free library", text: "Books and guides you can read online, or download to use where the internet is weak." },
  { icon: Users, title: "Local experts", text: "Checked experts you can ask for help. Fill in one short form and we connect you." },
  { icon: Globe, title: "Partners", text: "Schools, NGOs, companies and communities that work with us. We only list partners who signed an agreement." },
  { icon: Lightbulb, title: "Community challenges", text: "Real problems from our communities. Share your idea and see projects others have built." },
  { icon: Layers, title: "Run with care", text: "Only trained JesTech staff can change courses, books, experts and partner details." },
];

const principles = [
  ["Local needs first", "Schools, farming, jobs and community needs come first."],
  ["Learn by doing", "Projects and real tasks, not only certificates."],
  ["Made for Liberia", "Works on cheap phones, uses little data and works offline."],
  ["Honest and checked", "Experts check content first. We show sources and dates, and never make up results."],
  ["No false partners", "We never call an organisation a partner until it signs an agreement."],
  ["Online now, in person later", "We start online and will grow into classes, workshops and learning hubs."],
];

export default function AboutPage() {
  return (
    <>
      <PageHeader
        eyebrow="Journey Empowering Solutions Through Technology"
        title="About JesTech Nexus"
        intro="One place to learn useful skills, find free books, get help from experts and work with partners to solve real problems in Liberia. Nexus is part of the JesTech family, with JesTech Academy."
      />
      <div className="container-page space-y-12 py-10">
        <section>
          <h2 className="text-2xl font-bold">What you can do here</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pillars.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Card className="h-full p-5">
                  <IconTile>
                    <Icon className="size-5" />
                  </IconTile>
                  <h3 className="mt-3 font-display font-semibold">{title}</h3>
                  <p className="mt-1 text-sm text-ink-muted">{text}</p>
                </Card>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="text-2xl font-bold">What we believe</h2>
          <ul className="mt-6 grid gap-x-8 gap-y-4 md:grid-cols-2">
            {principles.map(([t, d]) => (
              <li key={t} className="flex gap-3">
                <span className="mt-2 size-2 shrink-0 rounded-full bg-brand" aria-hidden />
                <p>
                  <strong>{t}.</strong> <span className="text-ink-muted">{d}</span>
                </p>
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-card bg-ink p-8 text-center text-paper">
          <p className="eyebrow">Our goal</p>
          <p className="mx-auto mt-3 max-w-2xl font-display text-2xl font-bold">
            Help people learn, use what they learn, get expert help and solve problems in their own communities.
          </p>
          <ButtonLink href="/register" className="mt-6">
            Sign up free
          </ButtonLink>
        </section>
      </div>
    </>
  );
}
