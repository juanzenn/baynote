import { z } from "zod";

import { copy } from "@/lib/copy";
import { payableOweAssigneeKinds } from "@/lib/economics-types";

export const assignOweLineSchema = z
  .object({
    lineId: z.string().uuid(),
    assigneeKind: z.enum(payableOweAssigneeKinds),
    memberUserId: z.string().uuid().optional(),
    providerId: z.string().uuid().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.assigneeKind === "member" && !value.memberUserId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: copy.assignOwe.memberPlaceholder,
        path: ["memberUserId"],
      });
    }
    if (value.assigneeKind === "provider" && !value.providerId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: copy.assignOwe.providerPlaceholder,
        path: ["providerId"],
      });
    }
  });

export type AssignOweLineValues = z.infer<typeof assignOweLineSchema>;

export const assignOweLinesSchema = z
  .object({
    lineIds: z
      .array(z.string().uuid())
      .min(1, copy.oweLines.errors.selectLines),
    assigneeKind: z.enum(payableOweAssigneeKinds),
    memberUserId: z.string().uuid().optional(),
    providerId: z.string().uuid().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.assigneeKind === "member" && !value.memberUserId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: copy.assignOwe.memberPlaceholder,
        path: ["memberUserId"],
      });
    }
    if (value.assigneeKind === "provider" && !value.providerId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: copy.assignOwe.providerPlaceholder,
        path: ["providerId"],
      });
    }
  });

export type AssignOweLinesValues = z.infer<typeof assignOweLinesSchema>;

export const payNominaSchema = z.object({
  memberUserId: z.string().uuid(),
  lineIds: z
    .array(z.string().uuid())
    .min(1, copy.oweLines.errors.selectLines),
  destinationId: z.string().uuid({
    message: copy.oweLines.errors.destination,
  }),
});

export type PayNominaValues = z.infer<typeof payNominaSchema>;

export const payProveedorSchema = z.object({
  providerId: z.string().uuid(),
  lineIds: z
    .array(z.string().uuid())
    .min(1, copy.oweLines.errors.selectLines),
  destinationId: z.string().uuid({
    message: copy.oweLines.errors.destination,
  }),
});

export type PayProveedorValues = z.infer<typeof payProveedorSchema>;
