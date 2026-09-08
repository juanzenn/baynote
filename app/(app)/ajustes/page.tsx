import { PlaceholderPage } from "@/components/placeholder-page";
import { copy } from "@/lib/copy";

export const metadata = { title: copy.nav.settings };

export default function AjustesPage() {
  return (
    <PlaceholderPage
      title={copy.nav.settings}
      description={copy.placeholders.comingSoon}
    />
  );
}
