import { LoginForm } from "@/components/auth/login-form";
import { getI18n } from "@/lib/i18n/server";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { t } = await getI18n();
  const params = await searchParams;

  let initialError: string | undefined;
  if (params.error === "invalid_link") initialError = t("auth.invalidResetLink");
  else if (params.error === "config") initialError = t("auth.genericError");

  const nextPath =
    params.next && params.next.startsWith("/") && !params.next.startsWith("//")
      ? params.next
      : undefined;

  return <LoginForm nextPath={nextPath} initialError={initialError} />;
}
