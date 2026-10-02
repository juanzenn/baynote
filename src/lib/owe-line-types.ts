import type {
  PayableOweAssigneeKind,
  PayableOweKind,
  PayableOweStatus,
  PaymentDestinationRow,
} from "@/lib/economics-types";

export type OweLineRow = {
  id: string;
  kind: PayableOweKind;
  label: string;
  amountCents: number;
  status: PayableOweStatus;
  assigneeKind: PayableOweAssigneeKind | null;
  memberUserId: string | null;
  memberName: string | null;
  providerId: string | null;
  providerName: string | null;
  workerNameSnapshot: string | null;
  liquidationId: string;
  customerName: string | null;
  paidAt: string | null;
  createdAt: string;
};

export type NominaMemberGroup = {
  memberUserId: string;
  memberName: string;
  usesWorkshopPagos: boolean;
  unpaid: OweLineRow[];
  unpaidTotalCents: number;
  destinations: PaymentDestinationRow[];
};

export type NominaBoard = {
  groups: NominaMemberGroup[];
  recentPaid: OweLineRow[];
};

export type ProveedorPayGroup = {
  providerId: string;
  providerName: string;
  unpaid: OweLineRow[];
  unpaidTotalCents: number;
  destinations: PaymentDestinationRow[];
};

export type ProveedorPayBoard = {
  /** Free markup/delivery lines — assign + pay in one step on Pagar proveedores. */
  freeLines: OweLineRow[];
  groups: ProveedorPayGroup[];
  providers: {
    id: string;
    name: string;
    destinations: PaymentDestinationRow[];
  }[];
  members: { userId: string; displayName: string }[];
};

export type ProveedorRecentPaid = {
  recentPaid: OweLineRow[];
};

export type FreeOweBoard = {
  lines: OweLineRow[];
  members: { userId: string; displayName: string }[];
  providers: { id: string; name: string }[];
};

export type MemberNominaView = {
  unpaid: OweLineRow[];
  paid: OweLineRow[];
  unpaidTotalCents: number;
};
