import { z } from "zod";

import { copy } from "@/lib/copy";
import { percentToBps } from "@/lib/money";

export const laborRoleFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, copy.laborRoles.errors.name)
    .max(120, copy.laborRoles.errors.name),
  sharePercent: z
    .string()
    .trim()
    .min(1, copy.auth.errors.required)
    .refine((value) => {
      const bps = percentToBps(value);
      return bps !== null && bps > 0 && bps <= 10_000;
    }, copy.laborRoles.errors.share),
});

export type LaborRoleFormValues = z.infer<typeof laborRoleFormSchema>;

export function laborRoleToColumns(values: LaborRoleFormValues) {
  const defaultShareBps = percentToBps(values.sharePercent);
  if (defaultShareBps === null) {
    throw new Error("Invalid labor role values");
  }

  return {
    name: values.name.trim(),
    default_share_bps: defaultShareBps,
  };
}
