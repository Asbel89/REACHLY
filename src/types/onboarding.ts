import type {
  Availability,
  EmploymentType,
  EnglishLevel,
  WorkAuthorization,
} from "./db";

export type OnboardingStep = 1 | 2 | 3 | 4 | 5;

export interface OnboardingFormValues {
  fullName: string;
  email: string;
  phone: string;
  whatsapp: string;
  location: string;
  eircode: string;
  experience: string;
  previousPositions: string;
  yearsOfExperience: string;
  education: string;
  skills: string;
  preferredPositions: string;
  preferredIndustries: string;
  employmentTypes: EmploymentType[];
  englishLevel: string;
  availability: string;
  workAuthorization: string;
  consent: boolean;
}

export interface ResumeInfo {
  id: string;
  fileName: string;
  fileSize: number;
  createdAt: string;
}

export interface OnboardingPayload {
  fullName: string;
  phone: string;
  whatsapp: string;
  location: string;
  eircode: string;
  experience: string;
  previousPositions: string;
  yearsOfExperience: number | null;
  education: string;
  skills: string;
  preferredPositions: string;
  preferredIndustries: string;
  employmentTypes: EmploymentType[];
  englishLevel: EnglishLevel | null;
  availability: Availability | null;
  workAuthorization: WorkAuthorization | null;
  consent: boolean;
}

export interface OnboardingInitialData {
  formValues: OnboardingFormValues;
  resume: ResumeInfo | null;
  consentActive: boolean;
  isEdit: boolean;
}
