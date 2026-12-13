import { Star } from "lucide-react";
import { cx } from "./ui";

/** Read-only star rating, e.g. ★★★★☆ 4.3 (12). */
export function Stars({
  value,
  count,
  size = "sm",
  className,
  dark,
}: {
  value: number | null;
  count?: number;
  size?: "sm" | "md";
  className?: string;
  dark?: boolean;
}) {
  if (!value) return null;
  const icon = size === "md" ? "size-5" : "size-3.5";
  return (
    <span className={cx("inline-flex items-center gap-1", className)}>
      <span className="sr-only">
        Rated {value.toFixed(1)} out of 5{count !== undefined ? ` by ${count} ${count === 1 ? "learner" : "learners"}` : ""}
      </span>
      <span className="inline-flex" aria-hidden>
        {[1, 2, 3, 4, 5].map((i) => (
          <Star
            key={i}
            className={cx(icon, i <= Math.round(value) ? "fill-brand text-brand" : dark ? "text-paper/30" : "text-line")}
          />
        ))}
      </span>
      <span aria-hidden className={cx("font-semibold", size === "md" ? "text-base" : "text-xs")}>
        {value.toFixed(1)}
      </span>
      {count !== undefined && (
        <span aria-hidden className={cx(size === "md" ? "text-sm" : "text-xs", dark ? "text-paper/60" : "text-subtle")}>
          ({count})
        </span>
      )}
    </span>
  );
}
