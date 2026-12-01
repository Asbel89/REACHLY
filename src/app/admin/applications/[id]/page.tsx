import {
  ArrowLeft,
  Building2,
  FileText,
  StickyNote,
  UserRound,
} from "lucide-react";
import Link from "next/link";

import {
  InternalNoteForm,
  UpdateStatusForm,
} from "@/components/admin/application-forms";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { DetailItem, DetailList } from "@/components/ui/detail-list";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { requireAdmin } from "@/lib/auth";
import {
  STATUS_DOTS,
  STATUS_TRANSITIONS,
  type ApplicationStatus,
} from "@/lib/constants";
import { formatDate, formatDateTime } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import type {
  Application,
  ApplicationHistoryEntry,
  ResumeSummary,
} from "@/types/db";

interface AdminApplicationDetail extends Application {
  profiles:
    | {
        id: string;
        full_name: string;
        email: string;
        phone: string | null;
        location: string | null;
        english_level: string | null;
        work_authorization: string | null;
        availability: string | null;
        profile_status: string;
      }
    | null;
  resumes: ResumeSummary | null;
}

interface NoteWithAuthor {
  id: string;
  note: string;
  created_at: string;
  author: { full_name: string } | null;
}

export default async function AdminApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { t, locale } = await getI18n();
  const { id } = await params;
  const supabase = await createClient();

  const { data } = await supabase
    .from("applications")
    .select(
      "*, profiles:user_id(id, full_name, email, phone, location, english_level, work_authorization, availability, profile_status), resumes:resume_id(id, file_name, storage_path)",
    )
    .eq("id", id)
    .maybeSingle();

  if (!data) {
    return (
      <div className="animate-fade-in">
        <Link
          href="/admin/applications"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-navy-900"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          {t("admin.backToApplications")}
        </Link>
        <div className="mt-6">
          <EmptyState
            icon={Building2}
            title={t("admin.noApplicationsTitle")}
            description={t("admin.noApplicationsBody")}
            action={
              <Link
                href="/admin/applications"
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                {t("admin.backToApplications")}
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const application = data as unknown as AdminApplicationDetail;
  const status = application.status as ApplicationStatus;
  const transitions = STATUS_TRANSITIONS[status] ?? [];

  const [historyResult, notesResult] = await Promise.all([
    supabase
      .from("application_history")
      .select("*")
      .eq("application_id", application.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("application_notes")
      .select("id, note, created_at, author:author_id(full_name)")
      .eq("application_id", application.id)
      .order("created_at", { ascending: false }),
  ]);

  const history = (historyResult.data ?? []) as ApplicationHistoryEntry[];
  const notes = (notesResult.data ?? []) as unknown as NoteWithAuthor[];

  return (
    <div className="animate-fade-in">
      <Link
        href="/admin/applications"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-navy-900"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        {t("admin.backToApplications")}
      </Link>

      <PageHeader
        className="mt-4"
        eyebrow={t("admin.role")}
        title={application.company_name}
        description={application.job_position}
        actions={
          <>
            <StatusBadge status={status} label={t(`statuses.${status}`)} />
            {application.profiles && (
              <Link
                href={`/admin/candidates/${application.profiles.id}`}
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                <UserRound className="size-3.5" aria-hidden />
                {t("admin.viewCandidate")}
              </Link>
            )}
          </>
        }
      />

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader title={t("admin.applicationDetails")} />
            <CardContent>
              <DetailList>
                <DetailItem
                  label={t("admin.company")}
                  value={application.company_name}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("admin.position")}
                  value={application.job_position}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("admin.method")}
                  value={application.application_method}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("admin.applicationEmail")}
                  value={application.application_email}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("admin.registeredOn")}
                  value={formatDate(application.created_at, locale)}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("admin.submittedOn")}
                  value={
                    application.submitted_at
                      ? formatDate(application.submitted_at, locale)
                      : t("applications.notSubmitted")
                  }
                  notProvided={t("applications.notSubmitted")}
                />
                <DetailItem
                  label={t("admin.currentStatus")}
                  value={
                    <StatusBadge status={status} label={t(`statuses.${status}`)} />
                  }
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("admin.updatedOn")}
                  value={formatDateTime(application.updated_at, locale)}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("admin.description")}
                  value={application.job_description}
                  wide
                  notProvided={t("applications.noDescription")}
                />
                <DetailItem
                  label={t("admin.message")}
                  value={application.application_message}
                  wide
                  notProvided={t("applications.noMessage")}
                />
              </DetailList>
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              title={t("admin.manageStatus")}
              description={t("admin.statusHistoryHint")}
            />
            <CardContent>
              <UpdateStatusForm
                applicationId={application.id}
                currentStatus={status}
                transitions={transitions}
                submittedAt={application.submitted_at}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              title={t("admin.history")}
              action={
                <Badge variant="outline">
                  {history.length.toString().padStart(2, "0")}
                </Badge>
              }
            />
            <CardContent>
              {history.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title={t("admin.noHistory")}
                  description={t("admin.statusHistoryHint")}
                />
              ) : (
                <ol className="relative space-y-5">
                  {history.map((entry, index) => {
                    const newStatus = entry.new_status as ApplicationStatus;
                    const previousStatus =
                      entry.previous_status as ApplicationStatus | null;
                    return (
                      <li key={entry.id} className="relative flex gap-3">
                        {index < history.length - 1 && (
                          <span
                            className="absolute left-[5px] top-4 h-[calc(100%+10px)] w-px bg-slate-200"
                            aria-hidden
                          />
                        )}
                        <span
                          className={`relative mt-1.5 size-2.5 shrink-0 rounded-full ring-4 ring-white ${
                            STATUS_DOTS[newStatus] ?? "bg-slate-300"
                          }`}
                          aria-hidden
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {previousStatus && (
                              <>
                                <StatusBadge
                                  status={previousStatus}
                                  label={t(`statuses.${previousStatus}`)}
                                  className="opacity-60"
                                />
                                <span className="text-xs text-slate-400" aria-hidden>
                                  →
                                </span>
                              </>
                            )}
                            <StatusBadge
                              status={newStatus}
                              label={t(`statuses.${newStatus}`)}
                            />
                          </div>
                          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                            {entry.description ?? t(`statusHelp.${newStatus}`)}
                          </p>
                          <p className="mt-1 text-[11px] text-slate-400">
                            {formatDateTime(entry.created_at, locale)}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              title={t("admin.internalNotes")}
              description={t("admin.internalNoteHint")}
            />
            <CardContent className="space-y-5">
              <InternalNoteForm applicationId={application.id} />

              <div className="border-t border-slate-100 pt-4">
                {notes.length === 0 ? (
                  <p className="text-sm text-slate-500">{t("admin.noNotes")}</p>
                ) : (
                  <ul className="space-y-3">
                    {notes.map((note) => (
                      <li
                        key={note.id}
                        className="rounded-lg border border-amber-200 bg-amber-50/60 p-3.5"
                      >
                        <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-amber-700">
                          <StickyNote className="size-3.5" aria-hidden />
                          {t("admin.noteAuthor")}:{" "}
                          {note.author?.full_name ?? t("common.notAvailable")}
                        </p>
                        <p className="mt-1.5 whitespace-pre-line break-words text-sm leading-relaxed text-amber-900">
                          {note.note}
                        </p>
                        <p className="mt-1.5 text-[11px] text-amber-700/70">
                          {formatDateTime(note.created_at, locale)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title={t("admin.candidateDetails")} />
            <CardContent>
              {application.profiles ? (
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-navy-50 text-navy-700">
                      <UserRound className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-navy-900">
                        {application.profiles.full_name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {application.profiles.email}
                      </p>
                    </div>
                  </div>
                  <DetailList className="sm:grid-cols-1">
                    <DetailItem
                      label={t("onboarding.phone")}
                      value={application.profiles.phone}
                      notProvided={t("common.notAvailable")}
                    />
                    <DetailItem
                      label={t("onboarding.location")}
                      value={application.profiles.location}
                      notProvided={t("common.notAvailable")}
                    />
                  </DetailList>
                  <Link
                    href={`/admin/candidates/${application.profiles.id}`}
                    className={buttonVariants({
                      variant: "secondary",
                      size: "sm",
                      className: "w-full",
                    })}
                  >
                    <UserRound className="size-3.5" aria-hidden />
                    {t("admin.viewProfile")}
                  </Link>
                </div>
              ) : (
                <p className="text-sm text-slate-500">{t("common.notAvailable")}</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader title={t("admin.resumeUsed")} />
            <CardContent>
              {application.resumes ? (
                <div className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                    <FileText className="size-5" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-navy-900">
                      {application.resumes.file_name}
                    </p>
                    <a
                      href={`/api/resumes/${application.resumes.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-block text-xs font-medium text-brand-600 hover:text-brand-700 hover:underline"
                    >
                      {t("admin.openCv")}
                    </a>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-500">{t("admin.candidateNoResume")}</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader title={t("admin.channels")} />
            <CardContent>
              <DetailList className="sm:grid-cols-1">
                <DetailItem
                  label={t("admin.method")}
                  value={application.application_method}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("admin.applicationEmail")}
                  value={application.application_email}
                  notProvided={t("common.notAvailable")}
                />
              </DetailList>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
