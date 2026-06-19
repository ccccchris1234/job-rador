import type { JobCategory } from "@/types/job";

const categoryWeights: Record<JobCategory, number> = {
  Actuarial: 32,
  Risk: 29,
  Data: 27,
  "Business Analysis": 19,
  Finance: 18,
  Banking: 16,
  Investment: 17,
  Securities: 15,
  Other: 8,
};

const skillKeywords = [
  "excel",
  "python",
  "r ",
  "sql",
  "statistics",
  "statistical",
  "analytics",
  "data analysis",
  "financial analysis",
  "actuarial",
  "risk",
];

const studentKeywords = ["intern", "internship", "co-op", "coop", "student"];

export function calculateMatchScore(input: {
  title: string;
  description: string;
  category: JobCategory;
  termLength: string;
  startDate: string;
}) {
  const text = `${input.title} ${input.description}`.toLowerCase();
  let score = categoryWeights[input.category];
  const reasons: string[] = [];
  const concerns: string[] = [];

  reasons.push(`${input.category} work is relevant to your study and career targets.`);

  if (studentKeywords.some((word) => text.includes(word))) {
    score += 20;
    reasons.push("The posting is intended for an intern, co-op student, or student hire.");
  } else {
    concerns.push("Student eligibility is not clear from the information entered.");
  }

  const matchedSkills = skillKeywords.filter((word) => text.includes(word.trim())).slice(0, 4);
  if (matchedSkills.length > 0) {
    score += Math.min(18, matchedSkills.length * 5);
    reasons.push(`Relevant skills detected: ${matchedSkills.join(", ")}.`);
  }

  if (input.termLength === "4 months" || input.termLength === "8 months" || input.termLength === "Flexible") {
    score += 10;
    reasons.push(`${input.termLength} fits your current co-op availability.`);
  }

  if (input.startDate.startsWith("2027-01")) {
    score += 10;
    reasons.push("The start date aligns with Winter 2027.");
  }

  if (/3\+ years|three years|5\+ years|five years|senior|manager/i.test(text)) {
    score -= 25;
    concerns.push("The description may ask for experience above a typical student level.");
  }

  return {
    score: Math.max(0, Math.min(98, score)),
    reasons,
    concerns,
  };
}
