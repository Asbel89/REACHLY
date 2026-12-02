export type EnglishLevel = "beginner" | "elementary" | "intermediate" | "advanced" | "fluent";

export type WorkAuthorization =
  | "eu_citizen"
  | "stamp_1"
  | "stamp_1g"
  | "stamp_2"
  | "stamp_4"
  | "other";

export type Availability = "immediately" | "within_1_week" | "within_2_weeks" | "other";

export type EmploymentType = "full_time" | "part_time" | "temporary" | "contract";

export type ProfileStatus = "draft" | "submitted";

export type ApplicationStatus =
  | "pending_review"
  | "approved"
  | "submitted"
  | "viewed_confirmed"
  | "response_received"
  | "interview_scheduled"
  | "rejected"
  | "withdrawn";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  /** Random unique Ordem de Serviço (OS) number for easy location. */
  os_number: string;
  phone: string | null;
  whatsapp: string | null;
  location: string | null;
  eircode: string | null;
  english_level: EnglishLevel | null;
  work_authorization: WorkAuthorization | null;
  availability: Availability | null;
  locale: string;
  profile_status: ProfileStatus;
  created_at: string;
  updated_at: string;
}

export interface ProfessionalProfile {
  id: string;
  user_id: string;
  experience: string | null;
  previous_positions: string | null;
  years_of_experience: number | null;
  education: string | null;
  skills: string | null;
  preferred_positions: string | null;
  preferred_industries: string | null;
  employment_types: EmploymentType[];
  created_at: string;
  updated_at: string;
}

export interface Resume {
  id: string;
  user_id: string;
  file_name: string;
  storage_path: string;
  mime_type: string;
  file_size: number;
  is_current: boolean;
  created_at: string;
  updated_at: string;
}

export interface Application {
  id: string;
  user_id: string;
  company_name: string;
  job_position: string;
  job_description: string | null;
  application_method: string;
  application_email: string | null;
  application_message: string | null;
  resume_id: string | null;
  status: ApplicationStatus;
  submitted_at: string | null;
  approved_at: string | null;
  approved_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApplicationHistoryEntry {
  id: string;
  application_id: string;
  previous_status: ApplicationStatus | null;
  new_status: ApplicationStatus;
  description: string | null;
  created_by: string | null;
  created_at: string;
}

export interface ApplicationNote {
  id: string;
  application_id: string;
  author_id: string | null;
  note: string;
  created_at: string;
}

export interface Consent {
  id: string;
  user_id: string;
  consent_type: string;
  policy_version: string;
  granted_at: string;
  withdrawn_at: string | null;
  created_at: string;
}

export interface NotificationRecord {
  id: string;
  user_id: string;
  title: string;
  message: string;
  is_read: boolean;
  link: string | null;
  created_at: string;
}

export interface ResumeSummary {
  id: string;
  file_name: string;
  storage_path: string;
}

export interface ApplicationWithResume extends Application {
  resumes: ResumeSummary | null;
}

export interface ApplicationHistoryWithApplication extends ApplicationHistoryEntry {
  applications:
    | {
        id: string;
        company_name: string;
        job_position: string;
        user_id: string;
      }
    | null;
}

export interface ApplicationWithProfile extends Application {
  profiles:
    | {
        id: string;
        full_name: string;
        email: string;
      }
    | null;
  resumes: ResumeSummary | null;
}
