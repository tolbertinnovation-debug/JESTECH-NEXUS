/** Shared rules for images stored in the database. Safe to import from client and server. */

export const IMAGE_KINDS = {
  avatar: { maxWidth: 512, maxHeight: 512, private: false, label: "Profile photo" },
  banner: { maxWidth: 1584, maxHeight: 396, private: false, label: "Banner" },
  "course-banner": { maxWidth: 1600, maxHeight: 900, private: false, label: "Course banner" },
  logo: { maxWidth: 600, maxHeight: 600, private: false, label: "Logo" },
  photo: { maxWidth: 600, maxHeight: 600, private: false, label: "Photo" },
  cover: { maxWidth: 1600, maxHeight: 900, private: false, label: "Cover image" },
  "id-front": { maxWidth: 1800, maxHeight: 1800, private: true, label: "ID (front)" },
  "id-back": { maxWidth: 1800, maxHeight: 1800, private: true, label: "ID (back)" },
  "id-selfie": { maxWidth: 1200, maxHeight: 1200, private: true, label: "Passport-size photo" },
} as const;

export type ImageKind = keyof typeof IMAGE_KINDS;

/** Largest file accepted after the browser has resized it. */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
/** Largest original photo a person may pick (it is resized before upload). */
export const MAX_SOURCE_IMAGE_BYTES = 15 * 1024 * 1024;

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export function isImageKind(v: unknown): v is ImageKind {
  return typeof v === "string" && Object.hasOwn(IMAGE_KINDS, v);
}

/** Check the first bytes really are a JPEG, PNG or WebP, whatever the browser claimed. */
export function sniffImage(head: Uint8Array): (typeof IMAGE_TYPES)[number] | null {
  if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "image/jpeg";
  if (head.length >= 8 && head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47) return "image/png";
  if (
    head.length >= 12 &&
    String.fromCharCode(...head.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...head.slice(8, 12)) === "WEBP"
  )
    return "image/webp";
  return null;
}

export const mediaUrl = (id: string | null | undefined) => (id ? `/media/${id}` : null);
