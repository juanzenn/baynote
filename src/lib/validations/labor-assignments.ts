import { z } from "zod";

import { copy } from "@/lib/copy";
import { percentToBps } from "@/lib/money";

const emptyToNull = (value: string) => {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
};

export const laborAssignmentFormSchema = z.object({
  laborRoleId: z.string().trim().uuid().optional().or(z.literal("")),
  memberUserId: z
    .string()
    .trim()
    .min(1, copy.laborAssignments.errors.workerRequired)
    .uuid(copy.laborAssignments.errors.workerRequired),
  sharePercent: z
    .string()
    .trim()
    .min(1, copy.auth.errors.required)
    .refine((value) => {
      const bps = percentToBps(value);
      return bps !== null && bps > 0 && bps <= 10_000;
    }, copy.laborAssignments.errors.share),
});

export type LaborAssignmentFormValues = z.infer<
  typeof laborAssignmentFormSchema
>;

export function laborAssignmentToColumns(values: LaborAssignmentFormValues) {
  const shareBps = percentToBps(values.sharePercent);
  if (shareBps === null) {
    throw new Error("Invalid labor assignment values");
  }

  const memberUserId = emptyToNull(values.memberUserId);
  const laborRoleId = emptyToNull(values.laborRoleId ?? "");

  return {
    laborRoleId,
    memberUserId,
    workerName: null as string | null,
    shareBps,
  };
}
