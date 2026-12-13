import "server-only";
import { and, avg, count, desc, eq, inArray, ne } from "drizzle-orm";
import { db } from "@/db";
import { courseRatings, courses, enrollments, users, verificationRequests } from "@/db/schema";

export async function getAccount(userId: string) {
  const [u] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      accountType: users.accountType,
      organisation: users.organisation,
      headline: users.headline,
      bio: users.bio,
      location: users.location,
      website: users.website,
      phone: users.phone,
      avatarId: users.avatarId,
      bannerId: users.bannerId,
      verifiedAt: users.verifiedAt,
      plan: users.plan,
      planRequestedAt: users.planRequestedAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, userId));
  return u ?? null;
}

export async function latestVerification(userId: string) {
  const [v] = await db
    .select()
    .from(verificationRequests)
    .where(eq(verificationRequests.userId, userId))
    .orderBy(desc(verificationRequests.createdAt))
    .limit(1);
  return v ?? null;
}

/** Public profile of someone who teaches. Students have no public page. */
export async function getInstructorProfile(id: string) {
  const [u] = await db
    .select({
      id: users.id,
      name: users.name,
      role: users.role,
      accountType: users.accountType,
      organisation: users.organisation,
      headline: users.headline,
      bio: users.bio,
      location: users.location,
      website: users.website,
      avatarId: users.avatarId,
      bannerId: users.bannerId,
      verifiedAt: users.verifiedAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(and(eq(users.id, id), ne(users.role, "STUDENT")));
  if (!u) return null;
  const list = await db
    .select({
      id: courses.id,
      slug: courses.slug,
      title: courses.title,
      summary: courses.summary,
      category: courses.category,
      level: courses.level,
      icon: courses.icon,
      bannerId: courses.bannerId,
    })
    .from(courses)
    .where(and(eq(courses.ownerId, id), eq(courses.status, "PUBLISHED")))
    .orderBy(desc(courses.publishedAt));
  const ids = list.map((c) => c.id);
  const [[learners], [rating]] = ids.length
    ? await Promise.all([
        db.select({ n: count() }).from(enrollments).where(inArray(enrollments.courseId, ids)),
        db
          .select({ avg: avg(courseRatings.stars), n: count() })
          .from(courseRatings)
          .where(inArray(courseRatings.courseId, ids)),
      ])
    : [[{ n: 0 }], [{ avg: null, n: 0 }]];
  return {
    ...u,
    courses: list,
    learners: learners?.n ?? 0,
    rating: rating?.avg ? Number(rating.avg) : null,
    ratingCount: rating?.n ?? 0,
  };
}

/** People who teach published courses, verified first. */
export async function listInstructors() {
  return db
    .select({
      id: users.id,
      name: users.name,
      organisation: users.organisation,
      accountType: users.accountType,
      headline: users.headline,
      avatarId: users.avatarId,
      verifiedAt: users.verifiedAt,
      plan: users.plan,
      courseCount: count(courses.id),
    })
    .from(users)
    .innerJoin(courses, and(eq(courses.ownerId, users.id), eq(courses.status, "PUBLISHED")))
    .where(inArray(users.role, ["INSTRUCTOR", "MENTOR", "EDITOR", "ADMIN"]))
    .groupBy(users.id)
    .orderBy(desc(users.plan), desc(users.verifiedAt), users.name);
}
