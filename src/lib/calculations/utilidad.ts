/**
 * Unallocated utilidad available to withdraw from Caja.
 *
 * Caja balance already excludes part_base (shop recovery is not cash).
 * Outstanding person payables (free + assigned) are still earmarked in Caja
 * until paid — subtract them so the owner only withdraws the remainder.
 */
export function utilidadAvailableCents(params: {
  cajaBalanceCents: number;
  unpaidPersonPayablesCents: number;
}): number {
  const reserved = Math.max(0, params.unpaidPersonPayablesCents);
  return Math.max(0, params.cajaBalanceCents - reserved);
}
