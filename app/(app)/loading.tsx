import { PageLoading } from "@/components/empty-state";
import { copy } from "@/lib/copy";

export default function AppLoading() {
  return <PageLoading label={copy.common.loading} />;
}
