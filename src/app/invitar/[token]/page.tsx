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
      <div className="flex flex-1 items-center justify-center px-4 py-16">
        <p className="w-full max-w-lg text-center text-sm text-muted-foreground">
          {copy.invite.invalid}
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-1 items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg">
        <InviteAcceptForms token={token} />
      </div>
    </div>
  );
}
