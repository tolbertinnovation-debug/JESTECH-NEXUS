import { describe, expect, it } from "vitest";
import { can, canStartConversation } from "@/lib/rbac";
import { slugify, timeAgo } from "@/lib/format";
import { courseLimit } from "@/lib/plans";
import { currentStreak, levelFor, LEVELS, quizPassed } from "@/modules/learning/levels";
import { sniffImage } from "@/modules/media/images";
import { quizSeeds } from "@/db/content/quizzes";

describe("instructor role", () => {
  it("can author its own courses but not run the site", () => {
    expect(can("INSTRUCTOR", "author_courses")).toBe(true);
    expect(can("INSTRUCTOR", "review_submissions")).toBe(true);
    expect(can("INSTRUCTOR", "edit_content")).toBe(false);
    expect(can("INSTRUCTOR", "publish_content")).toBe(false);
    expect(can("INSTRUCTOR", "manage_users")).toBe(false);
    expect(can("STUDENT", "author_courses")).toBe(false);
  });

  it("stops students cold-messaging other students", () => {
    expect(canStartConversation("STUDENT", "STUDENT")).toBe(false);
    expect(canStartConversation("STUDENT", "INSTRUCTOR")).toBe(true);
    expect(canStartConversation("INSTRUCTOR", "STUDENT")).toBe(true);
    expect(canStartConversation("ADMIN", "STUDENT")).toBe(true);
  });
});

describe("plans", () => {
  it("limits free accounts and not pro", () => {
    expect(courseLimit("FREE")).toBe(2);
    expect(courseLimit("PRO")).toBe(Infinity);
  });
});

describe("levels and streaks", () => {
  it("maps XP to levels", () => {
    expect(levelFor(0)).toMatchObject({ level: 1, title: "Newcomer", toNext: 50, pct: 0 });
    expect(levelFor(75)).toMatchObject({ level: 2, title: "Explorer", nextXp: 150, pct: 25 });
    const top = levelFor(99999);
    expect(top.level).toBe(LEVELS.length);
    expect(top).toMatchObject({ nextXp: null, toNext: 0, pct: 100 });
  });

  it("counts consecutive active days", () => {
    const today = new Date("2026-05-10T15:00:00Z");
    expect(currentStreak([], today)).toBe(0);
    expect(currentStreak(["2026-05-10", "2026-05-09", "2026-05-08"], today)).toBe(3);
    // Not active yet today, but yesterday's streak still counts.
    expect(currentStreak(["2026-05-09", "2026-05-08"], today)).toBe(2);
    expect(currentStreak(["2026-05-10", "2026-05-08"], today)).toBe(1);
  });

  it("passes quizzes at 70%", () => {
    expect(quizPassed(7, 10)).toBe(true);
    expect(quizPassed(6, 10)).toBe(false);
    expect(quizPassed(0, 0)).toBe(false);
  });
});

describe("format helpers", () => {
  it("makes web addresses from titles", () => {
    expect(slugify("Grow Cassava: A Field Guide!")).toBe("grow-cassava-a-field-guide");
    expect(slugify("Café Société")).toBe("cafe-societe");
    expect(slugify("!!!")).toBe("item");
    expect(slugify("a".repeat(80)).length).toBe(60);
  });

  it("describes how long ago", () => {
    const now = new Date("2026-05-10T12:00:00Z");
    expect(timeAgo(new Date("2026-05-10T11:59:30Z"), now)).toBe("just now");
    expect(timeAgo(new Date("2026-05-10T11:15:00Z"), now)).toBe("45m ago");
    expect(timeAgo(new Date("2026-05-10T09:00:00Z"), now)).toBe("3h ago");
    expect(timeAgo(new Date("2026-05-08T12:00:00Z"), now)).toBe("2d ago");
  });
});

describe("image uploads", () => {
  it("recognises real images by their bytes, not their name", () => {
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(sniffImage(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(sniffImage(new Uint8Array([0x25, 0x50, 0x44, 0x46]))).toBeNull();
  });
});

describe("seeded quizzes", () => {
  it("have valid answers", () => {
    for (const [slug, qs] of Object.entries(quizSeeds)) {
      expect(qs.length, slug).toBeGreaterThanOrEqual(5);
      for (const q of qs) {
        expect(q.options.length).toBeGreaterThanOrEqual(2);
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.answer).toBeLessThan(q.options.length);
        expect(q.explanation.length).toBeGreaterThan(0);
      }
    }
  });
});
