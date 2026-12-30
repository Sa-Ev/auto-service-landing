/** "Rechnung erstellen" is allowed only for exactly the card that was drafted. */
export function canIssue(draftPayload: string | null, currentPayload: string, itemCount: number): boolean {
  return itemCount > 0 && draftPayload === currentPayload
}

/** True if a tab's idea of the card's invoice no longer matches the database. */
export function isStaleCard(believed: string | null, actual: string | null): boolean {
  return believed !== actual
}

/** Server-side guard for issuing; an issued invoice cannot be undone. */
export function issueRefusal(
  invoiceNumber: string | null,
  itemCount: number
): 'already-issued' | 'empty' | null {
  if (invoiceNumber) return 'already-issued'
  return itemCount > 0 ? null : 'empty'
}

/** A priced row without a name would silently be left off the invoice. */
export function isUnnamed(row: { description: string; price: string }): boolean {
  return row.price !== '' && row.description.trim() === ''
}
