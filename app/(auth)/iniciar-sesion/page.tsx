import { SignInForm } from "@/components/auth-forms";
import { copy } from "@/lib/copy";

export const metadata = {
  title: copy.auth.signIn,
};

export default function SignInPage() {
  return <SignInForm />;
}
