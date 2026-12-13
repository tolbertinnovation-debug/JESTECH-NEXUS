import type { Role } from "@/db/schema";

export type Action =
  | "learn" // enrol, track progress, submit, earn certificates
  | "author_courses" // create and edit your own courses, then send them for approval
  | "review_submissions"
  | "edit_content" // edit any course or library item
  | "publish_content"
  | "manage_listings" // approve experts / partners / innovation
  | "manage_inquiries"
  | "manage_users";

const grants: Record<Role, readonly Action[]> = {
  STUDENT: ["learn"],
  INSTRUCTOR: ["learn", "author_courses", "review_submissions"],
  MENTOR: ["learn", "review_submissions"],
  EDITOR: ["learn", "author_courses", "edit_content"],
  ADMIN: [
    "learn",
    "author_courses",
    "review_submissions",
    "edit_content",
    "publish_content",
    "manage_listings",
    "manage_inquiries",
    "manage_users",
  ],
};

export function can(role: Role | null | undefined, action: Action): boolean {
  return !!role && grants[role].includes(action);
}

export const roleLabels: Record<Role, string> = {
  STUDENT: "Student",
  INSTRUCTOR: "Instructor",
  MENTOR: "Mentor / lecturer",
  EDITOR: "Content editor",
  ADMIN: "Admin",
};

export const roles = ["STUDENT", "INSTRUCTOR", "MENTOR", "EDITOR", "ADMIN"] as const satisfies readonly Role[];

/** Students may message teachers and staff, but not cold-message other students. */
export function canStartConversation(senderRole: string, targetRole: string) {
  return senderRole !== "STUDENT" || targetRole !== "STUDENT";
}
