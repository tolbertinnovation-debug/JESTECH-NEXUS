import type { Metadata } from "next";
import { Suspense } from "react";
import { Medal, Trophy } from "lucide-react";
import { Avatar, VerifiedMark } from "@/components/avatar";
import { Chip, cx, PageHeader } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { levelFor } from "@/modules/learning/levels";
import { getLeaderboard } from "@/modules/learning/queries";

export const metadata: Metadata = { title: "Leaderboard", description: "Top learners on JesTech Nexus this week and all time." };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function LeaderboardPage(props: Props) {
  return (
    <>
      <PageHeader
        eyebrow="Learn together"
        title="Leaderboard"
        intro="Earn XP for every lesson, quiz, project and review. Learners who chose private progress mode are not shown."
      />
      <div className="container-page max-w-3xl py-8">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-card bg-mist" aria-busy />}>
          <Board {...props} />
        </Suspense>
      </div>
    </>
  );
}

const medalColour = ["text-brand", "text-ink-muted", "text-brand-ink"];

async function Board({ searchParams }: Props) {
  const period = (await searchParams).period === "all" ? "all" : "week";
  const [rows, me] = await Promise.all([getLeaderboard(50, period === "week" ? 7 : undefined), getCurrentUser()]);
  return (
    <>
      <div className="mb-4 flex gap-2">
        <Chip href="/leaderboard" active={period === "week"}>
          This week
        </Chip>
        <Chip href="/leaderboard?period=all" active={period === "all"}>
          All time
        </Chip>
      </div>
      {rows.length === 0 ? (
        <p className="rounded-card border border-line p-8 text-center text-subtle">
          <Trophy className="mx-auto mb-2 size-8 text-brand" aria-hidden />
          No XP earned {period === "week" ? "this week" : "yet"}. Complete a lesson to take the top spot!
        </p>
      ) : (
        <ol className="divide-y divide-line overflow-hidden rounded-card border border-line">
          {rows.map((r, i) => {
            const mine = r.id === me?.id;
            const lvl = levelFor(r.points);
            return (
              <li key={r.id} className={cx("flex items-center gap-3 px-4 py-3", mine && "bg-brand-tint")}>
                <span className="w-7 text-center font-display font-bold text-subtle">
                  {i < 3 ? <Medal className={cx("mx-auto size-6", medalColour[i])} aria-label={`Rank ${i + 1}`} /> : i + 1}
                </span>
                <Avatar name={r.name} avatarId={r.avatarId} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1 font-semibold">
                    <span className="truncate">{mine ? "You" : r.name}</span>
                    <VerifiedMark verified={r.verifiedAt} />
                  </span>
                  {period === "all" && (
                    <span className="block text-xs text-subtle">
                      Level {lvl.level} · {lvl.title}
                    </span>
                  )}
                </span>
                <span className="font-display font-bold">{r.points} XP</span>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
