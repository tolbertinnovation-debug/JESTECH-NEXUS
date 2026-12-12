"use client";

import { useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Star, X } from "lucide-react";
import { rateCourseAction, type RateState } from "@/modules/learning/actions";
import { Button, cx, Textarea } from "./ui";

const noopSubscribe = () => () => {};

function StarPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  const words = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];
  return (
    <fieldset>
      <legend className="sr-only">Your rating</legend>
      <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((i) => (
          <label key={i} className="cursor-pointer p-0.5" onMouseEnter={() => setHover(i)}>
            <input type="radio" name="stars" value={i} checked={value === i} onChange={() => onChange(i)} className="peer sr-only" />
            <Star
              className={cx("size-8 transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-brand", i <= shown ? "fill-brand text-brand" : "text-line")}
              aria-hidden
            />
            <span className="sr-only">
              {i} star{i > 1 ? "s" : ""}, {words[i]}
            </span>
          </label>
        ))}
        <span className="ml-2 text-sm font-semibold text-ink-muted" aria-hidden>
          {words[shown]}
        </span>
      </div>
    </fieldset>
  );
}

/** Rating form: stars plus an optional short review. */
export function RateCourseForm({
  courseId,
  initial,
  onDone,
}: {
  courseId: string;
  initial?: { stars: number; comment: string | null } | null;
  onDone?: () => void;
}) {
  const [state, action, pending] = useActionState<RateState, FormData>(rateCourseAction, {});
  const [stars, setStars] = useState(initial?.stars ?? 0);
  const done = useRef(false);
  useEffect(() => {
    if (state.ok && !done.current) {
      done.current = true;
      onDone?.();
    }
  }, [state.ok, onDone]);
  if (state.ok)
    return (
      <p role="status" className="rounded-md bg-brand-tint p-3 text-sm font-semibold">
        Thanks for your rating! It helps other learners choose. (+5 XP)
      </p>
    );
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="courseId" value={courseId} />
      <StarPicker value={stars} onChange={setStars} />
      <label className="block text-sm">
        <span className="mb-1 block font-semibold">What did you think? (optional)</span>
        <Textarea name="comment" rows={3} maxLength={1000} defaultValue={initial?.comment ?? ""} placeholder="What was most useful? What could be better?" />
      </label>
      {state.error && (
        <p role="alert" className="text-xs font-medium text-red-700">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending || stars === 0}>
        {pending ? "Saving…" : initial ? "Update rating" : "Submit rating"}
      </Button>
    </form>
  );
}

/**
 * Pop-up that asks for a rating once a learner is part-way through a course.
 * "Not now" hides it for 3 days on this device.
 */
export function RatePrompt({ courseId, courseTitle }: { courseId: string; courseTitle: string }) {
  const key = `nexus-rate-later:${courseId}`;
  const snoozed = useSyncExternalStore(
    noopSubscribe,
    () => {
      try {
        return Number(localStorage.getItem(key) ?? 0) > Date.now();
      } catch {
        return false;
      }
    },
    () => true,
  );
  const [closed, setClosed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const open = !snoozed && !closed;

  useEffect(() => {
    const d = dialog.current;
    if (open && d && !d.open) d.showModal();
  }, [open]);

  function later() {
    try {
      localStorage.setItem(key, String(Date.now() + 3 * 24 * 3600 * 1000));
    } catch {
      /* private mode: just close */
    }
    dialog.current?.close();
    setClosed(true);
  }

  if (!open) return null;
  return (
    <dialog
      ref={dialog}
      onCancel={later}
      aria-labelledby="rate-title"
      data-testid="rate-prompt"
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-card border border-line bg-paper p-0 text-ink shadow-2xl backdrop:bg-ink/60"
    >
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Quick question</p>
            <h2 id="rate-title" className="mt-1 text-lg font-bold">
              How are you finding {courseTitle}?
            </h2>
          </div>
          <button type="button" onClick={later} className="rounded-full p-1.5 hover:bg-mist" aria-label="Close">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <p className="mt-1 mb-4 text-sm text-subtle">Your rating helps other learners decide whether to enrol.</p>
        <RateCourseForm courseId={courseId} onDone={() => setTimeout(() => setClosed(true), 1800)} />
        <button type="button" onClick={later} className="mt-3 text-sm text-subtle underline">
          Not now
        </button>
      </div>
    </dialog>
  );
}
