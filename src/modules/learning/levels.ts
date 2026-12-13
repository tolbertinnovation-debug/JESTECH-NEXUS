/** XP levels. Shared by server and client (no imports). Inspired by game-style learning sites. */

export const POINTS = {
  lesson: 10,
  submission: 20,
  approved: 50,
  quizPass: 30,
  quizPerfect: 20, // extra, for every answer right on the first passing try
  rating: 5,
  certificate: 100,
} as const;

export const LEVELS = [
  { xp: 0, title: "Newcomer" },
  { xp: 50, title: "Explorer" },
  { xp: 150, title: "Learner" },
  { xp: 300, title: "Builder" },
  { xp: 500, title: "Achiever" },
  { xp: 800, title: "Specialist" },
  { xp: 1200, title: "Expert" },
  { xp: 1700, title: "Mentor" },
  { xp: 2500, title: "Master" },
  { xp: 3500, title: "Legend" },
] as const;

/** Level number (1-based), title and progress to the next level. */
export function levelFor(xp: number) {
  let i = 0;
  while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1]!.xp) i++;
  const here = LEVELS[i]!;
  const next = LEVELS[i + 1];
  const pct = next ? Math.round(((xp - here.xp) / (next.xp - here.xp)) * 100) : 100;
  return { level: i + 1, title: here.title, xp, nextXp: next?.xp ?? null, toNext: next ? next.xp - xp : 0, pct };
}

export const BADGES = {
  "first-lesson": { name: "First lesson", description: "Complete your first lesson", tier: "bronze" },
  "quick-starter": { name: "Quick starter", description: "Complete 3 lessons", tier: "bronze" },
  "project-submitted": { name: "Project submitted", description: "Submit your first project", tier: "silver" },
  "course-complete": { name: "Course complete", description: "Earn your first certificate", tier: "gold" },
  "quiz-ace": { name: "Quiz ace", description: "Get every answer right in a course quiz", tier: "silver" },
  "streak-3": { name: "On a roll", description: "Learn on 3 days in a row", tier: "bronze" },
  "course-critic": { name: "Helpful reviewer", description: "Rate a course you're taking", tier: "bronze" },
  "three-courses": { name: "Triple champion", description: "Earn 3 certificates", tier: "gold" },
} as const;
export type BadgeKey = keyof typeof BADGES;

/** Longest run of consecutive days (UTC) ending today or yesterday. Input: ISO dates "YYYY-MM-DD", any order. */
export function currentStreak(days: string[], today = new Date()): number {
  const set = new Set(days);
  const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const key = () => d.toISOString().slice(0, 10);
  if (!set.has(key())) d.setUTCDate(d.getUTCDate() - 1); // today not done yet: streak can still continue
  let n = 0;
  while (set.has(key())) {
    n++;
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return n;
}

export const QUIZ_PASS_PERCENT = 70;
export const quizPassed = (score: number, total: number) => total > 0 && score * 100 >= total * QUIZ_PASS_PERCENT;
