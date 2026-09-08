import { copy } from "@/lib/copy";

export function mapAuthError(message: string | undefined): string {
  const value = (message ?? "").toLowerCase();

  if (value.includes("invalid login credentials")) {
    return copy.auth.errors.invalidCredentials;
  }
  if (value.includes("user already registered") || value.includes("already been registered")) {
    return copy.auth.errors.emailTaken;
  }
  if (value.includes("email not confirmed")) {
    return copy.auth.errors.emailNotConfirmed;
  }
  if (value.includes("password should be") || value.includes("weak")) {
    return copy.auth.errors.weakPassword;
  }
  if (value.includes("unable to validate email") || value.includes("invalid email")) {
    return copy.auth.errors.invalidEmail;
  }
  if (value.includes("missing next_public_supabase")) {
    return copy.auth.errors.missingConfig;
  }

  return copy.auth.errors.generic;
}
