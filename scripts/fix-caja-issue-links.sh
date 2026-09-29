#!/usr/bin/env bash
# Fix cross-links after the first caja-finances-issue-hygiene run
# (create_issue echoed CREATED:N:title into captured vars).
# Run from repo root with a token that can write issues:
#   ./scripts/fix-caja-issue-links.sh
set -euo pipefail

REPO="${REPO:-juanzenn/baynote}"
CAJA="${CAJA:-176}"
DEST="${DEST:-177}"
NOMINA="${NOMINA:-178}"
PROV="${PROV:-180}"
RESUMEN="${RESUMEN:-181}"

gh api "repos/$REPO/issues/$DEST/comments" \
  -f body="Follows #$CAJA (Caja). Destinations before payouts."
gh api "repos/$REPO/issues/$NOMINA/comments" \
  -f body="Blocked by #$CAJA and #$DEST. See ADR 0009."
gh api "repos/$REPO/issues/$PROV/comments" \
  -f body="Blocked by #$DEST and #$NOMINA."
gh api "repos/$REPO/issues/$RESUMEN/comments" \
  -f body="Blocked by #$CAJA and #$NOMINA (and ideally #$PROV)."

COMMENT="Superseded by ADR 0009 (Caja + owe lines). Replacements: Caja #$CAJA, Destinations #$DEST, Owe lines/Nómina #$NOMINA, Proveedores/Utilidad #$PROV, Resumen #$RESUMEN. Do not implement bucket-payroll accounts."
for n in 141 142; do
  gh api "repos/$REPO/issues/$n/comments" -f body="$COMMENT" || true
done

echo "Linked: caja=#$CAJA dest=#$DEST nomina=#$NOMINA prov=#$PROV resumen=#$RESUMEN"
