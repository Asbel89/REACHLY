import Link from "next/link";

import { AuthHeading } from "@/components/auth/auth-heading";
import { UpdatePasswordForm } from "@/components/auth/update-password-form";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";

export default async function UpdatePasswordPage() {
  const { t } = await getI18n();
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div>
        <AuthHeading title={t("auth.updateTitle")} subtitle={t("auth.updateSubtitle")} />
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900">
          {t("auth.invalidResetLink")}
        </div>
        <Link href="/forgot-password" className={buttonVariants({ className: "mt-6 w-full" })}>
          {t("auth.forgotButton")}
        </Link>
        <Link
          href="/login"
          className="mt-4 block text-center text-sm font-medium text-brand-600 hover:underline"
        >
          {t("auth.backToLogin")}
        </Link>
      </div>
    );
  }

  return <UpdatePasswordForm />;
}
