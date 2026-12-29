export type Plan = "free" | "pro" | "business";

// There's no billing. Limits exist so a hosted copy could add plans later;
// every workspace starts on Free.
export const PLANS: Record<Plan, { name: string; documentsPerMonth: number }> = {
  free: { name: "Free", documentsPerMonth: 2000 },
  pro: { name: "Pro", documentsPerMonth: 5000 },
  business: { name: "Business", documentsPerMonth: 20000 },
};
