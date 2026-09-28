import { InviteAcceptForms } from "@/components/invite-forms";
import { copy } from "@/lib/copy";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata = { title: copy.invite.title };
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
