import { BadgeCheck } from "lucide-react";
import { initials } from "@/lib/format";
import { mediaUrl } from "@/modules/media/images";
import { cx } from "./ui";

const sizes = { xs: "size-8 text-xs", sm: "size-10 text-sm", md: "size-14 text-base", lg: "size-24 text-2xl", xl: "size-32 text-3xl" };

/** Profile photo, or initials on black when there is none. */
export function Avatar({
  name,
  avatarId,
  size = "sm",
  className,
}: {
  name: string;
  avatarId?: string | null;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const src = mediaUrl(avatarId);
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-ink font-display font-bold text-brand",
        sizes[size],
        className,
      )}
      aria-hidden
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- small stored image, already resized
        <img src={src} alt="" className="size-full object-cover" loading="lazy" />
      ) : (
        initials(name)
      )}
    </span>
  );
}

/** Blue-check style badge for people whose identity JesTech has confirmed. */
export function VerifiedMark({ verified, className }: { verified?: Date | string | null; className?: string }) {
  if (!verified) return null;
  return (
    <span title="Identity verified by JesTech" className={cx("inline-flex", className)}>
      <BadgeCheck className="size-4 text-brand" aria-hidden />
      <span className="sr-only">Verified</span>
    </span>
  );
}
