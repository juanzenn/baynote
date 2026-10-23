import type { PhotoType } from "@/lib/photo-shared";

export const WORKSHOP_MEDIA_BUCKET = "workshop-media";

export function vehicleCoverPath(workshopId: string, vehicleId: string) {
  return `${workshopId}/vehicles/${vehicleId}/cover`;
}

export function vehicleConditionPhotoPrefix(
  workshopId: string,
  vehicleId: string,
) {
  return `${workshopId}/vehicles/${vehicleId}/condition/`;
}

export function vehicleConditionPhotoPath(
  workshopId: string,
  vehicleId: string,
  fileName: string,
) {
  return `${vehicleConditionPhotoPrefix(workshopId, vehicleId)}${fileName}`;
}

export function recordPhotoPrefix(
  workshopId: string,
  vehicleId: string,
  recordId: string,
  kind: PhotoType,
) {
  return `${workshopId}/vehicles/${vehicleId}/records/${recordId}/${kind}/`;
}

export function recordPhotoPath(
  workshopId: string,
  vehicleId: string,
  recordId: string,
  kind: PhotoType,
  fileName: string,
) {
  return `${recordPhotoPrefix(workshopId, vehicleId, recordId, kind)}${fileName}`;
}

export const MAX_PHOTOS_PER_RECORD = 20;
export const MAX_CONDITION_PHOTOS_PER_VEHICLE = 20;

/** Payment screenshot for a liquidación claim (public form + owner manual report). */
export function liquidationPaymentProofPath(
  workshopId: string,
  liquidationId: string,
  fileName: string,
) {
  return `${workshopId}/liquidations/${liquidationId}/payment-proof/${fileName}`;
}

const PAYMENT_PROOF_PATH_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/liquidations\/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/payment-proof\/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.jpg$/i;

export function isLiquidationPaymentProofPath(
  path: string,
  workshopId: string,
  liquidationId: string,
) {
  if (!PAYMENT_PROOF_PATH_RE.test(path)) {
    return false;
  }
  return path.startsWith(`${workshopId}/liquidations/${liquidationId}/payment-proof/`);
}

/** Payment screenshot for a single installment (abono) claim. */
export function installmentPaymentProofPath(
  workshopId: string,
  liquidationId: string,
  installmentId: string,
  fileName: string,
) {
  return `${workshopId}/liquidations/${liquidationId}/installments/${installmentId}/payment-proof/${fileName}`;
}

const INSTALLMENT_PROOF_PATH_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/liquidations\/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/installments\/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/payment-proof\/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.jpg$/i;

export function isInstallmentPaymentProofPath(
  path: string,
  workshopId: string,
  liquidationId: string,
  installmentId: string,
) {
  if (!INSTALLMENT_PROOF_PATH_RE.test(path)) {
    return false;
  }
  return path.startsWith(
    `${workshopId}/liquidations/${liquidationId}/installments/${installmentId}/payment-proof/`,
  );
}
