import { SignInForm } from "@/components/auth-forms";
import { copy } from "@/lib/copy";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata = {
  title: copy.auth.signIn,
};

export default function SignInPage() {
  return <SignInForm />;
}
