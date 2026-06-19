export type JobStatus =
  | "New"
  | "Saved"
  | "Preparing"
  | "Applied"
  | "Interview"
  | "Rejected"
  | "Offer"
  | "Closed";

export type JobCategory =
  | "Actuarial"
  | "Risk"
  | "Data"
  | "Business Analysis"
  | "Finance"
  | "Banking"
  | "Investment"
  | "Securities"
  | "Other";

export type JobSource =
  | "Company website"
  | "Government board"
  | "LinkedIn"
  | "Indeed"
  | "Manual entry"
  | "Other";

export type WorkMode = "On-site" | "Hybrid" | "Remote" | "Not provided";
export type TermLength = "4 months" | "8 months" | "Flexible" | "Not provided";

export interface Job {
  id: string;
  title: string;
  company: string;
  description: string;
  location: string;
  workMode: WorkMode;
  source: JobSource;
  sourceUrl: string;
  category: JobCategory;
  postedDate: string;
  firstSeenDate: string;
  applicationDeadline: string;
  startDate: string;
  endDate: string;
  termLength: TermLength;
  pay: string;
  matchScore: number;
  matchReasons: string[];
  concerns: string[];
  status: JobStatus;
  applicationDate: string;
  notes: string;
  isDemo?: boolean;
}

export interface Preferences {
  targetTerm: string;
  preferredDurations: TermLength[];
  minimumScore: number;
  priorityCategories: JobCategory[];
}
