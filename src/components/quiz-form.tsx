"use client";

import { useActionState } from "react";
import { submitQuizAction, type QuizState } from "@/modules/learning/actions";
import { Button, cx } from "./ui";

type Q = { id: string; prompt: string; options: string[] };

export function QuizForm({ courseId, questions }: { courseId: string; questions: Q[] }) {
  const [state, action, pending] = useActionState<QuizState, FormData>(submitQuizAction, {});
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="courseId" value={courseId} />
      {questions.map((q, i) => (
        <fieldset key={q.id} className="rounded-card border border-line bg-paper p-5">
          <legend className="sr-only">Question {i + 1}</legend>
          <p className="font-display font-semibold">
            <span className="mr-2 inline-flex size-7 items-center justify-center rounded-full bg-brand text-sm text-ink">{i + 1}</span>
            {q.prompt}
          </p>
          <div className="mt-3 grid gap-2">
            {q.options.map((o, j) => (
              <label
                key={j}
                className={cx(
                  "flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-line px-3 py-2 text-sm transition-colors",
                  "hover:border-ink has-[:checked]:border-ink has-[:checked]:bg-brand-tint has-[:checked]:font-semibold",
                )}
              >
                <input type="radio" name={`q-${q.id}`} value={j} required className="size-4 accent-brand" />
                {o}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      {state.error && (
        <p role="alert" className="rounded-md bg-red-50 p-3 text-sm font-medium text-red-800">
          {state.error}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Checking…" : "Submit answers"}
      </Button>
    </form>
  );
}
