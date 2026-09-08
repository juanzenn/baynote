import { PlaceholderPage } from "@/components/placeholder-page";
import { copy } from "@/lib/copy";

export const metadata = { title: copy.nav.customers };

export default function ClientesPage() {
  return (
    <PlaceholderPage
      title={copy.nav.customers}
      description={copy.placeholders.customers}
    />
  );
}
