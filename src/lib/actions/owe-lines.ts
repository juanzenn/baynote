"use server";

import { revalidatePath } from "next/cache";

import { copy } from "@/lib/copy";
import type { PaymentMethodKind } from "@/lib/economics-types";
import { routes } from "@/lib/routes";
import {
  assignOweLineSchema,
  assignOweLinesSchema,
  payNominaSchema,
  payProveedorSchema,
} from "@/lib/validations/owe-lines";
import { requireWorkshopManager } from "@/lib/workshop";

function payOweRpcError(message: string): string {
  const codes = new Set(message.split(/[^a-z_]+/).filter(Boolean));
  const has = (code: string) => codes.has(code);
  if (has("lines_required")) {
    return copy.oweLines.errors.selectLines;
  }
  if (has("lines_not_found")) {
    return copy.oweLines.errors.notFound;
  }
  if (has("member_mismatch")) {
    return copy.oweLines.errors.memberMismatch;
  }
  if (has("provider_mismatch")) {
    return copy.oweLines.errors.providerMismatch;
  }
  if (has("provider_not_found")) {
    return copy.providers.errors.notFound;
  }
  if (has("wrong_status") || has("lines_changed")) {
    return copy.oweLines.errors.wrongStatus;
  }
  if (has("destination")) {
    return copy.oweLines.errors.destination;
  }
  if (has("forbidden") || has("not_authenticated")) {
    return copy.team.errors.managerOnly;
  }
  return copy.oweLines.errors.pay;
}

function revalidateOwePaths() {
  revalidatePath(routes.caja);
  revalidatePath(routes.cajaNomina);
  revalidatePath(routes.cajaAssign);
  revalidatePath(routes.providers);
  revalidatePath(routes.providerPay);
  revalidatePath(routes.utilidad);
  revalidatePath(routes.resumen);
  revalidatePath(routes.myNomina);
  revalidatePath(routes.cuentas);
}

export async function assignOweLine(input: unknown) {
  const parsed = assignOweLineSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? copy.oweLines.errors.assign,
    };
  }

  return assignOweLines({
    lineIds: [parsed.data.lineId],
    assigneeKind: parsed.data.assigneeKind,
    memberUserId: parsed.data.memberUserId,
    providerId: parsed.data.providerId,
  });
}

export async function assignOweLines(input: unknown) {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = assignOweLinesSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? copy.oweLines.errors.assign,
    };
  }

  const { lineIds, assigneeKind, memberUserId, providerId } = parsed.data;

  const { data: existing, error: existingError } = await auth.supabase
    .from("payable_owe_lines")
    .select("id, status")
    .eq("workshop_id", auth.workshopId)
    .in("id", lineIds);

  if (existingError || !existing || existing.length === 0) {
    return { error: copy.oweLines.errors.notFound };
  }
  if (existing.length !== lineIds.length) {
    return { error: copy.oweLines.errors.notFound };
  }
  if (existing.some((row) => row.status !== "free")) {
    return { error: copy.oweLines.errors.wrongStatus };
  }

  if (assigneeKind === "member") {
    const { data: member, error: memberError } = await auth.supabase
      .from("workshop_members")
      .select("user_id")
      .eq("workshop_id", auth.workshopId)
      .eq("user_id", memberUserId!)
      .maybeSingle();

    if (memberError || !member) {
      return { error: copy.oweLines.errors.assign };
    }
  } else {
    const { data: provider, error: providerError } = await auth.supabase
      .from("service_providers")
      .select("id")
      .eq("workshop_id", auth.workshopId)
      .eq("id", providerId!)
      .eq("status", "active")
      .maybeSingle();

    if (providerError || !provider) {
      return { error: copy.oweLines.errors.assign };
    }
  }

  const now = new Date().toISOString();
  const { error } = await auth.supabase
    .from("payable_owe_lines")
    .update({
      status: "assigned",
      assignee_kind: assigneeKind,
      member_user_id: assigneeKind === "member" ? memberUserId! : null,
      provider_id: assigneeKind === "provider" ? providerId! : null,
      updated_at: now,
    })
    .eq("workshop_id", auth.workshopId)
    .eq("status", "free")
    .in("id", lineIds);

  if (error) {
    return { error: copy.oweLines.errors.assign };
  }

  revalidateOwePaths();
  return {
    success:
      lineIds.length === 1
        ? copy.assignOwe.assigned
        : copy.assignOwe.assignedMany(lineIds.length),
  };
}

export async function payNomina(input: unknown) {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = payNominaSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? copy.oweLines.errors.pay,
    };
  }

  const { memberUserId, lineIds, destinationId } = parsed.data;

  const { data: member, error: memberError } = await auth.supabase
    .from("workshop_members")
    .select("user_id, role, profiles(display_name)")
    .eq("workshop_id", auth.workshopId)
    .eq("user_id", memberUserId)
    .maybeSingle();

  if (memberError || !member) {
    return { error: copy.oweLines.errors.pay };
  }

  const isOwnerMember = member.role === "owner";
  let destinationKind: PaymentMethodKind;
  let destinationNotes: string;

  if (isOwnerMember) {
    const { data: method, error: methodError } = await auth.supabase
      .from("workshop_payment_methods")
      .select("id, kind, enabled, banco, telefono, email")
      .eq("id", destinationId)
      .eq("workshop_id", auth.workshopId)
      .maybeSingle();

    if (methodError || !method || !method.enabled) {
      return { error: copy.oweLines.errors.destination };
    }
    destinationKind = method.kind as PaymentMethodKind;
    destinationNotes = `${copy.paymentMethods.kinds[destinationKind]}${
      method.banco ? ` · ${method.banco}` : ""
    }`;
  } else {
    const { data: method, error: methodError } = await auth.supabase
      .from("member_payment_methods")
      .select("id, kind, enabled, banco, telefono, email, member_user_id")
      .eq("id", destinationId)
      .eq("workshop_id", auth.workshopId)
      .eq("member_user_id", memberUserId)
      .maybeSingle();

    if (methodError || !method || !method.enabled) {
      return { error: copy.oweLines.errors.destination };
    }
    destinationKind = method.kind as PaymentMethodKind;
    destinationNotes = `${copy.paymentMethods.kinds[destinationKind]}${
      method.banco ? ` · ${method.banco}` : ""
    }`;
  }

  const profile = Array.isArray(member.profiles)
    ? member.profiles[0]
    : member.profiles;
  const memberName =
    (profile as { display_name?: string | null } | null)?.display_name?.trim() ||
    copy.oweLines.unnamedMember;

  const { data: movementId, error: payError } = await auth.supabase.rpc(
    "pay_owe_lines",
    {
      p_kind: "nomina_payout",
      p_line_ids: lineIds,
      p_payee_id: memberUserId,
      p_destination_id: destinationId,
      p_notes: `${memberName} · ${destinationNotes}`,
    },
  );

  if (payError || !movementId) {
    return { error: payOweRpcError(payError?.message ?? "") };
  }

  revalidateOwePaths();
  return { success: copy.nomina.paid };
}

export async function payProveedor(input: unknown) {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = payProveedorSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? copy.oweLines.errors.pay,
    };
  }

  const { providerId, lineIds, destinationId } = parsed.data;

  const { data: provider, error: providerError } = await auth.supabase
    .from("service_providers")
    .select("id, name")
    .eq("workshop_id", auth.workshopId)
    .eq("id", providerId)
    .maybeSingle();

  if (providerError || !provider) {
    return { error: copy.providers.errors.notFound };
  }

  const { data: method, error: methodError } = await auth.supabase
    .from("provider_payment_methods")
    .select("id, kind, enabled, banco, telefono, email, provider_id")
    .eq("id", destinationId)
    .eq("workshop_id", auth.workshopId)
    .eq("provider_id", providerId)
    .maybeSingle();

  if (methodError || !method || !method.enabled) {
    return { error: copy.oweLines.errors.destination };
  }

  const destinationKind = method.kind as PaymentMethodKind;
  const destinationNotes = `${copy.paymentMethods.kinds[destinationKind]}${
    method.banco ? ` · ${method.banco}` : ""
  }`;

  const providerName =
    (provider.name as string)?.trim() || copy.providers.title;

  const { data: movementId, error: payError } = await auth.supabase.rpc(
    "pay_owe_lines",
    {
      p_kind: "proveedor_payout",
      p_line_ids: lineIds,
      p_payee_id: providerId,
      p_destination_id: destinationId,
      p_notes: `${providerName} · ${destinationNotes}`,
    },
  );

  if (payError || !movementId) {
    return { error: payOweRpcError(payError?.message ?? "") };
  }

  revalidateOwePaths();
  return { success: copy.providers.paid };
}
