import { PlaceholderPage } from "@/components/placeholder-page";
import { copy } from "@/lib/copy";

export const metadata = { title: copy.nav.addWork };

export default function AgregarTrabajoPage() {
  return (
    <PlaceholderPage
      title={copy.nav.addWork}
      description={copy.placeholders.addWork}
    />
  );
}
