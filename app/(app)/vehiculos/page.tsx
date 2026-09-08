import { PlaceholderPage } from "@/components/placeholder-page";
import { copy } from "@/lib/copy";

export const metadata = { title: copy.nav.vehicles };

export default function VehiculosPage() {
  return (
    <PlaceholderPage
      title={copy.nav.vehicles}
      description={copy.placeholders.vehicles}
    />
  );
}
