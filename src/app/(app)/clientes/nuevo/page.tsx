import { CustomerForm } from "@/components/customer-form";
import { copy } from "@/lib/copy";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata = { title: copy.customers.add };
export default function NuevoClientePage() {
  return <CustomerForm />;
}
