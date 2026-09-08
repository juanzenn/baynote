import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <h1 className="text-3xl">{copy.common.notFoundTitle}</h1>
      <p className="text-muted-foreground">{copy.common.notFoundBody}</p>
      <a className="text-primary underline-offset-4 hover:underline" href={routes.customers}>
        {copy.common.backHome}
      </a>
    </main>
  );
}
