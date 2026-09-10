import { SignUpForm } from "@/components/auth-forms";
import { copy } from "@/lib/copy";

export const metadata = {
  title: copy.auth.signUp,
};

export default function SignUpPage() {
  return <SignUpForm />;
}
