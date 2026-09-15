import { InviteAcceptForms } from "@/components/invite-forms";
import { copy } from "@/lib/copy";

export const metadata = { title: copy.invite.title };
export const dynamic = "force-dynamic";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  if (!token?.trim()) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">{copy.invite.invalid}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md items-center px-4 py-10">
      <InviteAcceptForms token={token} />
    </div>
  );
}
