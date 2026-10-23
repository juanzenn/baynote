"use server";

import { revalidatePath } from "next/cache";

import { debitCajaPayout } from "@/lib/caja";
import { copy } from "@/lib/copy";
import type {
  PayableOweDestinationSource,
  PaymentMethodKind,
} from "@/lib/economics-types";
import { routes } from "@/lib/routes";
import {
  assignOweLineSchema,
  assignOweLinesSchema,
  payNominaSchema,
  payProveedorSchema,
} from "@/lib/validations/owe-lines";
import { requireWorkshopManager } from "@/lib/workshop";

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
  let destinationSource: PayableOweDestinationSource;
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
    destinationSource = "workshop_method";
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
    destinationSource = "member_method";
    destinationKind = method.kind as PaymentMethodKind;
    destinationNotes = `${copy.paymentMethods.kinds[destinationKind]}${
      method.banco ? ` · ${method.banco}` : ""
    }`;
  }

  const { data: lines, error: linesError } = await auth.supabase
    .from("payable_owe_lines")
    .select("id, amount_cents, status, member_user_id, assignee_kind")
    .eq("workshop_id", auth.workshopId)
    .in("id", lineIds);

  if (linesError || !lines || lines.length === 0) {
    return { error: copy.oweLines.errors.notFound };
  }

  if (lines.length !== lineIds.length) {
    return { error: copy.oweLines.errors.notFound };
  }

  for (const line of lines) {
    if (
      line.status !== "assigned" ||
      line.assignee_kind !== "member" ||
      line.member_user_id !== memberUserId
    ) {
      return { error: copy.oweLines.errors.memberMismatch };
    }
  }

  const totalCents = lines.reduce(
    (sum, line) => sum + (line.amount_cents as number),
    0,
  );
  if (totalCents <= 0) {
    return { error: copy.oweLines.errors.pay };
  }

  const profile = Array.isArray(member.profiles)
    ? member.profiles[0]
    : member.profiles;
  const memberName =
    (profile as { display_name?: string | null } | null)?.display_name?.trim() ||
    copy.oweLines.unnamedMember;

  const debit = await debitCajaPayout(auth.supabase, {
    workshopId: auth.workshopId,
    createdBy: auth.user.id,
    kind: "nomina_payout",
    amountCents: totalCents,
    notes: `${memberName} · ${destinationNotes}`,
  });

  if (debit.error || !debit.movementId) {
    return { error: debit.error ?? copy.caja.errors.debit };
  }

  const now = new Date().toISOString();
  const { error: payError } = await auth.supabase
    .from("payable_owe_lines")
    .update({
      status: "paid",
      paid_at: now,
      paid_by: auth.user.id,
      caja_movement_id: debit.movementId,
      payment_destination_source: destinationSource,
      payment_destination_id: destinationId,
      payment_destination_kind: destinationKind,
      updated_at: now,
    })
    .eq("workshop_id", auth.workshopId)
    .eq("member_user_id", memberUserId)
    .eq("status", "assigned")
    .in("id", lineIds);

  if (payError) {
    console.error("[nomina] mark paid failed after caja debit:", payError);
    return { error: copy.oweLines.errors.pay };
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

  const { data: lines, error: linesError } = await auth.supabase
    .from("payable_owe_lines")
    .select("id, amount_cents, status, provider_id, assignee_kind")
    .eq("workshop_id", auth.workshopId)
    .in("id", lineIds);

  if (linesError || !lines || lines.length === 0) {
    return { error: copy.oweLines.errors.notFound };
  }

  if (lines.length !== lineIds.length) {
    return { error: copy.oweLines.errors.notFound };
  }

  for (const line of lines) {
    const freeOk = line.status === "free";
    const assignedOk =
      line.status === "assigned" &&
      line.assignee_kind === "provider" &&
      line.provider_id === providerId;
    if (!freeOk && !assignedOk) {
      return { error: copy.oweLines.errors.providerMismatch };
    }
  }

  const totalCents = lines.reduce(
    (sum, line) => sum + (line.amount_cents as number),
    0,
  );
  if (totalCents <= 0) {
    return { error: copy.oweLines.errors.pay };
  }

  const providerName =
    (provider.name as string)?.trim() || copy.providers.title;

  const debit = await debitCajaPayout(auth.supabase, {
    workshopId: auth.workshopId,
    createdBy: auth.user.id,
    kind: "proveedor_payout",
    amountCents: totalCents,
    notes: `${providerName} · ${destinationNotes}`,
  });

  if (debit.error || !debit.movementId) {
    return { error: debit.error ?? copy.caja.errors.debit };
  }

  const now = new Date().toISOString();
  const { error: payError } = await auth.supabase
    .from("payable_owe_lines")
    .update({
      status: "paid",
      assignee_kind: "provider",
      provider_id: providerId,
      member_user_id: null,
      paid_at: now,
      paid_by: auth.user.id,
      caja_movement_id: debit.movementId,
      payment_destination_source: "provider_method" satisfies PayableOweDestinationSource,
      payment_destination_id: destinationId,
      payment_destination_kind: destinationKind,
      updated_at: now,
    })
    .eq("workshop_id", auth.workshopId)
    .in("id", lineIds)
    .in("status", ["free", "assigned"]);

  if (payError) {
    console.error("[proveedor] mark paid failed after caja debit:", payError);
    return { error: copy.oweLines.errors.pay };
  }

  revalidateOwePaths();
  return { success: copy.providers.paid };
}
