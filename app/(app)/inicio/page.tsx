import { PlaceholderPage } from "@/components/placeholder-page";
import { copy } from "@/lib/copy";

export const metadata = { title: copy.nav.home };

export default function InicioPage() {
  return (
    <PlaceholderPage title={copy.nav.home} description={copy.placeholders.home} />
  );
}
