import { UpdatePasswordForm } from "@/components/auth-forms";
import { copy } from "@/lib/copy";

export const metadata = {
  title: copy.auth.updatePasswordTitle,
};

export default function UpdatePasswordPage() {
  return <UpdatePasswordForm />;
}
