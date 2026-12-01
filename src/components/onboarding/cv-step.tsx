"use client";

import { FileText } from "lucide-react";

import { ResumeUploader } from "@/components/resume-uploader";
import { useI18n } from "@/components/providers/i18n-provider";
import { StepSection } from "@/components/onboarding/step-section";
import type { ResumeInfo } from "@/types/onboarding";

export function CvStep({
  resume,
  onUploaded,
}: {
  resume: ResumeInfo | null;
  onUploaded: (resume: ResumeInfo) => void;
}) {
  const { t } = useI18n();

  return (
    <StepSection
      icon={FileText}
      title={t("onboarding.cvTitle")}
      subtitle={t("onboarding.cvSubtitle")}
    >
      <ResumeUploader resume={resume} onUploaded={onUploaded} />
    </StepSection>
  );
}
