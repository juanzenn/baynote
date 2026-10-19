"use server";

import { revalidatePath } from "next/cache";

import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import {
  paymentMethodToColumns,
  type PaymentMethodFormValues,
} from "@/lib/validations/payment-methods";
import {
  providerFormSchema,
  providerToColumns,
} from "@/lib/validations/providers";
import { requireWorkshopManager } from "@/lib/workshop";

function revalidateProviders(providerId?: string) {
  revalidatePath(routes.providers);
  if (providerId) {
    revalidatePath(routes.provider(providerId));
    revalidatePath(routes.providerEdit(providerId));
  }
}

async function upsertProviderMethod(
  auth: Exclude<Awaited<ReturnType<typeof requireWorkshopManager>>, { error: string }>,
  providerId: string,
  values: PaymentMethodFormValues,
) {
  const columns = paymentMethodToColumns(values);
  const { data: existing } = await auth.supabase
    .from("provider_payment_methods")
    .select("id")
    .eq("workshop_id", auth.workshopId)
    .eq("provider_id", providerId)
    .eq("kind", values.kind)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await auth.supabase
      .from("provider_payment_methods")
      .update({
        enabled: values.enabled,
        ...columns,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id)
      .eq("workshop_id", auth.workshopId);
    return error;
  }

  const { error } = await auth.supabase.from("provider_payment_methods").insert({
    workshop_id: auth.workshopId,
    created_by: auth.user.id,
    provider_id: providerId,
    kind: values.kind,
    enabled: values.enabled,
    ...columns,
  });
  return error;
}

async function upsertAllMethods(
  auth: Exclude<Awaited<ReturnType<typeof requireWorkshopManager>>, { error: string }>,
  providerId: string,
  methods: PaymentMethodFormValues[],
) {
  for (const values of methods) {
    const error = await upsertProviderMethod(auth, providerId, values);
    if (error) {
      return error;
    }
  }
  return null;
}

export async function createProvider(input: unknown) {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = providerFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? copy.providers.errors.save,
    };
  }

  const columns = providerToColumns(parsed.data);
  const { data, error } = await auth.supabase
    .from("service_providers")
    .insert({
      workshop_id: auth.workshopId,
      created_by: auth.user.id,
      status: "active",
      ...columns,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { error: copy.providers.errors.save };
  }

  const providerId = data.id as string;
  const methodError = await upsertAllMethods(
    auth,
    providerId,
    parsed.data.methods,
  );
  if (methodError) {
    return {
      error: `${copy.providers.errors.save} (${methodError.message})`,
    };
  }

  revalidateProviders(providerId);
  return { id: providerId, success: copy.providers.saved };
}

export async function updateProvider(providerId: string, input: unknown) {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = providerFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? copy.providers.errors.save,
    };
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("service_providers")
    .select("id")
    .eq("id", providerId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.providers.errors.notFound };
  }

  const columns = providerToColumns(parsed.data);
  const { error } = await auth.supabase
    .from("service_providers")
    .update({
      ...columns,
      updated_at: new Date().toISOString(),
    })
    .eq("id", providerId)
    .eq("workshop_id", auth.workshopId);

  if (error) {
    return { error: copy.providers.errors.save };
  }

  const methodError = await upsertAllMethods(
    auth,
    providerId,
    parsed.data.methods,
  );
  if (methodError) {
    return {
      error: `${copy.providers.errors.save} (${methodError.message})`,
    };
  }

  revalidateProviders(providerId);
  return { id: providerId, success: copy.providers.saved };
}

export async function archiveProvider(providerId: string) {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("service_providers")
    .select("id")
    .eq("id", providerId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.providers.errors.notFound };
  }

  const { error } = await auth.supabase
    .from("service_providers")
    .update({
      status: "archived",
      updated_at: new Date().toISOString(),
    })
    .eq("id", providerId)
    .eq("workshop_id", auth.workshopId);

  if (error) {
    return { error: copy.providers.errors.archive };
  }

  revalidateProviders(providerId);
  return { success: copy.providers.archived };
}

export async function restoreProvider(providerId: string) {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("service_providers")
    .select("id")
    .eq("id", providerId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.providers.errors.notFound };
  }

  const { error } = await auth.supabase
    .from("service_providers")
    .update({
      status: "active",
      updated_at: new Date().toISOString(),
    })
    .eq("id", providerId)
    .eq("workshop_id", auth.workshopId);

  if (error) {
    return { error: copy.providers.errors.restore };
  }

  revalidateProviders(providerId);
  return { success: copy.providers.restored };
}
