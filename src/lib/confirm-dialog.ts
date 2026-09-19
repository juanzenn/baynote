/** Keep the confirm modal up so its loading state stays visible. */
export function canCloseConfirmDialog(pending: boolean) {
  return !pending;
}
