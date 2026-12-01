export const POLICY_VERSION = "1.0";
export const RESUME_BUCKET = "resumes";
export const MAX_RESUME_BYTES = 5 * 1024 * 1024;
export const CONSENT_TYPE_DATA_PROCESSING = "data_processing_and_cv_sharing";

export const APPLICATION_STATUSES = [
  "pending_review",
  "approved",
  "submitted",
  "viewed_confirmed",
  "response_received",
  "interview_scheduled",
  "rejected",
  "withdrawn",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const SUBMITTED_STATUSES: ApplicationStatus[] = [
  "submitted",
  "viewed_confirmed",
  "response_received",
  "interview_scheduled",
  "rejected",
];

export const REQUIRES_SUBMISSION_DATE: ApplicationStatus[] = [
  "submitted",
  "viewed_confirmed",
  "response_received",
  "interview_scheduled",
];

export const RESPONSE_STATUSES: ApplicationStatus[] = [
  "response_received",
  "interview_scheduled",
];

export const STATUS_TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  pending_review: ["approved", "rejected", "withdrawn"],
  approved: ["submitted", "rejected", "withdrawn"],
  submitted: ["viewed_confirmed", "response_received", "interview_scheduled", "rejected", "withdrawn"],
  viewed_confirmed: ["response_received", "interview_scheduled", "rejected", "withdrawn"],
  response_received: ["interview_scheduled", "rejected", "withdrawn"],
  interview_scheduled: ["rejected", "withdrawn"],
  rejected: [],
  withdrawn: [],
};

export const WITHDRAWABLE_STATUSES: ApplicationStatus[] = ["pending_review", "approved"];

export const STATUS_STYLES: Record<ApplicationStatus, string> = {
  pending_review: "bg-amber-50 text-amber-800 ring-amber-200",
  approved: "bg-blue-50 text-blue-700 ring-blue-200",
  submitted: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  viewed_confirmed: "bg-cyan-50 text-cyan-800 ring-cyan-200",
  response_received: "bg-violet-50 text-violet-700 ring-violet-200",
  interview_scheduled: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  rejected: "bg-rose-50 text-rose-700 ring-rose-200",
  withdrawn: "bg-slate-100 text-slate-600 ring-slate-200",
};

export const STATUS_DOTS: Record<ApplicationStatus, string> = {
  pending_review: "bg-amber-500",
  approved: "bg-blue-500",
  submitted: "bg-indigo-500",
  viewed_confirmed: "bg-cyan-500",
  response_received: "bg-violet-500",
  interview_scheduled: "bg-emerald-500",
  rejected: "bg-rose-500",
  withdrawn: "bg-slate-400",
};

export const EMPLOYMENT_TYPES = [
  { value: "full_time", labelKey: "options.employment.full_time" },
  { value: "part_time", labelKey: "options.employment.part_time" },
  { value: "temporary", labelKey: "options.employment.temporary" },
  { value: "contract", labelKey: "options.employment.contract" },
] as const;

export const ENGLISH_LEVELS = [
  { value: "beginner", labelKey: "options.english.beginner" },
  { value: "elementary", labelKey: "options.english.elementary" },
  { value: "intermediate", labelKey: "options.english.intermediate" },
  { value: "advanced", labelKey: "options.english.advanced" },
  { value: "fluent", labelKey: "options.english.fluent" },
] as const;

export const AVAILABILITY_OPTIONS = [
  { value: "immediately", labelKey: "options.availability.immediately" },
  { value: "within_1_week", labelKey: "options.availability.within_1_week" },
  { value: "within_2_weeks", labelKey: "options.availability.within_2_weeks" },
  { value: "other", labelKey: "options.availability.other" },
] as const;

export const WORK_AUTHORIZATIONS = [
  { value: "eu_citizen", labelKey: "options.workAuthorization.eu_citizen" },
  { value: "stamp_1", labelKey: "options.workAuthorization.stamp_1" },
  { value: "stamp_1g", labelKey: "options.workAuthorization.stamp_1g" },
  { value: "stamp_2", labelKey: "options.workAuthorization.stamp_2" },
  { value: "stamp_4", labelKey: "options.workAuthorization.stamp_4" },
  { value: "other", labelKey: "options.workAuthorization.other" },
] as const;

export const APPLICATION_METHOD_SUGGESTIONS = [
  "Email",
  "Company website",
  "Recruiter",
  "LinkedIn",
  "In person",
] as const;

export function isApplicationStatus(value: unknown): value is ApplicationStatus {
  return typeof value === "string" && (APPLICATION_STATUSES as readonly string[]).includes(value);
}

export function canTransition(from: ApplicationStatus, to: ApplicationStatus): boolean {
  return STATUS_TRANSITIONS[from].includes(to);
}

export function isSubmittedStatus(status: ApplicationStatus): boolean {
  return SUBMITTED_STATUSES.includes(status);
}

export function requiresSubmissionDate(status: ApplicationStatus): boolean {
  return REQUIRES_SUBMISSION_DATE.includes(status);
}
