import { relations } from "drizzle-orm";
import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/* ---------------------------------------------------------------- enums */

export const roleEnum = pgEnum("role", ["STUDENT", "MENTOR", "EDITOR", "ADMIN", "INSTRUCTOR"]);
export const accountTypeEnum = pgEnum("account_type", ["LEARNER", "EXPERT", "INSTITUTION"]);
export const planEnum = pgEnum("plan", ["FREE", "PRO"]);
export const verificationStatusEnum = pgEnum("verification_status", ["PENDING", "APPROVED", "REJECTED"]);
export const idDocumentEnum = pgEnum("id_document", ["NATIONAL_ID", "PASSPORT"]);
export const contentStatusEnum = pgEnum("content_status", [
  "DRAFT",
  "IN_REVIEW",
  "PUBLISHED",
  "ARCHIVED",
]);
export const listingStatusEnum = pgEnum("listing_status", ["PENDING", "APPROVED", "HIDDEN"]);
export const courseLevelEnum = pgEnum("course_level", ["BEGINNER", "INTERMEDIATE", "ADVANCED"]);
export const courseFormatEnum = pgEnum("course_format", ["ONLINE", "HYBRID", "OFFLINE_GUIDE"]);
export const licenceEnum = pgEnum("licence", ["OWNED", "PERMISSION", "OPEN_LICENCE"]);
export const resourceFormatEnum = pgEnum("resource_format", ["PDF", "EPUB", "VIDEO", "AUDIO", "WEB"]);
export const submissionTypeEnum = pgEnum("submission_type", [
  "LIVE_LINK",
  "GITHUB",
  "DRIVE",
  "DESIGN",
  "SCREENSHOT",
  "FILE",
]);
export const submissionStatusEnum = pgEnum("submission_status", [
  "SUBMITTED",
  "CHANGES_REQUESTED",
  "APPROVED",
]);
export const partnerCategoryEnum = pgEnum("partner_category", [
  "EDUCATION",
  "NGO",
  "BUSINESS",
  "COMMUNITY",
  "DEVELOPMENT",
]);
export const innovationTypeEnum = pgEnum("innovation_type", ["CASE_STUDY", "PROTOTYPE"]);
export const challengeStatusEnum = pgEnum("challenge_status", ["OPEN", "CLOSED"]);
export const inquiryTypeEnum = pgEnum("inquiry_type", [
  "CONSULTATION",
  "PARTNERSHIP",
  "CONTACT",
  "SOLUTION",
]);
export const ticketStatusEnum = pgEnum("ticket_status", ["NEW", "IN_PROGRESS", "CLOSED"]);

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/* ---------------------------------------------------------- users/auth */

export const users = pgTable(
  "users",
  {
    id: id(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: roleEnum("role").notNull().default("STUDENT"),
    privateProgress: boolean("private_progress").notNull().default(false),
    accountType: accountTypeEnum("account_type").notNull().default("LEARNER"),
    organisation: text("organisation"),
    headline: text("headline"),
    bio: text("bio"),
    location: text("location"),
    website: text("website"),
    phone: text("phone"),
    avatarId: uuid("avatar_id"),
    bannerId: uuid("banner_id"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    plan: planEnum("plan").notNull().default("FREE"),
    planRequestedAt: timestamp("plan_requested_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("users_email_idx").on(t.email)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(), // sha256 of the cookie token
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/* -------------------------------------------------------------- courses */

export const courses = pgTable(
  "courses",
  {
    id: id(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    audience: text("audience").notNull(),
    category: text("category").notNull(), // Technology | Agriculture | Education | Entrepreneurship
    level: courseLevelEnum("level").notNull().default("BEGINNER"),
    format: courseFormatEnum("format").notNull().default("ONLINE"),
    icon: text("icon").notNull().default("book"),
    outcomes: text("outcomes").notNull().default(""),
    isPilot: boolean("is_pilot").notNull().default(false),
    isFeatured: boolean("is_featured").notNull().default(false),
    reviewNote: text("review_note"),
    bannerId: uuid("banner_id"),
    /** Feedback from an admin when a submitted course needs changes (shown to the instructor). */
    reviewFeedback: text("review_feedback"),
    guideResourceId: uuid("guide_resource_id"),
    status: contentStatusEnum("status").notNull().default("DRAFT"),
    ownerId: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
    reviewedBy: text("reviewed_by"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("courses_slug_idx").on(t.slug), index("courses_status_idx").on(t.status)],
);

export const courseModules = pgTable(
  "course_modules",
  {
    id: id(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    title: text("title").notNull(),
  },
  (t) => [index("modules_course_idx").on(t.courseId)],
);

export const lessons = pgTable(
  "lessons",
  {
    id: id(),
    moduleId: uuid("module_id")
      .notNull()
      .references(() => courseModules.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull().default(""),
    body: text("body").notNull().default(""), // lightweight markdown
    checklist: jsonb("checklist").$type<string[]>().notNull().default([]),
    estMinutes: integer("est_minutes").notNull().default(10),
    // Optional lesson video: a self-hosted MP4 (with poster + captions) or a YouTube link.
    videoUrl: text("video_url"),
    videoPoster: text("video_poster"),
    videoCaptions: text("video_captions"),
    videoDurationSec: integer("video_duration_sec"),
    videoSizeBytes: integer("video_size_bytes"),
    videoCredit: text("video_credit"),
  },
  (t) => [index("lessons_module_idx").on(t.moduleId)],
);

export const activities = pgTable("activities", {
  id: id(),
  courseId: uuid("course_id")
    .notNull()
    .references(() => courses.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  prompt: text("prompt").notNull(),
});

export const enrollments = pgTable(
  "enrollments",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    enrolledAt: createdAt(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [primaryKey({ columns: [t.userId, t.courseId] })],
);

export const lessonProgress = pgTable(
  "lesson_progress",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    completedAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.lessonId] })],
);

export const submissions = pgTable(
  "submissions",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    type: submissionTypeEnum("type").notNull(),
    url: text("url").notNull(),
    description: text("description").notNull(),
    status: submissionStatusEnum("status").notNull().default("SUBMITTED"),
    mentorId: uuid("mentor_id").references(() => users.id, { onDelete: "set null" }),
    feedback: text("feedback"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("submissions_user_idx").on(t.userId)],
);

export const mentorAssignments = pgTable(
  "mentor_assignments",
  {
    mentorId: uuid("mentor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.mentorId, t.studentId] })],
);

export const pointsLedger = pgTable(
  "points_ledger",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    amount: integer("amount").notNull(),
    reason: text("reason").notNull(),
    refId: text("ref_id"),
    createdAt: createdAt(),
  },
  (t) => [
    index("points_user_idx").on(t.userId),
    uniqueIndex("points_unique_reason_idx").on(t.userId, t.reason, t.refId),
  ],
);

export const userBadges = pgTable(
  "user_badges",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    badgeKey: text("badge_key").notNull(),
    awardedAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.badgeKey] })],
);

export const certificates = pgTable(
  "certificates",
  {
    id: id(),
    code: text("code").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    issuedAt: createdAt(),
  },
  (t) => [
    uniqueIndex("certificates_code_idx").on(t.code),
    uniqueIndex("certificates_user_course_idx").on(t.userId, t.courseId),
  ],
);

/** Downloadable materials (slides, handouts, PDFs) an instructor attaches to a course. */
export const courseMaterials = pgTable(
  "course_materials",
  {
    id: id(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    fileUrl: text("file_url").notNull(),
    format: text("format").notNull(),
    sizeBytes: integer("size_bytes"),
    createdAt: createdAt(),
  },
  (t) => [index("materials_course_idx").on(t.courseId)],
);

/** End-of-course quiz. Options are stored as an array; `answer` is the index of the correct one. */
export const quizQuestions = pgTable(
  "quiz_questions",
  {
    id: id(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    prompt: text("prompt").notNull(),
    options: jsonb("options").$type<string[]>().notNull(),
    answer: integer("answer").notNull(),
    explanation: text("explanation").notNull().default(""),
  },
  (t) => [index("quiz_course_idx").on(t.courseId)],
);

export const quizAttempts = pgTable(
  "quiz_attempts",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    answers: jsonb("answers").$type<number[]>().notNull(),
    score: integer("score").notNull(),
    total: integer("total").notNull(),
    passed: boolean("passed").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("attempts_user_course_idx").on(t.userId, t.courseId)],
);

export const courseRatings = pgTable(
  "course_ratings",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    stars: integer("stars").notNull(),
    comment: text("comment"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.courseId] }), index("ratings_course_idx").on(t.courseId)],
);

/* --------------------------------------------------------------- media */

/**
 * Images stored in Postgres (avatars, banners, partner logos, ID documents). They are resized in the
 * browser before upload, so rows stay small. Private rows (ID documents) are never served publicly.
 */
export const media = pgTable(
  "media",
  {
    id: id(),
    ownerId: uuid("owner_id").references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // avatar | banner | course-banner | logo | id-front | id-back | id-selfie
    contentType: text("content_type").notNull(),
    data: bytea("data").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    isPrivate: boolean("is_private").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("media_owner_idx").on(t.ownerId)],
);

export const verificationRequests = pgTable(
  "verification_requests",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    documentType: idDocumentEnum("document_type").notNull(),
    legalName: text("legal_name").notNull(),
    country: text("country").notNull(),
    frontId: uuid("front_id"),
    backId: uuid("back_id"),
    selfieId: uuid("selfie_id"),
    status: verificationStatusEnum("status").notNull().default("PENDING"),
    reviewerNote: text("reviewer_note"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("verification_user_idx").on(t.userId), index("verification_status_idx").on(t.status)],
);

/* ------------------------------------------------ messages and alerts */

/** One conversation per pair of people. userA is always the smaller id, so a pair has exactly one row. */
export const conversations = pgTable(
  "conversations",
  {
    id: id(),
    userA: uuid("user_a")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    userB: uuid("user_b")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }).notNull().defaultNow(),
    aReadAt: timestamp("a_read_at", { withTimezone: true }),
    bReadAt: timestamp("b_read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("conversations_pair_idx").on(t.userA, t.userB),
    index("conversations_b_idx").on(t.userB),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: id(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("messages_conversation_idx").on(t.conversationId, t.createdAt)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    body: text("body"),
    href: text("href"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)],
);

/* -------------------------------------------------------------- library */

export const resources = pgTable(
  "resources",
  {
    id: id(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    subject: text("subject").notNull(),
    kind: text("kind").notNull().default("Guide"), // Guide | Teaching materials | Workbook ...
    audiences: jsonb("audiences").$type<string[]>().notNull().default([]),
    format: resourceFormatEnum("format").notNull(),
    language: text("language").notNull().default("English"),
    source: text("source").notNull(),
    publishedOn: text("published_on"), // free text: "2026", "March 2026", or null = unknown
    licence: licenceEnum("licence").notNull(),
    licenceNote: text("licence_note").notNull(),
    fileUrl: text("file_url"),
    sizeBytes: integer("size_bytes"),
    readOnlineUrl: text("read_online_url"),
    downloadable: boolean("downloadable").notNull().default(true),
    reviewedBy: text("reviewed_by"),
    status: contentStatusEnum("status").notNull().default("DRAFT"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("resources_slug_idx").on(t.slug), index("resources_status_idx").on(t.status)],
);

export const savedItems = pgTable(
  "saved_items",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    resourceId: uuid("resource_id")
      .notNull()
      .references(() => resources.id, { onDelete: "cascade" }),
    savedAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.resourceId] })],
);

/* ------------------------------------------------- experts and partners */

export const experts = pgTable(
  "experts",
  {
    id: id(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    title: text("title").notNull(),
    bio: text("bio").notNull(),
    photoId: uuid("photo_id"),
    area: text("area").notNull(), // filter group: Software and IT | Agriculture | Data ...
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    consentAt: timestamp("consent_at", { withTimezone: true }),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    status: listingStatusEnum("status").notNull().default("PENDING"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("experts_slug_idx").on(t.slug)],
);

export const partners = pgTable("partners", {
  id: id(),
  name: text("name").notNull(),
  category: partnerCategoryEnum("category").notNull(),
  collaborationArea: text("collaboration_area").notNull(),
  description: text("description").notNull().default(""),
  logoUrl: text("logo_url"),
  website: text("website"),
  agreementRef: text("agreement_ref"),
  agreementDate: timestamp("agreement_date", { withTimezone: true }),
  status: listingStatusEnum("status").notNull().default("PENDING"),
  createdAt: createdAt(),
});

/* ----------------------------------------------------------- innovation */

export const challenges = pgTable(
  "challenges",
  {
    id: id(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    context: text("context").notNull(),
    goals: text("goals").notNull(),
    community: text("community"),
    imageId: uuid("image_id"),
    status: challengeStatusEnum("status").notNull().default("OPEN"),
    published: boolean("published").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("challenges_slug_idx").on(t.slug)],
);

export const innovationItems = pgTable("innovation_items", {
  id: id(),
  type: innovationTypeEnum("type").notNull(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  sources: jsonb("sources").$type<string[]>().notNull().default([]),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  published: boolean("published").notNull().default(false),
  createdAt: createdAt(),
});

/* ------------------------------------------------ inquiries and reports */

export const inquiries = pgTable(
  "inquiries",
  {
    id: id(),
    type: inquiryTypeEnum("type").notNull(),
    name: text("name").notNull(),
    contact: text("contact").notNull(),
    organisation: text("organisation"),
    subject: text("subject").notNull(),
    message: text("message").notNull(),
    expertId: uuid("expert_id").references(() => experts.id, { onDelete: "set null" }),
    challengeId: uuid("challenge_id").references(() => challenges.id, { onDelete: "set null" }),
    status: ticketStatusEnum("status").notNull().default("NEW"),
    notes: text("notes"),
    createdAt: createdAt(),
  },
  (t) => [index("inquiries_status_idx").on(t.status)],
);

export const issueReports = pgTable("issue_reports", {
  id: id(),
  page: text("page").notNull(),
  message: text("message").notNull(),
  contact: text("contact"),
  status: ticketStatusEnum("status").notNull().default("NEW"),
  createdAt: createdAt(),
});

/** Daily count of "Ask Grandpa" questions per learner (rate limiting). Question text is not stored. */
export const assistantUsage = pgTable(
  "assistant_usage",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    day: text("day").notNull(), // YYYY-MM-DD (UTC)
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

/** Small key/value store for app-wide state, e.g. pausing Ask Grandpa when the provider's allowance runs out. */
export const appState = pgTable("app_state", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: updatedAt(),
});

export const auditLog = pgTable("audit_log", {
  id: id(),
  actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: text("entity_id"),
  detail: jsonb("detail"),
  createdAt: createdAt(),
});

/* ------------------------------------------------------------ relations */

export const coursesRelations = relations(courses, ({ many }) => ({
  modules: many(courseModules),
  activities: many(activities),
}));
export const modulesRelations = relations(courseModules, ({ one, many }) => ({
  course: one(courses, { fields: [courseModules.courseId], references: [courses.id] }),
  lessons: many(lessons),
}));
export const lessonsRelations = relations(lessons, ({ one }) => ({
  module: one(courseModules, { fields: [lessons.moduleId], references: [courseModules.id] }),
}));
export const activitiesRelations = relations(activities, ({ one }) => ({
  course: one(courses, { fields: [activities.courseId], references: [courses.id] }),
}));

export type User = typeof users.$inferSelect;
export type Role = (typeof roleEnum.enumValues)[number];
export type Course = typeof courses.$inferSelect;
export type Resource = typeof resources.$inferSelect;
export type Expert = typeof experts.$inferSelect;
export type Partner = typeof partners.$inferSelect;
export type AccountType = (typeof accountTypeEnum.enumValues)[number];
export type QuizQuestion = typeof quizQuestions.$inferSelect;
