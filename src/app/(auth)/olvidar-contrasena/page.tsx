import { ForgotPasswordForm } from "@/components/auth-forms";
import { copy } from "@/lib/copy";

export const metadata = {
  title: copy.auth.forgotPasswordTitle,
};

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const initialError =
    params.error === "recovery" ? copy.auth.errors.recoveryLink : null;

  return <ForgotPasswordForm initialError={initialError} />;
}
