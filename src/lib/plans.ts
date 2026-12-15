/** Plans for people who teach on Nexus. Learning is always free. Prices are placeholders until payments launch. */
export const PLANS = {
  FREE: {
    name: "Free",
    price: "$0",
    period: "",
    courseLimit: 2,
    blurb: "For experts trying Nexus",
    features: ["Public instructor profile", "Up to 2 courses", "Course materials and quizzes", "Messages with your learners"],
  },
  PRO: {
    name: "Pro",
    price: "$5",
    period: "/month",
    courseLimit: Infinity,
    blurb: "For active instructors",
    features: ["Unlimited courses", "Your courses checked first", "Shown first on the teachers list", "Everything in Free"],
  },
} as const;

export const INSTITUTION_PLAN = {
  name: "Institution",
  price: "Let's talk",
  blurb: "Schools, NGOs and companies",
  features: ["Unlimited courses for your team", "Your logo on every course", "Learner progress reports", "Help getting started"],
};

export type PlanKey = keyof typeof PLANS;

/** Admins and editors have no limit; instructors are limited by plan. Institutions get Pro once agreed. */
export function courseLimit(plan: PlanKey): number {
  return PLANS[plan].courseLimit;
}
